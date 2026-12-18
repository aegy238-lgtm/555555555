export interface CompressedMomentImageResult {
  ok: boolean;
  imageUrl?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  error?: string;
}

const MAX_DIM_PRIMARY = 960;
const MAX_DIM_FALLBACK = 720;
const MAX_DATA_URL_CHARS = 320_000; // <= ~240 KB binary max for fast delivery to all users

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

function encodeResizedCanvas(
  img: HTMLImageElement,
  maxDim: number
): { dataUrl: string; width: number; height: number } | null {
  const srcW = img.naturalWidth || img.width || maxDim;
  const srcH = img.naturalHeight || img.height || maxDim;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  const attempts = [
    { mime: 'image/webp', quality: 0.84 },
    { mime: 'image/webp', quality: 0.72 },
    { mime: 'image/webp', quality: 0.58 },
    { mime: 'image/jpeg', quality: 0.82 },
    { mime: 'image/jpeg', quality: 0.68 },
    { mime: 'image/jpeg', quality: 0.52 },
  ];

  for (const attempt of attempts) {
    const encoded = canvas.toDataURL(attempt.mime, attempt.quality);
    if (encoded && encoded.startsWith('data:image/') && encoded.length <= MAX_DATA_URL_CHARS) {
      return { dataUrl: encoded, width: outW, height: outH };
    }
  }
  return null;
}

/**
 * Downscales & compresses Moment photos (max 960px, <= ~240KB), uploads to /api/moments/image
 * on Express disk so all connected users load the fast lightweight URL cleanly.
 */
export async function compressAndUploadMomentImage(
  file: File,
  authorId: string
): Promise<CompressedMomentImageResult> {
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
    let encoded = encodeResizedCanvas(img, MAX_DIM_PRIMARY);
    if (!encoded) {
      encoded = encodeResizedCanvas(img, MAX_DIM_FALLBACK);
    }
    if (!encoded) {
      return {
        ok: false,
        error: 'حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أخرى.',
      };
    }

    const res = await fetch('/api/moments/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorId,
        imageDataUrl: encoded.dataUrl,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as { ok?: boolean; imageUrl?: string; sizeBytes?: number };
      if (data.ok && data.imageUrl) {
        return {
          ok: true,
          imageUrl: data.imageUrl,
          sizeBytes: data.sizeBytes ?? Math.round((encoded.dataUrl.length * 3) / 4),
          width: encoded.width,
          height: encoded.height,
        };
      }
    }

    // Compact compressed fallback if server route is unreachable
    return {
      ok: true,
      imageUrl: encoded.dataUrl,
      sizeBytes: Math.round((encoded.dataUrl.length * 3) / 4),
      width: encoded.width,
      height: encoded.height,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر ضغط ورفع صورة الملاحظة.',
    };
  }
}
