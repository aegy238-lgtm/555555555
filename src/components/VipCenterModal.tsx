import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Award,
  Backpack,
  Ban,
  Cake,
  CheckCircle2,
  ChevronRight,
  Coins,
  Crown,
  Gift,
  Headphones,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Megaphone,
  PhoneOff,
  Play,
  Shield,
  Smile,
  Sparkles,
  Tag,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { SmartMediaView } from './SmartMediaView';
import { VipExclusivePrivilege, VipNobleItem, VipTier } from '../types';
import { resolveTierNobleItems, resolveTierPrivileges } from '../utils/vipCatalogHelper';
import vipStageBackdrop from '../assets/images/vip_stage_backdrop_1797616871275.jpg';
import vipRoyalEmblem from '../assets/images/vip_royal_emblem_1797616870686.jpg';
import vipCrestDivider from '../assets/images/vip_crest_divider_1797616870594.jpg';
import vipChestPromo from '../assets/images/vip_chest_promo_1797616871003.jpg';

interface VipCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FiligreeHeader: React.FC<{ title: string; countText: string }> = ({ title, countText }) => (
  <div className="flex items-center justify-center gap-2.5 py-2 select-none">
    <svg width="34" height="14" viewBox="0 0 34 14" fill="none" className="text-amber-400/80 shrink-0">
      <path
        d="M32 7C25 7 22 2 16 2C12 2 10 5 13 7C15 8.5 18 7 17 5M14 9C9 11 4 9 2 6C5 5 8 7 6 10"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
    <div className="flex items-center gap-1.5 text-sm font-black tracking-wide text-amber-100">
      <span>{title}</span>
      <span className="text-amber-300 font-mono tabular-nums">{countText}</span>
    </div>
    <svg width="34" height="14" viewBox="0 0 34 14" fill="none" className="text-amber-400/80 shrink-0 scale-x-[-1]">
      <path
        d="M32 7C25 7 22 2 16 2C12 2 10 5 13 7C15 8.5 18 7 17 5M14 9C9 11 4 9 2 6C5 5 8 7 6 10"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

function renderPrivilegeIcon(priv: VipExclusivePrivilege) {
  const cls = 'w-6 h-6';
  switch (priv.id) {
    case 'privilege_gift':
      return <Gift className={cls} />;
    case 'extra_task_reward':
      return <Coins className={cls} />;
    case 'room_priority':
      return <Home className={cls} />;
    case 'exp_boost':
      return <Zap className={cls} />;
    case 'mic_emojis':
      return <Smile className={cls} />;
    case 'store_discount':
      return <Tag className={cls} />;
    case 'birthday_gift':
      return <Cake className={cls} />;
    case 'login_bonus':
      return <Award className={cls} />;
    case 'reject_strangers':
      return <PhoneOff className={cls} />;
    case 'public_chat_images':
      return <ImageIcon className={cls} />;
    case 'stealth_entry':
      return <UserCheck className={cls} />;
    case 'gif_avatar':
      return <Sparkles className={cls} />;
    case 'anti_ban':
      return <Ban className={cls} />;
    case 'anti_kick':
      return <Shield className={cls} />;
    case 'free_family':
      return <Users className={cls} />;
    case 'megaphone':
      return <Megaphone className={cls} />;
    case 'vip_support':
      return <Headphones className={cls} />;
    default:
      return <span className="text-xl leading-none">{priv.icon || '👑'}</span>;
  }
}

const NobleItemArt: React.FC<{
  item: VipNobleItem;
  tier: VipTier;
  userAvatar: string;
  userName: string;
}> = ({ item, tier, userAvatar, userName }) => {
  if (item.mediaUrl) {
    return (
      <div className="w-16 h-12 flex items-center justify-center overflow-hidden">
        <SmartMediaView
          mode="thumbnail"
          url={item.mediaUrl}
          alt={item.titleAr}
          className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(245,158,11,0.35)]"
          fallback={<span className="text-2xl">{item.icon || '👑'}</span>}
        />
      </div>
    );
  }

  switch (item.kind) {
    case 'badge':
      return (
        <div className="relative h-8 px-3 rounded-lg bg-gradient-to-r from-[#5a1212] via-[#9c2a1b] to-[#c9842b] border border-amber-300/70 shadow-[0_3px_12px_rgba(245,158,11,0.3)] flex items-center gap-1.5">
          <span className="text-xs">{tier.badgeIcon || '👑'}</span>
          <span className="text-[11px] font-black italic tracking-wider text-amber-100 drop-shadow">
            VIP{tier.level}
          </span>
        </div>
      );
    case 'frame':
      return (
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div
            className="w-10 h-10 rounded-full p-[2.5px] shadow-[0_0_16px_rgba(245,158,11,0.45)]"
            style={{
              background: `linear-gradient(135deg, ${tier.frameColor || '#fbbf24'}, #fef3c7, #b45309)`,
            }}
          >
            <img
              src={userAvatar}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover bg-stone-900"
            />
          </div>
          <Crown className="w-3.5 h-3.5 text-amber-300 absolute -top-1 drop-shadow" />
        </div>
      );
    case 'bubble':
      return (
        <div className="relative w-16 h-9 rounded-xl bg-gradient-to-r from-[#8b2b12] via-[#c45b1a] to-[#e08f2b] border border-amber-200/70 shadow-[0_3px_12px_rgba(217,119,6,0.35)] flex items-center justify-between px-2">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-200" />
          <span className="w-6 h-1 rounded-full bg-amber-100/50" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-200" />
        </div>
      );
    case 'entrance':
      return (
        <div className="relative w-18 h-7 rounded-full bg-gradient-to-r from-amber-500/20 via-amber-400/80 to-rose-700/70 border border-amber-300/70 px-2.5 flex items-center justify-center gap-1 shadow-[0_0_14px_rgba(251,191,36,0.35)]">
          <span className="text-xs">{tier.entranceIcon || '🚘'}</span>
          <span className="text-[9px] font-black text-amber-50 truncate max-w-[46px]">دخول</span>
        </div>
      );
    case 'gift_effect':
      return (
        <div className="relative w-16 h-8 rounded-full bg-gradient-to-r from-[#4b1a14] via-[#b85a20] to-[#4b1a14] border border-amber-300/60 flex items-center justify-center shadow">
          <Gift className="w-4 h-4 text-amber-200" />
        </div>
      );
    case 'profile_bg':
      return (
        <div className="relative w-11 h-12 rounded-t-xl rounded-b-md bg-gradient-to-b from-amber-500/25 via-[#2a1315] to-[#120709] border border-amber-300/55 flex flex-col items-center justify-between p-1 shadow">
          <Crown className="w-3 h-3 text-amber-300" />
          <div className="w-6 h-4 rounded bg-white/10 border border-white/15" />
        </div>
      );
    case 'car':
      return (
        <div className="w-14 h-11 rounded-xl bg-gradient-to-br from-stone-800 via-[#2a1615] to-black border border-amber-400/45 flex items-center justify-center shadow-inner">
          <span className="text-2xl drop-shadow">🏎️</span>
        </div>
      );
    case 'mic_wave':
      return (
        <div className="relative w-12 h-12 flex items-center justify-center">
          <svg viewBox="0 0 48 48" className="w-11 h-11 text-amber-300/90">
            <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 2" fill="none" />
            <circle cx="24" cy="24" r="13" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <circle cx="24" cy="24" r="6" stroke="currentColor" strokeWidth="1.4" fill="none" />
          </svg>
        </div>
      );
    case 'title_effect':
      return (
        <div
          className="text-xs font-black tracking-wide max-w-[78px] truncate drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]"
          style={{ color: tier.chatColor || '#fde68a' }}
        >
          {userName || `VIP ${tier.level}`}
        </div>
      );
    case 'gift_tag':
      return (
        <div className="w-16 h-8 rounded-lg bg-gradient-to-r from-stone-800 via-amber-500/30 to-stone-800 border border-amber-300/45 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-amber-200" />
        </div>
      );
    case 'home_cover':
      return (
        <div className="w-11 h-12 rounded-xl bg-gradient-to-b from-amber-900/40 via-[#1d0b0e] to-black border border-amber-400/50 flex flex-col items-center justify-center gap-1 p-1">
          <Shield className="w-4 h-4 text-amber-300" />
          <div className="w-5 h-1 rounded-full bg-amber-300/60" />
        </div>
      );
    default:
      return <span className="text-2xl">{item.icon || '👑'}</span>;
  }
};

