import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Plus,
  Mic,
  X,
  ShieldAlert,
  Lock,
  KeyRound,
  AlertCircle,
  Users,
} from 'lucide-react';

import { SmartMediaView } from './SmartMediaView';
import { DEFAULT_HERO_BANNERS } from '../data/appDefaults';
import royalMajlisBg from '../assets/images/room_bg_royal_majlis_1795294234181.jpg';
import midnightLoungeBg from '../assets/images/room_bg_midnight_lounge_1795294231147.jpg';
import starlightSkyBg from '../assets/images/room_bg_starlight_sky_1795294232054.jpg';

const LOCAL_ROOM_COVERS = [royalMajlisBg, midnightLoungeBg, starlightSkyBg];

const RankCrestBadge: React.FC<{ rank: number }> = ({ rank }) => {
  const palette =
    rank === 1 || rank === 7
      ? { ring: '#f59e0b', ringLight: '#fde68a', inner: '#991b1b', wing: '#fbbf24' }
      : rank === 2
        ? { ring: '#38bdf8', ringLight: '#e0f2fe', inner: '#1e3a8a', wing: '#cbd5e1' }
        : { ring: '#d97706', ringLight: '#fed7aa', inner: '#7c2d12', wing: '#f59e0b' };

  return (
    <div className="relative w-10 h-10 flex items-center justify-center pointer-events-none select-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
      <svg viewBox="0 0 48 48" className="w-full h-full" fill="none" aria-hidden="true">
        <path
          d="M11 21C6.5 19.5 4 15.5 4 11.5C7 13 9.5 15 11.5 17.5"
          stroke={palette.wing}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M37 21C41.5 19.5 44 15.5 44 11.5C41 13 38.5 15 36.5 17.5"
          stroke={palette.wing}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M12 27C8 27 5.5 24 5 20.5C8 21.5 10 22.8 11.8 24.5"
          stroke={palette.ringLight}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M36 27C40 27 42.5 24 43 20.5C40 21.5 38 22.8 36.2 24.5"
          stroke={palette.ringLight}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M18 12L21 7L24 10.5L27 7L30 12H18Z"
          fill={palette.wing}
          stroke={palette.ringLight}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="24" r="12.5" fill={palette.inner} stroke={palette.ring} strokeWidth="2.6" />
        <circle cx="24" cy="24" r="10" stroke={palette.ringLight} strokeWidth="0.9" strokeOpacity="0.65" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center pt-0.5 text-[12px] font-black font-mono text-amber-100 drop-shadow">
        {rank}
      </span>
    </div>
  );
};

