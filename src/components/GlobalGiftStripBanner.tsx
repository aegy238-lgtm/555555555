import React, { useEffect, useState } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SmartMediaView } from './SmartMediaView';
import { detectMediaKind } from '../utils/mediaFormats';
import { inspectVapUrl } from '../utils/vapEngine';

export const GlobalGiftStripBanner: React.FC = () => {
  const { globalGiftStripEvent, stripsConfig } = useApp();
  const [vapHasMasks, setVapHasMasks] = useState<boolean>(false);

  const cfg = globalGiftStripEvent?.stripConfig || stripsConfig.globalGiftStrip;
  const mediaUrl = cfg.mediaUrl?.trim() || '';
  const mediaKind = mediaUrl ? detectMediaKind(mediaUrl) : 'unknown';

  useEffect(() => {
    if (!mediaUrl || mediaKind !== 'video') {
      setVapHasMasks(false);
      return;
    }
    let cancelled = false;
    void inspectVapUrl(mediaUrl)
      .then((info) => {
        if (!cancelled) {
          setVapHasMasks(Boolean(info.hasVapMetadata || info.isDualAlpha));
        }
      })
      .catch(() => {
        if (!cancelled) setVapHasMasks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mediaUrl, mediaKind]);

  if (!globalGiftStripEvent) return null;

  const durationMs = Math.max(
    1000,
    Math.min(20000, Math.round((cfg.durationSec || 2) * 1000))
  );
  const displayMode = cfg.displayMode || 'auto';
  const showOverlayCards =
    displayMode === 'overlay_cards' ||
    (displayMode === 'auto' && (!mediaUrl || mediaKind !== 'video' || !vapHasMasks));

  const accentColor = cfg.accentColor || '#f59e0b';
  const textColor = cfg.textColor || '#ffffff';
  const motionClass =
    cfg.scrollMotion === 'float_top' ? 'animate-gift-strip-float' : 'animate-gift-strip-marquee';

  return (
    <div
      key={globalGiftStripEvent.id}
      dir="rtl"
      style={{ animationDuration: `${durationMs}ms` }}
      className={`fixed top-[max(0.65rem,env(safe-area-inset-top))] inset-x-2 z-[126] pointer-events-none flex justify-center font-tajawal ${motionClass}`}
      role="status"
      aria-live="polite"
    >
      <div
        className="relative w-full max-w-[422px] h-[72px] sm:h-[78px] overflow-hidden rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md flex items-center"
        style={{
          background: mediaUrl
            ? 'rgba(10, 12, 22, 0.72)'
            : `linear-gradient(110deg, #1b0f26f0 0%, #311542f0 48%, #160c24f0 100%)`,
          border: `1.5px solid ${accentColor}99`,
          boxShadow: `0 10px 34px ${accentColor}44`,
        }}
      >
        {/* Uploaded Strip Layer (Any format: VAP/AVP MP4, SVGA, APNG, GIF, WebP, PNG) */}
        {mediaUrl && (
          <div className="absolute inset-0 z-0 pointer-events-none">
            <SmartMediaView
              mode="stage"
              url={mediaUrl}
              preferVideo={mediaKind === 'video'}
              objectFit="contain"
              loop={true}
              muted={true}
              durationMs={durationMs}
              hasExplicitDuration={true}
              vapUser={{
                avatarUrl: globalGiftStripEvent.senderAvatar,
                displayName: globalGiftStripEvent.senderName,
                secondaryAvatarUrl:
                  globalGiftStripEvent.receiverAvatar || globalGiftStripEvent.senderAvatar,
                secondaryName: globalGiftStripEvent.receiverName,
              }}
              alt={globalGiftStripEvent.giftName}
              className="w-full h-full object-contain"
              fallback={null}
            />
          </div>
        )}

        {/* Adaptive Typography & Avatars Layer */}
        {showOverlayCards && (
          <div className="relative z-10 w-full h-full px-3 flex items-center justify-between gap-2.5 bg-gradient-to-l from-black/55 via-black/35 to-black/55">
            {/* Sender Avatar */}
            <div className="relative shrink-0 flex items-center">
              <div
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full p-[2px] shadow-lg"
                style={{
                  background: `linear-gradient(135deg, ${accentColor}, #fde68a)`,
                }}
              >
                {globalGiftStripEvent.senderAvatar ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={globalGiftStripEvent.senderAvatar}
                    alt={globalGiftStripEvent.senderName}
                    className="w-full h-full rounded-full object-cover bg-slate-900"
                    fallback={
                      <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-xs font-black text-amber-300">
                        {globalGiftStripEvent.senderName.slice(0, 1)}
                      </div>
                    }
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-xs font-black text-amber-300">
                    {globalGiftStripEvent.senderName.slice(0, 1)}
                  </div>
                )}
              </div>
              <span
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-slate-950 flex items-center justify-center shadow"
                style={{ backgroundColor: accentColor }}
              >
                <Crown className="w-2.5 h-2.5" />
              </span>
            </div>

            {/* Auto-aligned Text Banner */}
            <div className="flex-1 min-w-0 text-center space-y-0.5 px-1">
              <div
                className="text-[11.5px] sm:text-xs font-black leading-tight truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                style={{ color: textColor }}
              >
                <span>{globalGiftStripEvent.senderName}</span>
                <span className="mx-1 text-[10px] font-bold opacity-85">أهدى</span>
                <span style={{ color: accentColor }}>{globalGiftStripEvent.giftName}</span>
                {globalGiftStripEvent.count > 1 && (
                  <span className="mx-1 font-mono tabular-nums" style={{ color: accentColor }}>
                    ×{globalGiftStripEvent.count}
                  </span>
                )}
                <span className="mx-1 text-[10px] font-bold opacity-85">إلى</span>
                <span>{globalGiftStripEvent.receiverName}</span>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-200/90 truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                <Sparkles className="w-3 h-3 shrink-0" style={{ color: accentColor }} />
                {cfg.showRoomName !== false && globalGiftStripEvent.roomTitle && (
                  <span className="truncate max-w-[170px]">{globalGiftStripEvent.roomTitle}</span>
                )}
                {(globalGiftStripEvent.totalCoins ?? 0) > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-full bg-black/45 border border-white/15 font-mono tabular-nums text-[9.5px]"
                    style={{ color: accentColor }}
                  >
                    🪙 {(globalGiftStripEvent.totalCoins ?? 0).toLocaleString('en-US')}
                  </span>
                )}
              </div>
            </div>

            {/* Gift Icon + Receiver Avatar */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-black/45 border border-white/15 flex items-center justify-center overflow-hidden shadow">
                {globalGiftStripEvent.giftImageUrl ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={globalGiftStripEvent.giftImageUrl}
                    alt={globalGiftStripEvent.giftName}
                    className="w-7 h-7 object-contain"
                    fallback={<span className="text-lg">{globalGiftStripEvent.giftIcon || '🎁'}</span>}
                  />
                ) : (
                  <span className="text-lg leading-none">
                    {globalGiftStripEvent.giftIcon || '🎁'}
                  </span>
                )}
              </div>

              {globalGiftStripEvent.receiverAvatar && (
                <div
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full p-[2px] shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, #f472b6, ${accentColor})`,
                  }}
                >
                  <SmartMediaView
                    mode="thumbnail"
                    url={globalGiftStripEvent.receiverAvatar}
                    alt={globalGiftStripEvent.receiverName}
                    className="w-full h-full rounded-full object-cover bg-slate-900"
                    fallback={
                      <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-xs font-black text-pink-300">
                        {globalGiftStripEvent.receiverName.slice(0, 1)}
                      </div>
                    }
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
