import React, { useState } from 'react';
import { LeaderboardEntry } from '../types/game';
import { formatCoinsCompact, USER_PROFILE } from '../data/gameData';

interface LeaderboardModalProps {
  dailyEntries: LeaderboardEntry[];
  weeklyEntries: LeaderboardEntry[];
  userDailyReward: number;
  userWeeklyReward: number;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  dailyEntries,
  weeklyEntries,
  userDailyReward,
  userWeeklyReward,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');

  const entries = activeTab === 'daily' ? dailyEntries : weeklyEntries;
  const userReward = activeTab === 'daily' ? userDailyReward : userWeeklyReward;
  const userRankIdx = entries.findIndex((e) => e.isUser);
  const userRankText = userRankIdx >= 0 ? String(userRankIdx + 1) : '--';

  const getRowStyle = (rank: number): React.CSSProperties => {
    if (rank === 1) {
      return {
        background:
          'linear-gradient(90deg, rgba(168,36,24,0.88) 0%, rgba(196,68,28,0.85) 55%, rgba(18,54,26,0.92) 100%)',
      };
    }
    if (rank === 2) {
      return {
        background:
          'linear-gradient(90deg, rgba(163,112,24,0.86) 0%, rgba(188,136,34,0.82) 55%, rgba(18,54,26,0.92) 100%)',
      };
    }
    if (rank === 3) {
      return {
        background:
          'linear-gradient(90deg, rgba(112,110,98,0.82) 0%, rgba(126,120,104,0.78) 55%, rgba(18,54,26,0.92) 100%)',
      };
    }
    return {
      background:
        'linear-gradient(90deg, rgba(24,78,34,0.75) 0%, rgba(18,62,27,0.85) 100%)',
    };
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-8"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[395px] rounded-xl border-2 border-[#b5c2b9] shadow-[0_14px_45px_rgba(0,0,0,0.88)] overflow-visible flex flex-col"
        style={{
          background:
            'linear-gradient(180deg, #103818 0%, #0d3215 65%, #092610 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top metallic silver header */}
        <div
          className="relative h-12 rounded-t-[10px] flex items-center justify-center border-b border-[#5b7063]"
          style={{
            background:
              'linear-gradient(180deg, #8b9491 0%, #5c6562 45%, #464e4c 100%)',
          }}
        >
          <div
            className="relative flex items-center justify-center gap-6 px-9 h-9 border border-[#a5b8ac]"
            style={{
              background:
                'linear-gradient(180deg, #1d4e27 0%, #0f3518 60%, #0a2811 100%)',
              clipPath:
                'polygon(14px 0%, calc(100% - 14px) 0%, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0% 50%)',
            }}
          >
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
            <h2 className="text-[19px] font-black text-white tracking-wide drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
              الترتيب
            </h2>
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
          </div>
        </div>

        {/* Floating close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute -top-3.5 -right-2.5 z-20 w-10 h-10 rounded-full active:scale-90 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-yellow-300"
        >
          <img
            src="/assets/games/world-cup/btn_close.png"
            alt="إغلاق"
            className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]"
          />
        </button>

        {/* Diagonal Split 2-Tab Bar (Daily on Left, Weekly on Right matching screenshots 4 & 5) */}
        <div
          dir="ltr"
          className="relative grid grid-cols-2 h-11 bg-[#142029] border-y border-white/20 overflow-hidden mt-1.5"
        >
          {/* Active diagonal cyan highlight */}
          <div
            className="absolute inset-y-0 w-[55%] transition-all duration-200 pointer-events-none"
            style={{
              left: activeTab === 'daily' ? '0%' : '45%',
              background:
                activeTab === 'daily'
                  ? 'linear-gradient(180deg, #1b313d 0%, #154354 70%, #24c6dc 100%)'
                  : 'linear-gradient(180deg, #1b313d 0%, #154354 70%, #24c6dc 100%)',
              clipPath:
                activeTab === 'daily'
                  ? 'polygon(0 0, 100% 0, 88% 100%, 0 100%)'
                  : 'polygon(12% 0, 100% 0, 100% 100%, 0 100%)',
              borderBottom: '3px solid #5eead4',
            }}
          />

          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`relative z-10 flex items-center justify-center text-[14px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'daily'
                ? 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            القائمة اليومية
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`relative z-10 flex items-center justify-center text-[14px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'weekly'
                ? 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            القائمة الأسبوعية
          </button>
        </div>

        {/* Ranked list */}
        <div
          dir="ltr"
          className="h-[340px] overflow-y-auto game-scroll px-1.5 py-2 space-y-1.5"
        >
          {entries.map((entry, idx) => {
            const rank = idx + 1;
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between px-3 py-1.5 rounded border border-emerald-200/25 shadow-sm"
                style={getRowStyle(rank)}
              >
                {/* Rank number + avatar */}
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 text-center text-[17px] font-black font-numeric ${
                      rank === 1
                        ? 'text-[#ff4d3d]'
                        : rank === 2
                          ? 'text-[#facc15]'
                          : rank === 3
                            ? 'text-[#d1d5db]'
                            : 'text-white'
                    }`}
                  >
                    {rank}
                  </span>
                  <div className="w-10 h-10 rounded border border-yellow-300/80 overflow-hidden shrink-0 bg-black/50 shadow">
                    <img
                      src={entry.avatar}
                      alt={entry.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-[14px] font-bold text-white truncate max-w-[140px] drop-shadow">
                    {entry.name}
                  </span>
                </div>

                {/* Reward box on right */}
                <div className="flex flex-col items-center justify-center min-w-[74px] shrink-0">
                  <span className="text-[10px] font-bold text-[#a7f3d0]/90 bg-black/45 px-2.5 py-0.5 rounded-sm leading-tight">
                    المكافأة
                  </span>
                  <span className="text-[13.5px] font-black text-[#fde047] font-numeric mt-0.5 drop-shadow">
                    {formatCoinsCompact(entry.reward)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pinned current user row at bottom (matching screenshots 4 & 5) */}
        <div
          dir="ltr"
          className="mx-1.5 mb-1.5 mt-1 flex items-center justify-between px-3 py-1.5 rounded border border-emerald-200/40 bg-[#1a4a23]/95"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-6 text-center text-[15px] font-black text-white/90 font-numeric">
              {userRankText}
            </span>
            <div className="w-10 h-10 rounded border border-yellow-300 overflow-hidden shrink-0 bg-black/50">
              <img
                src={USER_PROFILE.avatar}
                alt={USER_PROFILE.name}
                className="w-full h-full object-cover"
              />
            </div>
            <span className="text-[14px] font-bold text-white truncate">
              {USER_PROFILE.name}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center min-w-[74px] shrink-0">
            <span className="text-[10px] font-bold text-[#a7f3d0]/90 bg-black/45 px-2.5 py-0.5 rounded-sm leading-tight">
              المكافأة
            </span>
            <span className="text-[13.5px] font-black text-[#fde047] font-numeric mt-0.5">
              {userReward > 0 ? formatCoinsCompact(userReward) : '--'}
            </span>
          </div>
        </div>

        {/* Bottom diamond bar */}
        <div
          className="h-5 rounded-b-[10px] border-t border-[#4b6b53] flex items-center justify-center gap-6 px-4"
          style={{
            background:
              'linear-gradient(180deg, #1f4d29 0%, #2a5f36 45%, #376d44 100%)',
          }}
        >
          <span className="w-1 h-1 rotate-45 bg-white/45" />
          <span className="w-1.5 h-1.5 rotate-45 bg-white/75" />
          <span className="w-2 h-2 rotate-45 bg-white" />
          <span className="w-1.5 h-1.5 rotate-45 bg-white/75" />
          <span className="w-1 h-1 rotate-45 bg-white/45" />
        </div>
      </div>
    </div>
  );
};