export const VipCenterModal: React.FC<VipCenterModalProps> = ({ isOpen, onClose }) => {
  const { vipTiers, currentUser, purchaseVip, setActiveModal } = useApp();

  const visibleTiers = useMemo(() => {
    const enabled = vipTiers.filter((t) => t.enabled !== false);
    return enabled.length > 0 ? enabled : vipTiers;
  }, [vipTiers]);

  const [selectedVipLevel, setSelectedVipLevel] = useState<number>(
    currentUser.vipLevel > 0 ? currentUser.vipLevel : visibleTiers[0]?.level || 1
  );
  const [durationMonths, setDurationMonths] = useState<number>(1);
  const [showHelpSheet, setShowHelpSheet] = useState(false);
  const [previewNobleItem, setPreviewNobleItem] = useState<VipNobleItem | null>(null);
  const [selectedPrivilege, setSelectedPrivilege] = useState<VipExclusivePrivilege | null>(null);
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

  const nobleItems = resolveTierNobleItems(currentTier);
  const privileges = resolveTierPrivileges(currentTier);
  const unlockedNobleCount = nobleItems.filter((item) => item.unlocked).length;
  const unlockedPrivCount = privileges.filter((priv) => priv.unlocked).length;
  const totalUnlockedCount = unlockedNobleCount + unlockedPrivCount;

  const discountMultiplier = durationMonths === 3 ? 0.9 : durationMonths === 12 ? 0.75 : 1.0;
  const totalCost = Math.round(currentTier.coinCostMonthly * durationMonths * discountMultiplier);
  const durationDays = durationMonths * 30;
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
        days: durationDays,
      });
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 font-tajawal select-none"
    >
      <div className="relative w-full max-w-[430px] h-[100dvh] md:h-[min(890px,calc(100dvh-1.5rem))] bg-[#120507] md:border md:border-amber-500/35 md:rounded-[28px] shadow-[0_0_60px_rgba(120,25,25,0.45)] overflow-hidden flex flex-col text-white">
        {/* Live Preview Overlay for any Noble Appearance item */}
        {previewNobleItem && (
          <div
            onClick={() => setPreviewNobleItem(null)}
            className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[390px] rounded-3xl bg-gradient-to-b from-[#240a0e] to-[#110406] border border-amber-400/45 p-5 shadow-2xl text-center space-y-4 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setPreviewNobleItem(null)}
                aria-label="إغلاق المعاينة"
                className="absolute top-3 left-3 z-20 w-10 h-10 rounded-full bg-black/60 border border-white/15 text-stone-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-xs font-bold text-amber-300/90">
                VIP {currentTier.level} · {currentTier.nameAr}
              </div>
              <h3 className="text-base font-black text-white">{previewNobleItem.titleAr}</h3>

              {previewNobleItem.mediaUrl &&
              (previewNobleItem.kind === 'entrance' ||
                previewNobleItem.kind === 'car' ||
                previewNobleItem.kind === 'gift_effect') ? (
                <div className="relative w-full h-56 rounded-2xl bg-black/60 border border-amber-500/25 overflow-hidden">
                  <SmartMediaView
                    mode="stage"
                    url={previewNobleItem.mediaUrl}
                    muted={false}
                    loop={true}
                  />
                </div>
              ) : previewNobleItem.kind === 'frame' ? (
                <div className="relative w-32 h-32 mx-auto flex items-center justify-center my-2">
                  <div className="relative z-10 w-[72px] h-[72px] rounded-full overflow-hidden border-2 border-amber-400/70">
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {(previewNobleItem.mediaUrl || currentTier.frameUrl) && (
                    <SmartMediaView
                      mode="thumbnail"
                      url={previewNobleItem.mediaUrl || currentTier.frameUrl}
                      alt={previewNobleItem.titleAr}
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[116px] h-[116px] object-contain z-20"
                      fallback={null}
                    />
                  )}
                </div>
              ) : previewNobleItem.kind === 'bubble' ? (
                <div className="py-4 flex justify-center">
                  {previewNobleItem.mediaUrl || currentTier.bubbleUrl ? (
                    <div className="relative inline-flex items-center justify-center min-w-[200px] min-h-[48px] rounded-2xl px-6 py-3 overflow-hidden shadow-lg">
                      <SmartMediaView
                        mode="thumbnail"
                        url={previewNobleItem.mediaUrl || currentTier.bubbleUrl}
                        alt={previewNobleItem.titleAr}
                        className="absolute inset-0 w-full h-full object-fill"
                        fallback={null}
                      />
                      <span
                        className="relative z-10 text-xs font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                        style={{ color: currentTier.chatColor || '#ffffff' }}
                      >
                        أهلاً بكم في غرفتي الملكية ✨
                      </span>
                    </div>
                  ) : (
                    <div
                      className="rounded-2xl px-5 py-2.5 bg-gradient-to-r from-[#7f2314] via-[#b8531b] to-[#d98727] border border-amber-200/70 text-xs font-bold shadow-lg"
                      style={{ color: currentTier.chatColor || '#fef3c7' }}
                    >
                      أهلاً بكم في غرفتي الملكية ✨
                    </div>
                  )}
                </div>
              ) : previewNobleItem.mediaUrl ? (
                <div className="w-44 h-44 mx-auto rounded-2xl bg-black/40 border border-amber-400/30 p-3 flex items-center justify-center overflow-hidden">
                  <SmartMediaView
                    mode="thumbnail"
                    url={previewNobleItem.mediaUrl}
                    alt={previewNobleItem.titleAr}
                    className="w-full h-full object-contain"
                    fallback={<span className="text-4xl">{previewNobleItem.icon || '👑'}</span>}
                  />
                </div>
              ) : (
                <div className="py-4 flex justify-center">
                  <NobleItemArt
                    item={previewNobleItem}
                    tier={currentTier}
                    userAvatar={currentUser.avatar}
                    userName={currentUser.displayName}
                  />
                </div>
              )}

              <div className="text-xs text-stone-300">
                {previewNobleItem.unlocked
                  ? `متاح ومفعل تلقائياً لعضوية VIP ${currentTier.level}`
                  : `غير متاح في VIP ${currentTier.level} — قم بالترقية لرتبة أعلى لفتحه`}
              </div>
            </div>
          </div>
        )}

        {/* Exclusive Privilege Info Popover */}
        {selectedPrivilege && (
          <div
            onClick={() => setSelectedPrivilege(null)}
            className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[350px] rounded-3xl bg-gradient-to-b from-[#230b0e] to-[#120406] border border-amber-400/40 p-5 text-center space-y-3 shadow-2xl"
            >
              <div className="w-16 h-16 mx-auto rounded-full border-2 border-amber-400/70 bg-amber-500/15 flex items-center justify-center text-amber-200 overflow-hidden">
                {selectedPrivilege.mediaUrl ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={selectedPrivilege.mediaUrl}
                    alt={selectedPrivilege.titleAr}
                    className="w-full h-full object-contain"
                    fallback={renderPrivilegeIcon(selectedPrivilege)}
                  />
                ) : (
                  renderPrivilegeIcon(selectedPrivilege)
                )}
              </div>
              <h4 className="text-sm font-black text-amber-200">{selectedPrivilege.titleAr}</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                {selectedPrivilege.descAr || 'امتياز حصري لكبار الشخصيات وأصحاب الرتب الملكية.'}
              </p>
              <div className="text-[11px] font-bold text-amber-300/90">
                {selectedPrivilege.unlocked
                  ? `مفعل ضمن باقة VIP ${currentTier.level}`
                  : `يُفتح في مستويات VIP الأعلى`}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPrivilege(null)}
                className="w-full min-h-[42px] rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
              >
                حسناً
              </button>
            </div>
          </div>
        )}

        {/* Help Sheet */}
        {showHelpSheet && (
          <div
            onClick={() => setShowHelpSheet(false)}
            className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-3xl bg-[#1c090c] border border-amber-400/40 p-5 space-y-3 text-right shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowHelpSheet(false)}
                  className="w-9 h-9 rounded-full bg-white/10 text-stone-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
                <h4 className="text-sm font-black text-amber-300">دليل مركز امتيازات VIP</h4>
              </div>
              <ul className="space-y-2 text-xs text-stone-200 leading-relaxed">
                <li>• عند تفعيل أي رتبة VIP، تُضاف الإطارات والدخوليات وفقاعة الدردشة والأوسمة تلقائياً إلى حقيبتك.</li>
                <li>• رصيدك الحالي:{' '}
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {currentUser.coins.toLocaleString()}
                  </span>{' '}
                  كوينز.
                </li>
                <li>• يمكنك الضغط على أي مظهر نبيل أو امتياز لمعاينته ومعرفة تفاصيله قبل التفعيل.</li>
              </ul>
              <button
                type="button"
                onClick={() => {
                  setShowHelpSheet(false);
                  onClose();
                  setActiveModal('wallet');
                }}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs"
              >
                فتح المحفظة وشحن الرصيد
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Full VIP Experience (Matching Screenshot Structure) */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
          {/* Dark Crimson Royal Theater Stage & Top Controls */}
          <div className="relative overflow-hidden bg-[#190507]">
            <img
              src={vipStageBackdrop}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-bottom opacity-85"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-[#140507]" />

            {/* Top Header Row (< VIP ?) */}
            <div className="relative z-20 flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1">
              <button
                type="button"
                onClick={onClose}
                aria-label="رجوع"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-200 hover:text-amber-200 transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>

              <h2 className="text-base font-black tracking-wide text-stone-100">VIP</h2>

              <button
                type="button"
                onClick={() => setShowHelpSheet(true)}
                aria-label="معلومات VIP"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-300 hover:text-amber-200 transition-colors"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Horizontal VIP Levels Strip (VIP1 ... VIPN) */}
            <div className="relative z-20 px-3 border-b border-amber-500/15 bg-black/25 backdrop-blur-[2px]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {visibleTiers.map((tier) => {
                  const isSelected = currentTier.level === tier.level;
                  return (
                    <button
                      key={tier.level}
                      type="button"
                      onClick={() => setSelectedVipLevel(tier.level)}
                      className={`relative min-h-[44px] px-3.5 flex items-center justify-center gap-1.5 text-xs whitespace-nowrap shrink-0 transition-colors ${
                        isSelected
                          ? 'text-amber-300 font-black'
                          : 'text-stone-400/80 font-bold hover:text-stone-200'
                      }`}
                    >
                      {isSelected && (
                        <span className="pointer-events-none absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
                      )}
                      <span>VIP{tier.level}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero 3D Crest + Pedestal & Privileges Plaque */}
            <div className="relative z-10 pt-5 pb-9 px-4 flex flex-col items-center">
              {/* Glowing Metallic VIP Crest */}
              <button
                type="button"
                onClick={() => {
                  const frameOrEntrance =
                    nobleItems.find((i) => i.kind === 'entrance' && i.mediaUrl) ||
                    nobleItems.find((i) => i.kind === 'frame') ||
                    nobleItems[0];
                  if (frameOrEntrance) setPreviewNobleItem(frameOrEntrance);
                }}
                className="relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-full"
              >
                <div className="pointer-events-none absolute -inset-4 rounded-full bg-amber-500/20 blur-2xl" />
                {currentTier.emblemUrl ? (
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <SmartMediaView
                      mode="thumbnail"
                      url={currentTier.emblemUrl}
                      alt={currentTier.nameAr}
                      className="w-full h-full object-contain drop-shadow-[0_12px_28px_rgba(245,158,11,0.55)]"
                      fallback={
                        <img
                          src={vipRoyalEmblem}
                          alt={currentTier.nameAr}
                          referrerPolicy="no-referrer"
                          className="w-36 h-36 object-contain rounded-full mix-blend-screen"
                        />
                      }
                    />
                  </div>
                ) : (
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <img
                      src={vipRoyalEmblem}
                      alt={currentTier.nameAr}
                      referrerPolicy="no-referrer"
                      className="w-36 h-36 object-contain rounded-full mix-blend-screen drop-shadow-[0_10px_28px_rgba(245,158,11,0.5)] transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="absolute bottom-2.5 px-3 py-0.5 rounded-md bg-gradient-to-b from-[#7a1e18] to-[#3f0c0b] border border-amber-300/80 text-[11px] font-black italic tracking-wider text-amber-200 shadow-lg">
                      VIP{currentTier.level}
                    </span>
                  </div>
                )}
              </button>

              {/* Pedestal Front Privileges Counter */}
              <div className="mt-7 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#2c1512]/90 via-[#422019]/95 to-[#2c1512]/90 border border-amber-500/35 shadow-[0_6px_20px_rgba(0,0,0,0.75)] flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono tabular-nums">Privileges {totalUnlockedCount}</span>
                <span aria-hidden="true" className="text-amber-400/50">·</span>
                <span className="text-amber-100">{currentTier.nameAr}</span>
              </div>
            </div>
          </div>

          {/* Rounded Body Container with Ornate Crown Crest Divider */}
          <div className="relative -mt-5 rounded-t-[26px] bg-gradient-to-b from-[#1a080b] via-[#140608] to-[#0d0405] border-t border-amber-400/35 px-3.5 pt-7 pb-6 space-y-7">
            {/* Overlapping Royal Winged Crest Ornament */}
            <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 w-56 h-16 flex items-center justify-center overflow-hidden">
              <img
                src={vipCrestDivider}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain mix-blend-screen opacity-95"
              />
            </div>

            {/* Post-Purchase Backpack Delivery Banner */}
            {deliveredVipBanner && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/55 p-3.5 space-y-2.5 text-right shadow-xl">
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                  <div>
                    <div className="text-xs font-black">
                      تم تفعيل {deliveredVipBanner.nameAr} (VIP {deliveredVipBanner.level}) بنجاح
                    </div>
                    <div className="text-[11px] text-emerald-100/90">
                      تم تسليم جميع المقتنيات داخل حقيبتك لمدة {deliveredVipBanner.days} يوم.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveModal('backpack');
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2"
                >
                  <Backpack className="w-4 h-4" />
                  <span>افتح الحقيبة الآن</span>
                </button>
              </div>
            )}

            {/* SECTION 1: المظهر النبيل (3-column showcase grid) */}
            <section className="space-y-4">
              <FiligreeHeader
                title="المظهر النبيل"
                countText={`${unlockedNobleCount}/${nobleItems.length}`}
              />

              <div className="grid grid-cols-3 gap-x-2.5 gap-y-5">
                {nobleItems.map((item) => {
                  const hasPlayIndicator = Boolean(item.previewable || item.mediaUrl);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreviewNobleItem(item)}
                      className={`group flex flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl p-1 transition-transform active:scale-95 ${
                        item.unlocked ? 'opacity-100' : 'grayscale opacity-50'
                      }`}
                    >
                      <div className="h-14 w-full flex items-center justify-center">
                        <NobleItemArt
                          item={item}
                          tier={currentTier}
                          userAvatar={currentUser.avatar}
                          userName={currentUser.displayName}
                        />
                      </div>

                      {hasPlayIndicator ? (
                        <span className="mt-1 mb-1 w-4 h-4 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-stone-300">
                          <Play className="w-2 h-2 fill-current" />
                        </span>
                      ) : (
                        <span className="mt-1 mb-1 h-4" aria-hidden="true" />
                      )}

                      <span className="text-[11px] leading-snug font-semibold text-stone-200 line-clamp-2 max-w-[104px]">
                        {item.titleAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* SECTION 2: امتيازات حصرية (3-column circular medallion grid) */}
            <section className="space-y-4 pt-1">
              <FiligreeHeader
                title="امتيازات حصرية"
                countText={`${unlockedPrivCount}/${privileges.length}`}
              />

              <div className="grid grid-cols-3 gap-x-2.5 gap-y-5">
                {privileges.map((priv) => (
                  <button
                    key={priv.id}
                    type="button"
                    onClick={() => setSelectedPrivilege(priv)}
                    className={`flex flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl p-1 transition-transform active:scale-95 ${
                      priv.unlocked ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <div className="relative">
                      <div
                        className={`w-14 h-14 rounded-full flex items-center justify-center p-0.5 transition-all ${
                          priv.unlocked
                            ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-amber-800 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                            : 'bg-white/15'
                        }`}
                      >
                        <div
                          className={`w-full h-full rounded-full flex items-center justify-center overflow-hidden ${
                            priv.unlocked
                              ? 'bg-gradient-to-b from-[#2b140c] to-[#170908] text-amber-200 border border-amber-200/35'
                              : 'bg-[#1c1113] text-stone-400 border border-white/10'
                          }`}
                        >
                          {priv.mediaUrl ? (
                            <SmartMediaView
                              mode="thumbnail"
                              url={priv.mediaUrl}
                              alt={priv.titleAr}
                              className="w-8 h-8 object-contain"
                              fallback={renderPrivilegeIcon(priv)}
                            />
                          ) : (
                            renderPrivilegeIcon(priv)
                          )}
                        </div>
                      </div>

                      {priv.previewable && (
                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#241210] border border-amber-400/50 flex items-center justify-center text-amber-200">
                          <Play className="w-2 h-2 fill-current" />
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-2.5 text-[11px] leading-snug font-semibold line-clamp-2 max-w-[104px] ${
                        priv.unlocked ? 'text-amber-100' : 'text-stone-400'
                      }`}
                    >
                      {priv.titleAr}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Sticky Bottom Royal Purchase Bar (Compact <= 15% mobile height) */}
        <div className="shrink-0 bg-[#120607]/95 border-t border-amber-500/25 px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#2c2614] via-[#4a4120] to-[#332c15] border border-amber-400/35 p-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.65)]">
            {/* Chest & Bonus Strip */}
            <div className="flex items-center gap-2 flex-1 min-w-0 pr-1">
              <img
                src={vipChestPromo}
                alt=""
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover shrink-0 border border-amber-300/40"
              />
              <div className="min-w-0 text-right">
                <div className="text-[11px] font-black text-amber-200 truncate">
                  {currentTier.promoNoteAr || 'الوصول المجاني إلى الأنشطة المعينة'}
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  {[
                    { m: 1, label: '30 يوم' },
                    { m: 3, label: '90 يوم' },
                    { m: 12, label: '365 يوم' },
                  ].map((d) => (
                    <button
                      key={d.m}
                      type="button"
                      onClick={() => setDurationMonths(d.m)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap transition-colors ${
                        durationMonths === d.m
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-black/35 text-amber-100/75 hover:text-amber-100'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Activate / Price CTA */}
            <button
              type="button"
              onClick={handleSubscribe}
              className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-black text-xs shadow-[0_0_18px_rgba(251,191,36,0.4)] hover:brightness-105 active:scale-95 transition-all shrink-0 flex flex-col items-center justify-center leading-tight"
            >
              <span className="font-mono tabular-nums">
                {durationDays} يوم / {totalCost.toLocaleString()} 🪙
              </span>
              <span className="text-[10px] font-extrabold text-amber-950/90">
                {hasEnoughCoins ? `تفعيل VIP${currentTier.level}` : 'شحن الرصيد'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
