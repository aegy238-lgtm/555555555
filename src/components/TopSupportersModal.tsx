import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Trophy, X, Crown } from 'lucide-react';
import { User } from '../types';

interface TopSupportersModalProps {
  onClose: () => void;
}

export const TopSupportersModal: React.FC<TopSupportersModalProps> = ({ onClose }) => {
  const { users, currentUser, setViewingProfileUser, setActiveModal } = useApp();

  const supporters = useMemo(() => {
    const activeUsers = users.filter((u) => !u.isBanned);
    const list = activeUsers.length > 0 ? activeUsers : [currentUser];
    return [...list]
      .map((u) => {
        const supportScore = Math.max(
          0,
          u.diamonds + u.coins + u.vipLevel * 25000 + u.level * 1200
        );
        return { user: u, supportScore };
      })
      .sort((a, b) => b.supportScore - a.supportScore)
      .slice(0, 30);
  }, [users, currentUser]);

  const openProfile = (u: User) => {
    setViewingProfileUser(u);
    setActiveModal('profile');
  };

  const getRankBadge = (rank: number, vipLevel: number) => {
    if (rank === 1) return '👑 الملك';
    if (rank === 2) return '💎 الأسطورة';
    if (rank === 3) return '⚡ الحوت';
    if (vipLevel > 0) return `VIP ${vipLevel}`;
    return '🔥 داعم نشط';
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center font-tajawal text-white"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] h-[100dvh] md:h-[min(860px,calc(100dvh-1.5rem))] md:rounded-[28px] md:border md:border-amber-400/30 bg-[#141518] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Top Sticky Header */}
        <div className="shrink-0 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 bg-[#1b1c21] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center shadow-lg shadow-amber-500/30 text-slate-950 shrink-0">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-white truncate">ترتيب أقوى الداعمين</h2>
              <p className="text-[11px] text-amber-300/85 truncate">
                الداعمون الحقيقيون والأثرياء داخل التطبيق
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition shrink-0"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* Top 3 Real Users Podium */}
        {supporters.length > 0 && (
          <div className="shrink-0 px-4 pt-4 pb-3 bg-gradient-to-b from-amber-500/12 via-[#17181d] to-[#141518] border-b border-white/[0.06]">
            <div className="grid grid-cols-3 gap-2 items-end text-center">
              {[
                { entry: supporters[1], rank: 2, ring: 'ring-slate-300', size: 'w-14 h-14', crown: '🥈' },
                { entry: supporters[0], rank: 1, ring: 'ring-amber-400', size: 'w-18 h-18', crown: '👑' },
                { entry: supporters[2], rank: 3, ring: 'ring-amber-600', size: 'w-14 h-14', crown: '🥉' },
              ].map((slot) =>
                slot.entry ? (
                  <button
                    key={slot.rank}
                    type="button"
                    onClick={() => openProfile(slot.entry.user)}
                    className="flex flex-col items-center gap-1 active:scale-95 transition"
                  >
                    <span className="text-base leading-none">{slot.crown}</span>
                    <img
                      src={slot.entry.user.avatar}
                      alt={slot.entry.user.displayName}
                      referrerPolicy="no-referrer"
                      className={`${slot.size} rounded-full object-cover ring-2 ${slot.ring} shadow-lg`}
                    />
                    <span className="text-xs font-black text-white truncate max-w-full px-1">
                      {slot.entry.user.displayName}
                    </span>
                    <span className="text-[10.5px] font-mono tabular-nums text-amber-300 font-bold">
                      {slot.entry.supportScore.toLocaleString('en-US')}
                    </span>
                  </button>
                ) : (
                  <div key={slot.rank} />
                )
              )}
            </div>
          </div>
        )}

        {/* Full Scrollable Real Supporters List */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5">
          {supporters.map(({ user, supportScore }, idx) => {
            const rank = idx + 1;
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => openProfile(user)}
                className={`w-full text-right flex items-center justify-between gap-3 p-3 rounded-2xl border transition active:scale-[0.99] ${
                  rank === 1
                    ? 'bg-gradient-to-l from-amber-500/20 via-yellow-500/10 to-[#1b1c21] border-amber-400/50 shadow-lg shadow-amber-500/10'
                    : rank === 2
                      ? 'bg-gradient-to-l from-slate-300/15 via-zinc-500/10 to-[#1b1c21] border-slate-300/40'
                      : rank === 3
                        ? 'bg-gradient-to-l from-amber-700/20 via-amber-900/10 to-[#1b1c21] border-amber-600/40'
                        : 'bg-[#1b1c21] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-black font-mono text-xs shrink-0 ${
                      rank === 1
                        ? 'bg-amber-400 text-slate-950'
                        : rank === 2
                          ? 'bg-slate-300 text-slate-950'
                          : rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {rank}
                  </div>
                  <img
                    src={user.avatar}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{user.displayName}</span>
                      <span className="text-xs leading-none">{user.countryFlag || '🇸🇦'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-amber-300 shrink-0">
                        {getRankBadge(rank, user.vipLevel)}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 font-mono tabular-nums">
                      ID: {user.userCode} • {supportScore.toLocaleString('en-US')} نقطة دعم
                    </div>
                  </div>
                </div>
                <Crown
                  className={`w-5 h-5 shrink-0 ${
                    rank === 1 ? 'text-amber-400' : rank <= 3 ? 'text-amber-200/70' : 'text-zinc-600'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
