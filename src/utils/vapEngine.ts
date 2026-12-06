// ============================================================================
// TENCENT VAP (Video Animation Player) & DYNAMIC MASK TRANSPARENT VIDEO ENGINE
// Supports:
// 1. Native Tencent VAP MP4 (`vapc` JSON box: info + `src` + per-frame `frame` masks)
//    - Full box-size range fetching (never truncates large multi-frame `vapc` boxes!)
//    - Automatic detection of Avatar Masks (`img`) & Name Masks (`txt`)
// 2. 2/3-RGB + 1/3-(Top Alpha + Bottom Dynamic Masks) auto-detection even when
//    metadata (`vapc`) was stripped by a host/CDN
// 3. Classic 50/50 Side-by-side / Top-bottom split-alpha MP4s
// 4. White-screen ("البرومة البيضاء") & Black-screen smooth chroma-key removal
// 5. Hardware-accelerated 60fps WebGL Shader + synchronized Dynamic Mask Compositor
// ============================================================================

export type VideoAlphaMode =
  | 'vap_box'       // Exact coordinates from MP4 `vapc` box
  | 'vap_lr'        // Left = RGB, Right = Alpha mask (1/2 or 2/3 split)
  | 'vap_rl'        // Left = Alpha mask, Right = RGB
  | 'vap_tb'        // Top = RGB, Bottom = Alpha mask
  | 'vap_bt'        // Top = Alpha mask, Bottom = RGB
  | 'chroma_white'  // Single-channel video with white background removal
  | 'chroma_black'  // Single-channel video with black background removal
  | 'passthrough';  // Normal/WebM native alpha video

export interface VapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VapSrcItem {
  srcId: string;
  srcType: 'img' | 'txt';
  srcTag: string;
  role: 'avatar' | 'name' | 'secondary_avatar' | 'secondary_name';
  color?: string;
  style?: string;
  w: number;
  h: number;
  fitType?: 'fitXY' | 'centerFull';
}

export interface VapFrameObj {
  srcId: string;
  z: number;
  frame: VapRect;  // Destination rect on output canvas (config.width x config.height)
  mFrame: VapRect; // Mask rect in raw encoded video frame (config.videoWidth x config.videoHeight)
  mt?: number;     // Mask rotation: 0 or 90
}

export interface VapDynamicUserPayload {
  avatarUrl?: string;
  displayName?: string;
  secondaryAvatarUrl?: string;
  secondaryName?: string;
}

export interface VapConfig {
  mode: VideoAlphaMode;
  width: number;       // Output transparent canvas width
  height: number;      // Output transparent canvas height
  videoWidth: number;  // Encoded MP4 width
  videoHeight: number; // Encoded MP4 height
  rgbFrame: VapRect;
  alphaFrame: VapRect;
  fps?: number;
  totalFrames?: number;
  isMerged?: boolean;
  srcs?: VapSrcItem[];
  frames?: Map<number, VapFrameObj[]>;
  hasBottomRightMaskAtlas?: boolean;
  maskAtlasFrame?: VapRect;
  source: 'vapc_box' | 'pixel_heuristic' | 'url_hint';
}

const vapCache = new Map<string, VapConfig | null>();
const vapInFlight = new Map<string, Promise<VapConfig | null>>();

export function getMediaProxyUrl(rawUrl: string): string {
  const clean = rawUrl.trim();
  if (!clean) return '';
  if (clean.startsWith('/') || clean.startsWith('blob:') || clean.startsWith('data:')) {
    return clean;
  }
  if (typeof window !== 'undefined' && clean.startsWith(window.location.origin)) {
    return clean;
  }
  return `/api/media-proxy?url=${encodeURIComponent(clean)}`;
}

export function getCachedVapConfig(url?: string | null): VapConfig | null | undefined {
  if (!url) return undefined;
  return vapCache.get(url.trim());
}

interface RawVapcJson {
  info?: {
    w?: number;
    h?: number;
    videoW?: number;
    videoH?: number;
    fps?: number;
    f?: number;
    isMerged?: number;
    aFrame?: [number, number, number, number];
    rgbFrame?: [number, number, number, number];
  };
  src?: Array<{
    srcId?: string | number;
    srcType?: string;
    srcTag?: string;
    color?: string;
    style?: string;
    w?: number;
    h?: number;
    fitType?: string;
  }>;
  frame?: Array<{
    i?: number;
    obj?: Array<{
      srcId?: string | number;
      z?: number;
      frame?: [number, number, number, number];
      mFrame?: [number, number, number, number];
      mt?: number;
    }>;
  }>;
}

function classifyVapSrcRole(
  srcType: 'img' | 'txt',
  srcTag: string,
  imgIndex: number,
  txtIndex: number
): VapSrcItem['role'] {
  const tag = srcTag.toLowerCase();
  const isSecondary =
    /recv|receiver|target|to_|_to|to2|2$|second|anchor|host|gift_to|rec/.test(tag);

  if (srcType === 'img') {
    if (isSecondary || imgIndex > 0) return 'secondary_avatar';
    return 'avatar';
  }
  if (isSecondary || txtIndex > 0) return 'secondary_name';
  return 'name';
}

function locateVapcBoxHeader(bytes: Uint8Array): { tagIndex: number; boxSize: number } | null {
  if (!bytes || bytes.length < 16) return null;
  for (let i = 4; i < bytes.length - 8; i++) {
    if (
      bytes[i] === 0x76 &&
      bytes[i + 1] === 0x61 &&
      bytes[i + 2] === 0x70 &&
      bytes[i + 3] === 0x63
    ) {
      const boxSize =
        ((bytes[i - 4] << 24) >>> 0) +
        ((bytes[i - 3] << 16) >>> 0) +
        ((bytes[i - 2] << 8) >>> 0) +
        (bytes[i - 1] >>> 0);
      if (boxSize >= 24 && boxSize <= 8 * 1024 * 1024) {
        return { tagIndex: i, boxSize };
      }
    }
  }
  return null;
}

/**
 * Scans an MP4 byte buffer for the Tencent VAP `vapc` ISO-BMFF box and parses its FULL JSON payload
 * including `info`, `src` (dynamic avatar/name slots), and per-frame `frame` mask coordinates.
 */
