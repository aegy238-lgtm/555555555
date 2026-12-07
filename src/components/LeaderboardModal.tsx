import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Crown, Flame, Gem, Radio, Shield, Trophy, X } from 'lucide-react';
import { User, VoiceRoom } from '../types';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type BoardCategory = 'wealth' | 'charm' | 'rooms';
type BoardPeriod = 'daily' | 'weekly' | 'monthly' | 'last_month';

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ isOpen, onClose }) => {
  const { users, rooms, currentUser, setViewingProfileUser, setActiveModal, joinRoom } = useApp();
  const [category, setCategory] = useState<BoardCategory>('wealth');
  const [period, setPeriod] = useState<BoardPeriod>('daily');

  const periodFactor =
    period === 'daily' ? 1 : period === 'weekly' ? 4 : period === 'monthly' ? 12 : 10;

  const rankedUsers = useMemo(() => {
    const list = [...users].filter((u) => !u.isBanned);
    return list
      .map((u) => {
        const baseWealth = Math.max(100, u.coins + u.vipLevel * 25000 + u.level * 1200);
        const baseCharm = Math.max(100, u.diamonds + u.followersCount * 150 + u.level * 900);
        const score =
          category === 'wealth'
            ? Math.round(baseWealth * (periodFactor === 1 ? 1 : 0.75 + periodFactor * 0.25))
            : Math.round(baseCharm * (periodFactor === 1 ? 1 : 0.75 + periodFactor * 0.25));
        return { user: u, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [users, category, periodFactor]);

  const rankedRooms = useMemo(() => {
    return [...rooms]
      .map((r) => ({
        room: r,
        score: Math.round(
          (r.totalDiamondsEarned + r.onlineViewersCount * 2400) *
            (periodFactor === 1 ? 1 : 0.8 + periodFactor * 0.2)
        ),
      }))
      .sort((a, b) => b.score - a.score);
  }, [rooms, periodFactor]);

  if (!isOpen) return null;

  const openUserCard = (u: User) => {
    setViewingProfileUser(u);
    setActiveModal('profile');
  };

  const enterRankedRoom = (room: VoiceRoom) => {
    const res = joinRoom(room.id);
    if (res.success) {
      onClose();
    }
  };

  const topThreeUsers = rankedUsers.slice(0, 3);
  const restUsers = rankedUsers.slice(3, 30);
  const topThreeRooms = rankedRooms.slice(0, 3);
  const restRooms = rankedRooms.slice(3, 30);

  const myRankIndex = rankedUsers.findIndex((r) => r.user.id === currentUser.id);
  const myScore = myRankIndex >= 0 ? rankedUsers[myRankIndex].score : 0;

  const formatScore = (val: number) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
    if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
    return val.toLocaleString();
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center font-tajawal text-white overflow-hidden"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] h-[100dvh] md:h-[min(900px,calc(100dvh-1.5rem))] md:rounded-[30px] md:border md:border-white/10 bg-[#0d0e11] flex flex-col overflow-hidden shadow-2xl"
      >
      {/* Royal Palace Stage Header */}
      <div className="relative shrink-0 overflow-hidden">
        <img
          src="/assets/hawa/rank_stage_bg.jpg"
          alt="الترتيب الملكي"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-[#12100d]/55 to-[#0d0e11]" />

        <div className="relative z-10 w-full px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4">
          {/* Top Bar */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-6">
              {[
                { id: 'wealth' as const, label: 'أثرياء' },
                { id: 'charm' as const, label: 'جاذبية' },
                { id: 'rooms' as const, label: 'غرفة' },
              ].map((t) => {
                const active = category === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCategory(t.id)}
                    className={`relative pb-1.5 text-base transition-all ${
                      active
                        ? 'font-black text-amber-300 scale-105'
                        : 'font-semibold text-zinc-300/75 hover:text-white'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 inset-x-1 h-0.5 rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 shadow-[0_0_10px_#fbbf24]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Trophy className="w-4 h-4" />
            </div>
          </div>

          {/* Period Pills */}
          <div className="flex items-center justify-center gap-2 mb-5">
            {[
              { id: 'daily' as const, label: 'يومي' },
              { id: 'weekly' as const, label: 'أسبوعي' },
              { id: 'monthly' as const, label: 'شهري' },
              { id: 'last_month' as const, label: 'الشهر السابق' },
            ].map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-amber-300 to-amber-500 text-[#1a1205] shadow-[0_4px_16px_rgba(245,158,11,0.45)]'
                      : 'bg-black/45 border border-white/12 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Top 3 Podium */}
          {category !== 'rooms' ? (
            <div className="grid grid-cols-3 items-end gap-2 pt-2">
              {/* #2 Silver */}
              {topThreeUsers[1] ? (
                <button
                  type="button"
                  onClick={() => openUserCard(topThreeUsers[1].user)}
                  className="flex flex-col items-center group"
                >
                  <div className="relative mb-1.5">
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-200 text-slate-900 text-[10px] font-black shadow">
                      2
                    </span>
                    <img
                      src={topThreeUsers[1].user.avatar}
                      alt={topThreeUsers[1].user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover ring-[3px] ring-slate-300 shadow-[0_0_24px_rgba(203,213,225,0.35)] group-hover:scale-105 transition"
                    />
                  </div>
                  <div className="w-full rounded-t-2xl bg-gradient-to-b from-slate-300/20 to-slate-900/60 border border-slate-300/25 px-2 py-2.5 text-center">
                    <div className="text-xs font-extrabold truncate text-white">
                      {topThreeUsers[1].user.displayName}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-200">
                      <Gem className="w-3 h-3 text-amber-300" />
                      {formatScore(topThreeUsers[1].score)}
                    </div>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {/* #1 Gold Crown Champion */}
              {topThreeUsers[0] ? (
                <button
                  type="button"
                  onClick={() => openUserCard(topThreeUsers[0].user)}
                  className="flex flex-col items-center -mt-4 group"
                >
                  <div className="relative mb-2">
                    <Crown className="w-7 h-7 text-amber-300 fill-amber-400 absolute -top-6 left-1/2 -translate-x-1/2 drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                    <img
                      src={topThreeUsers[0].user.avatar}
                      alt={topThreeUsers[0].user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-full object-cover ring-[3.5px] ring-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.55)] group-hover:scale-105 transition"
                    />
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 text-black text-[10px] font-black shadow">
                      TOP 1
                    </span>
                  </div>
                  <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-400/28 via-amber-500/12 to-black/70 border border-amber-400/45 px-2 py-3 text-center shadow-[0_0_25px_rgba(245,158,11,0.2)]">
                    <div className="text-xs font-black truncate text-amber-100">
                      {topThreeUsers[0].user.displayName}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-black text-amber-300">
                      <Gem className="w-3.5 h-3.5 text-amber-300" />
                      {formatScore(topThreeUsers[0].score)}
                    </div>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {/* #3 Bronze */}
              {topThreeUsers[2] ? (
                <button
                  type="button"
                  onClick={() => openUserCard(topThreeUsers[2].user)}
                  className="flex flex-col items-center group"
                >
                  <div className="relative mb-1.5">
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-700 text-amber-100 text-[10px] font-black shadow">
                      3
                    </span>
                    <img
                      src={topThreeUsers[2].user.avatar}
                      alt={topThreeUsers[2].user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover ring-[3px] ring-amber-600/90 shadow-[0_0_24px_rgba(217,119,6,0.35)] group-hover:scale-105 transition"
                    />
                  </div>
                  <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-700/25 to-stone-950/70 border border-amber-600/35 px-2 py-2.5 text-center">
                    <div className="text-xs font-extrabold truncate text-white">
                      {topThreeUsers[2].user.displayName}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-200">
                      <Gem className="w-3 h-3 text-amber-400" />
                      {formatScore(topThreeUsers[2].score)}
                    </div>
                  </div>
                </button>
              ) : (
                <div />
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 items-end gap-2 pt-2">
              {[topThreeRooms[1], topThreeRooms[0], topThreeRooms[2]].map((entry, idx) => {
                if (!entry) return <div key={idx} />;
                const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                return (
                  <button
                    key={entry.room.id}
                    type="button"
                    onClick={() => enterRankedRoom(entry.room)}
                    className={`flex flex-col items-center group ${rank === 1 ? '-mt-4' : ''}`}
                  >
                    <div className="relative mb-1.5">
                      {rank === 1 && (
                        <Crown className="w-6 h-6 text-amber-300 fill-amber-400 absolute -top-5 left-1/2 -translate-x-1/2" />
                      )}
                      <img
                        src={entry.room.coverImage}
                        alt={entry.room.title}
                        referrerPolicy="no-referrer"
                        className={`${
                          rank === 1 ? 'w-20 h-20 ring-amber-400' : 'w-16 h-16 ring-white/30'
                        } rounded-2xl object-cover ring-[3px] shadow-xl group-hover:scale-105 transition`}
                      />
                    </div>
                    <div className="w-full rounded-t-2xl bg-white/[0.06] border border-white/10 px-2 py-2.5 text-center">
                      <div className="text-xs font-bold truncate text-white">{entry.room.title}</div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-300">
                        <Flame className="w-3 h-3 text-rose-400" />
                        {formatScore(entry.score)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Ranked List #4+ */}
      <div className="flex-1 overflow-y-auto bg-[#141518] rounded-t-3xl border-t border-amber-400/20">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-2 pb-24">
          {category !== 'rooms' ? (
            restUsers.length > 0 ? (
              restUsers.map((entry, idx) => (
                <button
                  key={entry.user.id}
                  type="button"
                  onClick={() => openUserCard(entry.user)}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl bg-[#1b1c21] hover:bg-[#23252c] border border-white/[0.05] transition text-right"
                >
                  <span className="w-7 text-center font-mono font-black text-sm text-zinc-400">
                    {idx + 4}
                  </span>
                  <img
                    src={entry.user.avatar}
                    alt={entry.user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-white/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">
                        {entry.user.displayName}
                      </span>
                      {entry.user.vipLevel > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-black text-amber-300">
                          VIP{entry.user.vipLevel}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                      <span>{entry.user.countryFlag}</span>
                      <span>Lv.{entry.user.level}</span>
                      <span className="font-mono text-zinc-500">ID: {entry.user.userCode}</span>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-400/25 font-mono text-xs font-extrabold text-amber-300">
                      <Gem className="w-3 h-3" />
                      {formatScore(entry.score)}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="text-center py-10 text-zinc-500 text-xs font-bold">
                شارك في الغرف والهدايا لتصعد إلى قائمة المتصدرين
              </div>
            )
          ) : restRooms.length > 0 ? (
            restRooms.map((entry, idx) => (
              <button
                key={entry.room.id}
                type="button"
                onClick={() => enterRankedRoom(entry.room)}
                className="w-full flex items-center gap-3 p-3 rounded-2xl bg-[#1b1c21] hover:bg-[#23252c] border border-white/[0.05] transition text-right"
              >
                <span className="w-7 text-center font-mono font-black text-sm text-zinc-400">
                  {idx + 4}
                </span>
                <img
                  src={entry.room.coverImage}
                  alt={entry.room.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover ring-1 ring-white/15 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{entry.room.title}</div>
                  <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-1 text-[#2DD4BF]">
                      <Radio className="w-3 h-3" />
                      {entry.room.onlineViewersCount}
                    </span>
                    <span>ID: {entry.room.roomNo}</span>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/25 font-mono text-xs font-extrabold text-rose-300">
                  <Flame className="w-3 h-3" />
                  {formatScore(entry.score)}
                </div>
              </button>
            ))
          ) : (
            <div className="text-center py-10 text-zinc-500 text-xs font-bold">
              لا توجد غرف إضافية حالياً
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky My Rank Bar inside 430px phone container */}
      <div className="shrink-0 bg-[#191a1f]/95 backdrop-blur-xl border-t border-white/10 px-3.5 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0">
              {myRankIndex >= 0 ? myRankIndex + 1 : '—'}
            </span>
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#2DD4BF]/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">
                {currentUser.displayName}
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#2DD4BF]" />
                ترتيبك الحالي
              </div>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400/20 to-amber-500/10 border border-amber-400/35 font-mono text-xs font-black text-amber-300 shrink-0">
            {formatScore(myScore)}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
