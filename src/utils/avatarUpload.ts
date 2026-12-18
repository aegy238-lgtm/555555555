export interface CompressedAvatarResult {
  ok: boolean;
  avatarUrl?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  formatLabel?: string;
  error?: string;
}

const TARGET_AVATAR_DIM = 256;
const FALLBACK_AVATAR_DIM = 192;
const MAX_COMPRESSED_DATA_URL_CHARS = 95_000; // ~70 KB binary max, optimal for fast server storage & sync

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

  ctx.clearRect(0, 0, dim, dim);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);

  const attempts: Array<{ mime: string; quality: number; label: string }> = [
    { mime: 'image/webp', quality: 0.86, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.72, label: 'WEBP' },
    { mime: 'image/webp', quality: 0.56, label: 'WEBP' },
    { mime: 'image/jpeg', quality: 0.82, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.66, label: 'JPG' },
    { mime: 'image/jpeg', quality: 0.5, label: 'JPG' },
  ];

  for (const attempt of attempts) {
    const encoded = canvas.toDataURL(attempt.mime, attempt.quality);
    if (encoded && encoded.startsWith('data:image/') && encoded.length <= MAX_COMPRESSED_DATA_URL_CHARS) {
      return { dataUrl: encoded, formatLabel: attempt.label };
    }
  }
  return null;
}

/**
 * Center-crops and compresses any user avatar image to a server-friendly WebP/JPEG (~15-70 KB),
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
    const rawDataUrl = await readFileAsDataUrl(file);
    if (!rawDataUrl) {
      return { ok: false, error: 'تعذر قراءة الصورة المختارة.' };
    }

    const img = await loadImageElement(rawDataUrl);

    let usedDim = TARGET_AVATAR_DIM;
    let compressed = encodeSquareAvatarCanvas(img, TARGET_AVATAR_DIM);
    if (!compressed) {
      usedDim = FALLBACK_AVATAR_DIM;
      compressed = encodeSquareAvatarCanvas(img, FALLBACK_AVATAR_DIM);
    }

    if (!compressed) {
      return {
        ok: false,
        error: 'حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أخرى.',
      };
    }

    const res = await fetch('/api/user/avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        imageDataUrl: compressed.dataUrl,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error: errData.error || 'تعذر حفظ الصورة المضغوطة على السيرفر.',
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      avatarUrl?: string;
      sizeBytes?: number;
    };

    if (!data.ok || !data.avatarUrl) {
      return { ok: false, error: 'لم يرجع السيرفر رابط الصورة المحفوظة.' };
    }

    return {
      ok: true,
      avatarUrl: data.avatarUrl,
      sizeBytes: data.sizeBytes ?? Math.round((compressed.dataUrl.length * 3) / 4),
      width: usedDim,
      height: usedDim,
      formatLabel: compressed.formatLabel,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر ضغط ورفع الصورة الشخصية.',
    };
  }
}
