import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Search,
  Crown,
  Plus,
  Mic,
  Users,
  Trophy,
  X,
  ShieldAlert,
  CreditCard,
  Lock,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  Flame,
  Radio,
  ChevronLeft,
} from 'lucide-react';

import { SmartMediaView } from './SmartMediaView';
import { DEFAULT_HERO_BANNERS } from '../data/appDefaults';
import royalMajlisBg from '../assets/images/room_bg_royal_majlis_1795294234181.jpg';
import midnightLoungeBg from '../assets/images/room_bg_midnight_lounge_1795294231147.jpg';
import starlightSkyBg from '../assets/images/room_bg_starlight_sky_1795294232054.jpg';

const LOCAL_ROOM_COVERS = [royalMajlisBg, midnightLoungeBg, starlightSkyBg];

const HERO_SLIDES = [
  {
    id: 'gala',
    image: '/assets/hawa/hero_banner_1.jpg',
    badge: 'موسم القمة 👑',
    title: 'بطولة الغرف الصوتية الملكية',
    subtitle: 'تصدر قائمة الأثرياء والغرف واربح أوسمة وهدايا حصرية',
    actionModal: 'leaderboard' as const,
  },
  {
    id: 'vip',
    image: '/assets/hawa/hero_banner_2.jpg',
    badge: 'امتيازات VIP 💎',
    title: 'كرنفال كبار الشخصيات والهدايا',
    subtitle: 'دخوليات فخمة، إطارات ذهبية ومكافآت يومية محفوظة على حسابك',
    actionModal: 'vip' as const,
  },
];

