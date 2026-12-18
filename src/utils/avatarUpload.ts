export interface CompressedAvatarResult {
  ok: boolean;
  avatarUrl?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  formatLabel?: string;
  savedOnServer?: boolean;
  error?: string;
}

const TARGET_AVATAR_DIMS = [256, 192, 160, 128];
const MAX_COMPRESSED_DATA_URL_CHARS = 180_000; // ~135 KB binary max, well below 512 KB server cap
const FALLBACK_INLINE_DATA_URL_CHARS = 110_000; // Compact fallback if Express endpoint is offline

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ملف الصورة غير صالح أو تالف.'));
    img.src = src;
  });
}

async function decodeImageFile(file: File): Promise<HTMLImageElement> {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await loadImageElement(objectUrl);
    } catch {
      // Fall back to FileReader if object URL decoding fails in restricted WebViews
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  const rawDataUrl = await readFileAsDataUrl(file);
  if (!rawDataUrl) {
    throw new Error('تعذر قراءة الصورة المختارة.');
  }
  return loadImageElement(rawDataUrl);
}

function encodeSquareAvatarCanvas(
  img: HTMLImageElement,
  dim: number
): { dataUrl: string; formatLabel: string } | null {
  const srcW = img.naturalWidth || img.width || dim;
  const srcH = img.naturalHeight || img.height || dim;
  const side = Math.max(1, Math.min(srcW, srcH));
  const sx = Math.max(0, Math.floor((srcW - side) / 2));
  const sy = Math.max(0, Math.floor((srcH - side) / 2));

  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // White/dark neutral backdrop avoids black artifacts when JPEG flattens transparent PNGs
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, dim, dim);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);

  const attempts: Array<{ mime: string; quality: number; label: string }> = [
    { mime: 'image/webp', quality: 0.86, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.72, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.54, label: 'WEBP' },
    { mime: 'image/jpeg', quality: 0.84, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.68, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.52, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.4, label: 'JPG' },
  ];

  for (const attempt of attempts) {
    const encoded = canvas.toDataURL(attempt.mime, attempt.quality);
    // Reject Safari's silent PNG fallback when requesting WebP if JPEG will be much smaller
    if (
      encoded &&
      encoded.startsWith(`data:${attempt.mime}`) &&
      encoded.length <= MAX_COMPRESSED_DATA_URL_CHARS
    ) {
      return { dataUrl: encoded, formatLabel: attempt.label };
    }
  }
  return null;
}

async function uploadToServerOnce(userId: string, imageDataUrl: string) {
  return fetch('/api/user/avatar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      imageDataUrl,
    }),
  });
}

/**
 * Center-crops and compresses any user avatar image to a server-friendly WebP/JPEG,
 * then uploads & persists it on the Express server (/api/user/avatar).
 */
export async function compressAndUploadAvatar(
  file: File,
  userId: string
): Promise<CompressedAvatarResult> {
  if (!file) {
    return { ok: false, error: 'لم يتم اختيار ملف صورة.' };
  }

  const lowerName = file.name.toLowerCase();
  const isImage =
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|apng|bmp|avif|heic|heif)$/i.test(lowerName);
  if (!isImage) {
    return { ok: false, error: 'يرجى اختيار ملف صورة صالح (JPG / PNG / WebP / GIF).' };
  }

  try {
    const img = await decodeImageFile(file);

    let usedDim = TARGET_AVATAR_DIMS[0];
    let compressed: { dataUrl: string; formatLabel: string } | null = null;
    for (const dim of TARGET_AVATAR_DIMS) {
      usedDim = dim;
      compressed = encodeSquareAvatarCanvas(img, dim);
      if (compressed) break;
    }

    if (!compressed) {
      return {
        ok: false,
        error: 'حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أخرى.',
      };
    }

    let lastServerError = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await uploadToServerOnce(userId, compressed.dataUrl);
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            avatarUrl?: string;
            sizeBytes?: number;
          };
          if (data.ok && data.avatarUrl) {
            return {
              ok: true,
              avatarUrl: data.avatarUrl,
              sizeBytes: data.sizeBytes ?? Math.round((compressed.dataUrl.length * 3) / 4),
              width: usedDim,
              height: usedDim,
              formatLabel: compressed.formatLabel,
              savedOnServer: true,
            };
          }
        } else {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          lastServerError = errData.error || `HTTP ${res.status}`;
          // Do not retry 4xx validation errors unless retry might help
          if (res.status >= 400 && res.status < 500 && res.status !== 408) {
            break;
          }
        }
      } catch (netErr) {
        lastServerError = netErr instanceof Error ? netErr.message : 'network';
      }
    }

    // If Express route is unreachable (e.g. static deployment), keep compressed avatar synced via profile patch
    if (compressed.dataUrl.length <= FALLBACK_INLINE_DATA_URL_CHARS) {
      return {
        ok: true,
        avatarUrl: compressed.dataUrl,
        sizeBytes: Math.round((compressed.dataUrl.length * 3) / 4),
        width: usedDim,
        height: usedDim,
        formatLabel: compressed.formatLabel,
        savedOnServer: false,
      };
    }

    return {
      ok: false,
      error: lastServerError || 'تعذر حفظ الصورة المضغوطة على السيرفر.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر ضغط ورفع الصورة الشخصية.',
    };
  }
}
