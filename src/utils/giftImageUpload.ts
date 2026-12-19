import { dataUrlToBlob, uploadMediaToSupabaseStorage } from './supabase';

export interface ProcessedGiftImageResult {
  ok: boolean;
  dataUrl?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  formatLabel?: string;
  error?: string;
}

const MAX_DATA_URL_CHARS = 165_000;
const MAX_RAW_ANIMATED_BYTES = 115_000;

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

async function isAnimatedPngBuffer(file: File): Promise<boolean> {
  if (file.type !== 'image/png' && !file.name.toLowerCase().endsWith('.apng')) return false;
  try {
    const buf = await file.slice(0, 4096).arrayBuffer();
    const bytes = new Uint8Array(buf);
    // Look for PNG 'acTL' chunk signature (0x61 0x63 0x54 0x4c)
    for (let i = 8; i < bytes.length - 4; i++) {
      if (
        bytes[i] === 0x61 &&
        bytes[i + 1] === 0x63 &&
        bytes[i + 2] === 0x54 &&
        bytes[i + 3] === 0x4c
      ) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Prepares any user-selected image file (PNG, JPG, WebP, GIF, APNG, SVG) for instant
 * delivery across Voice Rooms, WebSocket, Express, and Supabase.
 * - Preserves transparency and animation (for GIF / APNG <= 115 KB).
 * - Automatically compresses and scales static photos/icons to crisp 256px WebP/PNG.
 */
export async function processGiftImageFile(
  file: File,
  options?: { maxDim?: number; maxDataUrlChars?: number }
): Promise<ProcessedGiftImageResult> {
  if (!file) {
    return { ok: false, error: 'لم يتم اختيار ملف صورة.' };
  }

  const maxDataChars = Math.max(12_000, Math.min(MAX_DATA_URL_CHARS, options?.maxDataUrlChars ?? MAX_DATA_URL_CHARS));
  const maxRawBytes = Math.min(MAX_RAW_ANIMATED_BYTES, Math.round(maxDataChars * 0.72));

  const lowerName = file.name.toLowerCase();
  const isSvgaFile =
    lowerName.endsWith('.svga') ||
    file.type.includes('svga');
  if (isSvgaFile) {
    if (file.size <= maxRawBytes) {
      const rawUrl = await readFileAsDataUrl(file);
      if (rawUrl && rawUrl.length <= maxDataChars) {
        const commaIdx = rawUrl.indexOf(',');
        const normalizedSvgaUrl =
          commaIdx > 0
            ? `data:application/x-svga;base64,${rawUrl.slice(commaIdx + 1)}`
            : rawUrl;
        return {
          ok: true,
          dataUrl: normalizedSvgaUrl,
          sizeBytes: file.size,
          formatLabel: 'SVGA',
        };
      }
    }
    return {
      ok: false,
      error:
        'حجم ملف SVGA كبير للرفع المباشر كبيانات مدمجة (الحد 115KB). الصق رابط ملف الـ SVGA المباشر في خانة الرابط وسيتم تشغيله فوراً.',
    };
  }

  const isImageMime =
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|apng|svg|avif|bmp)$/i.test(lowerName);
  if (!isImageMime) {
    return {
      ok: false,
      error: 'يرجى اختيار ملف صورة أو SVGA صالح (PNG / JPG / WebP / GIF / APNG / SVGA).',
    };
  }

  try {
    const isGif = file.type === 'image/gif' || lowerName.endsWith('.gif');
    const isSvg = file.type === 'image/svg+xml' || lowerName.endsWith('.svg');
    const isApng = await isAnimatedPngBuffer(file);

    // Keep animated GIF / APNG / SVG intact when compact enough for instant real-time sync
    if (isGif || isApng || isSvg) {
      if (file.size <= maxRawBytes) {
        const rawUrl = await readFileAsDataUrl(file);
        if (rawUrl && rawUrl.length <= maxDataChars) {
          return {
            ok: true,
            dataUrl: rawUrl,
            sizeBytes: file.size,
            formatLabel: isApng ? 'APNG' : isGif ? 'GIF' : 'SVG',
          };
        }
      }
      if (isGif || isApng) {
        return {
          ok: false,
          error:
            'حجم الصورة المتحركة كبير نسبياً للرفع المباشر (الحد 115KB). يمكنك تقليل حجمها أو لصق رابطها المباشر في حقل الرابط.',
        };
      }
    }

    const rawDataUrl = await readFileAsDataUrl(file);
    if (!rawDataUrl) {
      return { ok: false, error: 'تعذر قراءة الصورة المختارة.' };
    }

    const maxDim = Math.max(96, Math.min(960, options?.maxDim ?? 256));

    // If static PNG/WebP/JPG is already compact, keep it crisp without re-encoding
    if (file.size <= Math.min(55_000, maxRawBytes) && rawDataUrl.length <= maxDataChars) {
      const img = await loadImageElement(rawDataUrl);
      if (img.width <= maxDim + 64 && img.height <= maxDim + 64) {
        return {
          ok: true,
          dataUrl: rawDataUrl,
          sizeBytes: file.size,
          width: img.width,
          height: img.height,
          formatLabel: file.type.replace('image/', '').toUpperCase() || 'IMG',
        };
      }
    }

    // Optimize static images using HTML5 Canvas (preserves alpha transparency)
    const img = await loadImageElement(rawDataUrl);
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
    const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: 'تعذر معالجة الصورة في هذا المتصفح.' };
    }
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer transparent WebP for ultra-fast room delivery; fallback to PNG/JPEG
    const attempts: Array<{ mime: string; quality?: number; label: string }> = [
      { mime: 'image/webp', quality: 0.86, label: 'WEBP' },
      { mime: 'image/webp', quality: 0.68, label: 'WEBP' },
      { mime: 'image/webp', quality: 0.5, label: 'WEBP' },
      { mime: 'image/png', label: 'PNG' },
      { mime: 'image/jpeg', quality: 0.78, label: 'JPG' },
    ];

    for (const attempt of attempts) {
      const encoded =
        typeof attempt.quality === 'number'
          ? canvas.toDataURL(attempt.mime, attempt.quality)
          : canvas.toDataURL(attempt.mime);
      if (encoded && encoded.startsWith('data:image/') && encoded.length <= maxDataChars) {
        return {
          ok: true,
          dataUrl: encoded,
          sizeBytes: Math.round((encoded.length * 3) / 4),
          width: targetW,
          height: targetH,
          formatLabel: attempt.label,
        };
      }
    }

    return {
      ok: false,
      error: 'حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أصغر أو لصق رابط مباشر.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر معالجة ملف الصورة.',
    };
  }
}

