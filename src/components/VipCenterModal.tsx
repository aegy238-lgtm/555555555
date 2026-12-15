import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { X, Sparkles, Backpack, CheckCircle2 } from 'lucide-react';
import { SmartMediaView } from './SmartMediaView';

interface VipCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VipCenterModal: React.FC<VipCenterModalProps> = ({ isOpen, onClose }) => {
  const { vipTiers, currentUser, purchaseVip, setActiveModal } = useApp();

  const visibleTiers = React.useMemo(() => {
    const enabled = vipTiers.filter((t) => t.enabled !== false);
    return enabled.length > 0 ? enabled : vipTiers;
  }, [vipTiers]);

  const [selectedVipLevel, setSelectedVipLevel] = useState<number>(
    currentUser.vipLevel > 0 ? currentUser.vipLevel : visibleTiers[0]?.level || 4
  );
  const [durationMonths, setDurationMonths] = useState<number>(1);
  const [previewEntrance, setPreviewEntrance] = useState(false);
  const [deliveredVipBanner, setDeliveredVipBanner] = useState<{
    level: number;
    nameAr: string;
    days: number;
  } | null>(null);

  useEffect(() => {
    if (visibleTiers.length > 0 && !visibleTiers.some((t) => t.level === selectedVipLevel)) {
      setSelectedVipLevel(visibleTiers[0].level);
    }
  }, [visibleTiers, selectedVipLevel]);

  if (!isOpen) return null;

  const currentTier = visibleTiers.find((v) => v.level === selectedVipLevel) || visibleTiers[0];
  if (!currentTier) return null;

  const discountMultiplier = durationMonths === 3 ? 0.9 : durationMonths === 12 ? 0.75 : 1.0;
  const totalCost = Math.round(currentTier.coinCostMonthly * durationMonths * discountMultiplier);
  const hasEnoughCoins = currentUser.coins >= totalCost;

  const handleSubscribe = () => {
    if (!hasEnoughCoins) {
      onClose();
      setActiveModal('wallet');
      return;
    }
    const success = purchaseVip(currentTier.level, durationMonths);
    if (success) {
      setDeliveredVipBanner({
        level: currentTier.level,
        nameAr: currentTier.nameAr,
        days: durationMonths * 30,
      });
    }
  };