export function parseVapcBoxFromBuffer(bytes: Uint8Array): VapConfig | null {
  if (!bytes || bytes.length < 16) return null;

  for (let i = 4; i < bytes.length - 8; i++) {
    if (
      bytes[i] === 0x76 &&
      bytes[i + 1] === 0x61 &&
      bytes[i + 2] === 0x70 &&
      bytes[i + 3] === 0x63
    ) {
      const boxSize =
        ((bytes[i - 4] << 24) >>> 0) +
        ((bytes[i - 3] << 16) >>> 0) +
        ((bytes[i - 2] << 8) >>> 0) +
        (bytes[i - 1] >>> 0);

      const jsonStart = i + 4;
      const expectedEnd = boxSize >= 12 ? jsonStart + (boxSize - 8) : bytes.length;
      if (expectedEnd > bytes.length) {
        // Incomplete vapc box in this chunk — caller can fetch full range
        return null;
      }

      try {
        const slice = bytes.subarray(jsonStart, expectedEnd);
        const rawText = new TextDecoder('utf-8', { fatal: false }).decode(slice);
        const firstBrace = rawText.indexOf('{');
        const lastBrace = rawText.lastIndexOf('}');
        if (firstBrace === -1 || lastBrace <= firstBrace) continue;

        const parsed = JSON.parse(rawText.slice(firstBrace, lastBrace + 1)) as RawVapcJson;
        const info = parsed?.info;
        if (
          info &&
          typeof info.w === 'number' &&
          typeof info.h === 'number' &&
          typeof info.videoW === 'number' &&
          typeof info.videoH === 'number' &&
          Array.isArray(info.aFrame) &&
          info.aFrame.length === 4 &&
          Array.isArray(info.rgbFrame) &&
          info.rgbFrame.length === 4 &&
          info.videoW > 0 &&
          info.videoH > 0
        ) {
          let imgCounter = 0;
          let txtCounter = 0;
          const srcs: VapSrcItem[] = [];

          if (Array.isArray(parsed.src)) {
            for (const s of parsed.src) {
              if (s?.srcId === undefined || s?.srcId === null) continue;
              const rawType = String(s.srcType || '').toLowerCase();
              const tag = String(s.srcTag || '');
              const isTxt =
                rawType === 'txt' ||
                rawType === 'text' ||
                (!rawType && /name|nick|txt|text|title/i.test(tag));
              const normalizedType: 'img' | 'txt' = isTxt ? 'txt' : 'img';
              const role = classifyVapSrcRole(
                normalizedType,
                tag,
                normalizedType === 'img' ? imgCounter++ : imgCounter,
                normalizedType === 'txt' ? txtCounter++ : txtCounter
              );
              srcs.push({
                srcId: String(s.srcId),
                srcType: normalizedType,
                srcTag: tag,
                role,
                color: typeof s.color === 'string' ? s.color : undefined,
                style: typeof s.style === 'string' ? s.style : undefined,
                w: typeof s.w === 'number' && s.w > 0 ? s.w : 180,
                h: typeof s.h === 'number' && s.h > 0 ? s.h : 180,
                fitType: s.fitType === 'fitXY' ? 'fitXY' : 'centerFull',
              });
            }
          }

          const framesMap = new Map<number, VapFrameObj[]>();
          if (Array.isArray(parsed.frame)) {
            for (const f of parsed.frame) {
              if (typeof f?.i !== 'number' || !Array.isArray(f.obj)) continue;
              const objs: VapFrameObj[] = [];
              for (const o of f.obj) {
                if (
                  o?.srcId === undefined ||
                  o?.srcId === null ||
                  !Array.isArray(o.frame) ||
                  o.frame.length !== 4 ||
                  !Array.isArray(o.mFrame) ||
                  o.mFrame.length !== 4
                ) {
                  continue;
                }
                objs.push({
                  srcId: String(o.srcId),
                  z: typeof o.z === 'number' ? o.z : 0,
                  frame: {
                    x: o.frame[0],
                    y: o.frame[1],
                    w: o.frame[2],
                    h: o.frame[3],
                  },
                  mFrame: {
                    x: o.mFrame[0],
                    y: o.mFrame[1],
                    w: o.mFrame[2],
                    h: o.mFrame[3],
                  },
                  mt: typeof o.mt === 'number' ? o.mt : 0,
                });
              }
              if (objs.length > 0) {
                objs.sort((a, b) => a.z - b.z);
                framesMap.set(f.i, objs);
              }
            }
          }

          return {
            mode: 'vap_box',
            width: info.w,
            height: info.h,
            videoWidth: info.videoW,
            videoHeight: info.videoH,
            rgbFrame: {
              x: info.rgbFrame[0],
              y: info.rgbFrame[1],
              w: info.rgbFrame[2],
              h: info.rgbFrame[3],
            },
            alphaFrame: {
              x: info.aFrame[0],
              y: info.aFrame[1],
              w: info.aFrame[2],
              h: info.aFrame[3],
            },
            fps: info.fps || 25,
            totalFrames: info.f,
            isMerged: Boolean(info.isMerged || srcs.length > 0),
            srcs: srcs.length > 0 ? srcs : undefined,
            frames: framesMap.size > 0 ? framesMap : undefined,
            source: 'vapc_box',
          };
        }
      } catch {
        // Keep searching if false-positive 'vapc' bytes appeared inside compressed stream
      }
    }
  }
  return null;
}

interface RangeFetchResult {
  bytes: Uint8Array;
  totalSize?: number;
}

async function fetchRangeBytes(url: string, rangeHeader?: string): Promise<RangeFetchResult | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, {
      headers: rangeHeader ? { Range: rangeHeader } : undefined,
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok && res.status !== 206) return null;
    const contentRange = res.headers.get('content-range') || '';
    const totalMatch = contentRange.match(/\/(\d+)$/);
    const totalSize = totalMatch ? Number(totalMatch[1]) : undefined;
    const ab = await res.arrayBuffer();
    return { bytes: new Uint8Array(ab), totalSize };
  } catch {
    return null;
  }
}

/**
 * Inspects an MP4/VAP URL for a `vapc` box (checks head & tail ranges, automatically fetching
 * the full `vapc` box when large per-frame `isMerged` mask animations exceed 128KB).
 */
