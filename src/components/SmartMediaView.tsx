import React, { useEffect, useRef, useState } from 'react';
import { detectMediaKind, normalizeMediaUrl } from '../utils/mediaFormats';

export interface SmartMediaVapUser {
  avatarUrl?: string;
  displayName?: string;
  secondaryAvatarUrl?: string;
  secondaryName?: string;
}

export interface SmartMediaViewProps {
  mode?: 'stage' | 'thumbnail' | 'cover' | 'inline';
  url?: string | null;
  fallbackUrl?: string | null;
  preferVideo?: boolean;
  alt?: string;
  className?: string;
  objectFit?: 'contain' | 'cover' | 'fill';
  loop?: boolean;
  muted?: boolean;
  durationMs?: number;
  hasExplicitDuration?: boolean;
  resetKey?: string | number;
  vapUser?: SmartMediaVapUser;
  fallback?: React.ReactNode;
  onReady?: () => void;
  onEnded?: () => void;
}

export const SmartMediaView: React.FC<SmartMediaViewProps> = ({
  mode = 'thumbnail',
  url,
  fallbackUrl,
  preferVideo,
  alt = '',
  className,
  objectFit,
  loop = false,
  muted = true,
  durationMs,
  hasExplicitDuration = false,
  resetKey,
  fallback = null,
  onReady,
  onEnded,
}) => {
  const cleanUrl = normalizeMediaUrl(url);
  const cleanFallbackUrl = normalizeMediaUrl(fallbackUrl);
  const [activeUrl, setActiveUrl] = useState<string>(cleanUrl || cleanFallbackUrl);
  const [failed, setFailed] = useState<boolean>(false);
  const svgaContainerRef = useRef<HTMLDivElement | null>(null);
  const onReadyRef = useRef(onReady);
  const onEndedRef = useRef(onEnded);
  onReadyRef.current = onReady;
  onEndedRef.current = onEnded;

  useEffect(() => {
    setActiveUrl(cleanUrl || cleanFallbackUrl);
    setFailed(false);
  }, [cleanUrl, cleanFallbackUrl, resetKey]);

  const kind = activeUrl ? detectMediaKind(activeUrl) : 'unknown';
  const isVideo = preferVideo === true || (preferVideo === undefined && kind === 'video');
  const isSvga = kind === 'svga';

  // Stage auto-end timer for non-video media (or explicit duration override)
  useEffect(() => {
    if (mode !== 'stage' || loop || !activeUrl || failed) return;
    if (isVideo && !hasExplicitDuration) return;

    const ms =
      typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 0
        ? durationMs
        : 5000;
    const timer = window.setTimeout(() => {
      onEndedRef.current?.();
    }, ms);
    return () => window.clearTimeout(timer);
  }, [mode, loop, activeUrl, failed, isVideo, hasExplicitDuration, durationMs, resetKey]);

  // SVGA playback via svgaplayerweb
  useEffect(() => {
    if (!isSvga || !activeUrl || failed || !svgaContainerRef.current) return;

    let cancelled = false;
    let playerInstance: { clear?: () => void; stopAnimation?: () => void } | null = null;

    void import('svgaplayerweb')
      .then((SVGA) => {
        if (cancelled || !svgaContainerRef.current) return;
        const PlayerCtor = SVGA.Player || (SVGA as unknown as { default?: { Player: typeof SVGA.Player } }).default?.Player;
        const ParserCtor = SVGA.Parser || (SVGA as unknown as { default?: { Parser: typeof SVGA.Parser } }).default?.Parser;
        if (!PlayerCtor || !ParserCtor) {
          throw new Error('SVGA module missing Player/Parser');
        }

        const player = new PlayerCtor(svgaContainerRef.current);
        playerInstance = player;
        player.loops = loop ? 0 : 1;
        player.clearsAfterStop = false;
        if (!loop && mode === 'stage') {
          player.onFinished(() => {
            if (!cancelled) onEndedRef.current?.();
          });
        }

        const parser = new ParserCtor();
        parser.load(
          activeUrl,
          (videoItem: unknown) => {
            if (cancelled) return;
            player.setVideoItem(videoItem as Parameters<typeof player.setVideoItem>[0]);
            player.startAnimation();
            onReadyRef.current?.();
          },
          () => {
            if (cancelled) return;
            if (cleanFallbackUrl && activeUrl !== cleanFallbackUrl) {
              setActiveUrl(cleanFallbackUrl);
            } else {
              setFailed(true);
            }
          }
        );
      })
      .catch(() => {
        if (cancelled) return;
        if (cleanFallbackUrl && activeUrl !== cleanFallbackUrl) {
          setActiveUrl(cleanFallbackUrl);
        } else {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      try {
        playerInstance?.stopAnimation?.();
        playerInstance?.clear?.();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [isSvga, activeUrl, failed, loop, mode, cleanFallbackUrl, resetKey]);

  const handleError = () => {
    if (cleanFallbackUrl && activeUrl !== cleanFallbackUrl) {
      setActiveUrl(cleanFallbackUrl);
    } else {
      setFailed(true);
    }
  };

  if (!activeUrl || failed) {
    return <>{fallback}</>;
  }

  const fitClass =
    objectFit === 'cover'
      ? 'object-cover'
      : objectFit === 'fill'
      ? 'object-fill'
      : 'object-contain';

  const stageWrapperClass =
    mode === 'stage'
      ? 'pointer-events-none absolute inset-0 z-[55] flex items-center justify-center overflow-hidden'
      : '';

  const mediaClass =
    className ||
    (mode === 'stage'
      ? `w-full h-full ${fitClass}`
      : `w-full h-full ${fitClass}`);

  if (isSvga) {
    const el = (
      <div
        ref={svgaContainerRef}
        aria-label={alt}
        className={mediaClass}
      />
    );
    return mode === 'stage' && !className ? (
      <div className={stageWrapperClass}>{el}</div>
    ) : (
      el
    );
  }

  if (isVideo) {
    const videoEl = (
      <video
        key={`${activeUrl}_${resetKey ?? ''}`}
        src={activeUrl}
        poster={cleanFallbackUrl || undefined}
        autoPlay
        playsInline
        loop={loop}
        muted={muted}
        className={mediaClass}
        onCanPlay={() => onReadyRef.current?.()}
        onEnded={() => {
          if (!loop) onEndedRef.current?.();
        }}
        onError={handleError}
      />
    );
    return mode === 'stage' && !className ? (
      <div className={stageWrapperClass}>{videoEl}</div>
    ) : (
      videoEl
    );
  }

  const imgEl = (
    <img
      key={`${activeUrl}_${resetKey ?? ''}`}
      src={activeUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      className={mediaClass}
      onLoad={() => onReadyRef.current?.()}
      onError={handleError}
    />
  );

  return mode === 'stage' && !className ? (
    <div className={stageWrapperClass}>{imgEl}</div>
  ) : (
    imgEl
  );
};