  const privilegedGrid = [
    { icon: '👑', title: 'تاج وإطار 3D ملكي', desc: `إطار ${currentTier.nameAr} المضيء في جميع الغرف` },
    { icon: currentTier.entranceIcon, title: 'دخولية أسطورية', desc: currentTier.entranceName },
    { icon: '🍭', title: 'مضاعف هدايا الحظ', desc: `زيادة نسبة ربح 66X و 188X بنسبة +${currentTier.level * 5}%` },
    { icon: '🛡️', title: 'حصانة ضد الطرد والكتم', desc: 'حماية كاملة داخل الغرف الصوتية العامة' },
    { icon: '💬', title: 'فقاعة دردشة ذهبية', desc: 'رسائلك تظهر بلون ذهبي مشع في شات الغرفة' },
    { icon: '⚡', title: 'تسريع خبرة الحساب', desc: `+${currentTier.level * 10}% نقاط خبرة إضافية عند إرسال الهدايا` },
    { icon: '🕵️', title: 'دخول متخفي للغرف', desc: 'إمكانية تصفح الغرف والملفات بدون ظهور في الزوار' },
    { icon: '🎁', title: 'صندوق هدايا VIP يومي', desc: `${currentTier.level * 1500} كوينزات هدية مجانية يومياً` },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 font-tajawal select-none">
      <div className="w-full max-w-[430px] h-[100dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-gradient-to-b from-[#1a130c] via-[#120d08] to-[#0c0805] md:border md:border-amber-500/50 md:rounded-[28px] shadow-[0_0_50px_rgba(245,158,11,0.3)] overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] text-white">
        {previewEntrance && currentTier.entranceVideoUrl && (
          <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto">
            <div className="relative w-full max-w-[430px] h-[100dvh] max-h-[100dvh] md:h-[min(900px,calc(100dvh-1.5rem))] md:rounded-[30px] md:border md:border-amber-500/25 bg-[#090c14]/90 overflow-hidden shadow-2xl">
              <SmartMediaView
                mode="stage"
                url={currentTier.entranceVideoUrl}
                muted={false}
                loop={false}
                onEnded={() => setPreviewEntrance(false)}
              />
              <button
                type="button"
                onClick={() => setPreviewEntrance(false)}
                className="absolute top-5 left-5 z-[80] px-4 py-2 rounded-full bg-black/80 border border-amber-400/40 text-amber-200 text-xs font-black flex items-center gap-1.5"
              >
                <X className="w-4 h-4" />
                <span>إغلاق المعاينة</span>
              </button>
            </div>
          </div>
        )}

        {/* Top Royal Header */}
        <div className="px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 bg-gradient-to-r from-amber-950/90 via-stone-900 to-amber-950/90 border-b border-amber-500/30 flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-stone-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-base font-black bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-300 bg-clip-text text-transparent">
              مركز امتيازات VIP الملكي
            </span>
            <span className="text-xl">💎</span>
          </div>

          <button
            onClick={() => {
              onClose();
              setActiveModal('wallet');
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-mono font-bold"
          >
            <span>{currentUser.coins.toLocaleString()}</span>
            <span>🪙</span>
          </button>
        </div>

        {/* Horizontal VIP Selector */}
        <div className="px-3 py-2.5 bg-black/60 border-b border-amber-500/20 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {visibleTiers.map((tier) => {
            const isSelected = selectedVipLevel === tier.level;
            const isUnlocked = currentUser.vipLevel >= tier.level;

            return (
              <button
                key={tier.level}
                onClick={() => setSelectedVipLevel(tier.level)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.6)] scale-105'
                    : isUnlocked
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-white/5 text-stone-400 border border-white/10'
                }`}
              >
                {tier.badgeUrl ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={tier.badgeUrl}
                    alt={tier.nameAr}
                    className="w-4 h-4 object-contain"
                    fallback={<span>{tier.badgeIcon}</span>}
                  />
                ) : (
                  <span>{tier.badgeIcon}</span>
                )}
                <span>VIP {tier.level}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 3D Animated Emblem Card */}
          <div className="relative rounded-3xl p-5 bg-gradient-to-br from-amber-900/40 via-[#1f150b] to-amber-950/60 border-2 border-amber-400/70 shadow-2xl overflow-hidden flex flex-col items-center text-center">
            <div className="absolute -top-12 inset-x-0 h-28 bg-amber-400/20 blur-2xl pointer-events-none" />

            {/* Live Entrance Preview Banner */}
            {previewEntrance && (
              <div className="mb-3 w-full py-2 px-3 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-2 animate-bounce shadow-lg">
                <span className="text-xl">{currentTier.entranceIcon}</span>
                <span>
                  وصل الآن {currentUser.displayName} على متن {currentTier.entranceName}!
                </span>
              </div>
            )}

            {/* 3D Crest + User Avatar + Optional Custom VIP Frame (Exact Store Frame Proportion) */}
            <div className="relative w-28 h-28 flex items-center justify-center mb-3">
              <div
                className={
                  currentTier.frameUrl
                    ? 'relative z-10 w-[68px] h-[68px] rounded-full overflow-hidden'
                    : 'relative z-10 w-[76px] h-[76px] rounded-full p-1 shadow-[0_0_30px_rgba(245,158,11,0.7)] flex items-center justify-center'
                }
                style={
                  currentTier.frameUrl
                    ? undefined
                    : { backgroundColor: currentTier.frameColor || '#f59e0b' }
                }
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className={
                    currentTier.frameUrl
                      ? 'w-full h-full rounded-full object-cover'
                      : 'w-full h-full rounded-full object-cover border-2 border-slate-950'
                  }
                />
              </div>
              {currentTier.frameUrl && (
                <SmartMediaView
                  mode="thumbnail"
                  url={currentTier.frameUrl}
                  alt={currentTier.nameAr}
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[112px] h-[112px] object-contain z-20 drop-shadow-[0_6px_18px_rgba(245,180,45,0.3)]"
                  fallback={null}
                />
              )}
              {!currentTier.frameUrl && (
                <span className="absolute -top-2 z-30 text-2xl drop-shadow">👑</span>
              )}
              <span className="absolute -bottom-1 z-30 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-xs border border-white shadow">
                VIP {currentTier.level}
              </span>
            </div>

            <h3 className="text-lg font-black text-amber-300 mt-1">{currentTier.nameAr}</h3>
            <p className="text-xs text-stone-300 mt-0.5">
              الدخولية الملكية:{' '}
              <span className="text-yellow-300 font-bold">
                {currentTier.entranceName} {currentTier.entranceIcon}
              </span>
            </p>

            <button
              onClick={() => setPreviewEntrance(!previewEntrance)}
              className="mt-3 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-amber-300/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>معاينة دخولية الغرفة الحية</span>
            </button>
          </div>

          {/* Custom Admin Perks Pills */}
          {Array.isArray(currentTier.perks) && currentTier.perks.length > 0 && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-1.5 text-right">
              <div className="text-xs font-black text-amber-300">المميزات الخاصة بهذه الرتبة</div>
              <div className="flex flex-wrap gap-1.5">
                {currentTier.perks.map((perk, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-xl bg-black/40 border border-amber-400/25 text-[11px] font-bold text-amber-100"
                  >
                    ✨ {perk}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 8 3D VIP Privileges Grid */}
          <div className="space-y-2">
            <h4 className="text-xs font-black text-amber-300 text-right px-1">
              المزايا الحصرية لعضوية VIP {currentTier.level} ({privilegedGrid.length} امتيازات)
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              {privilegedGrid.map((perk, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl p-3 bg-white/5 border border-amber-500/25 flex items-start gap-2.5 text-right"
                >
                  <div className="flex-1">
                    <div className="text-xs font-black text-amber-200">{perk.title}</div>
                    <div className="text-[10px] text-stone-400 leading-snug mt-0.5">{perk.desc}</div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-lg shrink-0">
                    {perk.icon}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Backpack Bundle Preview — Items Delivered Immediately on Purchase */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/12 to-black/40 border border-amber-400/35 p-3.5 space-y-2.5 text-right">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                تُنزل تلقائياً في الحقيبة 🎒
              </span>
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <span>محتويات الحقيبة المشمولة مع VIP {currentTier.level}</span>
                <Backpack className="w-4 h-4" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                {
                  label: 'إطار ملكي',
                  icon: '👑',
                  media: currentTier.frameUrl,
                },
                {
                  label: 'دخولية',
                  icon: currentTier.entranceIcon || '🚘',
                  media: currentTier.entranceVideoUrl,
                },
                {
                  label: 'وسام VIP',
                  icon: currentTier.badgeIcon || '🏅',
                  media: currentTier.badgeUrl,
                },
                {
                  label: currentTier.bubbleName || 'فقاعة كتابة',
                  icon: '💬',
                  media: currentTier.bubbleUrl,
                },
              ].map((bItem, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-black/45 border border-amber-400/20 p-2 flex flex-col items-center gap-1 text-center"
                >
                  <div className="w-10 h-10 rounded-lg bg-amber-500/15 flex items-center justify-center overflow-hidden">
                    {bItem.media ? (
                      <SmartMediaView
                        mode="thumbnail"
                        url={bItem.media}
                        alt={bItem.label}
                        className="w-full h-full object-contain"
                        fallback={<span className="text-xl">{bItem.icon}</span>}
                      />
                    ) : (
                      <span className="text-xl">{bItem.icon}</span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-amber-100 leading-tight">
                    {bItem.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Post-Purchase Backpack Delivery Confirmation Banner */}
          {deliveredVipBanner && (
            <div className="rounded-2xl bg-emerald-500/15 border-2 border-emerald-400/60 p-4 space-y-3 text-right shadow-xl">
              <div className="flex items-center justify-end gap-2 text-emerald-300">
                <div className="text-right">
                  <div className="text-sm font-black">
                    تم تفعيل {deliveredVipBanner.nameAr} (VIP {deliveredVipBanner.level}) بنجاح! 🎉
                  </div>
                  <div className="text-[11px] text-emerald-100/90 mt-0.5">
                    تم تنزيل جميع محتويات VIP (الإطار، الدخولية، الوسام، وفقاعة الدردشة) داخل حقيبتك لمدة{' '}
                    {deliveredVipBanner.days} يوم.
                  </div>
                </div>
                <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-400" />
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveModal('backpack');
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition"
              >
                <Backpack className="w-4 h-4" />
                <span>افتح الحقيبة الآن لارتداء محتويات VIP</span>
              </button>
            </div>
          )}

          {/* Duration Selector */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { m: 1, label: 'شهر واحد', tag: 'عادي' },
              { m: 3, label: '3 أشهر', tag: 'خصم 10%' },
              { m: 12, label: 'سنة كاملة', tag: 'خصم 25%' },
            ].map((d) => (
              <button
                key={d.m}
                onClick={() => setDurationMonths(d.m)}
                className={`rounded-2xl p-2.5 border text-center transition-all ${
                  durationMonths === d.m
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-md'
                    : 'bg-white/5 border-white/10 text-stone-400'
                }`}
              >
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-400 text-slate-950">
                  {d.tag}
                </span>
                <div className="text-xs font-black mt-1">{d.label}</div>
              </button>
            ))}
          </div>

        </div>

        {/* Footer Subscribe Action */}
        <div className="p-3.5 bg-black/90 border-t border-amber-500/30 flex items-center justify-between gap-3">
          <button
            onClick={handleSubscribe}
            className="flex-1 py-3 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 font-black text-sm shadow-[0_0_20px_rgba(251,191,36,0.5)] hover:opacity-95 active:scale-95 transition-all"
          >
            {hasEnoughCoins
              ? `تفعيل VIP ${currentTier.level} وتنزيل المحتويات`
              : `شحن الكوينز لتفعيل VIP ${currentTier.level}`}
          </button>

          <div className="text-right shrink-0">
            <div className="text-[10px] text-stone-400">التكلفة الإجمالية</div>
            <div className="text-sm font-black text-amber-400 font-mono">
              {totalCost.toLocaleString()} 🪙
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
