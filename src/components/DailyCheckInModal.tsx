import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { CalendarCheck2, Check, Coins, Crown, Gift, Sparkles, X } from 'lucide-react';

interface DailyCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CHECKIN_REWARDS = [
  { day: 1, coins: 500, label: '500 عملة', icon: '🪙' },
  { day: 2, coins: 1000, label: '1,000 عملة', icon: '🎁' },
  { day: 3, coins: 1500, label: '1,500 عملة', icon: '✨' },
  { day: 4, coins: 2500, label: '2,500 عملة', icon: '💎' },
  { day: 5, coins: 3500, label: '3,500 عملة', icon: '👑' },
  { day: 6, coins: 5000, label: '5,000 عملة', icon: '🏎️' },
  { day: 7, coins: 10000, label: 'جائزة اليوم 7 الملكية • 10,000 عملة', icon: '🏆' },
];

export const DailyCheckInModal: React.FC<DailyCheckInModalProps> = ({ isOpen, onClose }) => {
  const { dailyCheckInDays, lastCheckInDate, claimDailyCheckIn } = useApp();
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const todayKey = new Date().toISOString().slice(0, 10);
  const claimedToday = lastCheckInDate === todayKey;
  const completedCount = Math.min(7, Math.max(0, dailyCheckInDays));

  const handleClaim = () => {
    const res = claimDailyCheckIn();
    setFeedback(res.message);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-0 font-tajawal"
    >
      <div className="relative w-full max-w-[430px] h-[100dvh] md:h-auto md:max-h-[90dvh] md:rounded-[28px] bg-gradient-to-b from-[#fff7e6] via-[#fef0cf] to-[#f8dfa8] text-[#3d2508] shadow-[0_24px_70px_rgba(0,0,0,0.7)] md:border-2 md:border-amber-300/80 overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)]">
        {/* Top Golden Ribbon Header */}
        <div className="relative px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 text-center bg-gradient-to-b from-amber-400/35 to-transparent shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-[max(0.85rem,env(safe-area-inset-top))] left-4 w-9 h-9 rounded-full bg-amber-900/15 text-[#472904] flex items-center justify-center hover:bg-amber-900/25 active:scale-95 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-md mb-2">
            <CalendarCheck2 className="w-3.5 h-3.5" />
            سجل الدخول اليومي
          </div>
          <h2 className="text-xl font-black text-[#472904]">
            مكافآت الحضور اليومي 7 أيام
          </h2>
          <p className="text-xs font-bold text-[#8a5718] mt-1">
            تم تسجيل حضورك {completedCount} من 7 أيام • تُحفظ المكافآت مباشرة في رصيدك
          </p>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4">
          {/* Days 1-6 Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            {CHECKIN_REWARDS.slice(0, 6).map((item) => {
              const isDone = item.day <= completedCount;
              const isNext = !claimedToday && item.day === (completedCount >= 7 ? 1 : completedCount + 1);
              return (
                <div
                  key={item.day}
                  className={`relative rounded-2xl p-2.5 flex flex-col items-center text-center border transition-all ${
                    isDone
                      ? 'bg-amber-200/75 border-amber-400/80 opacity-85'
                      : isNext
                        ? 'bg-white border-amber-500 ring-2 ring-amber-400/70 shadow-md scale-[1.03]'
                        : 'bg-white/80 border-amber-200'
                  }`}
                >
                  <span className="text-[10px] font-black text-amber-800/80 mb-1">
                    اليوم {item.day}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-amber-200 flex items-center justify-center text-xl shadow-inner mb-1">
                    {item.icon}
                  </div>
                  <span className="text-[11px] font-black text-[#5c3608]">{item.label}</span>

                  {isDone && (
                    <span className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Day 7 Grand Prize Card */}
          <div>
            <div
              className={`relative rounded-2xl p-3.5 flex items-center justify-between gap-3 border-2 ${
                completedCount >= 7
                  ? 'bg-amber-300/70 border-amber-500'
                  : 'bg-gradient-to-r from-[#fff5dc] via-[#ffe6a3] to-[#ffd269] border-amber-400 shadow-inner'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg shrink-0">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[11px] font-black text-amber-900 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    اليوم السابع • الجائزة الكبرى
                  </div>
                  <div className="text-sm font-black text-[#3b1e02] flex items-center gap-1 mt-0.5">
                    <Coins className="w-4 h-4 text-amber-600" />
                    10,000 عملة ذهبية
                  </div>
                </div>
              </div>
              <Gift className="w-7 h-7 text-amber-700/70 shrink-0" />
            </div>
          </div>

          {feedback && (
            <div className="px-3 py-2.5 rounded-xl bg-emerald-600/15 border border-emerald-600/30 text-emerald-900 text-xs font-extrabold text-center">
              {feedback}
            </div>
          )}

          {/* Claim CTA */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleClaim}
              disabled={claimedToday}
              className={`w-full py-3.5 rounded-2xl font-black text-sm shadow-lg transition active:scale-[0.98] ${
                claimedToday
                  ? 'bg-amber-900/20 text-amber-900/60 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#ff9f1a] via-[#f59e0b] to-[#ea580c] text-white shadow-amber-500/40 hover:brightness-105'
              }`}
            >
              {claimedToday ? 'تم الاستلام اليوم ✓ عد غداً' : 'استلم المكافأة الآن'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
