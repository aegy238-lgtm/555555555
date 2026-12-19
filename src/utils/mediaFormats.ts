export type MediaKind = 'video' | 'animated_image' | 'image' | 'svga' | 'audio' | 'unknown';

export function normalizeMediaUrl(url?: string | null): string {
  if (typeof url !== 'string') return '';
  return url.trim();
}

export function detectMediaKind(rawUrl?: string | null): MediaKind {
  const url = normalizeMediaUrl(rawUrl);
  if (!url) return 'unknown';

  const lower = url.toLowerCase();

  if (lower.startsWith('data:')) {
    if (lower.startsWith('data:video/')) return 'video';
    if (
      lower.startsWith('data:image/gif') ||
      lower.startsWith('data:image/apng') ||
      lower.startsWith('data:image/webp')
    ) {
      return 'animated_image';
    }
    if (lower.startsWith('data:image/')) return 'image';
    if (lower.startsWith('data:application/x-svga') || lower.includes('svga')) return 'svga';
    if (lower.startsWith('data:audio/')) return 'audio';
    return 'unknown';
  }

  let pathname = lower;
  let search = '';
  try {
    const parsed = new URL(url, 'https://example.com');
    pathname = parsed.pathname.toLowerCase();
    search = parsed.search.toLowerCase();
  } catch {
    const qIdx = lower.indexOf('?');
    if (qIdx >= 0) {
      pathname = lower.slice(0, qIdx);
      search = lower.slice(qIdx);
    }
  }

  const formatHintMatch = search.match(/[?&](?:format|ext|type|fm)=([a-z0-9]+)/i);
  const formatHint = formatHintMatch ? formatHintMatch[1].toLowerCase() : '';

  if (
    pathname.endsWith('.svga') ||
    formatHint === 'svga' ||
    lower.includes('.svga?')
  ) {
    return 'svga';
  }

  if (
    /\.(mp4|webm|mov|m4v|ogv)$/.test(pathname) ||
    ['mp4', 'webm', 'mov', 'm4v', 'ogv'].includes(formatHint)
  ) {
    return 'video';
  }

  if (
    /\.(gif|apng|webp)$/.test(pathname) ||
    ['gif', 'apng', 'webp'].includes(formatHint)
  ) {
    return 'animated_image';
  }

  if (
    /\.(png|jpe?g|svg|bmp|avif|ico)$/.test(pathname) ||
    ['png', 'jpg', 'jpeg', 'svg', 'bmp', 'avif'].includes(formatHint)
  ) {
    return 'image';
  }

  if (
    /\.(mp3|wav|ogg|m4a|aac|flac)$/.test(pathname) ||
    ['mp3', 'wav', 'ogg', 'm4a', 'aac'].includes(formatHint)
  ) {
    return 'audio';
  }

  return 'unknown';
}

export function getMediaFormatLabel(rawUrl?: string | null): string {
  const url = normalizeMediaUrl(rawUrl);
  if (!url) return 'MEDIA';
  const lower = url.toLowerCase();

  if (lower.startsWith('data:')) {
    const mimeMatch = lower.match(/^data:([^;,]+)/);
    const mime = mimeMatch ? mimeMatch[1] : '';
    if (mime.includes('svga')) return 'SVGA';
    if (mime.includes('apng')) return 'APNG';
    if (mime.includes('svg')) return 'SVG';
    if (mime.includes('jpeg')) return 'JPG';
    const part = mime.split('/')[1];
    return part ? part.toUpperCase() : 'MEDIA';
  }

  let pathname = lower;
  let search = '';
  try {
    const parsed = new URL(url, 'https://example.com');
    pathname = parsed.pathname.toLowerCase();
    search = parsed.search.toLowerCase();
  } catch {
    const qIdx = lower.indexOf('?');
    if (qIdx >= 0) {
      pathname = lower.slice(0, qIdx);
      search = lower.slice(qIdx);
    }
  }

  const extMatch = pathname.match(/\.([a-z0-9]{2,5})$/i);
  if (extMatch) {
    const ext = extMatch[1].toUpperCase();
    return ext === 'JPEG' ? 'JPG' : ext;
  }

  const formatHint = search.match(/[?&](?:format|ext|type|fm)=([a-z0-9]+)/i);
  if (formatHint) {
    const ext = formatHint[1].toUpperCase();
    return ext === 'JPEG' ? 'JPG' : ext;
  }

  return 'MEDIA';
}

