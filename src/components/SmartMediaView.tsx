import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type * as SvgaTypes from 'svgaplayerweb';
import { detectMediaKind, isLikelyVapUrl, normalizeMediaUrl } from '../utils/mediaFormats';
import {
  createFreshMediaBlobUrl,
  getCachedApngInfo,
  getCachedResolvedMediaKind,
  getWarmMediaUrl,
  inspectApngUrl,
  probeAndWarmMediaUrl,
  type ResolvedMediaKind,
} from '../utils/apngEngine';
import {
  detectVideoLayoutFromFrame,
  getCachedVapConfig,
  getMediaProxyUrl,
  inspectVapUrl,
  VapConfig,
  VapDynamicOverlayRenderer,
  VapDynamicUserPayload,
  VapWebGLRenderer,
} from '../utils/vapEngine';

interface SmartMediaStageProps {
  mode: 'stage';
  url: string;
  fallbackUrl?: string;
  preferVideo?: boolean;
  alt?: string;
  muted?: boolean;
  loop?: boolean;
  durationMs?: number;
  hasExplicitDuration?: boolean;
  resetKey?: string | number;
  vapUser?: VapDynamicUserPayload;
  onReady?: () => void;
  onEnded?: () => void;
  className?: string;
}

interface SmartMediaThumbnailProps {
  mode: 'thumbnail';
  url?: string;
  preferVideo?: boolean;
  alt?: string;
  className?: string;
  fallback?: React.ReactNode;
}

export type SmartMediaViewProps = SmartMediaStageProps | SmartMediaThumbnailProps;

function computeInitialKind(url: string, preferVideo?: boolean): ResolvedMediaKind {
  const cachedKind = getCachedResolvedMediaKind(url);
  if (cachedKind) return cachedKind;
  const kind = detectMediaKind(url);
  if (kind === 'svga') return 'svga';
  if (kind === 'video') return 'video';
  if (kind === 'animated_image' || kind === 'image') return 'image';
  return preferVideo ? 'video' : 'image';
}

// ============================================================================
// SVGA VECTOR / BITMAP CANVAS PLAYER (Lazy-loaded Runtime + CORS Proxy + Cache)
// ============================================================================
type SvgaRuntime = typeof SvgaTypes;
type SvgaVideoEntity = SvgaTypes.VideoEntity;
type SvgaPlayerInstance = SvgaTypes.Player;

const svgaEntityCache = new Map<string, SvgaVideoEntity>();
const svgaInflightLoads = new Map<string, Promise<SvgaVideoEntity>>();
let svgaRuntimePromise: Promise<SvgaRuntime | null> | null = null;

function resolveSvgaExports(mod: unknown): SvgaRuntime | null {
  const rec = mod as { default?: SvgaRuntime } & Partial<SvgaRuntime>;
  if (rec && typeof rec.Parser === 'function' && typeof rec.Player === 'function') {
    return rec as SvgaRuntime;
  }
  if (rec?.default && typeof rec.default.Parser === 'function' && typeof rec.default.Player === 'function') {
    return rec.default;
  }
  if (typeof window !== 'undefined') {
    const winSvga = (window as unknown as { SVGA?: SvgaRuntime }).SVGA;
    if (winSvga && typeof winSvga.Parser === 'function' && typeof winSvga.Player === 'function') {
      return winSvga;
    }
  }
  return null;
}

function getSvgaRuntimeAsync(): Promise<SvgaRuntime | null> {
  if (!svgaRuntimePromise) {
    svgaRuntimePromise = import('svgaplayerweb')
      .then((mod) => resolveSvgaExports(mod))
      .catch(() => null);
  }
  return svgaRuntimePromise;
}

function toWorkerSafeAbsoluteUrl(url: string): string {
  if (!url || typeof window === 'undefined') return url;
  if (/^(data:|blob:|https?:)/i.test(url)) return url;
  try {
    return new URL(url, window.location.origin).href;
  } catch {
    return url;
  }
}

