import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { SmartMediaView } from './SmartMediaView';
import {
  Check,
  ShieldAlert,
  CreditCard,
  X,
  Volume2,
  Bell,
  Lock,
  Trash2,
  Home,
  FileText,
  Sparkles,
  LogOut,
  LogIn,
  UserCheck,
  ChevronLeft,
  Heart,
  IdCard,
  Edit3,
} from 'lucide-react';
import { VOICE_COUNTRIES } from '../utils/voiceProfileOptions';
import { compressAndUploadAvatar } from '../utils/avatarUpload';
import { ProfileInstallButton } from './PWAInstallManager';

type ProfileSubModal =
  | 'none'
  | 'edit_profile'
  | 'social_list'
  | 'levels'
  | 'badges'
  | 'cp_space'
  | 'special_id'
  | 'invite'
  | 'records'
  | 'settings'
  | 'language'
  | 'about';

export const ProfileScreen: React.FC = () => {
  const {
    currentUser,
    users,
    transactions,
    storeItems,
    vipTiers,
    ownedStoreItems,
    joinRoom,
    setActiveModal,
    setViewingProfileUser,
    setCurrentView,
    isAdminAccount,
    updateUserProfile,
    rechargeCoins,
    bagGifts,
    lang,
    setLang,
    authUser,
    adminSession,
    signOutCloud,
    returnToAuthScreen,
  } = useApp();

  const [copied, setCopied] = useState(false);
  const [subModal, setSubModal] = useState<ProfileSubModal>('none');
  const [socialTab, setSocialTab] = useState<'friends' | 'following' | 'fans' | 'visitors'>('friends');
  const [recordsFilter, setRecordsFilter] = useState<'all' | 'lucky_win' | 'recharge' | 'gift'>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarUploadNote, setAvatarUploadNote] = useState<string | null>(null);
  const [mainAvatarErr, setMainAvatarErr] = useState(false);
  const [editAvatarErr, setEditAvatarErr] = useState(false);
  const [presetErrMap, setPresetErrMap] = useState<Record<string, boolean>>({});
  const FALLBACK_AVATAR = '/assets/games/lucky-77/avatar_player.png';

  useEffect(() => {
    setMainAvatarErr(false);
  }, [currentUser.avatar]);

  useEffect(() => {
    if (subModal !== 'none') {
      window.dispatchEvent(new CustomEvent('auravoice:layer-opened'));
    }
  }, [subModal]);

  useEffect(() => {
    const onBack = (e: Event) => {
      if (subModal !== 'none') {
        e.preventDefault();
        setSubModal('none');
      }
    };
    window.addEventListener('auravoice:back', onBack);
    return () => window.removeEventListener('auravoice:back', onBack);
  }, [subModal]);

  // Edit profile form state
  const [editName, setEditName] = useState(currentUser.displayName || 'العقرب');
  const [editBio, setEditBio] = useState(currentUser.bio || 'مرحباً بكم في عالمي الملكي 👑');
  const [editCountry, setEditCountry] = useState(currentUser.country || 'السعودية');
  const [editAvatar, setEditAvatar] = useState(currentUser.avatar);
  const [editAge, setEditAge] = useState<number>(currentUser.age || 24);
  const [editGender, setEditGender] = useState<'male' | 'female'>(currentUser.gender || 'male');

  useEffect(() => {
    setEditAvatarErr(false);
  }, [editAvatar]);

  useEffect(() => {
    if (subModal !== 'edit_profile' && currentUser.avatar) {
      setEditAvatar(currentUser.avatar);
    }
  }, [currentUser.avatar, subModal]);

  // Badges state
  const [equippedBadges, setEquippedBadges] = useState<string[]>([
    'badge_vip5',
    'badge_wealth',
    'badge_lucky',
  ]);

  // CP state
  const [cpPartnerId, setCpPartnerId] = useState<string>(users[1]?.id || 'user_2');
  const [cpLovePoints, setCpLovePoints] = useState<number>(15420);
  const [cpRingTier, setCpRingTier] = useState<string>('خاتم الألماس الأبدي 💍');

  // Settings state
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [hideVisitorStatus, setHideVisitorStatus] = useState(false);

  // Claimed states
  const [claimedDailyLevelBonus, setClaimedDailyLevelBonus] = useState(false);
  const [claimedInviteBonus, setClaimedInviteBonus] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(currentUser.userCode || '2728742');
    setCopied(true);
    showToast(`تم نسخ الأيدي بنجاح: ${currentUser.userCode || '2728742'}`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedCountry = VOICE_COUNTRIES.find(
      (c) => c.name === editCountry || `${c.flag} ${c.name}` === editCountry
    );
    updateUserProfile({
      displayName: editName.trim() || currentUser.displayName,
      bio: editBio.trim(),
      country: matchedCountry?.name || editCountry,
      countryFlag: matchedCountry?.flag || currentUser.countryFlag || '🇸🇦',
      age: Math.min(99, Math.max(13, Number(editAge) || 24)),
      gender: editGender,
      avatar: editAvatar.trim() || currentUser.avatar,
    });
    setSubModal('none');
    showToast('تم حفظ تعديلات الملف الشخصي بنجاح ✨');
  };

  const handleAvatarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingAvatar(true);
    setAvatarUploadNote(null);
    try {
      const res = await compressAndUploadAvatar(file, currentUser.id);
      if (res.ok && res.avatarUrl) {
        setEditAvatarErr(false);
        setMainAvatarErr(false);
        setEditAvatar(res.avatarUrl);
        updateUserProfile({ avatar: res.avatarUrl });
        const kbLabel = res.sizeBytes ? `${Math.max(1, Math.round(res.sizeBytes / 1024))} KB` : '';
        const info = res.savedOnServer !== false
          ? `تم ضغط الصورة (${res.formatLabel || 'WEBP'}${kbLabel ? ` · ${kbLabel}` : ''}) وحفظها على السيرفر ✅`
          : `تم ضغط الصورة (${res.formatLabel || 'WEBP'}${kbLabel ? ` · ${kbLabel}` : ''}) وحفظها في حسابك ✅`;
        setAvatarUploadNote(info);
        showToast(info);
      } else {
        const errText = res.error || 'تعذر ضغط أو رفع الصورة الشخصية.';
        setAvatarUploadNote(errText);
        showToast(errText);
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const avatarPresets = Array.from(
    new Set(
      [
        currentUser.avatar && !presetErrMap[currentUser.avatar] ? currentUser.avatar : '',
        '/assets/games/lucky-77/avatar_player.png',
        '/assets/games/world-cup/avatar_user.png',
        '/assets/games/royal-roulette/avatar_1.png',
        '/assets/games/royal-roulette/avatar_2.png',
      ].filter((av): av is string => Boolean(av && av.trim()))
    )
  );

  const allBadgesCatalog = [
    { id: 'badge_vip5', name: 'إمبراطور VIP', icon: '👑', desc: 'وسام كبار الشخصيات الملكي', color: 'from-amber-400 to-yellow-600' },
    { id: 'badge_wealth', name: 'أسطورة الثروة', icon: '💎', desc: 'إرسال أكثر من 100K كوينز هدايا', color: 'from-purple-500 to-indigo-600' },
    { id: 'badge_lucky', name: 'صائد الحظ 500X', icon: '🍀', desc: 'الفوز بمضاعف الحظ الأسطوري', color: 'from-emerald-400 to-teal-600' },
    { id: 'badge_rocket', name: 'مفجر الصواريخ', icon: '🚀', desc: 'تفجير صاروخ الغرفة المستوى 5', color: 'from-rose-500 to-orange-500' },
    { id: 'badge_mic', name: 'نجم المايك الذهبي', icon: '🎙️', desc: 'التحدث على المايك لأكثر من 50 ساعة', color: 'from-cyan-400 to-blue-600' },
    { id: 'badge_cp', name: 'ثنائي العشق الملكي', icon: '💞', desc: 'شريك الروح CP المستوى الذهبي', color: 'from-pink-400 to-rose-600' },
  ];

  const specialIdsCatalog = [
    { code: '2728742', label: 'أيدي ملكي مميز', price: 0, tag: 'مملوك' },
    { code: '777777', label: 'سباعي ملكي نادر جداً', price: 25000, tag: 'نادر 🔥' },
    { code: '888888', label: 'ثماني الإمبراطور الذهبي', price: 35000, tag: 'VIP 👑' },
    { code: '100001', label: 'أيدي النخبة الأول', price: 15000, tag: 'مميز ✨' },
    { code: '555555', label: 'خماسي الماس الفاخر', price: 20000, tag: 'ملكي 💎' },
    { code: '999999', label: 'تساعي الأسطورة الخالدة', price: 50000, tag: 'أسطوري 🏆' },
  ];

  const cpPartner = users.find((u) => u.id === cpPartnerId) || users[1] || currentUser;
  const totalBagCount =
    Object.keys(ownedStoreItems).length + Object.values(bagGifts).reduce((s, c) => s + c, 0);
  const myVipTier =
    currentUser.vipLevel > 0 ? vipTiers.find((t) => t.level === currentUser.vipLevel) : undefined;
  const equippedFrame = storeItems.find(
    (i) => i.type === 'frame' && i.id === currentUser.activeFrameId
  );
  const resolvedFrameUrl =
    equippedFrame?.previewUrl?.trim() ||
    (currentUser.activeFrameId !== '' ? myVipTier?.frameUrl?.trim() || '' : '');

  const myRecords = transactions.filter((tx) => {
    if (tx.userId !== currentUser.id) return false;
    if (recordsFilter === 'all') return true;
    return tx.type === recordsFilter;
  });

  const openEditProfile = () => {
    setEditName(currentUser.displayName);
    setEditBio(currentUser.bio || 'مرحباً بكم في عالمي الملكي 👑');
    setEditAvatar(currentUser.avatar);
    setEditCountry(currentUser.country || 'السعودية');
    setEditAge(currentUser.age || 24);
    setEditGender(currentUser.gender || 'male');
    setAvatarUploadNote(null);
    setSubModal('edit_profile');
  };

  const recentVisitsTotal = Math.max(
    currentUser.visitorsCount || 0,
    (currentUser.visitorsCount || 0) + (currentUser.likesCount || 0)
  );

  return (
    <div
      dir="rtl"
      className="relative min-h-dvh w-full bg-[#1a191f] text-white pb-24 font-tajawal overflow-x-clip"
    >
      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed top-4 inset-x-4 max-w-sm mx-auto z-50 px-4 py-2.5 rounded-2xl bg-[#28272c]/95 border border-[#2EE6D0] text-[#2EE6D0] text-xs font-black text-center shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Atmospheric Dark Header Backdrop (Matches Screenshot 2 exact tones) */}
      <div className="relative bg-gradient-to-b from-[#2f3138] via-[#22232a] to-[#1a191f] pt-[max(0.85rem,env(safe-area-inset-top))] px-3.5 pb-3.5">
        {/* Top-Left Edit & Admin Controls */}
        <div className="flex items-center justify-end gap-2 mb-1">
          {isAdminAccount && (
            <button
              type="button"
              onClick={() => setCurrentView('admin_dashboard')}
              className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-400/35 text-indigo-300 flex items-center justify-center hover:bg-indigo-500/30 transition"
              title="لوحة الإدارة"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={openEditProfile}
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-200 hover:text-[#2EE6D0] transition"
            title="تعديل الملف الشخصي"
          >
            <Edit3 className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* User Identity Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Avatar with Equipped Frame */}
            <div className="relative shrink-0">
              <div
                onClick={() => setShowAvatarMenu((prev) => !prev)}
                title="خيارات الصورة الشخصية"
                className="relative w-[76px] h-[76px] cursor-pointer flex items-center justify-center"
              >
                <div
                  className={
                    resolvedFrameUrl
                      ? 'w-[52px] h-[52px] rounded-full overflow-hidden'
                      : 'w-[72px] h-[72px] rounded-full overflow-hidden ring-2 ring-white/15 shadow-xl'
                  }
                >
                  <SmartMediaView
                    mode="thumbnail"
                    url={mainAvatarErr ? FALLBACK_AVATAR : currentUser.avatar || FALLBACK_AVATAR}
                    alt={currentUser.displayName}
                    className="w-full h-full rounded-full object-cover"
                    fallback={
                      <img
                        src={FALLBACK_AVATAR}
                        alt={currentUser.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover"
                      />
                    }
                  />
                </div>
                {resolvedFrameUrl && (
                  <SmartMediaView
                    mode="thumbnail"
                    url={resolvedFrameUrl}
                    alt={equippedFrame?.nameAr || `VIP ${currentUser.vipLevel}`}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[86px] h-[86px] object-contain z-20 drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                    fallback={null}
                  />
                )}
              </div>

              {showAvatarMenu && (
                <div className="absolute top-full right-0 mt-2 w-48 rounded-2xl bg-[#28272c] border border-white/15 shadow-2xl p-1.5 z-40 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAvatarMenu(false);
                      setViewingProfileUser(currentUser);
                      setActiveModal('profile');
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#2EE6D0] hover:bg-white/10 flex items-center gap-2 text-right"
                  >
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>فتح بطاقة البروفايل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAvatarMenu(false);
                      openEditProfile();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-zinc-200 hover:bg-white/10 flex items-center gap-2 text-right"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>تعديل البيانات</span>
                  </button>
                </div>
              )}
            </div>

            {/* Name + Flag + Gender + ID + Exact Cropped Winged Level Badges */}
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-[18px] font-black text-white truncate leading-tight">
                  {currentUser.displayName}
                </h1>
                <span className="text-base leading-none">{currentUser.countryFlag || '🇸🇦'}</span>
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black text-white ${
                    currentUser.gender === 'female' ? 'bg-rose-500' : 'bg-[#29a8df]'
                  }`}
                >
                  {currentUser.gender === 'female' ? '♀' : '♂'}
                </span>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 text-[13px] font-mono text-[#b5bac4] hover:text-white transition"
                >
                  <span>ID:{currentUser.userCode || '2728742'}</span>
                  {copied && <Check className="w-3.5 h-3.5 text-[#2EE6D0]" />}
                </button>
              </div>

              <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                {myVipTier?.badgeUrl?.trim() && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('vip')}
                    className="active:scale-95 transition"
                    title={`VIP ${currentUser.vipLevel}`}
                  >
                    <SmartMediaView
                      mode="thumbnail"
                      url={myVipTier.badgeUrl.trim()}
                      alt={`VIP ${currentUser.vipLevel}`}
                      className="h-[22px] w-auto max-w-[60px] object-contain"
                      fallback={null}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubModal('levels')}
                  className="active:scale-95 transition"
                  title={`المستوى ${currentUser.level || 10}`}
                >
                  <img
                    src="/assets/ui-icons/badge_level_green.png"
                    alt="مستوى الثروة"
                    referrerPolicy="no-referrer"
                    className="h-[22px] w-auto object-contain"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setSubModal('levels')}
                  className="active:scale-95 transition"
                  title="مستوى الجاذبية"
                >
                  <img
                    src="/assets/ui-icons/badge_level_pink.png"
                    alt="مستوى الجاذبية"
                    referrerPolicy="no-referrer"
                    className="h-[22px] w-auto object-contain"
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Left Chevron "<" opening full profile modal */}
          <button
            type="button"
            onClick={() => {
              setViewingProfileUser(currentUser);
              setActiveModal('profile');
            }}
            aria-label="عرض البروفايل"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Column Social Counters (المُتَابِعين | المعجبين | الزوار | الزيارات الأخيرة) */}
        <div className="grid grid-cols-4 pt-5 text-center">
          {[
            {
              tab: 'following' as const,
              label: 'المُتَابِعين',
              val: currentUser.followingCount || 0,
              redDot: undefined as number | undefined,
            },
            {
              tab: 'fans' as const,
              label: 'المعجبين',
              val: currentUser.followersCount || 0,
              redDot: undefined as number | undefined,
            },
            {
              tab: 'visitors' as const,
              label: 'الزوار',
              val: currentUser.visitorsCount || 0,
              redDot: currentUser.visitorsCount && currentUser.visitorsCount > 0 ? 1 : undefined,
            },
            {
              tab: 'friends' as const,
              label: 'الزيارات الأخيرة',
              val: recentVisitsTotal,
              redDot: undefined as number | undefined,
            },
          ].map((stat) => (
            <button
              key={stat.tab}
              type="button"
              onClick={() => {
                setSocialTab(stat.tab);
                setSubModal('social_list');
              }}
              className="relative py-1 rounded-xl hover:bg-white/[0.04] transition"
            >
              <div className="relative inline-flex items-center justify-center text-[17px] font-bold font-mono tabular-nums text-white">
                <span>{stat.val}</span>
                {stat.redDot !== undefined && (
                  <span className="absolute -top-1 -left-4 w-4 h-4 rounded-full bg-[#ff4d4f] text-white text-[9.5px] font-bold flex items-center justify-center">
                    {stat.redDot}
                  </span>
                )}
              </div>
              <div className="text-[11.5px] text-[#9ea4b0] mt-0.5 whitespace-nowrap">
                {stat.label}
              </div>
            </button>
          ))}
        </div>

        {/* Exact Cropped Dual Royal Banners: كبار الشخصيات & VIP */}
        <div className="grid grid-cols-2 gap-2.5 mt-4">
          <button
            type="button"
            onClick={() => setActiveModal('vip')}
            className="relative rounded-[12px] overflow-hidden aspect-[226/74] shadow-lg active:scale-[0.98] transition"
            title="كبار الشخصيات"
          >
            <img
              src="/assets/ui-icons/banner_nobles_card.png"
              alt="كبار الشخصيات"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('vip')}
            className="relative rounded-[12px] overflow-hidden aspect-[226/74] shadow-lg active:scale-[0.98] transition"
            title="VIP"
          >
            <img
              src="/assets/ui-icons/banner_vip_card.png"
              alt="VIP"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </div>

      {/* Lower Body Cards (#28272c matching exact screenshot surface) */}
      <div className="px-3.5 space-y-3">
        {/* 4-Column Quick Action Card with Exact Cropped 3D Icons */}
        <div className="rounded-[18px] bg-[#28272c] py-3.5 px-2 grid grid-cols-4 gap-1 text-center shadow-lg">
          <button
            type="button"
            onClick={() => setActiveModal('wallet')}
            className="flex flex-col items-center justify-end gap-1.5 active:scale-95 transition"
          >
            <div className="h-[52px] flex items-center justify-center">
              <img
                src="/assets/ui-icons/icon_recharge.png"
                alt="الشحن"
                referrerPolicy="no-referrer"
                className="w-[46px] h-[46px] object-contain"
              />
            </div>
            <span className="text-[12.5px] font-bold text-[#eaecf0]">الشحن</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('wallet')}
            className="flex flex-col items-center justify-end gap-1.5 active:scale-95 transition"
          >
            <div className="h-[52px] flex items-center justify-center">
              <img
                src="/assets/ui-icons/icon_wallet.png"
                alt="المحفظة"
                referrerPolicy="no-referrer"
                className="h-[52px] w-auto object-contain"
              />
            </div>
            <span className="text-[12.5px] font-bold text-[#eaecf0]">المحفظة</span>
          </button>

          <button
            type="button"
            onClick={() => setSubModal('badges')}
            className="flex flex-col items-center justify-end gap-1.5 active:scale-95 transition"
          >
            <div className="h-[52px] flex items-center justify-center">
              <img
                src="/assets/ui-icons/icon_medals.png"
                alt="اوسمة"
                referrerPolicy="no-referrer"
                className="w-[46px] h-[48px] object-contain"
              />
            </div>
            <span className="text-[12.5px] font-bold text-[#eaecf0]">اوسمة</span>
          </button>

          <button
            type="button"
            onClick={() => setSubModal('levels')}
            className="flex flex-col items-center justify-end gap-1.5 active:scale-95 transition"
          >
            <div className="h-[52px] flex items-center justify-center">
              <img
                src="/assets/ui-icons/icon_level_trophy.png"
                alt="المستوى"
                referrerPolicy="no-referrer"
                className="w-[48px] h-[46px] object-contain"
              />
            </div>
            <span className="text-[12.5px] font-bold text-[#eaecf0]">المستوى</span>
          </button>
        </div>

        {/* Main Vertical Menu Card (Exact 8 Rows & Cropped Icons from Screenshot 2) */}
        <div className="rounded-[18px] bg-[#28272c] px-4 py-1 divide-y divide-white/[0.04] shadow-lg">
          {[
            {
              id: 'agency',
              label: 'وكالة',
              icon: '/assets/ui-icons/menu_agency.png',
              onClick: () => setActiveModal('agency'),
            },
            {
              id: 'store',
              label: 'المتجر',
              icon: '/assets/ui-icons/menu_store.png',
              onClick: () => setActiveModal('store'),
            },
            {
              id: 'backpack',
              label: 'المقتنيات',
              icon: '/assets/ui-icons/menu_backpack.png',
              leftBadge: totalBagCount > 0 ? `${totalBagCount}` : 'جديد',
              leftBadgeClass: 'bg-[#f4727c] text-white',
              onClick: () => setActiveModal('backpack'),
            },
            {
              id: 'tasks',
              label: 'مهام',
              icon: '/assets/ui-icons/menu_tasks.png',
              inlineBadge: 'هدايا',
              inlineBadgeClass: 'bg-[#f0c7a4] text-[#3a2208]',
              onClick: () => setActiveModal('daily_checkin'),
            },
            {
              id: 'invite',
              label: 'دعوة الأصدقاء',
              icon: '/assets/ui-icons/menu_invite.png',
              inlineBadge: '$438 بانتظارك',
              inlineBadgeClass: 'bg-[#eab676] text-[#3a2208]',
              onClick: () => setSubModal('invite'),
            },
            {
              id: 'help',
              label: 'المساعدة والتعليقات',
              icon: '/assets/ui-icons/menu_help.png',
              onClick: () => setSubModal('about'),
            },
            {
              id: 'enjoy',
              label: 'استمتع بتطبيق فوكاشات',
              icon: '/assets/ui-icons/menu_enjoy.png',
              onClick: () => setSubModal('about'),
            },
            {
              id: 'settings',
              label: 'اعدادات',
              icon: '/assets/ui-icons/menu_settings.png',
              onClick: () => setSubModal('settings'),
            },
          ].map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] active:bg-white/[0.04] transition text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={row.icon}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 object-contain shrink-0"
                />
                <span className="text-[14.5px] font-bold text-[#eaecf0] truncate">
                  {row.label}
                </span>
                {row.inlineBadge && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-black shrink-0 ${row.inlineBadgeClass}`}
                  >
                    {row.inlineBadge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {row.leftBadge && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${row.leftBadgeClass}`}
                  >
                    {row.leftBadge}
                  </span>
                )}
                <ChevronLeft className="w-4 h-4 text-[#707580]" />
              </div>
            </button>
          ))}
        </div>

        {/* Language Card (اللغة) with exact cropped globe icon */}
        <div className="rounded-[18px] bg-[#28272c] px-4 shadow-lg">
          <button
            type="button"
            onClick={() => setSubModal('language')}
            className="w-full py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition text-right"
          >
            <div className="flex items-center gap-3">
              <img
                src="/assets/ui-icons/menu_language.png"
                alt=""
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain shrink-0"
              />
              <span className="text-[14.5px] font-bold text-[#eaecf0]">اللغة</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-[#707580]" />
          </button>
        </div>

        {/* PWA Install Prompt Card (Auto-hides once installed) */}
        <ProfileInstallButton variant="card" />
      </div>

      {/* Exact Cropped Floating Monthly Recharge Crown Widget ("شحن شهري") */}
      <div className="fixed bottom-[76px] left-1/2 -translate-x-1/2 w-full max-w-[430px] px-2.5 z-30 pointer-events-none flex justify-end">
        <button
          type="button"
          onClick={() => setActiveModal('wallet')}
          className="pointer-events-auto relative active:scale-95 transition"
          title="شحن شهري"
        >
          <span className="absolute top-0 right-1 w-2.5 h-2.5 rounded-full bg-[#ff3b4e] ring-2 ring-[#1a191f] z-10" />
          <img
            src="/assets/ui-icons/widget_monthly_recharge.png"
            alt="شحن شهري"
            referrerPolicy="no-referrer"
            className="w-[74px] h-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
          />
        </button>
      </div>

      {/* INTERACTIVE SUB-MODALS FOR EVERY FEATURE ON PROFILE SCREEN */}
      {subModal !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-0"
          onClick={() => setSubModal('none')}
        >
          <div
            className="w-full max-w-[430px] h-[100dvh] md:h-auto md:max-h-[88dvh] bg-[#1a191f] text-white md:border md:border-amber-400/35 md:rounded-[28px] flex flex-col overflow-hidden shadow-2xl pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 bg-[#201f26] shrink-0">
              <h3 className="text-base font-black text-amber-300 truncate">
                {subModal === 'edit_profile' && '✏️ تعديل الملف الشخصي'}
                {subModal === 'social_list' && '👥 القائمة الاجتماعية'}
                {subModal === 'levels' && '🏆 مستوى الثروة والجاذبية'}
                {subModal === 'badges' && '👑 شاراتي وأوسمتي الملكية'}
                {subModal === 'cp_space' && '💞 مساحة CP وشريك الروح'}
                {subModal === 'special_id' && '🆔 متجر الأيدي المميز'}
                {subModal === 'invite' && '🎁 دعوة الأصدقاء ومكافآت الكوينز'}
                {subModal === 'records' && '📋 سجلات الحساب والربح'}
                {subModal === 'settings' && '⚙️ إعدادات الحساب والتطبيق'}
                {subModal === 'language' && '🌐 اختيار لغة التطبيق'}
                {subModal === 'about' && 'ℹ️ المساعدة والدعم الفني'}
              </h3>
              <button
                type="button"
                onClick={() => setSubModal('none')}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 pb-6 space-y-4">

            {/* 1. EDIT PROFILE */}
            {subModal === 'edit_profile' && (
              <form onSubmit={handleSaveProfile} className="space-y-3.5 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-2">
                    الصورة الشخصية الحالية (تُضغط وتُحفظ تلقائياً على السيرفر):
                  </label>
                  <div className="flex items-center gap-3 pb-3">
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#2EE6D0] shrink-0 bg-slate-900">
                      <img
                        key={editAvatarErr ? 'avatar-edit-fallback' : editAvatar || currentUser.avatar || 'avatar-edit'}
                        src={
                          editAvatarErr
                            ? FALLBACK_AVATAR
                            : editAvatar || currentUser.avatar || FALLBACK_AVATAR
                        }
                        alt={editName}
                        referrerPolicy="no-referrer"
                        onError={() => setEditAvatarErr(true)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 text-xs font-black cursor-pointer transition">
                        <span>
                          {isUploadingAvatar
                            ? '⏳ جاري ضغط الصورة وحفظها على السيرفر...'
                            : '📁 رفع صورة جديدة من جهازك'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploadingAvatar}
                          className="hidden"
                          onChange={(e) => void handleAvatarFileUpload(e)}
                        />
                      </label>
                      {avatarUploadNote && (
                        <p
                          className={`text-[11px] font-bold leading-snug ${
                            avatarUploadNote.includes('✅') ? 'text-[#2EE6D0]' : 'text-rose-300'
                          }`}
                        >
                          {avatarUploadNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-start gap-2 pb-1">
                    {avatarPresets.map((av, i) => (
                      <button
                        type="button"
                        key={`${i}-${av.slice(0, 32)}`}
                        onClick={() => {
                          setEditAvatarErr(false);
                          setEditAvatar(av);
                        }}
                        className={`w-11 h-11 rounded-full overflow-hidden border-2 transition-transform ${
                          editAvatar === av ? 'border-amber-400 scale-110' : 'border-white/20 opacity-70'
                        }`}
                      >
                        <img
                          src={presetErrMap[av] ? FALLBACK_AVATAR : av}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setPresetErrMap((prev) => ({ ...prev, [av]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الاسم المستعار:</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-sm text-white text-right focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">العمر:</label>
                    <input
                      type="number"
                      min={13}
                      max={99}
                      value={editAge}
                      onChange={(e) => setEditAge(Number(e.target.value) || 24)}
                      className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-sm text-white text-right font-mono tabular-nums focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">البلد:</label>
                    <select
                      value={editCountry}
                      onChange={(e) => setEditCountry(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-sm text-white text-right focus:border-amber-400 focus:outline-none"
                    >
                      {VOICE_COUNTRIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الجنس:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditGender('female')}
                      className={`py-2 rounded-xl border text-xs font-black transition-colors ${
                        editGender === 'female'
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-slate-900 border-white/15 text-slate-300'
                      }`}
                    >
                      ♀ أنثى
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditGender('male')}
                      className={`py-2 rounded-xl border text-xs font-black transition-colors ${
                        editGender === 'male'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-white/15 text-slate-300'
                      }`}
                    >
                      ♂ ذكر
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">السيرة الذاتية (Bio):</label>
                  <textarea
                    rows={2}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white text-right focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm shadow-lg"
                >
                  حفظ التعديلات ✨
                </button>
              </form>
            )}

            {/* 2. SOCIAL LIST */}
            {subModal === 'social_list' && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5 bg-slate-900 p-1 rounded-2xl">
                  {[
                    { id: 'friends', label: 'الزيارات' },
                    { id: 'following', label: 'المتابعين' },
                    { id: 'fans', label: 'المعجبين' },
                    { id: 'visitors', label: 'الزوار' },
                  ].map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setSocialTab(t.id as typeof socialTab)}
                      className={`py-1.5 rounded-xl text-xs font-black transition-all ${
                        socialTab === t.id
                          ? 'bg-amber-400 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5 text-right">
                        <img
                          src={u.avatar}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400/60"
                        />
                        <div>
                          <div className="text-xs font-black text-white">{u.displayName}</div>
                          <div className="text-[10px] text-amber-400 font-mono">
                            ID:{u.userCode} • VIP{u.vipLevel}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => showToast(`تم إرسال تحية إلى ${u.displayName} 👋`)}
                          className="px-2.5 py-1.5 rounded-xl bg-teal-500/20 text-teal-300 font-black text-[11px]"
                        >
                          مراسلة 💬
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubModal('none');
                            setViewingProfileUser(u);
                            setActiveModal('profile');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-300 font-black text-[11px]"
                        >
                          عرض الملف
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. LEVELS */}
            {subModal === 'levels' && (
              <div className="space-y-4 text-right">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-900/60 to-indigo-900/60 border border-sky-400/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-white">
                      🏆 مستوى الثروة: Lv.{currentUser.level || 10}
                    </span>
                    <span className="text-xs font-mono font-black text-sky-300">
                      172,670 / 263,990 XP
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-900 overflow-hidden border border-sky-400/30">
                    <div className="h-full w-2/3 bg-gradient-to-r from-sky-400 to-cyan-300" />
                  </div>
                  <p className="text-[11px] text-slate-300">
                    كل كوينز ترسله في الهدايا داخل الغرف الصوتية يرفع مستوى الثروة الخاص بك ويفتح أيقونات دخول ملكية!
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-900/60 to-purple-900/60 border border-pink-400/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-white">
                      🔥 مستوى الجاذبية (السحر): Lv.{Math.max(1, currentUser.vipLevel || 10)}
                    </span>
                    <span className="text-xs font-mono font-black text-pink-300">
                      84,500 / 120,000 XP
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-900 overflow-hidden border border-pink-400/30">
                    <div className="h-full w-3/4 bg-gradient-to-r from-pink-500 to-amber-400" />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={claimedDailyLevelBonus}
                  onClick={() => {
                    setClaimedDailyLevelBonus(true);
                    rechargeCoins(1500, 'مكافأة المستوى اليومية');
                    showToast('تم استلام +1,500 كوينز مكافأة المستوى اليومية! 🎉');
                  }}
                  className={`w-full py-3 rounded-2xl font-black text-xs shadow-lg ${
                    claimedDailyLevelBonus
                      ? 'bg-slate-800 text-slate-500'
                      : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                  }`}
                >
                  {claimedDailyLevelBonus
                    ? 'تم استلام مكافأة المستوى اليومية ✅'
                    : '🎁 استلام مكافأة المستوى اليومية (+1,500 كوينز)'}
                </button>
              </div>
            )}

            {/* 4. BADGES */}
            {subModal === 'badges' && (
              <div className="space-y-3 text-right">
                <p className="text-xs text-slate-300">
                  اضغط على أي وسام لتفعيله أو إلغاء تفعيله في ملفك الشخصي وداخل الغرف الصوتية:
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {allBadgesCatalog.map((b) => {
                    const isEquipped = equippedBadges.includes(b.id);
                    return (
                      <button
                        type="button"
                        key={b.id}
                        onClick={() => {
                          setEquippedBadges((prev) =>
                            prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                          );
                          showToast(
                            isEquipped ? `تم إلغاء عرض وسام ${b.name}` : `تم تفعيل وسام ${b.name} ✅`
                          );
                        }}
                        className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                          isEquipped
                            ? 'bg-amber-500/20 border-amber-400 shadow-md'
                            : 'bg-white/5 border-white/10 opacity-70'
                        }`}
                      >
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${b.color} flex items-center justify-center text-2xl shadow`}
                        >
                          {b.icon}
                        </div>
                        <div className="text-xs font-black text-white mt-2">{b.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{b.desc}</div>
                        <span
                          className={`mt-2 px-2.5 py-0.5 rounded-full text-[9px] font-black ${
                            isEquipped ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {isEquipped ? 'مفعل ✅' : 'تفعيل'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. CP COUPLE SPACE */}
            {subModal === 'cp_space' && (
              <div className="space-y-4 text-center">
                <div className="p-4 rounded-3xl bg-gradient-to-b from-pink-900/50 via-rose-950/60 to-slate-950 border border-pink-400/50 space-y-3">
                  <div className="text-xs font-black text-pink-300">{cpRingTier}</div>
                  <div className="flex items-center justify-center gap-4">
                    <div className="flex flex-col items-center">
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.displayName}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-full object-cover ring-2 ring-amber-400"
                      />
                      <span className="text-xs font-black text-white mt-1">
                        {currentUser.displayName}
                      </span>
                    </div>

                    <div className="flex flex-col items-center">
                      <span className="text-3xl">💞</span>
                      <span className="text-[10px] font-mono font-black text-pink-300 mt-1">
                        {cpLovePoints.toLocaleString()} نقطة حب
                      </span>
                    </div>

                    <div className="flex flex-col items-center">
                      <img
                        src={cpPartner.avatar}
                        alt={cpPartner.displayName}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-full object-cover ring-2 ring-pink-400"
                      />
                      <span className="text-xs font-black text-white mt-1">
                        {cpPartner.displayName}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2">
                    <label className="block text-[11px] text-pink-200 mb-1">تغيير شريك CP:</label>
                    <select
                      value={cpPartnerId}
                      onChange={(e) => setCpPartnerId(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 border border-pink-400/40 px-3 py-1.5 text-xs text-white text-center"
                    >
                      {users
                        .filter((u) => u.id !== currentUser.id)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.displayName} (ID: {u.userCode})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser.coins < 500) {
                        setSubModal('none');
                        setActiveModal('wallet');
                        return;
                      }
                      rechargeCoins(-500, 'هدية خاتم CP');
                      setCpLovePoints((p) => p + 1200);
                      showToast('تم إرسال وردة وخاتم CP (+1,200 نقطة حب) 💍');
                    }}
                    className="py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-600 text-white font-black text-xs shadow-lg"
                  >
                    💍 إرسال خاتم حب (500 🪙)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCpRingTier('تاج العشق الإمبراطوري 👑💞');
                      showToast('تم ترقية جناح الـ CP إلى المستوى الإمبراطوري! ✨');
                    }}
                    className="py-2.5 rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-300 font-black text-xs"
                  >
                    ✨ ترقية مستوى CP
                  </button>
                </div>
              </div>
            )}

            {/* 6. SPECIAL ID STORE */}
            {subModal === 'special_id' && (
              <div className="space-y-3 text-right">
                <p className="text-xs text-slate-300">
                  اقتنِ أيدي ملكي مميز يظهر فوراً في ملفك الشخصي وداخل جميع الغرف الصوتية:
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {specialIdsCatalog.map((item) => {
                    const isCurrent = currentUser.userCode === item.code;
                    return (
                      <div
                        key={item.code}
                        className={`p-3 rounded-2xl border flex flex-col items-center justify-between text-center ${
                          isCurrent
                            ? 'bg-amber-500/20 border-amber-400'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-black text-[9px]">
                          {item.tag}
                        </span>
                        <div className="my-2 px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-600 text-slate-950 font-mono font-black text-sm shadow">
                          ID: {item.code}
                        </div>
                        <div className="text-[11px] font-bold text-slate-200">{item.label}</div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isCurrent) return;
                            if (item.price > 0 && currentUser.coins < item.price) {
                              setSubModal('none');
                              setActiveModal('wallet');
                              return;
                            }
                            if (item.price > 0) {
                              rechargeCoins(-item.price, `شراء أيدي مميز ${item.code}`);
                            }
                            updateUserProfile({ userCode: item.code });
                            showToast(`تم تفعيل الأيدي الملكي المميز ID:${item.code} بنجاح! 👑`);
                          }}
                          className={`mt-2 w-full py-1.5 rounded-xl font-black text-xs ${
                            isCurrent
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                          }`}
                        >
                          {isCurrent
                            ? 'مفعل حالياً ✅'
                            : item.price === 0
                            ? 'تفعيل مجاني'
                            : `${item.price.toLocaleString()} 🪙`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 7. INVITE */}
            {subModal === 'invite' && (
              <div className="space-y-4 text-center">
                <div className="p-4 rounded-3xl bg-gradient-to-b from-amber-500/20 to-slate-900 border border-amber-400/50 space-y-2">
                  <div className="text-4xl">🎁</div>
                  <h4 className="text-sm font-black text-amber-300">
                    ادعُ أصدقاءك واربح 5,000 كوينز عن كل صديق!
                  </h4>
                  <p className="text-xs text-slate-300">
                    كود الدعوة الخاص بك:{' '}
                    <span className="font-mono font-black text-white">FOKA-{currentUser.userCode}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `انضم إليّ في تطبيق فوكاشات عبر كود الدعوة: FOKA-${currentUser.userCode}`
                      );
                      showToast('تم نسخ رابط وكود الدعوة بنجاح! 📋');
                    }}
                    className="px-5 py-2 rounded-xl bg-white/10 border border-amber-400/50 text-amber-300 font-black text-xs"
                  >
                    نسخ كود الدعوة 📋
                  </button>
                </div>

                <button
                  type="button"
                  disabled={claimedInviteBonus}
                  onClick={() => {
                    setClaimedInviteBonus(true);
                    rechargeCoins(2500, 'مكافأة دعوة الأصدقاء');
                    showToast('تم استلام +2,500 كوينز مكافأة الدعوة! 🎉');
                  }}
                  className={`w-full py-3 rounded-2xl font-black text-xs ${
                    claimedInviteBonus
                      ? 'bg-slate-800 text-slate-500'
                      : 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-lg'
                  }`}
                >
                  {claimedInviteBonus
                    ? 'تم استلام مكافأة الدعوة اليومية ✅'
                    : '🪙 استلام مكافأة الدعوة الفورية (+2,500 كوينز)'}
                </button>
              </div>
            )}

            {/* 8. RECORDS & ACTIVITY */}
            {subModal === 'records' && (
              <div className="space-y-3 text-right">
                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-2xl overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'lucky_win', label: 'هدايا الحظ 🍀' },
                    { id: 'recharge', label: 'الشحن 🪙' },
                    { id: 'gift', label: 'الهدايا 🎁' },
                  ].map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() => setRecordsFilter(f.id as typeof recordsFilter)}
                      className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        recordsFilter === f.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {myRecords.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      لا توجد سجلات مطابقة في هذا القسم حالياً.
                    </div>
                  ) : (
                    myRecords.slice(0, 30).map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="text-right min-w-0">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            {tx.type === 'lucky_win' && (
                              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="truncate">{tx.details}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {tx.timestamp}
                          </div>
                        </div>

                        <div className="text-left shrink-0 font-mono tabular-nums font-black">
                          {tx.coinsDelta !== 0 && (
                            <div className={tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {tx.coinsDelta > 0
                                ? `+${tx.coinsDelta.toLocaleString('en-US')}`
                                : tx.coinsDelta.toLocaleString('en-US')}{' '}
                              🪙
                            </div>
                          )}
                          {tx.diamondsDelta !== 0 && (
                            <div className="text-fuchsia-400">
                              {tx.diamondsDelta > 0
                                ? `+${tx.diamondsDelta.toLocaleString('en-US')}`
                                : tx.diamondsDelta.toLocaleString('en-US')}{' '}
                              💎
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 9. SETTINGS & QUICK ACCOUNT TOOLS */}
            {subModal === 'settings' && (
              <div className="space-y-2.5 text-right">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Volume2 className="w-4 h-4 text-amber-400" />
                    <span>المؤثرات الصوتية داخل التطبيق</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => {
                      setSoundEnabled(e.target.checked);
                      showToast('تم تحديث إعدادات الصوت 🔊');
                    }}
                    className="w-4 h-4 accent-amber-400"
                  />
                </div>

                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Bell className="w-4 h-4 text-teal-400" />
                    <span>إشعارات الهدايا والرسائل الخاصة</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifEnabled}
                    onChange={(e) => {
                      setNotifEnabled(e.target.checked);
                      showToast('تم تحديث إعدادات الإشعارات 🔔');
                    }}
                    className="w-4 h-4 accent-amber-400"
                  />
                </div>

                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Lock className="w-4 h-4 text-purple-400" />
                    <span>إخفاء هويتي عند زيارة ملفات الآخرين (ميزة VIP)</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={hideVisitorStatus}
                    onChange={(e) => {
                      setHideVisitorStatus(e.target.checked);
                      showToast('تم تحديث خصوصية الزيارات 🔒');
                    }}
                    className="w-4 h-4 accent-amber-400"
                  />
                </div>

                {/* Preserved Portals & Shortcuts */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSubModal('none');
                      setCurrentView('agent_portal');
                    }}
                    className="p-3 rounded-2xl bg-[#2EE6D0]/12 border border-[#2EE6D0]/30 flex items-center gap-2 text-xs font-bold text-[#2EE6D0]"
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>بوابة الوكيل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubModal('special_id')}
                    className="p-3 rounded-2xl bg-purple-500/12 border border-purple-400/30 flex items-center gap-2 text-xs font-bold text-purple-200"
                  >
                    <IdCard className="w-4 h-4 shrink-0" />
                    <span>أيدي مميز</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubModal('cp_space')}
                    className="p-3 rounded-2xl bg-pink-500/12 border border-pink-400/30 flex items-center gap-2 text-xs font-bold text-pink-200"
                  >
                    <Heart className="w-4 h-4 shrink-0" />
                    <span>مساحة CP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubModal('records')}
                    className="p-3 rounded-2xl bg-amber-500/12 border border-amber-400/30 flex items-center gap-2 text-xs font-bold text-amber-200"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>سجل العمليات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubModal('none');
                      joinRoom('room_tyy');
                    }}
                    className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-400/30 flex items-center gap-2 text-xs font-bold text-emerald-200"
                  >
                    <Home className="w-4 h-4 shrink-0" />
                    <span>غرفتي الصوتية</span>
                  </button>
                  {isAdminAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubModal('none');
                        setCurrentView('admin_dashboard');
                      }}
                      className="p-3 rounded-2xl bg-indigo-500/15 border border-indigo-400/35 flex items-center gap-2 text-xs font-bold text-indigo-200"
                    >
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>لوحة الإدارة</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    showToast('تم تنظيف الذاكرة المؤقتة للتطبيق بنجاح (0 MB) ✨');
                  }}
                  className="w-full p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between hover:bg-white/10"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                    <Trash2 className="w-4 h-4" />
                    <span>مسح التخزين المؤقت (Clear Cache)</span>
                  </div>
                  <span className="text-xs text-emerald-400 font-mono">12.4 MB</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSubModal('none');
                    if (authUser || adminSession) {
                      void signOutCloud();
                    } else {
                      returnToAuthScreen();
                    }
                  }}
                  className="w-full p-3 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center gap-2 text-xs font-black text-rose-200 hover:bg-rose-500/25 transition-colors"
                >
                  {authUser || adminSession ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                  <span>
                    {authUser || adminSession
                      ? 'تسجيل الخروج والعودة لصفحة الدخول'
                      : 'الانتقال لصفحة تسجيل الدخول'}
                  </span>
                </button>
              </div>
            )}

            {/* 10. LANGUAGE */}
            {subModal === 'language' && (
              <div className="space-y-2 text-right">
                {[
                  { code: 'ar' as const, label: 'العربية', flag: '🇸🇦' },
                  { code: 'en' as const, label: 'English', flag: '🇺🇸' },
                ].map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setLang(item.code);
                      setSubModal('none');
                      showToast(`تم تغيير اللغة إلى ${item.label}`);
                    }}
                    className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-sm font-bold ${
                      lang === item.code
                        ? 'bg-[#2EE6D0]/15 border-[#2EE6D0] text-[#2EE6D0]'
                        : 'bg-white/5 border-white/10 text-zinc-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span>{item.flag}</span>
                      <span>{item.label}</span>
                    </span>
                    {lang === item.code && <Check className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            )}

            {/* 11. ABOUT / HELP */}
            {subModal === 'about' && (
              <div className="space-y-3 text-center">
                <img
                  src="/logo.png"
                  alt="فوكاشات"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 mx-auto rounded-2xl object-cover ring-1 ring-amber-400/50 shadow-lg"
                />
                <h4 className="text-base font-black text-white">فوكاشات • Fokashat VIP</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  منصة الدردشة الصوتية الاجتماعية الأولى للغرف الصوتية التفاعلية، هدايا الحظ، الصواريخ، الألعاب الحية، المتجر الملكي، ونظام الوكالات وVIP.
                </p>
                <div className="pt-2 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubModal('none');
                      setActiveModal('messages');
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    التواصل مع خدمة العملاء 💬
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