export const HomeScreen: React.FC = () => {
  const {
    rooms,
    users,
    roomBackgrounds,
    heroBanners,
    cpBonds,
    currentUser,
    joinRoom,
    setActiveModal,
    setCurrentView,
    isAdminAccount,
  } = useApp();

  const [topTab, setTopTab] = useState<'popular' | 'new' | 'mine'>('popular');
  const [subFilter, setSubFilter] = useState<'all' | 'new_users' | 'local' | 'vip' | 'mine'>('all');
  const [heroIndex, setHeroIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [passwordModalRoomId, setPasswordModalRoomId] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [joinFeedbackToast, setJoinFeedbackToast] = useState<string | null>(null);

  const visibleBanners = React.useMemo(() => {
    const active = heroBanners
      .filter((b) => b.enabled !== false)
      .sort((a, b) => a.order - b.order);
    return active.length > 0 ? active : DEFAULT_HERO_BANNERS;
  }, [heroBanners]);

  useEffect(() => {
    setHeroIndex((prev) => (prev >= visibleBanners.length ? 0 : prev));
  }, [visibleBanners.length]);

  useEffect(() => {
    if (visibleBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % visibleBanners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [visibleBanners.length]);

  const triggerJoinToast = (msg: string) => {
    setJoinFeedbackToast(msg);
    window.setTimeout(() => {
      setJoinFeedbackToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleAttemptJoinRoom = (roomId: string) => {
    const res = joinRoom(roomId);
    if (res.success) return;
    if (res.reason === 'password_required') {
      setPasswordModalRoomId(roomId);
      setPasswordInput('');
      setPasswordError(null);
      return;
    }
    if (res.message) {
      triggerJoinToast(res.message);
    }
  };

  const handleSubmitRoomPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalRoomId) return;
    const res = joinRoom(passwordModalRoomId, passwordInput);
    if (res.success) {
      setPasswordModalRoomId(null);
      setPasswordInput('');
      setPasswordError(null);
      return;
    }
    if (res.reason === 'wrong_password' || res.reason === 'password_required') {
      setPasswordError(res.message || 'رمز المرور غير صحيح.');
    } else {
      setPasswordModalRoomId(null);
      if (res.message) triggerJoinToast(res.message);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const myOwnedRooms = rooms.filter((r) => r.ownerId === currentUser.id);

  const filteredRooms = rooms.filter((room) => {
    const isMineView = topTab === 'mine' || subFilter === 'mine';
    if (isMineView) {
      if (room.ownerId !== currentUser.id) return false;
    } else if (room.isLocked) {
      return false;
    }
    if (subFilter === 'vip' && room.type !== 'vip' && room.totalDiamondsEarned < 500000) {
      return false;
    }
    if (subFilter === 'local' && currentUser.country) {
      const owner = users.find((u) => u.id === room.ownerId);
      if (owner?.country && owner.country !== currentUser.country) {
        return false;
      }
    }
    if (!normalizedQuery) return true;
    return (
      room.title.toLowerCase().includes(normalizedQuery) ||
      room.roomNo.toLowerCase().includes(normalizedQuery) ||
      room.ownerName.toLowerCase().includes(normalizedQuery)
    );
  });

  const sortedRooms =
    topTab === 'new' || subFilter === 'new_users'
      ? [...filteredRooms].reverse()
      : filteredRooms;

  const topRankedUsers = React.useMemo(() => {
    const active = [...users]
      .filter((u) => !u.isBanned)
      .sort(
        (a, b) =>
          b.coins + b.diamonds + b.vipLevel * 25000 - (a.coins + a.diamonds + a.vipLevel * 25000)
      );
    return active.length > 0 ? active : [currentUser];
  }, [users, currentUser]);

  const top1User = topRankedUsers[0] || currentUser;
  const top2User = topRankedUsers[1] || top1User;
  const top3User = topRankedUsers[2] || top2User;

  const activeSlide = visibleBanners[heroIndex % visibleBanners.length] || visibleBanners[0];
  const isDefaultFirstSlide = heroIndex === 0 && activeSlide?.id === 'banner_gala';
  const hasBannerOverlayText = Boolean(
    activeSlide?.title?.trim() || activeSlide?.subtitle?.trim() || activeSlide?.badge?.trim()
  );
  const hasBannerAction = Boolean(activeSlide?.actionModal && activeSlide.actionModal !== 'none');

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#131315] text-white pb-24 font-tajawal"
    >
      {/* Top Bar matching exact screenshot layout & cropped icons */}
      <header className="sticky top-0 z-30 bg-[#131315]/96 backdrop-blur-xl">
        <div className="w-full px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {/* Right side (RTL): أنا · شائع · هلا بالجدد */}
            <div className="flex items-center gap-4 min-w-0">
              {[
                { id: 'mine' as const, label: 'أنا' },
                { id: 'popular' as const, label: 'شائع' },
                { id: 'new' as const, label: 'هلا بالجدد' },
              ].map((t) => {
                const active = topTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTopTab(t.id);
                      if (t.id === 'mine') setSubFilter('mine');
                      else if (subFilter === 'mine') setSubFilter('all');
                    }}
                    className={`relative pb-1.5 whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[18px] font-black text-white'
                        : 'text-[15px] font-bold text-[#9096a3] hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-[3.5px] rounded-full bg-[#2EE6D0] shadow-[0_0_8px_rgba(46,230,208,0.85)]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Left side (RTL): Cropped الموسوعة crest + Create/Admin + Cropped Search */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveModal('daily_checkin')}
                className="flex items-center justify-center active:scale-95 transition"
                title="الموسوعة والمكافآت اليومية"
              >
                <img
                  src="/assets/ui-icons/icon_encyclopedia.png"
                  alt="الموسوعة"
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto object-contain select-none"
                />
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('create_room')}
                className="w-7 h-7 rounded-full bg-[#1f2026] border border-white/[0.08] text-zinc-200 hover:text-[#2EE6D0] flex items-center justify-center active:scale-95 transition"
                title="إنشاء غرفة صوتية"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </button>

              {isAdminAccount && (
                <button
                  type="button"
                  onClick={() => setCurrentView('admin_dashboard')}
                  className="w-7 h-7 rounded-full bg-indigo-500/15 border border-indigo-400/35 text-indigo-300 flex items-center justify-center active:scale-95 transition"
                  title="لوحة الإدارة"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowSearch((prev) => !prev)}
                className="w-7 h-7 flex items-center justify-center active:scale-95 transition"
                title="بحث عن غرفة"
              >
                {showSearch ? (
                  <X className="w-5 h-5 text-zinc-200" />
                ) : (
                  <img
                    src="/assets/ui-icons/icon_search.png"
                    alt="بحث"
                    referrerPolicy="no-referrer"
                    className="w-[21px] h-[21px] object-contain"
                  />
                )}
              </button>
            </div>
          </div>

          {showSearch && (
            <div className="pt-0.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الغرفة أو رقم ID أو اسم المضيف..."
                className="w-full h-9 bg-[#1d1e24] border border-white/10 rounded-full px-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2EE6D0]"
                autoFocus
              />
            </div>
          )}
        </div>
      </header>

      <div className="w-full px-3 pt-1 space-y-2.5">
        {/* "أنا" Tab Personal Room Card */}
        {topTab === 'mine' ? (
          <div className="rounded-2xl bg-gradient-to-l from-[#1c2427] via-[#181b20] to-[#1d1e24] border border-[#2EE6D0]/25 p-3.5 flex items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={currentUser.avatar || '/assets/games/lucky-77/avatar_player.png'}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = '/assets/games/lucky-77/avatar_player.png';
                    }
                  }}
                  className="w-13 h-13 rounded-2xl object-cover ring-2 ring-[#2EE6D0]/60"
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#2EE6D0] text-[#071512] flex items-center justify-center">
                  <Mic className="w-3 h-3 stroke-[2.6]" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-white truncate">
                  {myOwnedRooms[0]?.title || `غرفة ${currentUser.displayName}`}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {myOwnedRooms[0]
                    ? `ID: ${myOwnedRooms[0].roomNo} • اضغط للدخول الفوري`
                    : 'أنشئ غرفتك الصوتية الخاصة واستقبل أصدقاءك'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (myOwnedRooms[0]) {
                  handleAttemptJoinRoom(myOwnedRooms[0].id);
                } else {
                  setActiveModal('create_room');
                }
              }}
              className="px-4 py-2 rounded-full bg-gradient-to-r from-[#2EE6D0] to-emerald-400 text-[#071512] text-xs font-black shrink-0 active:scale-95 transition"
            >
              {myOwnedRooms[0] ? 'دخول غرفتي' : 'إنشاء غرفة'}
            </button>
          </div>
        ) : (
          <>
            {/* Hero Carousel Banner — supports pure image-only banners with zero text or forced action */}
            {activeSlide && (
              <div className="relative rounded-[14px] overflow-hidden border border-white/[0.08] shadow-2xl aspect-[516/150] bg-[#1a1815]">
                {isDefaultFirstSlide ? (
                  <button
                    type="button"
                    onClick={() => setActiveModal('wallet')}
                    className="block w-full h-full active:opacity-95 transition"
                  >
                    <img
                      src="/assets/ui-icons/banner_home_hero.jpg"
                      alt="بانر الصفحة الرئيسية"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    role={hasBannerAction ? 'button' : undefined}
                    tabIndex={hasBannerAction ? 0 : undefined}
                    onClick={() => {
                      if (hasBannerAction && activeSlide.actionModal !== 'none') {
                        setActiveModal(activeSlide.actionModal);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        hasBannerAction &&
                        (e.key === 'Enter' || e.key === ' ') &&
                        activeSlide.actionModal !== 'none'
                      ) {
                        e.preventDefault();
                        setActiveModal(activeSlide.actionModal);
                      }
                    }}
                    className={`relative w-full h-full ${hasBannerAction ? 'cursor-pointer active:opacity-95' : ''}`}
                  >
                    <SmartMediaView
                      mode="thumbnail"
                      url={activeSlide.imageUrl || '/assets/ui-icons/banner_home_hero.jpg'}
                      alt={activeSlide.title || 'بانر إعلاني'}
                      className="w-full h-full object-cover transition-all duration-700"
                      fallback={
                        <img
                          src="/assets/ui-icons/banner_home_hero.jpg"
                          alt={activeSlide.title || 'بانر إعلاني'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      }
                    />
                    {hasBannerOverlayText && (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-l from-black/75 via-black/30 to-transparent pointer-events-none" />
                        <div className="absolute inset-0 p-3 flex flex-col justify-between text-right pointer-events-none">
                          {activeSlide.badge?.trim() ? (
                            <span className="self-start px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-md border border-amber-400/40 text-amber-300 text-[10px] font-black">
                              {activeSlide.badge}
                            </span>
                          ) : (
                            <span />
                          )}
                          <div className="max-w-[80%]">
                            {activeSlide.title?.trim() && (
                              <h2 className="text-sm font-black text-white drop-shadow line-clamp-1">
                                {activeSlide.title}
                              </h2>
                            )}
                            {activeSlide.subtitle?.trim() && (
                              <p className="text-[10.5px] text-zinc-200/90 mt-0.5 line-clamp-1">
                                {activeSlide.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Carousel Dots */}
                {visibleBanners.length > 1 && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 z-10">
                    {visibleBanners.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHeroIndex(idx);
                        }}
                        aria-label={s.title || `بنر ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === heroIndex ? 'w-3.5 bg-white' : 'w-1.5 bg-white/45'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3 Feature Cards Row: الترتيب (with REAL app top 3 avatars) · العشاق (with REAL app avatars) · الفعاليات */}
            <div className="grid grid-cols-3 gap-2">
              {/* 1. الترتيب with REAL top 3 supporter avatars overlaid in podium frames */}
              <button
                type="button"
                onClick={() => setActiveModal('leaderboard')}
                className="relative rounded-[12px] overflow-hidden aspect-[166/113] shadow-lg active:scale-[0.97] transition"
                title="الترتيب"
              >
                <img
                  src="/assets/ui-icons/card_ranking.png"
                  alt="الترتيب"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {/* Center #1 Real Avatar */}
                <img
                  src={top1User.avatar}
                  alt={top1User.displayName}
                  referrerPolicy="no-referrer"
                  className="absolute top-[52.5%] left-[50.5%] -translate-x-1/2 -translate-y-1/2 w-[31%] aspect-square rounded-full object-cover ring-[1.5px] ring-amber-300 shadow"
                />
                {/* Right #2 Real Avatar */}
                <img
                  src={top2User.avatar}
                  alt={top2User.displayName}
                  referrerPolicy="no-referrer"
                  className="absolute top-[55.5%] left-[81.5%] -translate-x-1/2 -translate-y-1/2 w-[22%] aspect-square rounded-full object-cover ring-[1.5px] ring-slate-200 shadow"
                />
                {/* Left #3 Real Avatar */}
                <img
                  src={top3User.avatar}
                  alt={top3User.displayName}
                  referrerPolicy="no-referrer"
                  className="absolute top-[55.5%] left-[19.5%] -translate-x-1/2 -translate-y-1/2 w-[22%] aspect-square rounded-full object-cover ring-[1.5px] ring-amber-400 shadow"
                />
              </button>

              {/* 2. العشاق with REAL app couple avatars overlaid in heart frames */}
              <button
                type="button"
                onClick={() => setActiveModal('cp_center')}
                className="relative rounded-[12px] overflow-hidden aspect-[166/113] shadow-lg active:scale-[0.97] transition"
                title="العشاق"
              >
                <img
                  src="/assets/ui-icons/card_couples.png"
                  alt="العشاق"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <img
                  src={
                    (cpBonds[0] &&
                      (users.find((u) => u.id === cpBonds[0].user1Id)?.avatar ||
                        cpBonds[0].user1Avatar)) ||
                    top1User.avatar
                  }
                  alt={cpBonds[0]?.user1Name || top1User.displayName}
                  referrerPolicy="no-referrer"
                  className="absolute top-[63%] left-[35%] -translate-x-1/2 -translate-y-1/2 w-[23%] aspect-square rounded-full object-cover ring-[1.5px] ring-amber-200 shadow"
                />
                <img
                  src={
                    (cpBonds[0] &&
                      (users.find((u) => u.id === cpBonds[0].user2Id)?.avatar ||
                        cpBonds[0].user2Avatar)) ||
                    top2User.avatar
                  }
                  alt={cpBonds[0]?.user2Name || top2User.displayName}
                  referrerPolicy="no-referrer"
                  className="absolute top-[63%] left-[65%] -translate-x-1/2 -translate-y-1/2 w-[23%] aspect-square rounded-full object-cover ring-[1.5px] ring-amber-200 shadow"
                />
                <span className="absolute top-[63%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-[14px] leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] pointer-events-none">
                  💗
                </span>
              </button>

              {/* 3. الفعاليات / الداعمين */}
              <button
                type="button"
                onClick={() => setActiveModal('top_supporters')}
                className="relative rounded-[12px] overflow-hidden aspect-[166/113] shadow-lg active:scale-[0.97] transition"
                title="الفعاليات والداعمين"
              >
                <img
                  src="/assets/ui-icons/card_events.png"
                  alt="الفعاليات"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            </div>
          </>
        )}

        {/* Sub-Filter Pills matching exact screenshot colors & cropped flame icon */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
          {[
            { id: 'all' as const, label: 'شائع', hasFlame: true },
            { id: 'new_users' as const, label: 'مستخدمين جدد', hasFlame: false },
            { id: 'local' as const, label: 'محلي', hasFlame: false },
            { id: 'vip' as const, label: 'VIP', hasFlame: false },
            { id: 'mine' as const, label: 'غرفي', hasFlame: false },
          ].map((pill) => {
            const active = subFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSubFilter(pill.id)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] whitespace-nowrap flex items-center gap-1.5 transition-all ${
                  active
                    ? 'bg-gradient-to-l from-[#fff0c4] via-[#fde09c] to-[#f8ca72] text-[#2b1b04] font-black shadow'
                    : 'bg-[#28272c] text-[#989ea9] font-bold hover:text-white'
                }`}
              >
                {pill.hasFlame && (
                  <img
                    src="/assets/ui-icons/icon_flame.png"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain shrink-0"
                  />
                )}
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Rooms 2-Column Square Grid wired directly to our live rooms */}
        {sortedRooms.length === 0 ? (
          <div className="rounded-3xl bg-[#1d1e24] border border-white/[0.06] p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#2EE6D0]/12 mx-auto flex items-center justify-center text-[#2EE6D0]">
              <Mic className="w-6 h-6" />
            </div>
            <p className="text-xs text-zinc-300">
              {normalizedQuery
                ? 'لا توجد غرف مطابقة للبحث الحالي.'
                : subFilter === 'mine' || topTab === 'mine'
                  ? 'لم تقم بإنشاء غرفة صوتية بعد.'
                  : 'لا توجد غرف متاحة في هذا القسم حالياً.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveModal('create_room')}
              className="h-10 px-5 rounded-full bg-gradient-to-r from-[#2EE6D0] to-emerald-400 text-[#071512] font-black text-xs"
            >
              + إنشاء غرفة جديدة
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {sortedRooms.map((room, index) => {
              const matchedAdminBg = room.backgroundId
                ? roomBackgrounds.find((b) => b.id === room.backgroundId)
                : undefined;
              const builtinBg =
                room.backgroundId === 'midnight'
                  ? midnightLoungeBg
                  : room.backgroundId === 'majlis'
                    ? royalMajlisBg
                    : room.backgroundId === 'starlight'
                      ? starlightSkyBg
                      : undefined;
              const coverSrc =
                room.backgroundUrl ||
                matchedAdminBg?.imageUrl ||
                builtinBg ||
                room.coverImage ||
                LOCAL_ROOM_COVERS[index % LOCAL_ROOM_COVERS.length];

              const ownerUser = users.find((u) => u.id === room.ownerId);
              const flag = ownerUser?.countryFlag || '🇸🇦';
              const rankNumber = index === 0 ? 7 : index === 2 ? 3 : index === 3 ? 2 : index + 1;
              const showCrest = index !== 1;
              const borderStyle =
                index === 0 || room.type === 'vip'
                  ? 'border-[2px] border-[#f4cb66] shadow-[0_0_12px_rgba(244,203,102,0.22)]'
                  : index === 3
                    ? 'border-[2px] border-[#cbd5e1]/80'
                    : index === 2
                      ? 'border-[2px] border-[#d69e66]/80'
                      : 'border border-white/[0.08]';

              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => handleAttemptJoinRoom(room.id)}
                  className="group text-right flex flex-col gap-1.5 active:scale-[0.98] transition"
                >
                  {/* Square Room Cover with screenshot-matched glowing rank frame */}
                  <div
                    className={`relative w-full aspect-square rounded-[14px] overflow-hidden bg-[#1d1e24] ${borderStyle}`}
                  >
                    <SmartMediaView
                      mode="thumbnail"
                      url={coverSrc}
                      alt={room.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      fallback={
                        <img
                          src={LOCAL_ROOM_COVERS[index % LOCAL_ROOM_COVERS.length]}
                          alt={room.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      }
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/15" />

                    {/* Top-Left Cropped Pill Badge */}
                    <div className="absolute top-2 left-2 z-10">
                      {room.type === 'vip' || index === 1 ? (
                        <img
                          src="/assets/ui-icons/badge_rocket_ready.png"
                          alt="الصاروخ جاهز"
                          referrerPolicy="no-referrer"
                          className="h-[22px] w-auto object-contain drop-shadow"
                        />
                      ) : room.type === 'official' || index === 0 ? (
                        <img
                          src="/assets/ui-icons/badge_admin_pick.png"
                          alt="توصية الإدارة"
                          referrerPolicy="no-referrer"
                          className="h-[22px] w-auto object-contain drop-shadow"
                        />
                      ) : room.type === 'password' ? (
                        <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-amber-200 border border-amber-400/35 text-[10px] font-black flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-amber-300 shrink-0" />
                          <span>غرفة خاصة</span>
                        </span>
                      ) : room.category === 'games' ? (
                        <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white border border-white/15 text-[10px] font-black flex items-center gap-1">
                          <span>⚽</span>
                          <span>FIFA2026</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-zinc-100 border border-white/15 text-[10px] font-bold flex items-center gap-1">
                          <Users className="w-3 h-3 text-zinc-200 shrink-0" />
                          <span>الأصدقاء</span>
                        </span>
                      )}
                    </div>

                    {/* Top-Right Ornate Rank Crest */}
                    {showCrest && (
                      <div className="absolute top-1 right-1 z-10">
                        <RankCrestBadge rank={rankNumber} />
                      </div>
                    )}

                    {/* Locked Overlay */}
                    {room.isLocked && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center z-20">
                        <div className="px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[10px] font-black flex items-center gap-1 shadow">
                          <Lock className="w-3 h-3" />
                          مغلقة
                        </div>
                      </div>
                    )}

                    {/* Bottom-Left Equalizer Bars + Viewer Count */}
                    <div className="absolute bottom-2 left-2.5 flex items-center gap-1 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                      <span className="flex items-end gap-[2px] h-3" aria-hidden="true">
                        <span className="w-[2px] h-1.5 rounded-full bg-white/90" />
                        <span className="w-[2px] h-3 rounded-full bg-white" />
                        <span className="w-[2px] h-2 rounded-full bg-white/90" />
                      </span>
                      <span className="text-[12px] font-mono tabular-nums font-bold">
                        {Math.max(1, room.onlineViewersCount)}
                      </span>
                    </div>
                  </div>

                  {/* Single Clean Line Below Card: Flag + Room Title */}
                  <div className="px-0.5 flex items-center gap-1.5 min-w-0">
                    <span className="text-sm shrink-0 leading-none">{flag}</span>
                    <h3 className="text-[13px] font-bold text-[#eaecf0] truncate leading-snug">
                      {room.title}
                    </h3>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Non-blocking Join Error Toast */}
      {joinFeedbackToast && (
        <div className="fixed top-16 inset-x-4 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto max-w-md w-full rounded-2xl bg-rose-950/95 border border-rose-500/50 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{joinFeedbackToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setJoinFeedbackToast(null)}
              className="text-rose-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Room Password Entry Modal */}
      {passwordModalRoomId && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPasswordModalRoomId(null)}
        >
          <form
            onSubmit={handleSubmitRoomPassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1d1e24] border border-[#2EE6D0]/35 p-5 space-y-4 shadow-2xl text-right"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[#2EE6D0]">
                <KeyRound className="w-4 h-4" />
                <span>غرفة محمية برمز مرور</span>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalRoomId(null)}
                className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300">
              أدخل رمز المرور الخاص بهذه الغرفة للدخول:
            </p>

            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="رمز مرور الغرفة..."
              autoFocus
              className="w-full h-11 rounded-xl bg-[#131315] border border-white/15 px-3.5 text-sm font-mono text-white focus:border-[#2EE6D0] focus:outline-none"
            />

            {passwordError && (
              <div className="text-xs text-rose-400 font-bold">{passwordError}</div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPasswordModalRoomId(null)}
                className="h-10 px-4 rounded-xl bg-white/8 text-zinc-300 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-gradient-to-r from-[#2EE6D0] to-emerald-400 text-[#071512] text-xs font-black transition-colors"
              >
                دخول الغرفة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