function parseSvgaOnce(svga: SvgaRuntime, url: string): Promise<SvgaVideoEntity> {
  const workerUrl = toWorkerSafeAbsoluteUrl(url);
  return new Promise<SvgaVideoEntity>((resolve, reject) => {
    try {
      const parser = new svga.Parser();
      parser.load(
        workerUrl,
        (entity) => resolve(entity),
        (err) => reject(err instanceof Error ? err : new Error(String(err || 'SVGA load error')))
      );
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

async function loadSvgaEntityCached(
  rawUrl: string,
  svgaArg?: SvgaRuntime | null
): Promise<SvgaVideoEntity> {
  const clean = normalizeMediaUrl(rawUrl);
  if (!clean) {
    throw new Error('Empty SVGA URL');
  }
  const cached = svgaEntityCache.get(clean);
  if (cached) return cached;

  const inflight = svgaInflightLoads.get(clean);
  if (inflight) return inflight;

  const svga = svgaArg || (await getSvgaRuntimeAsync());
  if (!svga) {
    throw new Error('SVGA runtime unavailable');
  }

  const job = (async () => {
    try {
      const entity = await parseSvgaOnce(svga, clean);
      svgaEntityCache.set(clean, entity);
      return entity;
    } catch (firstErr) {
      const isExternalHttp =
        /^https?:\/\//i.test(clean) &&
        typeof window !== 'undefined' &&
        !clean.startsWith(window.location.origin);
      if (isExternalHttp) {
        const proxied = getMediaProxyUrl(clean);
        if (proxied) {
          const entity = await parseSvgaOnce(svga, proxied);
          svgaEntityCache.set(clean, entity);
          return entity;
        }
      }
      throw firstErr;
    }
  })().finally(() => {
    svgaInflightLoads.delete(clean);
  });

  svgaInflightLoads.set(clean, job);
  return job;
}

function anchorSvgaCanvasStyles(container: HTMLDivElement): void {
  container.dir = 'ltr';
  container.style.direction = 'ltr';
  container.style.textAlign = 'left';
  const canvases = container.querySelectorAll('canvas');
  canvases.forEach((canvas) => {
    canvas.style.position = 'absolute';
    canvas.style.top = '0px';
    canvas.style.left = '0px';
    canvas.style.margin = '0px';
    canvas.style.maxWidth = 'none';
    canvas.style.maxHeight = 'none';
    canvas.style.transformOrigin = '50% 50%';
    canvas.style.pointerEvents = 'none';
  });
}

function computeBestSvgaContentMode(
  container: HTMLDivElement,
  entity: SvgaVideoEntity,
  mode: 'thumbnail' | 'stage'
): 'AspectFit' | 'AspectFill' {
  if (mode === 'thumbnail') return 'AspectFit';
  const vw = entity?.videoSize?.width || 0;
  const vh = entity?.videoSize?.height || 0;
  const rect = container.getBoundingClientRect();
  const cw = container.clientWidth || rect.width || 0;
  const ch = container.clientHeight || rect.height || 0;
  if (!vw || !vh || !cw || !ch) return 'AspectFit';

  const videoRatio = vw / vh;
  const viewRatio = cw / ch;

  // Portrait full-room SVGA inside portrait room shell -> fill room dimensions cleanly edge-to-edge
  if (videoRatio < 0.85 && viewRatio < 0.95) {
    const ratioGap = Math.max(viewRatio / videoRatio, videoRatio / viewRatio);
    if (ratioGap <= 1.55) {
      return 'AspectFill';
    }
  }

  // Square or landscape SVGA inside room -> keep entire effect fitted to room width without edge clipping
  return 'AspectFit';
}

interface SvgaCanvasPlayerProps {
  url: string;
  loop: boolean;
  mode: 'thumbnail' | 'stage';
  durationMs?: number;
  hasExplicitDuration?: boolean;
  resetKey?: string | number;
  className?: string;
  onReady?: () => void;
  onEnded?: () => void;
  onFatalError?: () => void;
}

const SvgaCanvasPlayer: React.FC<SvgaCanvasPlayerProps> = ({
  url,
  loop,
  mode,
  durationMs = 6000,
  hasExplicitDuration = false,
  resetKey,
  className = '',
  onReady,
  onEnded,
  onFatalError,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<SvgaPlayerInstance | null>(null);
  const entityRef = useRef<SvgaVideoEntity | null>(null);
  const [ready, setReady] = useState<boolean>(false);

  const onReadyRef = useRef(onReady);
  const onEndedRef = useRef(onEnded);
  const onFatalErrorRef = useRef(onFatalError);
  onReadyRef.current = onReady;
  onEndedRef.current = onEnded;
  onFatalErrorRef.current = onFatalError;

  const endTimerRef = useRef<number | null>(null);
  const finishedTriggeredRef = useRef<boolean>(false);
  const readyKeyRef = useRef<string | number | undefined>(undefined);

  const clearEndTimer = () => {
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  };

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let pendingLayoutRaf: number | null = null;
    let activePlayer: SvgaPlayerInstance | null = null;
    finishedTriggeredRef.current = false;
    readyKeyRef.current = undefined;
    clearEndTimer();
    setReady(false);

    const container = containerRef.current;
    if (!container) {
      onFatalErrorRef.current?.();
      return;
    }

    container.innerHTML = '';

    const triggerEndOnce = () => {
      if (cancelled || loop || finishedTriggeredRef.current) return;
      finishedTriggeredRef.current = true;
      clearEndTimer();
      onEndedRef.current?.();
    };

    const syncFit = () => {
      if (cancelled || !activePlayer || playerRef.current !== activePlayer || !entityRef.current) {
        return;
      }
      anchorSvgaCanvasStyles(container);
      const cw = container.clientWidth || container.getBoundingClientRect().width;
      const ch = container.clientHeight || container.getBoundingClientRect().height;
      if (cw <= 0 || ch <= 0) return;
      const nextMode = computeBestSvgaContentMode(container, entityRef.current, mode);
      activePlayer.setContentMode(nextMode);
      anchorSvgaCanvasStyles(container);
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        syncFit();
      });
      resizeObserver.observe(container);
    }

    getSvgaRuntimeAsync()
      .then(async (svga) => {
        if (cancelled) return;
        if (!svga) {
          throw new Error('SVGA runtime unavailable');
        }
        const player = new svga.Player(container);
        activePlayer = player;
        playerRef.current = player;
        anchorSvgaCanvasStyles(container);

        const entity = await loadSvgaEntityCached(url, svga);
        if (cancelled || playerRef.current !== player) return;
        entityRef.current = entity;

        const useLoopingPlayback = loop || (mode === 'stage' && hasExplicitDuration);
        player.loops = useLoopingPlayback ? 0 : 1;
        player.clearsAfterStop = mode === 'stage' && !loop;
        player.setContentMode(computeBestSvgaContentMode(container, entity, mode));
        player.setVideoItem(entity);
        anchorSvgaCanvasStyles(container);

        // Re-sync after next paint in case parent room bounds settled asynchronously
        pendingLayoutRaf = window.requestAnimationFrame(() => {
          syncFit();
        });

        if (mode === 'stage' && !loop) {
          if (!hasExplicitDuration) {
            player.onFinished(() => {
              triggerEndOnce();
            });
          }
          const naturalMs =
            entity?.frames && entity?.FPS
              ? Math.min(25000, Math.max(1500, Math.round((entity.frames / entity.FPS) * 1000) + 450))
              : 6500;
          const waitMs = hasExplicitDuration ? Math.max(1000, durationMs) : naturalMs + 1200;
          endTimerRef.current = window.setTimeout(triggerEndOnce, waitMs);
        }

        player.startAnimation();
        setReady(true);
        if (readyKeyRef.current !== resetKey) {
          readyKeyRef.current = resetKey;
          onReadyRef.current?.();
        }
      })
      .catch(() => {
        if (!cancelled) {
          onFatalErrorRef.current?.();
        }
      });

    return () => {
      cancelled = true;
      clearEndTimer();
      if (pendingLayoutRaf !== null) {
        window.cancelAnimationFrame(pendingLayoutRaf);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (activePlayer) {
        try {
          activePlayer.stopAnimation(true);
          activePlayer.clear();
        } catch {
          // ignore cleanup error
        }
        if (playerRef.current === activePlayer) {
          playerRef.current = null;
        }
      }
      entityRef.current = null;
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [url, loop, mode, durationMs, hasExplicitDuration]);

  // Instant restart when gift combo resetKey increments
  const prevResetKeyRef = useRef<string | number | undefined>(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    const container = containerRef.current;
    const player = playerRef.current;
    const entity = entityRef.current;
    if (!player || !entity) return;

    finishedTriggeredRef.current = false;
    clearEndTimer();

    if (container) {
      player.setContentMode(computeBestSvgaContentMode(container, entity, mode));
      anchorSvgaCanvasStyles(container);
    }

    try {
      player.stopAnimation(false);
      player.stepToFrame(0, true);
    } catch {
      try {
        player.startAnimation();
      } catch {
        // ignore restart error
      }
    }

    if (mode === 'stage' && !loop) {
      const naturalMs =
        entity?.frames && entity?.FPS
          ? Math.min(25000, Math.max(1500, Math.round((entity.frames / entity.FPS) * 1000) + 450))
          : 6500;
      const waitMs = hasExplicitDuration ? Math.max(1000, durationMs) : naturalMs + 1200;
      endTimerRef.current = window.setTimeout(() => {
        if (!finishedTriggeredRef.current) {
          finishedTriggeredRef.current = true;
          onEndedRef.current?.();
        }
      }, waitMs);
    }

    if (readyKeyRef.current !== resetKey) {
      readyKeyRef.current = resetKey;
      onReadyRef.current?.();
    }
  }, [resetKey, mode, loop, durationMs, hasExplicitDuration]);

  if (mode === 'thumbnail') {
    const hasExplicitPosition = /\b(absolute|fixed|sticky|relative)\b/.test(className);
    return (
      <div
        ref={containerRef}
        dir="ltr"
        className={`${hasExplicitPosition ? '' : 'relative '}overflow-hidden ${className}`}
        style={{ direction: 'ltr', textAlign: 'left', opacity: ready ? 1 : 0.01 }}
      />
    );
  }

  return (
    <div
      dir="ltr"
      className={`absolute inset-0 z-40 pointer-events-none overflow-hidden ${className}`}
      style={{ direction: 'ltr' }}
    >
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.18),transparent_72%)] transition-opacity duration-200"
        style={{ opacity: ready ? 1 : 0 }}
      />
      <div
        ref={containerRef}
        dir="ltr"
        style={{
          direction: 'ltr',
          textAlign: 'left',
          transform: 'translate3d(0, 0, 0)',
          backfaceVisibility: 'hidden',
        }}
        className={`absolute inset-0 w-full h-full overflow-hidden transition-opacity duration-150 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

export const SmartMediaView: React.FC<SmartMediaViewProps> = (props) => {
  if (props.mode === 'thumbnail') {
    return <SmartMediaThumbnail {...props} />;
  }
  return <SmartMediaStage {...props} />;
};

const SmartMediaThumbnail: React.FC<SmartMediaThumbnailProps> = ({
  url,
  preferVideo,
  alt = '',
  className = 'w-12 h-12 rounded-xl object-cover',
  fallback = null,
}) => {
  const cleanUrl = normalizeMediaUrl(url);
  const [renderAs, setRenderAs] = useState<ResolvedMediaKind | 'failed'>(() =>
    cleanUrl ? computeInitialKind(cleanUrl, preferVideo) : 'failed'
  );

  useEffect(() => {
    let cancelled = false;
    if (!cleanUrl) {
      setRenderAs('failed');
      return;
    }
    const init = computeInitialKind(cleanUrl, preferVideo);
    setRenderAs(init);

    if (detectMediaKind(cleanUrl) === 'unknown' && !getCachedResolvedMediaKind(cleanUrl)) {
      void probeAndWarmMediaUrl(cleanUrl).then((probed) => {
        if (!cancelled && probed) {
          setRenderAs(probed);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [cleanUrl, preferVideo]);

  if (!cleanUrl || renderAs === 'failed') {
    return <>{fallback}</>;
  }

  if (renderAs === 'svga') {
    return (
      <SvgaCanvasPlayer
        key={cleanUrl}
        url={cleanUrl}
        loop={true}
        mode="thumbnail"
        className={className}
        onFatalError={() => setRenderAs('failed')}
      />
    );
  }

  if (renderAs === 'video') {
    return (
      <video
        key={cleanUrl}
        src={cleanUrl}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        onError={() => setRenderAs('image')}
        className={className}
      />
    );
  }

  return (
    <img
      key={cleanUrl}
      src={cleanUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setRenderAs('failed')}
      className={className}
    />
  );
};

// ============================================================================
// TRANSPARENT VAP / WHITE-CHROMA / BLACK-CHROMA WEBGL STAGE VIDEO PLAYER
// ============================================================================
interface TransparentStageVideoProps {
  rawUrl: string;
  primaryUrl: string;
  muted: boolean;
  loop: boolean;
  resetKey?: string | number;
  vapUser?: VapDynamicUserPayload;
  className?: string;
  onReady: () => void;
  onEnded: () => void;
  onFatalError: () => void;
}

const TransparentStageVideo: React.FC<TransparentStageVideoProps> = ({
  rawUrl,
  primaryUrl,
  muted,
  loop,
  resetKey,
  vapUser,
  className = '',
  onReady,
  onEnded,
  onFatalError,
}) => {
  const isExternalHttp =
    /^https?:\/\//i.test(primaryUrl) &&
    typeof window !== 'undefined' &&
    !primaryUrl.startsWith(window.location.origin);

  const shouldPreferProxyFirst =
    isExternalHttp && !primaryUrl.startsWith('blob:') && isLikelyVapUrl(rawUrl || primaryUrl);

  const initialSrc = shouldPreferProxyFirst
    ? getMediaProxyUrl(rawUrl || primaryUrl) || primaryUrl
    : primaryUrl;

  const [videoSrc, setVideoSrc] = useState<string>(initialSrc);
  const [useCrossOrigin, setUseCrossOrigin] = useState<boolean>(true);
  const [fallbackRawVideo, setFallbackRawVideo] = useState<boolean>(false);
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState<boolean>(false);
  const [canvasReady, setCanvasReady] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<VapWebGLRenderer | null>(null);
  const overlayRendererRef = useRef<VapDynamicOverlayRenderer | null>(null);
  const vapUserRef = useRef<VapDynamicUserPayload | undefined>(vapUser);
  vapUserRef.current = vapUser;
  const vapConfigRef = useRef<VapConfig | null>(getCachedVapConfig(rawUrl) ?? null);
  const triedProxyRef = useRef<boolean>(shouldPreferProxyFirst);
  const triedDirectCorsRef = useRef<boolean>(!shouldPreferProxyFirst);
  const triedNoCorsRef = useRef<boolean>(false);
  const detectAttemptsRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const prevResetKeyRef = useRef<string | number | undefined>(resetKey);
  const readyEmittedForKeyRef = useRef<string | number | undefined>(undefined);

  const onReadyRef = useRef(onReady);
  const onEndedRef = useRef(onEnded);
  const onFatalErrorRef = useRef(onFatalError);
  onReadyRef.current = onReady;
  onEndedRef.current = onEnded;
  onFatalErrorRef.current = onFatalError;

  const emitReadyOnce = () => {
    setCanvasReady(true);
    if (readyEmittedForKeyRef.current !== resetKey) {
      readyEmittedForKeyRef.current = resetKey;
      onReadyRef.current();
    }
  };

  // Reset source & inspect Tencent VAP `vapc` box whenever URL changes
  useEffect(() => {
    let cancelled = false;
    const preferProxy =
      isExternalHttp && !primaryUrl.startsWith('blob:') && isLikelyVapUrl(rawUrl || primaryUrl);
    const nextSrc = preferProxy ? getMediaProxyUrl(rawUrl || primaryUrl) || primaryUrl : primaryUrl;
    triedProxyRef.current = preferProxy;
    triedDirectCorsRef.current = !preferProxy;
    triedNoCorsRef.current = false;
    detectAttemptsRef.current = 0;
    readyEmittedForKeyRef.current = undefined;
    vapConfigRef.current = getCachedVapConfig(rawUrl) ?? null;
    setVideoSrc(nextSrc);
    setUseCrossOrigin(true);
    setFallbackRawVideo(false);
    setAutoplayMutedFallback(false);
    setCanvasReady(false);

    if (rawUrl && vapConfigRef.current === null) {
      void inspectVapUrl(rawUrl).then((cfg) => {
        if (!cancelled && cfg) {
          vapConfigRef.current = cfg;
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [rawUrl, primaryUrl, isExternalHttp]);

  // Initialize WebGL renderer + Dynamic Avatar/Name Mask overlay renderer on canvas mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || fallbackRawVideo) return;
    const renderer = new VapWebGLRenderer(canvas);
    if (!renderer.isWebGLReady()) {
      renderer.destroy();
      setFallbackRawVideo(true);
      return;
    }
    rendererRef.current = renderer;

    const overlayCanvas = overlayCanvasRef.current;
    let overlayRenderer: VapDynamicOverlayRenderer | null = null;
    if (overlayCanvas) {
      overlayRenderer = new VapDynamicOverlayRenderer(overlayCanvas);
      overlayRenderer.syncUserAssets(vapUserRef.current);
      overlayRendererRef.current = overlayRenderer;
    }

    return () => {
      renderer.destroy();
      if (rendererRef.current === renderer) {
        rendererRef.current = null;
      }
      if (overlayRenderer) {
        overlayRenderer.destroy();
        if (overlayRendererRef.current === overlayRenderer) {
          overlayRendererRef.current = null;
        }
      }
    };
  }, [fallbackRawVideo]);

  // Keep dynamic VAP avatar/name assets fresh whenever sender/user changes
  useEffect(() => {
    overlayRendererRef.current?.syncUserAssets(vapUser);
  }, [vapUser?.avatarUrl, vapUser?.displayName, vapUser?.secondaryAvatarUrl, vapUser?.secondaryName]);

  const trySwitchToProxyForCors = (): boolean => {
    if (!triedProxyRef.current && isExternalHttp) {
      triedProxyRef.current = true;
      const proxied = getMediaProxyUrl(rawUrl || primaryUrl);
      if (proxied && proxied !== videoSrc) {
        detectAttemptsRef.current = 0;
        setUseCrossOrigin(true);
        setVideoSrc(proxied);
        return true;
      }
    }
    if (!triedDirectCorsRef.current && primaryUrl && primaryUrl !== videoSrc) {
      triedDirectCorsRef.current = true;
      detectAttemptsRef.current = 0;
      setUseCrossOrigin(true);
      setVideoSrc(primaryUrl);
      return true;
    }
    if (!triedNoCorsRef.current) {
      triedNoCorsRef.current = true;
      setUseCrossOrigin(false);
      setFallbackRawVideo(true);
      setVideoSrc(primaryUrl);
      return true;
    }
    return false;
  };

  // 60fps WebGL render loop with automatic VAP / White-Chroma / Black-Chroma detection
  useEffect(() => {
    if (fallbackRawVideo) return;
    let active = true;

    const buildFallbackConfig = (vid: HTMLVideoElement): VapConfig => {
      const vw = vid.videoWidth || 640;
      const vh = vid.videoHeight || 640;
      if (isLikelyVapUrl(rawUrl) && vw / vh >= 1.45) {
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
        mode: 'chroma_black',
        width: vw,
        height: vh,
        videoWidth: vw,
        videoHeight: vh,
        rgbFrame: { x: 0, y: 0, w: vw, h: vh },
        alphaFrame: { x: 0, y: 0, w: vw, h: vh },
        source: 'pixel_heuristic',
      };
    };

    const tick = () => {
      if (!active) return;
      const vid = videoRef.current;
      const renderer = rendererRef.current;

      if (vid && renderer && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        let cfg = vapConfigRef.current;

        // If no `vapc` box yet, run live pixel heuristic across the first ~60 frames (~2s)
        // so videos with dark/blank fade-in frames still accurately lock onto VAP split-alpha or white-background removal
        if (
          !cfg ||
          (cfg.source === 'pixel_heuristic' &&
            detectAttemptsRef.current < 60 &&
            (cfg.mode === 'chroma_black' || cfg.mode === 'passthrough'))
        ) {
          detectAttemptsRef.current += 1;
          const detected = detectVideoLayoutFromFrame(vid, isLikelyVapUrl(rawUrl));
          if (detected) {
            cfg = detected;
            vapConfigRef.current = detected;
          } else if (!cfg) {
            cfg = buildFallbackConfig(vid);
          }
        }

        const rendered = renderer.renderFrame(vid, cfg);
        if (!rendered) {
          // CORS-tainted video element -> transparently retry via /api/media-proxy
          if (trySwitchToProxyForCors()) {
            return;
          }
        } else {
          // Composite dynamic VAP Avatar & Name masks synchronized 1:1 with the current frame
          if (overlayRendererRef.current && vapUserRef.current) {
            overlayRendererRef.current.renderOverlays(vid, cfg, vapUserRef.current);
          }
          emitReadyOnce();
        }
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [fallbackRawVideo, videoSrc, rawUrl, resetKey]);

  const ensureVideoPlay = (restart = false) => {
    const vid = videoRef.current;
    if (!vid) return;
    if (restart) {
      try {
        vid.currentTime = 0;
      } catch {
        // ignore seek error before metadata
      }
    }
    if (!muted) {
      vid.muted = false;
      vid.volume = 1;
    } else {
      vid.muted = true;
    }
    if (!restart && !vid.paused && !vid.ended && vid.muted === muted) {
      if (!muted) setAutoplayMutedFallback(false);
      return;
    }
    const p = vid.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (!muted) {
          setAutoplayMutedFallback(false);
        }
        if (fallbackRawVideo && vid.readyState >= 2 && !vid.paused) {
          emitReadyOnce();
        }
      }).catch(() => {
        if (!vid.muted) {
          vid.muted = true;
          setAutoplayMutedFallback(true);
          vid
            .play()
            .then(() => {
              if (fallbackRawVideo && vid.readyState >= 2 && !vid.paused) {
                emitReadyOnce();
              }
            })
            .catch(() => {});
        }
      });
    }
  };

  // Trigger unmuted play immediately on mount / source swap (important for RAM-cached Blob videos)
  useEffect(() => {
    ensureVideoPlay(false);
  }, [videoSrc, useCrossOrigin]);

  // Sync mute state immediately when room mute toggles, and unmute on next tap if autoplay forced mute
  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      vid.muted = muted;
      if (!muted) {
        vid.volume = 1;
        setAutoplayMutedFallback(false);
      }
    }
  }, [muted]);

  useEffect(() => {
    if (!autoplayMutedFallback || muted) return;
    const handleUnlock = () => {
      const vid = videoRef.current;
      if (!vid) return;
      vid.muted = false;
      vid.volume = 1;
      setAutoplayMutedFallback(false);
      void vid.play().catch(() => {});
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
    window.addEventListener('touchstart', handleUnlock, { once: true, passive: true });
    window.addEventListener('click', handleUnlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
    };
  }, [autoplayMutedFallback, muted]);

  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;
    ensureVideoPlay(true);
    if (canvasReady) {
      emitReadyOnce();
    }
  }, [resetKey, canvasReady]);

  return (
    <div
      className={`absolute inset-0 z-40 pointer-events-none overflow-hidden flex items-center justify-center ${className}`}
    >
      {/* Hidden or fallback source video element */}
      <video
        ref={videoRef}
        key={`${videoSrc}_${useCrossOrigin ? 'cors' : 'nocors'}`}
        src={videoSrc}
        crossOrigin={useCrossOrigin ? 'anonymous' : undefined}
        autoPlay
        playsInline
        loop={loop}
        preload="auto"
        muted={muted || autoplayMutedFallback}
        onLoadedData={() => ensureVideoPlay(false)}
        onCanPlay={() => ensureVideoPlay(false)}
        onCanPlayThrough={() => ensureVideoPlay(false)}
        onPlaying={() => {
          if (fallbackRawVideo) emitReadyOnce();
        }}
        onEnded={() => {
          if (!loop) {
            setCanvasReady(false);
            onEndedRef.current();
          }
        }}
        onError={() => {
          if (trySwitchToProxyForCors()) return;
          onFatalErrorRef.current();
        }}
        style={{
          transform: 'translate3d(0, 0, 0)',
          backfaceVisibility: 'hidden',
        }}
        className={
          fallbackRawVideo
            ? `w-full h-full object-cover object-center mix-blend-screen brightness-[1.06] contrast-[1.12] ${
                canvasReady ? 'opacity-100' : 'opacity-0'
              }`
            : 'absolute top-0 left-0 w-2 h-2 opacity-[0.001] pointer-events-none'
        }
      />

      {/* Hardware-accelerated Transparent VAP / Chroma-Keyed Canvas — Full Room Dimensions */}
      {!fallbackRawVideo && (
        <>
          <canvas
            ref={canvasRef}
            style={{
              transform: 'translate3d(0, 0, 0)',
              backfaceVisibility: 'hidden',
            }}
            className={`w-full h-full object-cover object-center transition-opacity duration-150 ${
              canvasReady ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {/* Synchronized Dynamic Mask Overlay Canvas (Auto-injected User Avatar + Display Name) */}
          <canvas
            ref={overlayCanvasRef}
            style={{
              transform: 'translate3d(0, 0, 0)',
              backfaceVisibility: 'hidden',
            }}
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-150 ${
              canvasReady ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      )}
    </div>
  );
};

const SmartMediaStage: React.FC<SmartMediaStageProps> = ({
  url,
  fallbackUrl,
  preferVideo = false,
  alt = '',
  muted = false,
  loop = false,
  durationMs = 6000,
  hasExplicitDuration = false,
  resetKey,
  vapUser,
  onReady,
  onEnded,
  className = '',
}) => {
  const cleanPrimary = normalizeMediaUrl(url);
  const cleanFallback = normalizeMediaUrl(fallbackUrl);

  const [renderAs, setRenderAs] = useState<ResolvedMediaKind>(() =>
    computeInitialKind(cleanPrimary, preferVideo)
  );
  const [activeUrl, setActiveUrl] = useState<string>(cleanPrimary);
  const [apngAutoDurationMs, setApngAutoDurationMs] = useState<number | null>(() => {
    const cached = getCachedApngInfo(cleanPrimary);
    return cached?.isApng ? cached.totalDurationMs + 150 : null;
  });
  const [ready, setReady] = useState<boolean>(false);
  const [imgReplayNonce, setImgReplayNonce] = useState<number>(0);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const loadedAtRef = useRef<number>(0);
  const readySignaledKeyRef = useRef<string | number | undefined>(undefined);
  const triedVideoFallbackRef = useRef<boolean>(false);
  const prevResetKeyRef = useRef<string | number | undefined>(resetKey);
  const onReadyRef = useRef(onReady);
  const onEndedRef = useRef(onEnded);
  onReadyRef.current = onReady;
  onEndedRef.current = onEnded;

  const revokeBlobUrl = () => {
    if (blobUrlRef.current) {
      try {
        URL.revokeObjectURL(blobUrlRef.current);
      } catch {
        // ignore revoke error
      }
      blobUrlRef.current = null;
    }
  };

  const signalReadyOnce = () => {
    setReady(true);
    if (readySignaledKeyRef.current !== resetKey) {
      readySignaledKeyRef.current = resetKey;
      onReadyRef.current?.();
    }
  };

  // Setup source synchronously before paint & swap in RAM-cached Blob URL (APNG/GIF/WebP/Video) at 0ms
  useLayoutEffect(() => {
    let cancelled = false;
    revokeBlobUrl();
    loadedAtRef.current = 0;
    readySignaledKeyRef.current = undefined;
    triedVideoFallbackRef.current = false;
    setReady(false);

    if (!cleanPrimary) {
      setActiveUrl('');
      return;
    }

    const warmMedia = getWarmMediaUrl(cleanPrimary);
    const initialKind = warmMedia ? warmMedia.kind : computeInitialKind(cleanPrimary, preferVideo);
    setRenderAs(initialKind);

    if (warmMedia) {
      if (warmMedia.isEphemeralBlob) {
        blobUrlRef.current = warmMedia.url;
      }
      setActiveUrl(warmMedia.url);
    } else {
      setActiveUrl(cleanPrimary);
    }

    if (initialKind === 'image') {
      const cached = getCachedApngInfo(cleanPrimary);
      if (cached?.isApng) {
        setApngAutoDurationMs(cached.totalDurationMs + 150);
      } else {
        setApngAutoDurationMs(null);
        void inspectApngUrl(cleanPrimary).then((info) => {
          if (cancelled || !info?.isApng) return;
          setApngAutoDurationMs(info.totalDurationMs + 150);
        });
      }
    } else {
      setApngAutoDurationMs(null);
    }

    if (
      !warmMedia &&
      detectMediaKind(cleanPrimary) === 'unknown' &&
      !getCachedResolvedMediaKind(cleanPrimary)
    ) {
      void probeAndWarmMediaUrl(cleanPrimary).then((probedKind) => {
        if (cancelled || !probedKind) return;
        setRenderAs((curr) => {
          if (curr !== probedKind) {
            loadedAtRef.current = 0;
            setReady(false);
          }
          return probedKind;
        });
        const freshlyWarmed = getWarmMediaUrl(cleanPrimary);
        if (freshlyWarmed) {
          revokeBlobUrl();
          if (freshlyWarmed.isEphemeralBlob) {
            blobUrlRef.current = freshlyWarmed.url;
          }
          setActiveUrl(freshlyWarmed.url);
        }
      });
    }

    return () => {
      cancelled = true;
      revokeBlobUrl();
    };
  }, [cleanPrimary, preferVideo]);

  const targetImageDurationMs =
    !hasExplicitDuration && apngAutoDurationMs
      ? apngAutoDurationMs
      : Math.max(1000, durationMs);

  useEffect(() => {
    if (loop || renderAs !== 'image' || !activeUrl) return;

    if (!ready) {
      const stallTimer = window.setTimeout(() => {
        onEndedRef.current?.();
      }, 20000);
      return () => window.clearTimeout(stallTimer);
    }

    if (loadedAtRef.current === 0) {
      loadedAtRef.current = Date.now();
    }

    const elapsed = Date.now() - loadedAtRef.current;
    const remainingMs = Math.max(150, targetImageDurationMs - elapsed);
    const timer = window.setTimeout(() => {
      onEndedRef.current?.();
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [renderAs, activeUrl, ready, targetImageDurationMs, loop, resetKey]);

  // Video stall guard
  useEffect(() => {
    if (loop || renderAs !== 'video' || !activeUrl || ready) return;
    const stallMs = detectMediaKind(cleanPrimary) === 'unknown' ? 2800 : 12000;
    const stallTimer = window.setTimeout(() => {
      triedVideoFallbackRef.current = true;
      if (cleanFallback && activeUrl !== cleanFallback) {
        setActiveUrl(cleanFallback);
        setRenderAs(computeInitialKind(cleanFallback, false));
      } else {
        setRenderAs('image');
      }
    }, stallMs);
    return () => window.clearTimeout(stallTimer);
  }, [renderAs, activeUrl, ready, loop, cleanFallback, cleanPrimary]);

  useLayoutEffect(() => {
    if (!activeUrl) return;
    if (renderAs === 'image' && !ready) {
      const el = imgRef.current;
      if (el && el.complete && el.naturalWidth > 0) {
        if (loadedAtRef.current === 0) {
          loadedAtRef.current = Date.now();
        }
        signalReadyOnce();
      }
    }
  }, [renderAs, activeUrl, ready, imgReplayNonce]);

  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    if (renderAs === 'image' && cleanPrimary) {
      const freshBlob = createFreshMediaBlobUrl(cleanPrimary);
      if (freshBlob && freshBlob.kind === 'image') {
        revokeBlobUrl();
        blobUrlRef.current = freshBlob.blobUrl;
        loadedAtRef.current = Date.now();
        setActiveUrl(freshBlob.blobUrl);
        if (ready) {
          signalReadyOnce();
        }
        return;
      }

      if (ready) {
        loadedAtRef.current = Date.now();
        setImgReplayNonce((n) => n + 1);
        signalReadyOnce();
      }
    }
  }, [resetKey, ready, renderAs, cleanPrimary]);

  if (!activeUrl) return null;

  if (renderAs === 'svga') {
    return (
      <SvgaCanvasPlayer
        url={activeUrl}
        loop={loop}
        mode="stage"
        durationMs={durationMs}
        hasExplicitDuration={hasExplicitDuration}
        resetKey={resetKey}
        className={className}
        onReady={signalReadyOnce}
        onEnded={() => {
          setReady(false);
          onEndedRef.current?.();
        }}
        onFatalError={() => {
          setReady(false);
          if (cleanFallback && activeUrl !== cleanFallback) {
            loadedAtRef.current = 0;
            setActiveUrl(cleanFallback);
            setRenderAs(computeInitialKind(cleanFallback, false));
          } else {
            onEndedRef.current?.();
          }
        }}
      />
    );
  }

  if (renderAs === 'video') {
    return (
      <TransparentStageVideo
        rawUrl={cleanPrimary}
        primaryUrl={activeUrl}
        muted={muted}
        loop={loop}
        resetKey={resetKey}
        vapUser={vapUser}
        className={className}
        onReady={signalReadyOnce}
        onEnded={() => {
          setReady(false);
          onEndedRef.current?.();
        }}
        onFatalError={() => {
          triedVideoFallbackRef.current = true;
          setReady(false);
          setRenderAs('image');
          void inspectApngUrl(cleanPrimary || activeUrl).then((info) => {
            if (info?.isApng) {
              setApngAutoDurationMs(info.totalDurationMs + 150);
            }
          });
        }}
      />
    );
  }

  return (
    <div
      className={`absolute inset-0 z-40 pointer-events-none overflow-hidden flex items-center justify-center ${className}`}
    >
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.16),transparent_70%)]"
        style={{ opacity: ready ? 1 : 0 }}
      />
      <img
        ref={imgRef}
        key={`${activeUrl}_${imgReplayNonce}`}
        src={activeUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => {
          if (loadedAtRef.current === 0) {
            loadedAtRef.current = Date.now();
          }
          signalReadyOnce();
        }}
        onError={() => {
          if (!triedVideoFallbackRef.current && detectMediaKind(activeUrl) === 'unknown') {
            triedVideoFallbackRef.current = true;
            setReady(false);
            setRenderAs('video');
            return;
          }
          if (cleanFallback && activeUrl !== cleanFallback) {
            setReady(false);
            loadedAtRef.current = 0;
            setActiveUrl(cleanFallback);
            setRenderAs(computeInitialKind(cleanFallback, false));
          } else {
            onEndedRef.current?.();
          }
        }}
        style={{
          transform: 'translate3d(0, 0, 0)',
          backfaceVisibility: 'hidden',
        }}
        className={`relative w-full h-full object-cover object-center drop-shadow-[0_18px_44px_rgba(0,0,0,0.6)] ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