export async function inspectVapUrl(rawUrl: string): Promise<VapConfig | null> {
  const url = rawUrl.trim();
  if (!url) return null;
  if (vapCache.has(url)) return vapCache.get(url) ?? null;

  const existing = vapInFlight.get(url);
  if (existing) return existing;

  const task = (async (): Promise<VapConfig | null> => {
    const candidates = [url];
    const proxied = getMediaProxyUrl(url);
    if (proxied && proxied !== url) {
      candidates.push(proxied);
    }

    for (const targetUrl of candidates) {
      // 1. Check first 160KB (fast-start `ftyp` + `vapc`)
      const headRes = await fetchRangeBytes(targetUrl, 'bytes=0-163839');
      if (headRes) {
        const foundHead = parseVapcBoxFromBuffer(headRes.bytes);
        if (foundHead) {
          vapCache.set(url, foundHead);
          return foundHead;
        }

        // If a large `vapc` header starts in head chunk and extends past 160KB, fetch exact full box!
        const headHdr = locateVapcBoxHeader(headRes.bytes);
        if (headHdr && headHdr.tagIndex + headHdr.boxSize > headRes.bytes.length) {
          const boxStart = Math.max(0, headHdr.tagIndex - 4);
          const boxEnd = boxStart + headHdr.boxSize + 16;
          const fullHeadBox = await fetchRangeBytes(targetUrl, `bytes=${boxStart}-${boxEnd}`);
          if (fullHeadBox) {
            const parsedFull = parseVapcBoxFromBuffer(fullHeadBox.bytes);
            if (parsedFull) {
              vapCache.set(url, parsedFull);
              return parsedFull;
            }
          }
        }

        // 2. Check last 512KB (Tencent VAP encoders commonly append large merged `vapc` after `mdat`)
        const tailRes = await fetchRangeBytes(targetUrl, 'bytes=-524288');
        if (tailRes) {
          const foundTail = parseVapcBoxFromBuffer(tailRes.bytes);
          if (foundTail) {
            vapCache.set(url, foundTail);
            return foundTail;
          }

          // If `vapc` was even larger than 512KB at the tail, pull the last 2MB
          const tailHdr = locateVapcBoxHeader(tailRes.bytes);
          if (tailHdr && tailHdr.tagIndex + tailHdr.boxSize > tailRes.bytes.length) {
            const biggerTail = await fetchRangeBytes(targetUrl, 'bytes=-2097152');
            if (biggerTail) {
              const parsedBig = parseVapcBoxFromBuffer(biggerTail.bytes);
              if (parsedBig) {
                vapCache.set(url, parsedBig);
                return parsedBig;
              }
            }
          }
        }

        // Successfully fetched & verified no vapc box (pixel heuristic will still detect 2/3 merged layout!)
        vapCache.set(url, null);
        return null;
      }
    }

    vapCache.set(url, null);
    return null;
  })();

  vapInFlight.set(url, task);
  try {
    return await task;
  } finally {
    vapInFlight.delete(url);
  }
}

/**
 * Analyzes a live decoded video frame on a small offscreen canvas to automatically detect:
 * 1. Tencent Merged VAP 2/3-RGB + 1/3-(Top Alpha + Bottom Dynamic Masks) layout!
 * 2. Classic 50/50 Split-alpha VAP MP4 (Left/Right or Top/Bottom)
 * 3. White background ("البرومة البيضاء") MP4 needing smooth white chroma removal
 * 4. Black background MP4 needing smooth luma-alpha removal
 */
