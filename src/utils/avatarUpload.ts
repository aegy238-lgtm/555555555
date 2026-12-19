import { dataUrlToBlob, uploadMediaToSupabaseStorage } from './supabase';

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

const COMPACT_DIMS = [128, 112, 96, 80, 64];
const FALLBACK_LARGE_DIMS = [192, 160, 128];
// Fits under Supabase 4096-char field limit AND stays self-contained across container restarts
const COMPACT_INLINE_DATA_URL_CHARS = 3850;
const MAX_COMPRESSED_DATA_URL_CHARS = 160_000;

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
  dim: number,
  maxChars: number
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

  // Neutral backdrop avoids black artifacts when JPEG/WebP flattens transparent PNGs
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, dim, dim);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);

  const attempts: Array<{ mime: string; quality: number; label: string }> = [
    { mime: 'image/webp', quality: 0.78, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.64, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.5, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.36, label: 'WEBP' },
    { mime: 'image/jpeg', quality: 0.74, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.58, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.44, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.32, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.24, label: 'JPG' },
  ];

  for (const attempt of attempts) {
    const encoded = canvas.toDataURL(attempt.mime, attempt.quality);
    if (
      encoded &&
      encoded.startsWith(`data:${attempt.mime}`) &&
      encoded.length <= maxChars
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
 * Center-crops and compresses any user avatar image into a compact self-contained WebP/JPEG
 * (<= 3850 chars so it syncs across both Express and Supabase and never breaks on container restarts),
 * then persists it to the Express server (/api/user/avatar).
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

    let usedDim = COMPACT_DIMS[0];
    let compressed: { dataUrl: string; formatLabel: string } | null = null;

    // Pass 1: Compact self-contained Data URL (<= 3850 chars for universal Express + Supabase sync)
    for (const dim of COMPACT_DIMS) {
      usedDim = dim;
      compressed = encodeSquareAvatarCanvas(img, dim, COMPACT_INLINE_DATA_URL_CHARS);
      if (compressed) break;
    }

    // Pass 2: Higher size fallback only if Pass 1 couldn't compress under 3850 chars
    if (!compressed) {
      for (const dim of FALLBACK_LARGE_DIMS) {
        usedDim = dim;
        compressed = encodeSquareAvatarCanvas(img, dim, MAX_COMPRESSED_DATA_URL_CHARS);
        if (compressed) break;
      }
    }

    if (!compressed) {
      return {
        ok: false,
        error: 'حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أخرى.',
      };
    }

    const isCompactInline = compressed.dataUrl.length <= COMPACT_INLINE_DATA_URL_CHARS;
    let savedOnServer = false;
    let serverAvatarUrl = compressed.dataUrl;
    let lastServerError = '';

    // Primary: persist compressed avatar permanently in Supabase Storage (app-media bucket)
    const avatarBlob = dataUrlToBlob(compressed.dataUrl);
    if (avatarBlob) {
      const ext = compressed.formatLabel === 'WEBP' ? 'webp' : 'jpg';
      const safeUserKey = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
      const storageUrl = await uploadMediaToSupabaseStorage(
        avatarBlob,
        'avatars',
        `avatar_${safeUserKey}.${ext}`,
        avatarBlob.type
      );
      if (storageUrl) {
        return {
          ok: true,
          avatarUrl: storageUrl,
          sizeBytes: avatarBlob.size,
          width: usedDim,
          height: usedDim,
          formatLabel: compressed.formatLabel,
          savedOnServer: true,
        };
      }
    }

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
            savedOnServer = true;
            // Always prefer self-contained inline data URL when compact so it never 404s across restarts/instances
            serverAvatarUrl = isCompactInline ? compressed.dataUrl : data.avatarUrl;
            return {
              ok: true,
              avatarUrl: serverAvatarUrl,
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
          if (res.status >= 400 && res.status < 500 && res.status !== 408) {
            break;
          }
        }
      } catch (netErr) {
        lastServerError = netErr instanceof Error ? netErr.message : 'network';
      }
    }

    if (isCompactInline || compressed.dataUrl.length <= MAX_COMPRESSED_DATA_URL_CHARS) {
      return {
        ok: true,
        avatarUrl: compressed.dataUrl,
        sizeBytes: Math.round((compressed.dataUrl.length * 3) / 4),
        width: usedDim,
        height: usedDim,
        formatLabel: compressed.formatLabel,
        savedOnServer,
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