export const HomeScreen: React.FC = () => {
  const {
    rooms,
    roomBackgrounds,
    heroBanners,
    currentUser,
    isRoomModerator,
    joinRoom,
    setActiveModal,
    setActiveTab,
    setCurrentView,
    isAdminAccount,
  } = useApp();

  const [topTab, setTopTab] = useState<'popular' | 'new' | 'mine'>('popular');
  const [subFilter, setSubFilter] = useState<'all' | 'new_users' | 'vip' | 'mine'>('all');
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
    if (topTab === 'mine' || subFilter === 'mine') {
      if (room.ownerId !== currentUser.id) return false;
    }
    if (subFilter === 'vip' && room.type !== 'vip' && room.totalDiamondsEarned < 500000) {
      return false;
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

  const activeSlide = visibleBanners[heroIndex % visibleBanners.length] || visibleBanners[0];

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#111214] text-white pb-28 font-tajawal"
    >
      {/* HAWA-Style Sleek Dark Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#111214]/95 backdrop-blur-2xl border-b border-white/[0.06]">
        <div className="w-full px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            {/* Right in RTL: HAWA 3 Primary Top Tabs */}
            <div className="flex items-center gap-3 min-w-0">
              {[
                { id: 'popular' as const, label: 'شائع' },
                { id: 'new' as const, label: 'هلا بالجديد' },
                { id: 'mine' as const, label: 'أنا' },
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
                    className={`relative pb-1.5 whitespace-nowrap transition-all ${
                      active
                        ? 'text-[16px] font-black text-white'
                        : 'text-[13px] font-semibold text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 inset-x-1 h-[3px] rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 shadow-[0_0_10px_rgba(45,212,191,0.75)]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Left in RTL: Quick Icons (Coins, Daily Gift, Search, Create Room, Portals) */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveModal('wallet')}
                className="h-7.5 px-2 rounded-full bg-[#1b1c21] border border-amber-400/25 flex items-center gap-1 text-[10.5px] font-mono font-bold text-amber-300 max-w-[92px]"
                title="رصيد الكوينز"
              >
                <span className="truncate">{currentUser.coins.toLocaleString('en-US')}</span>
                <span className="shrink-0">🪙</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('daily_checkin')}
                className="w-7.5 h-7.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center hover:bg-amber-400/25 transition shrink-0"
                title="المكافأة اليومية"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowSearch((prev) => !prev)}
                className="w-7.5 h-7.5 rounded-full bg-[#1b1c21] border border-white/[0.08] text-zinc-200 flex items-center justify-center hover:bg-white/10 transition shrink-0"
                title="بحث عن غرفة"
              >
                {showSearch ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('create_room')}
                className="w-7.5 h-7.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#071512] font-black flex items-center justify-center shadow-[0_4px_14px_rgba(45,212,191,0.3)] active:scale-95 transition shrink-0"
                title="إنشاء غرفة صوتية"
              >
                <Plus className="w-4 h-4 stroke-[2.8]" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('agent_portal')}
                className="w-7.5 h-7.5 rounded-full bg-[#1b1c21] border border-white/[0.08] flex items-center justify-center text-[#2DD4BF] hover:bg-white/10 shrink-0"
                title="بوابة وكيل الشحن"
              >
                <CreditCard className="w-3.5 h-3.5" />
              </button>

              {isAdminAccount && (
                <button
                  type="button"
                  onClick={() => setCurrentView('admin_dashboard')}
                  className="w-7.5 h-7.5 rounded-full bg-indigo-500/15 border border-indigo-400/35 flex items-center justify-center text-indigo-300 hover:bg-indigo-500/25 shrink-0"
                  title="لوحة الإدارة"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {showSearch && (
            <div className="pt-0.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الغرفة أو رقم ID أو اسم المضيف..."
                className="w-full h-9 bg-[#191a1e] border border-white/10 rounded-full px-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF]"
                autoFocus
              />
            </div>
          )}
        </div>
      </header>

      <div className="w-full px-3 pt-3 space-y-3.5">
        {/* "أنا" Tab Personal Room Banner */}
        {topTab === 'mine' ? (
          <div className="rounded-3xl bg-gradient-to-l from-[#1c2427] via-[#181b20] to-[#191a1e] border border-[#2DD4BF]/25 p-4 flex items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover ring-2 ring-[#2DD4BF]/60"
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#2DD4BF] text-[#071512] flex items-center justify-center">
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
              className="px-4 py-2 rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#071512] text-xs font-black shrink-0 active:scale-95 transition"
            >
              {myOwnedRooms[0] ? 'دخول غرفتي' : 'إنشاء غرفة'}
            </button>
          </div>
        ) : (
          <>
            {/* Hero Carousel Banner */}
            {activeSlide && (
              <div className="relative rounded-[20px] overflow-hidden border border-white/[0.08] shadow-2xl aspect-[16/7] bg-[#191a1e]">
                <SmartMediaView
                  mode="thumbnail"
                  url={activeSlide.imageUrl || '/assets/hawa/hero_banner_1.jpg'}
                  alt={activeSlide.title}
                  className="w-full h-full object-cover transition-all duration-700"
                  fallback={
                    <div className="w-full h-full bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900" />
                  }
                />
                <div className="absolute inset-0 bg-gradient-to-l from-black/80 via-black/35 to-transparent" />
                <button
                  type="button"
                  onClick={() => {
                    if (activeSlide.actionModal && activeSlide.actionModal !== 'none') {
                      setActiveModal(activeSlide.actionModal);
                    }
                  }}
                  className="absolute inset-0 p-3.5 flex flex-col justify-between text-right"
                >
                  <span className="self-start px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-md border border-amber-400/40 text-amber-300 text-[10px] font-black">
                    {activeSlide.badge}
                  </span>
                  <div className="max-w-[78%]">
                    <h2 className="text-sm font-black text-white drop-shadow">
                      {activeSlide.title}
                    </h2>
                    <p className="text-[11px] text-zinc-200/90 mt-0.5 line-clamp-1">
                      {activeSlide.subtitle}
                    </p>
                  </div>
                </button>

                {/* Carousel Dots */}
                <div className="absolute bottom-2.5 left-3.5 flex items-center gap-1.5 z-10">
                  {visibleBanners.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setHeroIndex(idx)}
                      aria-label={s.title}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === heroIndex ? 'w-5 bg-[#2DD4BF]' : 'w-1.5 bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 3 Luxury Feature Cards Row: الترتيب | العشاق | الفعاليات */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveModal('leaderboard')}
                className="group relative h-[84px] rounded-2xl overflow-hidden border border-amber-400/25 bg-[#191a1e] text-right shadow-lg active:scale-[0.98] transition"
              >
                <img
                  src="/assets/hawa/card_ranking.jpg"
                  alt="الترتيب"
                  className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <div>
                    <div className="text-xs font-black text-white leading-tight">
                      الترتيب
                    </div>
                    <div className="text-[9.5px] text-amber-200/85">قمة الأثرياء</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('cp_center')}
                className="group relative h-[84px] rounded-2xl overflow-hidden border border-pink-500/30 bg-[#191a1e] text-right shadow-lg active:scale-[0.98] transition"
              >
                <img
                  src="/assets/hawa/card_couples.jpg"
                  alt="العشاق"
                  className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                  <Crown className="w-4 h-4 text-pink-300" />
                  <div>
                    <div className="text-xs font-black text-white leading-tight">
                      العشاق
                    </div>
                    <div className="text-[9.5px] text-pink-200/85">مركز السي بي</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('top_supporters')}
                className="group relative h-[84px] rounded-2xl overflow-hidden border border-amber-400/30 bg-[#191a1e] text-right shadow-lg active:scale-[0.98] transition"
              >
                <img
                  src="/assets/hawa/card_events.jpg"
                  alt="الداعمين"
                  className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <div>
                    <div className="text-xs font-black text-white leading-tight">
                      الداعمين
                    </div>
                    <div className="text-[9.5px] text-amber-300">أقوى الأثرياء</div>
                  </div>
                </div>
              </button>
            </div>
          </>
        )}

        {/* Horizontal Filter Pills */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="flex items-center gap-2">
            {[
              { id: 'all' as const, label: '🔥 شائع' },
              { id: 'new_users' as const, label: 'مستخدمين جدد' },
              { id: 'vip' as const, label: 'VIP ملكي' },
              { id: 'mine' as const, label: 'غرفي' },
            ].map((pill) => {
              const active = subFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setSubFilter(pill.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#2DD4BF]/18 border border-[#2DD4BF]/50 text-[#2DD4BF]'
                      : 'bg-[#191a1e] border border-white/[0.06] text-zinc-400 hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('game')}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#2DD4BF] hover:underline shrink-0"
          >
            <span>اكتشف الألعاب</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Rooms 2-Column Clean HAWA Square Grid */}
        {sortedRooms.length === 0 ? (
          <div className="rounded-3xl bg-[#191a1e] border border-white/[0.06] p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#2DD4BF]/12 mx-auto flex items-center justify-center text-[#2DD4BF]">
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
              className="h-10 px-5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#071512] font-black text-xs"
            >
              + إنشاء غرفة جديدة
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {sortedRooms.map((room, index) => {
              const occupiedCount = room.seats.filter((s) => Boolean(s.userId)).length;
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
                LOCAL_ROOM_COVERS[index % LOCAL_ROOM_COVERS.length];
              const userIsMod = isRoomModerator(room);

              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => handleAttemptJoinRoom(room.id)}
                  className="group text-right flex flex-col gap-2 active:scale-[0.98] transition"
                >
                  {/* Square Room Cover */}
                  <div className="relative w-full aspect-square rounded-[20px] overflow-hidden bg-[#191a1e] border border-white/[0.08] group-hover:border-[#2DD4BF]/50 shadow-lg">
                    <img
                      src={coverSrc}
                      alt={room.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25" />

                    {/* Top Right Tag (VIP / Password / Official / Chat) */}
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      {room.type === 'vip' ? (
                        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-black text-[9.5px] font-black shadow">
                          VIP
                        </span>
                      ) : room.type === 'password' ? (
                        <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-amber-400/40 text-amber-300 text-[9.5px] font-bold flex items-center gap-0.5">
                          <KeyRound className="w-2.5 h-2.5" />
                          خاصة
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-zinc-100 text-[9.5px] font-bold flex items-center gap-1">
                          <Flame className="w-2.5 h-2.5 text-[#2DD4BF]" />
                          دردشة
                        </span>
                      )}
                      {userIsMod && (
                        <span className="w-5 h-5 rounded-full bg-sky-500/80 text-white flex items-center justify-center">
                          <ShieldCheck className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    {/* Top Left Live Equalizer + Viewer Count */}
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center gap-1 text-[10px] font-mono font-bold text-white">
                      <Radio className="w-2.5 h-2.5 text-[#2DD4BF] animate-pulse" />
                      <span>{Math.max(1, room.onlineViewersCount)}</span>
                    </div>

                    {/* Locked Overlay */}
                    {room.isLocked && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                        <div className="px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[10px] font-black flex items-center gap-1 shadow">
                          <Lock className="w-3 h-3" />
                          مغلقة
                        </div>
                      </div>
                    )}

                    {/* Bottom Host Mini-Row inside Cover */}
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={room.ownerAvatar || currentUser.avatar}
                          alt={room.ownerName}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover ring-1 ring-white/40 shrink-0"
                        />
                        <span className="text-[10.5px] font-bold text-zinc-100 truncate">
                          {room.ownerName}
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded-md bg-black/55 text-[9.5px] font-mono font-bold text-[#2DD4BF] shrink-0">
                        🎙 {occupiedCount}/{room.seatCount || 8}
                      </span>
                    </div>
                  </div>

                  {/* Clean Room Title & ID Below Card (HAWA Video Style) */}
                  <div className="px-1">
                    <h3 className="text-xs sm:text-sm font-extrabold text-white line-clamp-1 leading-snug">
                      {room.title}
                    </h3>
                    <div className="mt-0.5 flex items-center justify-between text-[10.5px] text-zinc-500">
                      <span className="inline-flex items-center gap-1 truncate">
                        <span>🇸🇦</span>
                        <span className="font-mono">ID {room.roomNo}</span>
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-zinc-400 font-mono">
                        <Users className="w-2.5 h-2.5" />
                        {Math.max(1, room.onlineViewersCount)}
                      </span>
                    </div>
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
            className="w-full max-w-sm rounded-3xl bg-[#191a1e] border border-[#2DD4BF]/35 p-5 space-y-4 shadow-2xl text-right"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[#2DD4BF]">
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
              className="w-full h-11 rounded-xl bg-[#111214] border border-white/15 px-3.5 text-sm font-mono text-white focus:border-[#2DD4BF] focus:outline-none"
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
                className="flex-1 h-10 rounded-xl bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#071512] text-xs font-black transition-colors"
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