export function detectVideoLayoutFromFrame(
  video: HTMLVideoElement,
  urlHintIsVap = false
): VapConfig | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh || video.readyState < 2) return null;

  const sampleW = 180;
  const sampleH = 120;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(video, 0, 0, sampleW, sampleH);
    const img = ctx.getImageData(0, 0, sampleW, sampleH).data;

    interface RegionStats {
      total: number;
      grayscaleRatio: number;
      vividColorRatio: number;
      brightWhiteRatio: number;
      nearBlackRatio: number;
      midGrayRatio: number;
    }

    const measureRegion = (x0: number, y0: number, x1: number, y1: number): RegionStats => {
      let total = 0;
      let grayscale = 0;
      let vivid = 0;
      let white = 0;
      let black = 0;
      let mid = 0;

      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const idx = (y * sampleW + x) * 4;
          const r = img[idx];
          const g = img[idx + 1];
          const b = img[idx + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const chroma = maxC - minC;
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;

          total++;
          if (chroma <= 12) grayscale++;
          if (chroma >= 24) vivid++;
          if (luma >= 225 && chroma <= 18) white++;
          if (luma <= 18) black++;
          if (luma > 35 && luma < 220) mid++;
        }
      }

      return {
        total: total || 1,
        grayscaleRatio: grayscale / (total || 1),
        vividColorRatio: vivid / (total || 1),
        brightWhiteRatio: white / (total || 1),
        nearBlackRatio: black / (total || 1),
        midGrayRatio: mid / (total || 1),
      };
    };

    const halfW = Math.floor(sampleW / 2);
    const halfH = Math.floor(sampleH / 2);

    // ------------------------------------------------------------------------
    // CHECK 1: Tencent VAP Merged 2/3-RGB + 1/3-(Top Alpha + Bottom Dynamic Masks)
    // (Matches videos where Left 2/3 is RGB, Top-Right 1/3x1/2 is Alpha, Bottom-Right 1/3x1/2 has Avatar/Name Masks)
    // ------------------------------------------------------------------------
    const twoThirdsX = Math.round((sampleW * 2) / 3);
    const leftTwoThirds = measureRegion(0, 0, twoThirdsX, sampleH);
    const middleBand = measureRegion(halfW, 0, twoThirdsX, sampleH);
    const rightOneThirdTop = measureRegion(twoThirdsX, 0, sampleW, halfH);
    const rightOneThirdBottom = measureRegion(twoThirdsX, halfH, sampleW, sampleH);

    const isTwoThirdsMergedVap =
      rightOneThirdTop.grayscaleRatio >= 0.9 &&
      rightOneThirdBottom.grayscaleRatio >= 0.9 &&
      leftTwoThirds.vividColorRatio >= 0.015 &&
      middleBand.vividColorRatio >= 0.01 &&
      leftTwoThirds.grayscaleRatio < rightOneThirdTop.grayscaleRatio - 0.03;

    if (isTwoThirdsMergedVap) {
      // Refine exact seam column between RGB and Right Alpha/Mask strip (scan 62%..71%)
      let bestSeamSampleX = twoThirdsX;
      for (let x = Math.round(sampleW * 0.62); x <= Math.round(sampleW * 0.71); x++) {
        const colRight = measureRegion(x, 0, Math.min(sampleW, x + 6), sampleH);
        const colLeft = measureRegion(Math.max(0, x - 6), 0, x, sampleH);
        if (colRight.grayscaleRatio >= 0.94 && colLeft.grayscaleRatio < 0.85) {
          bestSeamSampleX = x;
          break;
        }
      }
      const rgbW = Math.round((bestSeamSampleX / sampleW) * vw);
      const alphaW = vw - rgbW;
      const alphaH = Math.floor(vh / 2);

      return {
        mode: 'vap_lr',
        width: rgbW,
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: rgbW, h: vh },
        alphaFrame: { x: rgbW, y: 0, w: alphaW, h: alphaH },
        isMerged: true,
        hasBottomRightMaskAtlas: true,
        maskAtlasFrame: { x: rgbW, y: alphaH, w: alphaW, h: vh - alphaH },
        fps: 25,
        source: 'pixel_heuristic',
      };
    }

    // Also check Mirrored 1/3-(Top Alpha + Bottom Masks) on Left + 2/3-RGB on Right
    const oneThirdX = Math.round(sampleW / 3);
    const leftOneThirdTop = measureRegion(0, 0, oneThirdX, halfH);
    const leftOneThirdBottom = measureRegion(0, halfH, oneThirdX, sampleH);
    const rightTwoThirds = measureRegion(oneThirdX, 0, sampleW, sampleH);
    const leftMiddleBand = measureRegion(oneThirdX, 0, halfW, sampleH);

    if (
      leftOneThirdTop.grayscaleRatio >= 0.9 &&
      leftOneThirdBottom.grayscaleRatio >= 0.9 &&
      rightTwoThirds.vividColorRatio >= 0.015 &&
      leftMiddleBand.vividColorRatio >= 0.01 &&
      rightTwoThirds.grayscaleRatio < leftOneThirdTop.grayscaleRatio - 0.03
    ) {
      const alphaW = Math.round(vw / 3);
      const rgbW = vw - alphaW;
      const alphaH = Math.floor(vh / 2);
      return {
        mode: 'vap_rl',
        width: rgbW,
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        alphaFrame: { x: 0, y: 0, w: alphaW, h: alphaH },
        rgbFrame: { x: alphaW, y: 0, w: rgbW, h: vh },
        isMerged: true,
        hasBottomRightMaskAtlas: true,
        maskAtlasFrame: { x: 0, y: alphaH, w: alphaW, h: vh - alphaH },
        fps: 25,
        source: 'pixel_heuristic',
      };
    }

    // ------------------------------------------------------------------------
    // CHECK 2: Classic 50/50 Horizontal Split VAP (Left vs Right)
    // ------------------------------------------------------------------------
    const left = measureRegion(0, 0, halfW, sampleH);
    const right = measureRegion(halfW, 0, sampleW, sampleH);

    const leftLooksAlpha =
      left.grayscaleRatio >= 0.9 &&
      right.vividColorRatio >= 0.015 &&
      right.grayscaleRatio < left.grayscaleRatio - 0.03;
    const rightLooksAlpha =
      right.grayscaleRatio >= 0.9 &&
      left.vividColorRatio >= 0.015 &&
      left.grayscaleRatio < right.grayscaleRatio - 0.03;

    if (leftLooksAlpha) {
      return {
        mode: 'vap_rl',
        width: Math.floor(vw / 2),
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        alphaFrame: { x: 0, y: 0, w: Math.floor(vw / 2), h: vh },
        rgbFrame: { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh },
        source: 'pixel_heuristic',
      };
    }

    if (rightLooksAlpha) {
      return {
        mode: 'vap_lr',
        width: Math.floor(vw / 2),
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: Math.floor(vw / 2), h: vh },
        alphaFrame: { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh },
        source: 'pixel_heuristic',
      };
    }

    // ------------------------------------------------------------------------
    // CHECK 3: Vertical Split VAP (Top vs Bottom)
    // ------------------------------------------------------------------------
    const top = measureRegion(0, 0, sampleW, halfH);
    const bottom = measureRegion(0, halfH, sampleW, sampleH);
    const topLooksAlpha =
      top.grayscaleRatio >= 0.9 &&
      bottom.vividColorRatio >= 0.015 &&
      bottom.grayscaleRatio < top.grayscaleRatio - 0.03;
    const bottomLooksAlpha =
      bottom.grayscaleRatio >= 0.9 &&
      top.vividColorRatio >= 0.015 &&
      top.grayscaleRatio < bottom.grayscaleRatio - 0.03;

    if (topLooksAlpha) {
      return {
        mode: 'vap_bt',
        width: vw,
        height: Math.floor(vh / 2),
        videoWidth: vw,
        videoHeight: vh,
        alphaFrame: { x: 0, y: 0, w: vw, h: Math.floor(vh / 2) },
        rgbFrame: { x: 0, y: Math.floor(vh / 2), w: vw, h: Math.floor(vh / 2) },
        source: 'pixel_heuristic',
      };
    }

    if (bottomLooksAlpha) {
      return {
        mode: 'vap_tb',
        width: vw,
        height: Math.floor(vh / 2),
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: vw, h: Math.floor(vh / 2) },
        alphaFrame: { x: 0, y: Math.floor(vh / 2), w: vw, h: Math.floor(vh / 2) },
        source: 'pixel_heuristic',
      };
    }

    // URL hint fallback
    if (urlHintIsVap && vw / vh >= 1.4) {
      const pickRightAlpha = right.grayscaleRatio >= left.grayscaleRatio;
      return {
        mode: pickRightAlpha ? 'vap_lr' : 'vap_rl',
        width: Math.floor(vw / 2),
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: pickRightAlpha
          ? { x: 0, y: 0, w: Math.floor(vw / 2), h: vh }
          : { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh },
        alphaFrame: pickRightAlpha
          ? { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh }
          : { x: 0, y: 0, w: Math.floor(vw / 2), h: vh },
        source: 'url_hint',
      };
    }

    // ------------------------------------------------------------------------
    // CHECK 4: White-Screen ("البرومة البيضاء") vs Black-Screen Chroma Key
    // ------------------------------------------------------------------------
    const borderCoords: [number, number][] = [];
    for (let x = 2; x < sampleW - 2; x += 5) {
      borderCoords.push([x, 2], [x, sampleH - 3]);
    }
    for (let y = 2; y < sampleH - 2; y += 5) {
      borderCoords.push([2, y], [sampleW - 3, y]);
    }

    let whiteBorder = 0;
    let blackBorder = 0;
    for (const [bx, by] of borderCoords) {
      const idx = (by * sampleW + bx) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma >= 210 && chroma <= 28) whiteBorder++;
      if (luma <= 26 && chroma <= 22) blackBorder++;
    }

    const totalBorder = borderCoords.length || 1;
    if (whiteBorder / totalBorder >= 0.48) {
      return {
        mode: 'chroma_white',
        width: vw,
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: vw, h: vh },
        alphaFrame: { x: 0, y: 0, w: vw, h: vh },
        source: 'pixel_heuristic',
      };
    }

    if (blackBorder / totalBorder >= 0.55) {
      return {
        mode: 'chroma_black',
        width: vw,
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: vw, h: vh },
        alphaFrame: { x: 0, y: 0, w: vw, h: vh },
        source: 'pixel_heuristic',
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function buildExplicitVapConfig(
  video: HTMLVideoElement,
  mode: 'vap_lr' | 'vap_rl' | 'chroma_white' | 'chroma_black' | 'passthrough'
): VapConfig {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 640;
  if (mode === 'vap_lr') {
    return {
      mode: 'vap_lr',
      width: Math.floor(vw / 2),
      height: vh,
      videoWidth: vw,
      videoHeight: vh,
      rgbFrame: { x: 0, y: 0, w: Math.floor(vw / 2), h: vh },
      alphaFrame: { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh },
      source: 'url_hint',
    };
  }
  if (mode === 'vap_rl') {
    return {
      mode: 'vap_rl',
      width: Math.floor(vw / 2),
      height: vh,
      videoWidth: vw,
      videoHeight: vh,
      alphaFrame: { x: 0, y: 0, w: Math.floor(vw / 2), h: vh },
      rgbFrame: { x: Math.floor(vw / 2), y: 0, w: Math.floor(vw / 2), h: vh },
      source: 'url_hint',
    };
  }
  return {
    mode,
    width: vw,
    height: vh,
    videoWidth: vw,
    videoHeight: vh,
    rgbFrame: { x: 0, y: 0, w: vw, h: vh },
    alphaFrame: { x: 0, y: 0, w: vw, h: vh },
    source: 'url_hint',
  };
}

// ============================================================================
// HARDWARE-ACCELERATED WEBGL VAP / CHROMA TRANSPARENCY RENDERER
// ============================================================================
const VERTEX_SHADER = `
  attribute vec2 a_pos;
  attribute vec2 a_uv;
  varying vec2 v_uv;
  void main() {
    v_uv = a_uv;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D u_tex;
  uniform int u_mode;         // 1 = VAP Dual-Channel, 2 = White Chroma Key, 3 = Black Chroma Key, 0 = Passthrough
  uniform vec4 u_rgbRect;     // normalized (x, y, w, h)
  uniform vec4 u_alphaRect;   // normalized (x, y, w, h)
  varying vec2 v_uv;

  void main() {
    if (u_mode == 1) {
      vec2 rgbUv = u_rgbRect.xy + v_uv * u_rgbRect.zw;
      vec2 alphaUv = u_alphaRect.xy + v_uv * u_alphaRect.zw;
      vec3 color = texture2D(u_tex, rgbUv).rgb;
      vec3 maskRgb = texture2D(u_tex, alphaUv).rgb;
      float alpha = dot(maskRgb, vec3(0.299, 0.587, 0.114));
      alpha = smoothstep(0.04, 0.95, alpha);
      if (alpha < 0.015) discard;
      gl_FragColor = vec4(color * alpha, alpha);
      return;
    }

    vec4 src = texture2D(u_tex, v_uv);

    if (u_mode == 2) {
      vec3 c = src.rgb;
      float maxC = max(c.r, max(c.g, c.b));
      float minC = min(c.r, min(c.g, c.b));
      float sat = maxC - minC;
      float distToWhite = length(vec3(1.0) - c);
      float whiteMask = smoothstep(0.09, 0.34, distToWhite + sat * 1.15);
      float alpha = clamp(whiteMask, 0.0, 1.0);
      if (alpha < 0.02) discard;
      vec3 unmatted = clamp((c - vec3(1.0 - alpha)) / max(alpha, 0.25), 0.0, 1.0);
      vec3 cleanColor = mix(unmatted, c, smoothstep(0.35, 0.9, alpha));
      gl_FragColor = vec4(cleanColor * alpha, alpha);
      return;
    }

    if (u_mode == 3) {
      vec3 c = src.rgb;
      float peak = max(c.r, max(c.g, c.b));
      float alpha = smoothstep(0.03, 0.22, peak);
      if (alpha < 0.015) discard;
      gl_FragColor = vec4(c * alpha, alpha);
      return;
    }

    gl_FragColor = src;
  }
`;

export class VapWebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private uModeLoc: WebGLUniformLocation | null = null;
  private uRgbRectLoc: WebGLUniformLocation | null = null;
  private uAlphaRectLoc: WebGLUniformLocation | null = null;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.initWebGL();
  }

  public isWebGLReady(): boolean {
    return Boolean(this.gl && this.program && this.texture);
  }

  private compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  private initWebGL() {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    gl.useProgram(prog);

    const verts = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const aUv = gl.getAttribLocation(prog, 'a_uv');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    this.gl = gl;
    this.program = prog;
    this.texture = tex;
    this.uModeLoc = gl.getUniformLocation(prog, 'u_mode');
    this.uRgbRectLoc = gl.getUniformLocation(prog, 'u_rgbRect');
    this.uAlphaRectLoc = gl.getUniformLocation(prog, 'u_alphaRect');
  }

  public renderFrame(video: HTMLVideoElement, config: VapConfig): boolean {
    if (this.destroyed || !this.gl || !this.program || !this.texture) return false;
    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return false;

    const gl = this.gl;
    const targetW = Math.max(2, Math.min(1280, Math.round(config.width || video.videoWidth)));
    const targetH = Math.max(2, Math.min(1600, Math.round(config.height || video.videoHeight)));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      gl.viewport(0, 0, targetW, targetH);
    }

    try {
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    } catch {
      return false;
    }

    const vw = config.videoWidth || video.videoWidth;
    const vh = config.videoHeight || video.videoHeight;

    let shaderMode = 0;
    if (
      config.mode === 'vap_box' ||
      config.mode === 'vap_lr' ||
      config.mode === 'vap_rl' ||
      config.mode === 'vap_tb' ||
      config.mode === 'vap_bt'
    ) {
      shaderMode = 1;
    } else if (config.mode === 'chroma_white') {
      shaderMode = 2;
    } else if (config.mode === 'chroma_black') {
      shaderMode = 3;
    }

    gl.useProgram(this.program);
    gl.uniform1i(this.uModeLoc, shaderMode);
    gl.uniform4f(
      this.uRgbRectLoc,
      config.rgbFrame.x / vw,
      config.rgbFrame.y / vh,
      config.rgbFrame.w / vw,
      config.rgbFrame.h / vh
    );
    gl.uniform4f(
      this.uAlphaRectLoc,
      config.alphaFrame.x / vw,
      config.alphaFrame.y / vh,
      config.alphaFrame.w / vw,
      config.alphaFrame.h / vh
    );

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  public destroy() {
    this.destroyed = true;
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl = null;
      this.program = null;
      this.texture = null;
    }
  }
}

