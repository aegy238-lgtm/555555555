import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  MessageCircle,
  Gift,
  Heart,
  Check,
  Edit3,
  ShieldCheck,
  Shield,
  Ban,
  Copy,
  Volume2,
  VolumeX,
  Info,
  AtSign,
  ChevronLeft,
  Award,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { GiftModal } from './GiftModal';
import { SmartMediaView } from './SmartMediaView';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ShowcaseSection = 'none' | 'achievements' | 'medals' | 'collectibles';

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const {
    viewingProfileUser,
    currentUser,
    storeItems,
    vipTiers,
    users,
    setActiveModal,
    activeRoom,
    isRoomOwner,
    canManageRoom,
    toggleRoomModerator,
    banUserFromRoom,
    sendRoomMessage,
    updateUserProfile,
  } = useApp();

  const [isFollowing, setIsFollowing] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioText, setBioText] = useState('');
  const [roomActionMsg, setRoomActionMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [mutedPreview, setMutedPreview] = useState(false);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseSection>('none');
  const [showGiftModal, setShowGiftModal] = useState(false);

  // Always resolve freshest user record from state so newly equipped profile cards/medals appear immediately
  const liveUser = useMemo(() => {
    if (!viewingProfileUser) return null;
    if (viewingProfileUser.id === currentUser.id) return currentUser;
    return users.find((u) => u.id === viewingProfileUser.id) || viewingProfileUser;
  }, [viewingProfileUser, currentUser, users]);

  useEffect(() => {
    setRoomActionMsg(null);
    setCopiedId(false);
    setShowInfoPanel(false);
    setActiveShowcase('none');
    setIsEditingBio(false);
    setShowGiftModal(false);
  }, [viewingProfileUser?.id, isOpen]);

  if (!isOpen || !liveUser) return null;

  const isMe = liveUser.id === currentUser.id;

  const liveVipTier =
    liveUser.vipLevel > 0 ? vipTiers.find((t) => t.level === liveUser.vipLevel) : undefined;

  const userProfileCard = liveUser.activeProfileCardId
    ? storeItems.find((i) => i.type === 'profile_card' && i.id === liveUser.activeProfileCardId)
    : undefined;

  const userFrame = liveUser.activeFrameId
    ? storeItems.find((i) => i.type === 'frame' && i.id === liveUser.activeFrameId)
    : undefined;

  const resolvedProfileCardUrl =
    userProfileCard?.previewUrl?.trim() ||
    (liveUser.activeProfileCardId !== '' ? liveVipTier?.profileBgUrl?.trim() || '' : '');
  const resolvedFrameUrl =
    userFrame?.previewUrl?.trim() ||
    (liveUser.activeFrameId !== '' ? liveVipTier?.frameUrl?.trim() || '' : '');

  const equippedBadgeIds = Array.from(
    new Set([
      ...(Array.isArray(liveUser.activeBadgeIds) ? liveUser.activeBadgeIds : []),
      ...(liveUser.activeBadgeId ? [liveUser.activeBadgeId] : []),
    ].filter(Boolean))
  );

  const equippedBadges = equippedBadgeIds
    .map((id) => storeItems.find((i) => i.type === 'badge' && i.id === id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const userBadge = equippedBadges[0];

  const userEntrance = liveUser.activeEntranceId
    ? storeItems.find((i) => i.type === 'entrance' && i.id === liveUser.activeEntranceId)
    : undefined;

  const isOwnerOfActiveRoom = Boolean(activeRoom && activeRoom.ownerId === liveUser.id);
  const isModOfActiveRoom = Boolean(activeRoom && activeRoom.moderators.includes(liveUser.id));
  const roleLabel = isOwnerOfActiveRoom
    ? 'القائد'
    : isModOfActiveRoom
    ? 'مشرف'
    : liveUser.agencyRole === 'owner'
    ? 'مالك وكالة'
    : liveUser.agencyName
    ? liveUser.agencyName
    : liveUser.vipLevel >= 6
    ? 'إمبراطور'
    : 'عضو مميز';

  const medalRank = Math.max(1, 30 - Math.min(29, liveUser.vipLevel * 2 + Math.floor(liveUser.level / 10)));
  const charmLevel = Math.max(1, Math.min(99, Math.round(liveUser.level * 0.45 + liveUser.vipLevel * 3)));

  const canModerateTarget = Boolean(
    activeRoom &&
      !isMe &&
      liveUser.id !== activeRoom.ownerId &&
      (isRoomOwner(activeRoom) || canManageRoom(activeRoom))
  );

  const handleCopyId = () => {
    try {
      void navigator.clipboard?.writeText(liveUser.userCode);
    } catch {
      // ignore
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSaveBio = () => {
    const trimmed = bioText.trim();
    if (isMe) {
      updateUserProfile({ bio: trimmed });
    }
    setIsEditingBio(false);
    setRoomActionMsg('تم حفظ النبذة الشخصية بنجاح.');
  };

  const handleTagUser = () => {
    if (activeRoom) {
      sendRoomMessage(`@${liveUser.displayName} `);
      onClose();
    } else {
      try {
        void navigator.clipboard?.writeText(`@${liveUser.displayName}`);
      } catch {
        // ignore
      }
      setRoomActionMsg(`تم نسخ منشن @${liveUser.displayName}`);
    }
  };

  const handleOpenGift = () => {
    setShowGiftModal(true);
  };

  const toggleShowcase = (sec: ShowcaseSection) => {
    setActiveShowcase((prev) => (prev === sec ? 'none' : sec));
  };

  const hasCustomProfileCard = Boolean(resolvedProfileCardUrl);

  return (
    <>
      <div
        dir="rtl"
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/68 backdrop-blur-[3px] animate-in fade-in duration-200 font-tajawal"
      >
        {/* Outer wrapper: borderless top-aligned layout for custom uploaded profile cards, winged crest for default */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative w-full max-w-[430px] animate-in slide-in-from-bottom-6 duration-250 ${
            hasCustomProfileCard ? 'pt-0' : 'pt-14'
          }`}
        >
          {/* Floating Avatar Crest (Default Card Only; Custom Profile Cards place avatar lower over the main card body) */}
          {!hasCustomProfileCard && (
            <div className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-center">
              <div className="relative w-48 h-32 flex items-center justify-center">
                {/* Imperial Golden Wings Emblem only on default card */}
                {!resolvedFrameUrl && (
                  <svg
                    viewBox="0 0 260 140"
                    className="absolute inset-0 w-full h-full drop-shadow-[0_6px_16px_rgba(120,53,15,0.65)]"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="wingGold" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fff7c2" />
                        <stop offset="38%" stopColor="#f5c542" />
                        <stop offset="72%" stopColor="#d97706" />
                        <stop offset="100%" stopColor="#92400e" />
                      </linearGradient>
                      <linearGradient id="wingCrimson" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#7f1d1d" />
                        <stop offset="50%" stopColor="#dc2626" />
                        <stop offset="100%" stopColor="#991b1b" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M98 76 L14 34 L34 62 L18 74 L56 84 L38 100 L96 96 Z"
                      fill="url(#wingGold)"
                      stroke="#78350f"
                      strokeWidth="2"
                    />
                    <path
                      d="M95 82 L30 50 L46 72 L94 92 Z"
                      fill="url(#wingCrimson)"
                      opacity="0.88"
                    />
                    <path
                      d="M162 76 L246 34 L226 62 L242 74 L204 84 L222 100 L164 96 Z"
                      fill="url(#wingGold)"
                      stroke="#78350f"
                      strokeWidth="2"
                    />
                    <path
                      d="M165 82 L230 50 L214 72 L166 92 Z"
                      fill="url(#wingCrimson)"
                      opacity="0.88"
                    />
                    <path
                      d="M104 34 L118 14 L130 28 L142 14 L156 34 Z"
                      fill="url(#wingGold)"
                      stroke="#78350f"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M92 106 L168 106 L178 124 L82 124 Z"
                      fill="url(#wingCrimson)"
                      stroke="url(#wingGold)"
                      strokeWidth="2.5"
                    />
                  </svg>
                )}

                {/* Circular User Avatar */}
                <div
                  className={
                    resolvedFrameUrl
                      ? 'relative z-20 w-[78px] h-[78px] rounded-full overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
                      : 'relative z-20 w-[84px] h-[84px] rounded-full p-[2.5px] bg-gradient-to-b from-white/95 via-amber-200/85 to-amber-500/80 shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
                  }
                >
                  <SmartMediaView
                    mode="thumbnail"
                    url={liveUser.avatar}
                    alt={liveUser.displayName}
                    className="w-full h-full rounded-full object-cover bg-slate-900"
                  />
                </div>

                {/* Equipped Custom Avatar Frame Overlay (Store or VIP) */}
                {resolvedFrameUrl && (
                  <SmartMediaView
                    mode="thumbnail"
                    url={resolvedFrameUrl}
                    alt={userFrame?.nameAr || `VIP ${liveUser.vipLevel}`}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[128px] h-[128px] object-contain z-30 drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
                    fallback={null}
                  />
                )}
              </div>
            </div>
          )}

          {/* Main Profile Card Body (borderless — tall background stays high up at top) */}
          <div
            className={`relative overflow-hidden text-white ${
              hasCustomProfileCard
                ? 'rounded-none sm:rounded-[24px] bg-transparent min-h-[74dvh] sm:min-h-[600px] flex flex-col'
                : 'rounded-t-[30px] sm:rounded-[30px] shadow-[0_-12px_45px_rgba(0,0,0,0.68)]'
            }`}
          >
            {/* Layer 1: Background Image (Custom Uploaded Profile Card / VIP Theme OR Royal Golden Imperial Paper) */}
            {hasCustomProfileCard && resolvedProfileCardUrl ? (
              <div className="absolute inset-0 z-0 pointer-events-none select-none">
                <SmartMediaView
                  mode="thumbnail"
                  url={resolvedProfileCardUrl}
                  alt={userProfileCard?.nameAr || liveVipTier?.nameAr || 'خلفية الملف الشخصي'}
                  className="w-full h-full object-cover object-top"
                  fallback={null}
                />
                {/* Bottom-only soft readability fade so transparent PNG top crests stay crisp & unobstructed */}
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/68 via-black/25 to-transparent" />
              </div>
            ) : (
              <div
                className="absolute inset-0 z-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 12%, #fff1a8 0%, #eab93c 26%, #c68816 58%, #8f5709 86%, #5f3404 100%)',
                }}
              >
                {/* Ornate Golden Filigree / Dragon Motif Overlay */}
                <svg
                  viewBox="0 0 440 420"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full opacity-25 mix-blend-overlay pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 70 Q55 30 95 95 T135 200 Q90 250 40 310 L0 350 Z"
                    fill="#fff8d6"
                  />
                  <path
                    d="M440 70 Q385 30 345 95 T305 200 Q350 250 400 310 L440 350 Z"
                    fill="#fff8d6"
                  />
                  <circle cx="220" cy="40" r="130" fill="none" stroke="#fff7c2" strokeWidth="2" strokeDasharray="6 6" />
                </svg>
                <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#fff5be]/45 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#3a1f02]/90 via-[#5a3204]/55 to-transparent" />
              </div>
            )}

            {/* Top Utility Buttons for Default Card */}
            {!hasCustomProfileCard && (
              <div className="relative z-30 flex items-center justify-between px-4 pt-3.5">
                <button
                  type="button"
                  onClick={() => setShowInfoPanel((v) => !v)}
                  aria-label="معلومات وإدارة"
                  title="معلومات المستخدم"
                  className="w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px]"
                >
                  <Info className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMutedPreview((v) => !v)}
                    aria-label="الصوت"
                    title={mutedPreview ? 'تشغيل الصوت' : 'كتم الصوت'}
                    className="w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px]"
                  >
                    {mutedPreview ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="إغلاق"
                    className="w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Main Foreground Content (On custom profile cards: pushed lower down so upper profile artwork shines unobstructed) */}
            <div
              className={`relative z-20 px-4 pb-5 text-center max-h-[82dvh] overflow-y-auto flex-1 flex flex-col gap-3.5 ${
                hasCustomProfileCard ? 'justify-end pt-[22dvh] sm:pt-[175px]' : 'justify-between pt-9'
              }`}
            >
              <div className="space-y-3">
                {/* Lowered Avatar + Flanking Utility Buttons for Custom Uploaded Profile Cards */}
                {hasCustomProfileCard && (
                  <div className="relative flex items-end justify-between px-0.5 pt-2 pb-1">
                    <button
                      type="button"
                      onClick={() => setShowInfoPanel((v) => !v)}
                      aria-label="معلومات وإدارة"
                      title="معلومات المستخدم"
                      className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px] mb-2"
                    >
                      <Info className="w-4 h-4" />
                    </button>

                    {/* Centered User Avatar Sitting Cleanly Lower Over Profile Card */}
                    <div className="relative w-28 h-[88px] flex items-center justify-center">
                      <div className="relative z-20 w-[82px] h-[82px] rounded-full p-[2.5px] bg-gradient-to-b from-white/95 via-amber-200/85 to-amber-500/80 shadow-[0_8px_24px_rgba(0,0,0,0.6)] overflow-hidden">
                        <SmartMediaView
                          mode="thumbnail"
                          url={liveUser.avatar}
                          alt={liveUser.displayName}
                          className="w-full h-full rounded-full object-cover bg-slate-900"
                        />
                      </div>
                      {resolvedFrameUrl && (
                        <SmartMediaView
                          mode="thumbnail"
                          url={resolvedFrameUrl}
                          alt={userFrame?.nameAr || `VIP ${liveUser.vipLevel}`}
                          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120px] h-[120px] object-contain z-30 drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
                          fallback={null}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mb-2">
                      <button
                        type="button"
                        onClick={() => setMutedPreview((v) => !v)}
                        aria-label="الصوت"
                        title={mutedPreview ? 'تشغيل الصوت' : 'كتم الصوت'}
                        className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px]"
                      >
                        {mutedPreview ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="إغلاق"
                        className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 text-white flex items-center justify-center transition-colors backdrop-blur-[2px]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              {/* Name + Gender + Role Tag */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <h3 className="text-xl font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] tracking-tight">
                    {liveUser.displayName}
                  </h3>

                  {/* Gender Emblem */}
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black shadow-md border border-white/50 ${
                      liveUser.gender === 'female'
                        ? 'bg-gradient-to-tr from-pink-500 to-rose-400 text-white'
                        : 'bg-gradient-to-tr from-sky-500 to-blue-400 text-white'
                    }`}
                  >
                    {liveUser.gender === 'female' ? '♀' : '♂'}
                  </span>

                  {/* Role / Clan Ribbon */}
                  <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#172554]/90 via-[#1e3a8a]/90 to-[#1e40af]/90 border border-amber-300/65 text-[11px] font-black text-amber-200 shadow-md">
                    {roleLabel}
                  </span>
                </div>

                {/* Copyable ID + SID Row */}
                <div className="flex items-center justify-center gap-2 text-xs">
                  <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-indigo-600 to-violet-600 border border-amber-300/60 text-[10px] font-black font-mono text-white shadow">
                    SID
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1.5 font-mono tabular-nums font-black text-sm text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] hover:text-amber-200 transition-colors"
                  >
                    <span>{liveUser.userCode}</span>
                    {copiedId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-white/85" />
                    )}
                  </button>
                  {copiedId && (
                    <span className="text-[10px] font-bold text-emerald-200 bg-black/45 px-2 py-0.5 rounded-md">
                      تم النسخ
                    </span>
                  )}
                </div>
              </div>

              {/* Medals, VIP & Level Badges Strip (الأوسمة والشارات) */}
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {/* VIP Level Shield / Custom VIP Badge */}
                {liveVipTier?.badgeUrl?.trim() ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={liveVipTier.badgeUrl.trim()}
                    alt={`VIP${liveUser.vipLevel}`}
                    className="h-6 w-auto max-w-[68px] object-contain drop-shadow"
                    fallback={
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#3a0f08] via-[#7c1d10] to-[#3a0f08] border border-amber-300/80 text-[11px] font-black font-mono text-amber-200 shadow-md">
                        <span>👑</span>
                        <span>VIP{liveUser.vipLevel}</span>
                      </span>
                    }
                  />
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#3a0f08] via-[#7c1d10] to-[#3a0f08] border border-amber-300/80 text-[11px] font-black font-mono text-amber-200 shadow-md">
                    <span>👑</span>
                    <span>VIP{liveUser.vipLevel}</span>
                  </span>
                )}

                {/* Wealth / User Level Shield */}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#1e3a8a] to-[#3730a3] border border-amber-300/70 text-[11px] font-black font-mono tabular-nums text-white shadow-md">
                  <span>⚜️</span>
                  <span>{liveUser.level}</span>
                </span>

                {/* Charm / Heart Level Shield */}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#9d174d] to-[#be185d] border border-pink-300/75 text-[11px] font-black font-mono tabular-nums text-white shadow-md">
                  <span>💖</span>
                  <span>{charmLevel}</span>
                </span>

                {/* All Equipped Store Medals / Badges (الأوسمة المرتداة — يدعم ارتداء عدة أوسمة) */}
                {equippedBadges.map((badge) => (
                  <span
                    key={badge.id}
                    title={badge.nameAr}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#2e1065]/90 via-[#4c1d95]/90 to-[#2e1065]/90 border border-amber-300/80 text-[11px] font-black text-amber-200 shadow-md"
                  >
                    {badge.previewUrl ? (
                      <SmartMediaView
                        mode="thumbnail"
                        url={badge.previewUrl}
                        alt={badge.nameAr}
                        className="w-5 h-5 object-contain"
                        fallback={<span>{badge.icon}</span>}
                      />
                    ) : (
                      <span>{badge.icon}</span>
                    )}
                    {equippedBadges.length <= 3 && (
                      <span className="max-w-[78px] truncate">{badge.nameAr}</span>
                    )}
                  </span>
                ))}

                {liveUser.countryFlag && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-black/35 border border-white/20 text-[11px] font-bold">
                    {liveUser.countryFlag}
                  </span>
                )}
              </div>

              {/* Medal Rank Emerald Banner (ترتيب الوسام) */}
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#064e3b] via-[#047857] to-[#065f46] border border-emerald-300/70 shadow-lg text-xs font-black text-emerald-100">
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  <span>ترتيب الوسام: {medalRank}</span>
                </div>
                {liveUser.agencyName && (
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#271b0d] to-[#3f2b12] border border-amber-300/65 shadow-lg text-[11px] font-black text-amber-200">
                    <span>💎</span>
                    <span>{liveUser.agencyName}</span>
                  </div>
                )}
              </div>

              {/* 3 Showcase Cards Row (إنجازات / وسام / المقتنيات) matching reference screenshot */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => toggleShowcase('achievements')}
                  className={`min-h-[46px] px-2.5 rounded-2xl border flex items-center justify-between gap-1 shadow-md transition-all ${
                    activeShowcase === 'achievements'
                      ? 'bg-[#fff8d8] border-amber-500 text-amber-950 scale-[1.02]'
                      : 'bg-[#fff9e6]/95 hover:bg-[#fff9e6] border-amber-300/80 text-[#593305]'
                  }`}
                >
                  <span className="text-xs font-black truncate">إنجازات</span>
                  <ChevronLeft className="w-4 h-4 text-amber-700 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => toggleShowcase('medals')}
                  className={`min-h-[46px] px-2 rounded-2xl border flex items-center justify-between gap-1 shadow-md transition-all ${
                    activeShowcase === 'medals'
                      ? 'bg-[#e0f2fe] border-sky-400 text-slate-900 scale-[1.02]'
                      : 'bg-gradient-to-r from-[#d6eeff] to-[#f0f9ff] border-sky-300/80 text-[#0c4a6e]'
                  }`}
                >
                  <span className="text-xs font-black truncate">
                    وسام {equippedBadges.length > 1 ? `(${equippedBadges.length})` : ''}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {equippedBadges.length > 0 ? (
                      <div className="flex items-center -space-x-1.5 space-x-reverse">
                        {equippedBadges.slice(0, 3).map((b) =>
                          b.previewUrl ? (
                            <img
                              key={b.id}
                              src={b.previewUrl}
                              alt={b.nameAr}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 object-contain drop-shadow"
                            />
                          ) : (
                            <span key={b.id} className="text-sm">{b.icon}</span>
                          )
                        )}
                      </div>
                    ) : (
                      <span className="text-base">🏅</span>
                    )}
                    <ChevronLeft className="w-3.5 h-3.5 text-sky-700" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => toggleShowcase('collectibles')}
                  className={`min-h-[46px] px-2 rounded-2xl border flex items-center justify-between gap-1 shadow-md transition-all ${
                    activeShowcase === 'collectibles'
                      ? 'bg-white border-amber-400 text-slate-900 scale-[1.02]'
                      : 'bg-white/95 hover:bg-white border-white/80 text-slate-800'
                  }`}
                >
                  <span className="text-xs font-black truncate">المقتنيات</span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {userProfileCard?.previewUrl ? (
                      <img
                        src={userProfileCard.previewUrl}
                        alt={userProfileCard.nameAr}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-md object-cover border border-amber-400"
                      />
                    ) : (
                      <span className="text-base">👑</span>
                    )}
                    <ChevronLeft className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                </button>
              </div>

              {/* Expandable Showcase Drawer (Achievements / Medals / Collectibles / Info) */}
              {(activeShowcase !== 'none' || showInfoPanel) && (
                <div className="p-3 rounded-2xl bg-black/55 backdrop-blur-md border border-amber-300/35 text-right space-y-2.5 text-xs animate-in fade-in duration-150">
                  {(activeShowcase === 'achievements' || showInfoPanel) && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10">
                          <div className="font-mono font-black text-amber-300 tabular-nums">
                            {liveUser.followersCount.toLocaleString('en-US')}
                          </div>
                          <div className="text-[10px] text-slate-200">المتابعون</div>
                        </div>
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10">
                          <div className="font-mono font-black text-amber-300 tabular-nums">
                            {liveUser.followingCount.toLocaleString('en-US')}
                          </div>
                          <div className="text-[10px] text-slate-200">يتابع</div>
                        </div>
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10">
                          <div className="font-mono font-black text-amber-300 tabular-nums">
                            {liveUser.friendsCount.toLocaleString('en-US')}
                          </div>
                          <div className="text-[10px] text-slate-200">الأصدقاء</div>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/8 border border-white/10">
                        <div className="text-[10px] font-bold text-amber-200 mb-1">النبذة التعريفية:</div>
                        <p className="text-white/90 leading-relaxed">
                          {liveUser.bio || 'لا توجد نبذة شخصية بعد.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {activeShowcase === 'medals' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-300">
                          الأوسمة المفعلة ({equippedBadges.length})
                        </span>
                        {isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              setActiveModal('store');
                            }}
                            className="text-[11px] font-bold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                          >
                            <ShoppingBag className="w-3 h-3" />
                            <span>تصفح ورفع الأوسمة</span>
                          </button>
                        )}
                      </div>
                      {equippedBadges.length > 0 ? (
                        <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-0.5">
                          {equippedBadges.map((badge) => (
                            <div
                              key={badge.id}
                              className="flex items-center gap-2 p-2 rounded-xl bg-white/10 border border-amber-300/30"
                            >
                              {badge.previewUrl ? (
                                <img
                                  src={badge.previewUrl}
                                  alt={badge.nameAr}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-lg object-contain bg-black/40 p-1 shrink-0"
                                />
                              ) : (
                                <span className="text-2xl shrink-0">{badge.icon}</span>
                              )}
                              <div className="min-w-0">
                                <div className="font-black text-white text-[11px] truncate">
                                  {badge.nameAr}
                                </div>
                                <div className="text-[9px] text-amber-200/80 truncate">
                                  وسام شرف مفعل
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-300 text-center py-2">
                          لا توجد أوسمة مرتداة حالياً — يمكنك ارتداء أكثر من وسام في نفس الوقت من الحقيبة أو المتجر.
                        </div>
                      )}
                    </div>
                  )}

                  {activeShowcase === 'collectibles' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-300">مقتنيات البروفايل الحالية</span>
                        {isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              setActiveModal('store');
                            }}
                            className="text-[11px] font-bold text-amber-200 hover:text-white inline-flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>تغيير ورق البروفايل</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10 space-y-1">
                          <div className="text-[10px] text-amber-200">ورق البروفايل</div>
                          <div className="font-bold text-white truncate text-[11px]">
                            {userProfileCard?.nameAr || 'الذهبي الملكي'}
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10 space-y-1">
                          <div className="text-[10px] text-amber-200">الإطار</div>
                          <div className="font-bold text-white truncate text-[11px]">
                            {userFrame?.nameAr || 'الأجنحة الذهبية'}
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-white/8 border border-white/10 space-y-1">
                          <div className="text-[10px] text-amber-200">الدخولية</div>
                          <div className="font-bold text-white truncate text-[11px]">
                            {userEntrance?.nameAr || `VIP ${liveUser.vipLevel}`}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Inline Bio Editor (When editing own bio) */}
              {isMe && isEditingBio && (
                <div className="p-3 rounded-2xl bg-black/60 border border-amber-300/40 space-y-2 text-right">
                  <textarea
                    rows={2}
                    value={bioText}
                    onChange={(e) => setBioText(e.target.value)}
                    placeholder="اكتب نبذتك التعريفية هنا..."
                    className="w-full rounded-xl bg-slate-950/90 border border-white/15 p-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveBio}
                      className="flex-1 min-h-[36px] rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                    >
                      حفظ النبذة
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingBio(false)}
                      className="px-4 min-h-[36px] rounded-xl bg-white/10 text-white font-bold text-xs"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}

              {/* Self Profile Quick Customization Bar */}
              {isMe && !isEditingBio && (
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setActiveModal('store');
                    }}
                    className="min-h-[40px] rounded-xl bg-black/40 hover:bg-black/55 border border-amber-300/50 text-amber-100 font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
                    <span>تخصيص ورق البروفايل والأوسمة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBioText(liveUser.bio || '');
                      setIsEditingBio(true);
                    }}
                    className="min-h-[40px] rounded-xl bg-black/40 hover:bg-black/55 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                    <span>تعديل نبذتي</span>
                  </button>
                </div>
              )}

              {/* Room Owner / Moderator Quick Controls inside Active Room (Preserved) */}
              {canModerateTarget && activeRoom && (
                <div className="p-2.5 rounded-2xl bg-black/55 border border-amber-300/30 space-y-2 text-right">
                  <div className="text-[10px] font-bold text-amber-200">
                    إدارة العضو داخل الغرفة ({activeRoom.title})
                  </div>
                  <div className="flex items-center gap-2">
                    {isRoomOwner(activeRoom) && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = toggleRoomModerator(activeRoom.id, liveUser.id);
                          setRoomActionMsg(res.message);
                        }}
                        className={`flex-1 min-h-[38px] px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors ${
                          activeRoom.moderators.includes(liveUser.id)
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                            : 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                        }`}
                      >
                        {activeRoom.moderators.includes(liveUser.id) ? (
                          <>
                            <Shield className="w-3.5 h-3.5" />
                            <span>سحب الإشراف</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>منح إشراف</span>
                          </>
                        )}
                      </button>
                    )}

                    {canManageRoom(activeRoom) && (
                      <button
                        type="button"
                        onClick={() => {
                          banUserFromRoom(activeRoom.id, liveUser.id);
                          setRoomActionMsg(`تم حظر ${liveUser.displayName} من الغرفة`);
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-rose-950/80 border border-rose-400/50 text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>حظر</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {roomActionMsg && (
                <div className="text-[11px] font-bold text-emerald-200 bg-black/50 border border-emerald-400/40 rounded-xl py-1.5 px-3">
                  {roomActionMsg}
                </div>
              )}
              </div>

              {/* Bottom 4-Action Royal Bar (متابعة / محادثة خاصة / @Tag / إهداء) matching screenshot */}
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/20">
                <button
                  type="button"
                  onClick={() => {
                    if (isMe) {
                      onClose();
                      setActiveModal('backpack');
                      return;
                    }
                    setIsFollowing((v) => !v);
                  }}
                  className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-2xl hover:bg-black/25 transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      isFollowing
                        ? 'bg-rose-500 text-white shadow-md'
                        : 'bg-black/25 border border-white/30 text-white'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${isFollowing ? 'fill-white' : ''}`} />
                  </div>
                  <span className="text-[11px] font-black text-white drop-shadow">
                    {isMe ? 'حقيبتي' : isFollowing ? 'متابَع' : 'متابعة'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveModal('messages');
                  }}
                  className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-2xl hover:bg-black/25 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-black/25 border border-white/30 text-white flex items-center justify-center">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-black text-white drop-shadow">
                    محادثة خاصة
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleTagUser}
                  className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-2xl hover:bg-black/25 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-black/25 border border-white/30 text-white flex items-center justify-center">
                    <AtSign className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-black text-white drop-shadow">
                    Tag@
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenGift}
                  className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-2xl hover:bg-black/25 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-fuchsia-500 via-purple-500 to-pink-500 border border-amber-200/70 text-white flex items-center justify-center shadow-lg">
                    <Gift className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-black text-white drop-shadow">
                    إهداء
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Direct Gift Modal when tapping "إهداء" */}
      {showGiftModal && (
        <GiftModal
          isOpen={showGiftModal}
          onClose={() => setShowGiftModal(false)}
        />
      )}
    </>
  );
};