export function clampEffectDurationSec(
  value: number | string | undefined | null,
  fallbackSec = 5
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return Math.max(1, Math.min(120, Math.round(fallbackSec)));
  }
  return Math.max(1, Math.min(120, num));
}

export interface ResolvedEntranceStageMedia {
  primaryUrl: string;
  fallbackUrl?: string;
  previewThumbUrl?: string;
  kind: MediaKind;
  isVideoEntrance: boolean;
  preferVideo: boolean;
  durationMs: number;
  hasExplicitDuration: boolean;
}

export function resolveEntranceStageMedia(input?: {
  videoUrl?: string | null;
  previewUrl?: string | null;
  effectDurationSec?: number | null;
  fallbackDurationSec?: number;
} | null): ResolvedEntranceStageMedia {
  const rawVideo = normalizeMediaUrl(input?.videoUrl);
  const rawPreview = normalizeMediaUrl(input?.previewUrl);
  const primaryUrl = rawVideo || rawPreview;
  const fallbackUrl = rawVideo && rawPreview && rawVideo !== rawPreview ? rawPreview : undefined;
  const previewThumbUrl = rawPreview || (detectMediaKind(rawVideo) !== 'video' ? rawVideo : undefined);
  const kind = detectMediaKind(primaryUrl);
  const isVideoEntrance = kind === 'video';
  const hasExplicitDuration =
    typeof input?.effectDurationSec === 'number' &&
    Number.isFinite(input.effectDurationSec) &&
    input.effectDurationSec > 0;
  const durationSec = hasExplicitDuration
    ? clampEffectDurationSec(input?.effectDurationSec, input?.fallbackDurationSec ?? 6)
    : clampEffectDurationSec(input?.fallbackDurationSec ?? 6, 6);

  return {
    primaryUrl,
    fallbackUrl,
    previewThumbUrl,
    kind,
    isVideoEntrance,
    preferVideo: isVideoEntrance,
    durationMs: Math.round(durationSec * 1000),
    hasExplicitDuration,
  };
}

export interface ResolvedGiftStageMedia {
  mediaUrl: string;
  fallbackUrl?: string;
  kind: MediaKind;
  preferVideo: boolean;
  durationMs: number;
  hasExplicitDuration: boolean;
}

export function resolveGiftStageMedia(input: {
  videoUrl?: string | null;
  imageUrl?: string | null;
  effectDurationSec?: number | null;
  fallbackDurationSec?: number;
}): ResolvedGiftStageMedia {
  const rawVideo = normalizeMediaUrl(input.videoUrl);
  const rawImage = normalizeMediaUrl(input.imageUrl);
  const mediaUrl = rawVideo || rawImage;
  const fallbackUrl = rawVideo && rawImage && rawVideo !== rawImage ? rawImage : undefined;
  const kind = detectMediaKind(mediaUrl);
  const preferVideo = kind === 'video';
  const hasExplicitDuration =
    typeof input.effectDurationSec === 'number' &&
    Number.isFinite(input.effectDurationSec) &&
    input.effectDurationSec > 0;
  const durationSec = hasExplicitDuration
    ? clampEffectDurationSec(input.effectDurationSec, input.fallbackDurationSec ?? 5)
    : clampEffectDurationSec(input.fallbackDurationSec ?? 5, 5);

  return {
    mediaUrl,
    fallbackUrl,
    kind,
    preferVideo,
    durationMs: Math.round(durationSec * 1000),
    hasExplicitDuration,
  };
}