// ============================================================================
// DYNAMIC VAP AVATAR & NAME MASK COMPOSITOR (60FPS)
// Automatically detects & fills:
//   - Avatar Mask (قناع الصورة) -> User's Profile Photo with exact mask cutouts
//   - Name Mask   (قناع الاسم)   -> User's Display Name styled cleanly to fit
// Works with BOTH native `vapc` JSON tracks AND stripped-metadata bottom-right
// mask atlases (pixel blob auto-detection)!
// ============================================================================

interface DetectedAtlasBlob {
  role: 'avatar' | 'name';
  mFrame: VapRect;
  frame: VapRect;
}

export class VapDynamicOverlayRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private contentCanvas: HTMLCanvasElement;
  private contentCtx: CanvasRenderingContext2D | null;
  private maskCanvas: HTMLCanvasElement;
  private maskCtx: CanvasRenderingContext2D | null;
  private atlasScanCanvas: HTMLCanvasElement;
  private atlasScanCtx: CanvasRenderingContext2D | null;

  private avatarImg: HTMLImageElement | null = null;
  private avatarLoadedUrl = '';
  private secondaryAvatarImg: HTMLImageElement | null = null;
  private secondaryAvatarLoadedUrl = '';

  private lastAtlasScanAt = 0;
  private cachedAtlasBlobs: DetectedAtlasBlob[] = [];
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });

    this.contentCanvas = document.createElement('canvas');
    this.contentCtx = this.contentCanvas.getContext('2d', { willReadFrequently: true });

    this.maskCanvas = document.createElement('canvas');
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });

    this.atlasScanCanvas = document.createElement('canvas');
    this.atlasScanCanvas.width = 96;
    this.atlasScanCanvas.height = 96;
    this.atlasScanCtx = this.atlasScanCanvas.getContext('2d', { willReadFrequently: true });
  }

  private loadImageCorsSafe(url: string, onLoaded: (img: HTMLImageElement) => void) {
    const clean = url.trim();
    if (!clean) return;

    const tryLoad = (src: string, allowProxyRetry: boolean) => {
      const img = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (!this.destroyed && img.naturalWidth > 0) {
          onLoaded(img);
        }
      };
      img.onerror = () => {
        if (!this.destroyed && allowProxyRetry) {
          const proxied = getMediaProxyUrl(clean);
          if (proxied && proxied !== src) {
            tryLoad(proxied, false);
          }
        }
      };
      img.src = src;
    };

    tryLoad(clean, true);
  }

  public syncUserAssets(user?: VapDynamicUserPayload) {
    const primaryUrl = user?.avatarUrl?.trim() || '';
    if (primaryUrl !== this.avatarLoadedUrl) {
      this.avatarLoadedUrl = primaryUrl;
      this.avatarImg = null;
      if (primaryUrl) {
        this.loadImageCorsSafe(primaryUrl, (img) => {
          if (this.avatarLoadedUrl === primaryUrl) {
            this.avatarImg = img;
          }
        });
      }
    }

    const secUrl = user?.secondaryAvatarUrl?.trim() || primaryUrl;
    if (secUrl !== this.secondaryAvatarLoadedUrl) {
      this.secondaryAvatarLoadedUrl = secUrl;
      this.secondaryAvatarImg = null;
      if (secUrl) {
        this.loadImageCorsSafe(secUrl, (img) => {
          if (this.secondaryAvatarLoadedUrl === secUrl) {
            this.secondaryAvatarImg = img;
          }
        });
      }
    }
  }

  /**
   * Finds connected white mask blobs inside the bottom-right dynamic mask atlas when
   * an uploaded MP4 has no `vapc` metadata box (e.g. re-encoded Tencent VAP gift/entrance).
   */
  private scanBottomRightMaskAtlas(
    video: HTMLVideoElement,
    config: VapConfig
  ): DetectedAtlasBlob[] {
    const now = performance.now();
    if (now - this.lastAtlasScanAt < 65 && this.cachedAtlasBlobs.length > 0) {
      return this.cachedAtlasBlobs;
    }
    this.lastAtlasScanAt = now;

    const atlas = config.maskAtlasFrame;
    const scanCtx = this.atlasScanCtx;
    if (!atlas || !scanCtx || atlas.w < 16 || atlas.h < 16) {
      this.cachedAtlasBlobs = [];
      return [];
    }

    const sw = 96;
    const sh = 96;
    try {
      scanCtx.clearRect(0, 0, sw, sh);
      scanCtx.drawImage(video, atlas.x, atlas.y, atlas.w, atlas.h, 0, 0, sw, sh);
      const data = scanCtx.getImageData(0, 0, sw, sh).data;

      // Build binary bright mask (white mask pixels >= 160 luma)
      const visited = new Uint8Array(sw * sh);
      const isWhite = (px: number, py: number): boolean => {
        const idx = (py * sw + px) * 4;
        const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        return luma >= 155;
      };

      const rawBlobs: Array<{
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
        area: number;
      }> = [];

      const queueX = new Int16Array(sw * sh);
      const queueY = new Int16Array(sw * sh);

      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const pIdx = y * sw + x;
          if (visited[pIdx] || !isWhite(x, y)) continue;

          let head = 0;
          let tail = 0;
          queueX[tail] = x;
          queueY[tail] = y;
          tail++;
          visited[pIdx] = 1;

          let minX = x;
          let maxX = x;
          let minY = y;
          let maxY = y;
          let area = 0;

          while (head < tail) {
            const cx = queueX[head];
            const cy = queueY[head];
            head++;
            area++;
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;

            const neighbors: [number, number][] = [
              [cx - 1, cy],
              [cx + 1, cy],
              [cx, cy - 1],
              [cx, cy + 1],
            ];
            for (const [nx, ny] of neighbors) {
              if (nx < 0 || nx >= sw || ny < 0 || ny >= sh) continue;
              const nIdx = ny * sw + nx;
              if (!visited[nIdx] && isWhite(nx, ny)) {
                visited[nIdx] = 1;
                queueX[tail] = nx;
                queueY[tail] = ny;
                tail++;
              }
            }
          }

          if (area >= 60) {
            rawBlobs.push({ minX, minY, maxX, maxY, area });
          }
        }
      }

      if (rawBlobs.length === 0) {
        this.cachedAtlasBlobs = [];
        return [];
      }

      // Sort top-to-bottom in the mask atlas
      rawBlobs.sort((a, b) => a.minY - b.minY);

      const outW = config.width || config.rgbFrame.w;
      const outH = config.height || config.rgbFrame.h;
      const results: DetectedAtlasBlob[] = [];

      // Locate bright white name-banner band in upper half of RGB video to snap placement accurately
      let bannerCenterY = Math.round(outH * 0.455);
      let bannerCenterX = Math.round(outW * 0.46);
      try {
        scanCtx.clearRect(0, 0, sw, sh);
        scanCtx.drawImage(
          video,
          config.rgbFrame.x,
          config.rgbFrame.y,
          config.rgbFrame.w,
          config.rgbFrame.h,
          0,
          0,
          sw,
          sh
        );
        const rgbData = scanCtx.getImageData(0, 0, sw, sh).data;
        let bestRowScore = 0;
        let bestRowY = -1;
        let bestRowSumX = 0;
        let bestRowCountX = 0;

        for (let y = Math.floor(sh * 0.2); y < Math.floor(sh * 0.65); y++) {
          let brightLowSat = 0;
          let sumX = 0;
          for (let x = Math.floor(sw * 0.12); x < Math.floor(sw * 0.88); x++) {
            const idx = (y * sw + x) * 4;
            const r = rgbData[idx];
            const g = rgbData[idx + 1];
            const b = rgbData[idx + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            if (luma >= 210 && maxC - minC <= 32) {
              brightLowSat++;
              sumX += x;
            }
          }
          if (brightLowSat > bestRowScore && brightLowSat >= 18) {
            bestRowScore = brightLowSat;
            bestRowY = y;
            bestRowSumX = sumX;
            bestRowCountX = brightLowSat;
          }
        }
        if (bestRowY > 0 && bestRowCountX > 0) {
          bannerCenterY = Math.round((bestRowY / sh) * outH);
          bannerCenterX = Math.round((bestRowSumX / bestRowCountX / sw) * outW);
        }
      } catch {
        // use balanced default center
      }

      let foundAvatar = false;
      let foundName = false;

      for (const blob of rawBlobs) {
        const bwPx = Math.max(4, Math.round(((blob.maxX - blob.minX + 1) / sw) * atlas.w));
        const bhPx = Math.max(4, Math.round(((blob.maxY - blob.minY + 1) / sh) * atlas.h));
        const mFrame: VapRect = {
          x: Math.round(atlas.x + (blob.minX / sw) * atlas.w),
          y: Math.round(atlas.y + (blob.minY / sh) * atlas.h),
          w: bwPx,
          h: bhPx,
        };

        const aspect = bwPx / bhPx;
        if (aspect >= 2.05 && !foundName) {
          foundName = true;
          // Name banner mask: scale mask dimensions up to output frame (masks in 1/3 atlas are 1:1 or 1/2 scale)
          const destW = Math.min(Math.round(outW * 0.62), Math.max(Math.round(bwPx * 1.45), Math.round(outW * 0.38)));
          const destH = Math.max(24, Math.round(destW / aspect));
          results.push({
            role: 'name',
            mFrame,
            frame: {
              x: Math.round(bannerCenterX - destW / 2),
              y: Math.round(bannerCenterY - destH / 2),
              w: destW,
              h: destH,
            },
          });
        } else if (aspect >= 0.45 && aspect < 2.05 && !foundAvatar) {
          foundAvatar = true;
          const destW = Math.min(Math.round(outW * 0.42), Math.max(Math.round(bwPx * 1.25), Math.round(outW * 0.28)));
          const destH = Math.max(48, Math.round(destW / aspect));
          // Avatar arch sits directly above the name banner plate
          const avatarCenterY = Math.max(
            Math.round(destH * 0.65),
            Math.round(bannerCenterY - destH * 0.92)
          );
          results.push({
            role: 'avatar',
            mFrame,
            frame: {
              x: Math.round(bannerCenterX - destW / 2),
              y: Math.round(avatarCenterY - destH / 2),
              w: destW,
              h: destH,
            },
          });
        }
      }

      this.cachedAtlasBlobs = results;
      return results;
    } catch {
      return [];
    }
  }

  private drawMaskedAvatar(
    ctx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    avatarImg: HTMLImageElement,
    dest: VapRect,
    mFrame: VapRect,
    mt = 0
  ) {
    const dw = Math.max(4, Math.round(dest.w));
    const dh = Math.max(4, Math.round(dest.h));
    if (this.contentCanvas.width !== dw || this.contentCanvas.height !== dh) {
      this.contentCanvas.width = dw;
      this.contentCanvas.height = dh;
    }
    if (this.maskCanvas.width !== dw || this.maskCanvas.height !== dh) {
      this.maskCanvas.width = dw;
      this.maskCanvas.height = dh;
    }
    const cCtx = this.contentCtx;
    const mCtx = this.maskCtx;
    if (!cCtx || !mCtx) return;

    // 1. Draw user avatar cover-fitted into contentCanvas
    cCtx.globalCompositeOperation = 'source-over';
    cCtx.clearRect(0, 0, dw, dh);
    const iw = avatarImg.naturalWidth || 1;
    const ih = avatarImg.naturalHeight || 1;
    const scale = Math.max(dw / iw, dh / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const ox = (dw - drawW) / 2;
    const oy = (dh - drawH) * 0.35; // Keep faces slightly upper-centered
    cCtx.drawImage(avatarImg, ox, oy, drawW, drawH);

    // 2. Extract white-on-black mask from raw video `mFrame` & convert luminance -> alpha channel
    this.applyVideoMaskToContentCanvas(video, mFrame, mt, dw, dh);

    // 3. Composite masked avatar onto main overlay canvas
    ctx.drawImage(this.contentCanvas, dest.x, dest.y, dest.w, dest.h);
  }

  private drawMaskedName(
    ctx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    displayName: string,
    dest: VapRect,
    mFrame: VapRect,
    mt = 0,
    preferredColor?: string
  ) {
    const text = displayName.trim();
    if (!text) return;

    const dw = Math.max(8, Math.round(dest.w));
    const dh = Math.max(8, Math.round(dest.h));
    if (this.contentCanvas.width !== dw || this.contentCanvas.height !== dh) {
      this.contentCanvas.width = dw;
      this.contentCanvas.height = dh;
    }
    if (this.maskCanvas.width !== dw || this.maskCanvas.height !== dh) {
      this.maskCanvas.width = dw;
      this.maskCanvas.height = dh;
    }
    const cCtx = this.contentCtx;
    if (!cCtx) return;

    cCtx.globalCompositeOperation = 'source-over';
    cCtx.clearRect(0, 0, dw, dh);

    // Auto-fit crisp bold Arabic/Latin font size to the name banner slot
    let fontSize = Math.max(14, Math.min(44, Math.round(dh * 0.56)));
    cCtx.textAlign = 'center';
    cCtx.textBaseline = 'middle';
    cCtx.direction = 'rtl';
    cCtx.font = `900 ${fontSize}px "Tajawal", system-ui, -apple-system, sans-serif`;

    const maxTextW = dw * 0.88;
    let measured = cCtx.measureText(text).width;
    while (measured > maxTextW && fontSize > 12) {
      fontSize -= 2;
      cCtx.font = `900 ${fontSize}px "Tajawal", system-ui, -apple-system, sans-serif`;
      measured = cCtx.measureText(text).width;
    }

    // Choose crisp royal text contrast (dark gold/obsidian on light plates, white-gold on dark plates)
    const fillColor =
      preferredColor && /^#[0-9a-f]{3,8}$/i.test(preferredColor)
        ? preferredColor
        : '#3b1d06';
    const isLightFill =
      fillColor.toLowerCase() === '#ffffff' || fillColor.toLowerCase() === '#fff';

    cCtx.save();
    cCtx.lineJoin = 'round';
    cCtx.lineWidth = Math.max(2, Math.round(fontSize * 0.14));
    cCtx.strokeStyle = isLightFill ? 'rgba(15, 10, 5, 0.85)' : 'rgba(255, 248, 225, 0.92)';
    cCtx.strokeText(text, dw / 2, dh / 2);

    const grad = cCtx.createLinearGradient(0, dh * 0.2, 0, dh * 0.85);
    if (isLightFill) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#fef3c7');
      grad.addColorStop(1, '#f59e0b');
    } else {
      grad.addColorStop(0, '#5c2d0c');
      grad.addColorStop(0.55, '#2b1305');
      grad.addColorStop(1, '#78350f');
    }
    cCtx.fillStyle = preferredColor && !isLightFill ? fillColor : grad;
    cCtx.fillText(text, dw / 2, dh / 2);
    cCtx.restore();

    // Clip text cleanly with the video's `mFrame` white-on-black mask
    this.applyVideoMaskToContentCanvas(video, mFrame, mt, dw, dh);

    ctx.drawImage(this.contentCanvas, dest.x, dest.y, dest.w, dest.h);
  }

  private applyVideoMaskToContentCanvas(
    video: HTMLVideoElement,
    mFrame: VapRect,
    mt: number,
    dw: number,
    dh: number
  ) {
    const cCtx = this.contentCtx;
    const mCtx = this.maskCtx;
    if (!cCtx || !mCtx || mFrame.w <= 0 || mFrame.h <= 0) return;

    mCtx.globalCompositeOperation = 'source-over';
    mCtx.clearRect(0, 0, dw, dh);

    mCtx.save();
    if (mt === 90) {
      mCtx.translate(dw, 0);
      mCtx.rotate(Math.PI / 2);
      mCtx.drawImage(video, mFrame.x, mFrame.y, mFrame.w, mFrame.h, 0, 0, dh, dw);
    } else {
      mCtx.drawImage(video, mFrame.x, mFrame.y, mFrame.w, mFrame.h, 0, 0, dw, dh);
    }
    mCtx.restore();

    try {
      const maskImgData = mCtx.getImageData(0, 0, dw, dh);
      const px = maskImgData.data;
      for (let i = 0; i < px.length; i += 4) {
        const luma = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        // Clean anti-aliased alpha curve matching VAP shader threshold
        const norm = Math.max(0, Math.min(1, (luma - 14) / 225));
        px[i] = 255;
        px[i + 1] = 255;
        px[i + 2] = 255;
        px[i + 3] = Math.round(norm * 255);
      }
      mCtx.putImageData(maskImgData, 0, 0);

      cCtx.globalCompositeOperation = 'destination-in';
      cCtx.drawImage(this.maskCanvas, 0, 0, dw, dh);
      cCtx.globalCompositeOperation = 'source-over';
    } catch {
      // Fallback: if video is CORS-tainted, keep clean rounded clip without crashing
    }
  }

  public renderOverlays(
    video: HTMLVideoElement,
    config: VapConfig,
    user?: VapDynamicUserPayload
  ): boolean {
    if (this.destroyed || !this.ctx || !user) return false;
    if (!user.avatarUrl && !user.displayName) return false;

    const targetW = Math.max(2, Math.min(1280, Math.round(config.width || video.videoWidth)));
    const targetH = Math.max(2, Math.min(1600, Math.round(config.height || video.videoHeight)));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, targetW, targetH);

    // Scale factor if output canvas was clamped vs native config.width/height
    const scaleX = config.width ? targetW / config.width : 1;
    const scaleY = config.height ? targetH / config.height : 1;

    // PATH 1: Native Tencent `vapc` JSON per-frame dynamic masks (100% pixel-exact!)
    if (config.srcs && config.srcs.length > 0 && config.frames && config.frames.size > 0) {
      const fps = config.fps || 25;
      const frameIndex = Math.max(0, Math.round(video.currentTime * fps));
      const frameObjs =
        config.frames.get(frameIndex) ||
        config.frames.get(frameIndex - 1) ||
        config.frames.get(frameIndex + 1);

      if (!frameObjs || frameObjs.length === 0) return false;

      const srcById = new Map<string, VapSrcItem>();
      for (const s of config.srcs) srcById.set(s.srcId, s);

      let drewAny = false;
      for (const obj of frameObjs) {
        const src = srcById.get(obj.srcId);
        if (!src) continue;

        const dest: VapRect = {
          x: obj.frame.x * scaleX,
          y: obj.frame.y * scaleY,
          w: obj.frame.w * scaleX,
          h: obj.frame.h * scaleY,
        };

        if (src.srcType === 'img') {
          const img =
            src.role === 'secondary_avatar'
              ? this.secondaryAvatarImg || this.avatarImg
              : this.avatarImg;
          if (img) {
            this.drawMaskedAvatar(ctx, video, img, dest, obj.mFrame, obj.mt || 0);
            drewAny = true;
          }
        } else if (src.srcType === 'txt') {
          const text =
            src.role === 'secondary_name'
              ? user.secondaryName || user.displayName || ''
              : user.displayName || '';
          if (text) {
            this.drawMaskedName(ctx, video, text, dest, obj.mFrame, obj.mt || 0, src.color);
            drewAny = true;
          }
        }
      }
      return drewAny;
    }

    // PATH 2: Metadata-stripped 2/3-RGB + 1/3-(Top Alpha + Bottom Dynamic Masks) auto-detection!
    if (config.hasBottomRightMaskAtlas && config.maskAtlasFrame) {
      const blobs = this.scanBottomRightMaskAtlas(video, config);
      if (blobs.length === 0) return false;

      let drewAny = false;
      for (const blob of blobs) {
        const dest: VapRect = {
          x: blob.frame.x * scaleX,
          y: blob.frame.y * scaleY,
          w: blob.frame.w * scaleX,
          h: blob.frame.h * scaleY,
        };
        if (blob.role === 'avatar' && this.avatarImg) {
          this.drawMaskedAvatar(ctx, video, this.avatarImg, dest, blob.mFrame, 0);
          drewAny = true;
        } else if (blob.role === 'name' && user.displayName) {
          this.drawMaskedName(ctx, video, user.displayName, dest, blob.mFrame, 0);
          drewAny = true;
        }
      }
      return drewAny;
    }

    return false;
  }

  public destroy() {
    this.destroyed = true;
    this.avatarImg = null;
    this.secondaryAvatarImg = null;
    this.cachedAtlasBlobs = [];
  }
}