export async function uploadAdminMediaFile(
  file: File,
  options?: {
    maxDim?: number;
    maxDataUrlChars?: number;
    folder?: 'gifts' | 'store' | 'emotes' | 'banners' | 'backgrounds' | 'moments' | 'media';
    authHeaders?: Record<string, string> | null;
  }
): Promise<ProcessedGiftImageResult> {
  if (!file) {
    return { ok: false, error: 'لم يتم اختيار ملف.' };
  }

  const lowerName = file.name.toLowerCase();
  const isVideo =
    file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(lowerName);
  const isAudio =
    file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(lowerName);
  const isSvga = lowerName.endsWith('.svga') || file.type.includes('svga');
  const folder = options?.folder || 'media';

  // Primary: upload raw videos, audio, SVGA, or large images directly to Supabase Storage (app-media)
  if (file.size <= 15 * 1024 * 1024) {
    const contentType =
      file.type || (isSvga ? 'application/x-svga' : isVideo ? 'video/mp4' : 'application/octet-stream');
    const storageUrl = await uploadMediaToSupabaseStorage(
      file,
      folder,
      file.name || 'upload.bin',
      contentType
    );
    if (storageUrl) {
      const extLabel = isSvga
        ? 'SVGA'
        : isVideo
          ? 'VIDEO'
          : isAudio
            ? 'AUDIO'
            : (file.type.split('/')[1] || 'MEDIA').toUpperCase();
      return {
        ok: true,
        dataUrl: storageUrl,
        sizeBytes: file.size,
        formatLabel: extLabel,
      };
    }
  }

  // Fallback for video/audio files when Supabase Storage is unavailable
  if (isVideo || isAudio) {
    const maxBytes = 2 * 1024 * 1024;
    if (file.size <= maxBytes) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl) {
          return {
            ok: true,
            dataUrl,
            sizeBytes: file.size,
            formatLabel: isVideo ? 'VIDEO' : 'AUDIO',
          };
        }
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'تعذر قراءة ملف الوسائط.',
        };
      }
    }
    return {
      ok: false,
      error: 'حجم ملف الفيديو/الصوت كبير للرفع المدمج. فعّل Supabase Storage أو الصق الرابط المباشر للملف.',
    };
  }

  const processed = await processGiftImageFile(file, {
    maxDim: options?.maxDim ?? 512,
    maxDataUrlChars: options?.maxDataUrlChars ?? MAX_DATA_URL_CHARS,
  });

  if (processed.ok && processed.dataUrl?.startsWith('data:')) {
    const blob = dataUrlToBlob(processed.dataUrl);
    if (blob) {
      const uploadedUrl = await uploadMediaToSupabaseStorage(
        blob,
        folder,
        file.name || 'image.webp',
        blob.type
      );
      if (uploadedUrl) {
        return { ...processed, dataUrl: uploadedUrl };
      }
    }
  }

  return processed;
}

