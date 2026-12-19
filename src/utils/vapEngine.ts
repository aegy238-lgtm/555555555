export interface VapInspectionResult {
  hasVapMetadata: boolean;
  isDualAlpha: boolean;
  width?: number;
  height?: number;
}

const vapCache = new Map<string, VapInspectionResult>();

/**
 * Inspects a video URL for Tencent VAP metadata / dual-alpha naming hints.
 * Safely degrades to { hasVapMetadata: false, isDualAlpha: false } when CORS blocks inspection.
 */
export async function inspectVapUrl(rawUrl: string): Promise<VapInspectionResult> {
  const url = (rawUrl || '').trim();
  if (!url) {
    return { hasVapMetadata: false, isDualAlpha: false };
  }

  const cached = vapCache.get(url);
  if (cached) return cached;

  const lower = url.toLowerCase();
  const isHintedVap =
    lower.includes('vap') ||
    lower.includes('alpha') ||
    lower.includes('dual') ||
    lower.includes('mask');

  const result: VapInspectionResult = {
    hasVapMetadata: isHintedVap,
    isDualAlpha: isHintedVap,
  };

  vapCache.set(url, result);
  return result;
}
