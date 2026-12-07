import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Gamepad2,
  Sparkles,
  Trophy,
  Wallet,
  CalendarCheck2,
  Crown,
  ChevronLeft,
} from 'lucide-react';
import { InteractiveGamesHub } from './InteractiveGamesHub';

export const GameCenterScreen: React.FC = () => {
  const { currentUser, setActiveModal, setActiveTab } = useApp();
  const [subTab, setSubTab] = useState<'games' | 'events'>('games');

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#111214] text-white pb-28 font-tajawal select-none relative"
    >
      {/* HAWA Discover Header */}
      <header className="sticky top-0 z-30 bg-[#111214]/95 backdrop-blur-2xl border-b border-white/[0.06]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setSubTab('games')}
              className={`relative pb-1.5 text-base sm:text-lg transition ${
                subTab === 'games' ? 'font-black text-white' : 'font-semibold text-zinc-500'
              }`}
            >
              ألعاب
              {subTab === 'games' && (
                <span className="absolute bottom-0 inset-x-1 h-[3px] rounded-full bg-[#2DD4BF] shadow-[0_0_10px_#2DD4BF]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('events')}
              className={`relative pb-1.5 text-base sm:text-lg transition ${
                subTab === 'events' ? 'font-black text-white' : 'font-semibold text-zinc-500'
              }`}
            >
              الفعاليات
              {subTab === 'events' && (
                <span className="absolute bottom-0 inset-x-1 h-[3px] rounded-full bg-[#2DD4BF] shadow-[0_0_10px_#2DD4BF]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModal('wallet')}
              className="h-8 px-3 rounded-full bg-[#191a1e] border border-amber-400/25 flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{currentUser.coins.toLocaleString('en-US')} 🪙</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('wallet')}
              className="hidden sm:flex h-8 px-3 rounded-full bg-[#191a1e] border border-fuchsia-400/25 items-center gap-1.5 text-xs font-mono font-bold text-fuchsia-300"
            >
              <span>{currentUser.diamonds.toLocaleString('en-US')} 💎</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-4 space-y-4">
        {subTab === 'games' ? (
          <>
            {/* Sleek Top Arena Banner */}
            <div className="relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#191a1e] p-4 sm:p-5 flex items-center justify-between gap-4 shadow-xl">
              <img
                src="/assets/hawa/hero_banner_2.jpg"
                alt="ساحة الألعاب"
                className="absolute inset-0 w-full h-full object-cover opacity-30"
              />
              <div className="absolute inset-0 bg-gradient-to-l from-[#111214]/90 via-[#111214]/65 to-transparent" />
              <div className="relative z-10 space-y-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 text-[#2DD4BF] text-[10px] font-black">
                  <Gamepad2 className="w-3 h-3" />
                  مركز الترفيه المباشر
                </span>
                <h2 className="text-base sm:text-lg font-black text-white">
                  ألعاب الرهان والمضاعفات الملكية
                </h2>
                <p className="text-xs text-zinc-300 max-w-md">
                  كل أرباحك من الألعاب تُضاف وتُحفظ مباشرة في رصيدك على الخادم لحظياً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('leaderboard')}
                className="relative z-10 px-3.5 py-2 rounded-full bg-amber-400 text-black text-xs font-black shrink-0 shadow-lg active:scale-95 transition"
              >
                الترتيب 🏆
              </button>
            </div>

            <InteractiveGamesHub
              compact={false}
              onOpenWallet={() => setActiveModal('wallet')}
            />
          </>
        ) : (
          <div className="space-y-3">
            {/* Event 1: Daily Check-In */}
            <button
              type="button"
              onClick={() => setActiveModal('daily_checkin')}
              className="w-full relative rounded-3xl overflow-hidden border border-amber-400/30 bg-[#191a1e] p-4 flex items-center justify-between gap-3 text-right shadow-lg active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-black flex items-center justify-center shadow-lg shrink-0">
                  <CalendarCheck2 className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    فعالية تسجيل الدخول اليومي (7 أيام)
                  </div>
                  <div className="text-xs text-amber-300/90 mt-0.5">
                    استلم حتى 24,000 عملة ذهبية مجانية محفوظة في رصيدك
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-5 h-5 text-zinc-400 shrink-0" />
            </button>

            {/* Event 2: Royal Leaderboard */}
            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className="w-full relative rounded-3xl overflow-hidden border border-[#2DD4BF]/30 bg-[#191a1e] p-4 flex items-center justify-between gap-3 text-right shadow-lg active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2DD4BF] to-emerald-600 text-[#071512] flex items-center justify-center shadow-lg shrink-0">
                  <Trophy className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    بطولة الترتيب اليومي والأسبوعي
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    نافس على صدارة الأثرياء والجاذبية وأفضل الغرف الصوتية
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-5 h-5 text-zinc-400 shrink-0" />
            </button>

            {/* Event 3: VIP Carnival */}
            <button
              type="button"
              onClick={() => setActiveModal('vip')}
              className="w-full relative rounded-3xl overflow-hidden border border-rose-400/30 bg-[#191a1e] p-4 flex items-center justify-between gap-3 text-right shadow-lg active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-lg shrink-0">
                  <Crown className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    مهرجان عضويات VIP والمتجر الملكي
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    احصل على إطارات ودخوليات حصرية تبقى دائماً في حقيبتك
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-5 h-5 text-zinc-400 shrink-0" />
            </button>

            {/* Event 4: Moments Shortcut */}
            <button
              type="button"
              onClick={() => setActiveTab('moments')}
              className="w-full relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#191a1e] p-4 flex items-center justify-between gap-3 text-right shadow-lg active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg shrink-0">
                  <Sparkles className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    لحظات ومنشورات المجتمع
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    تفاعل مع منشورات الأصدقاء وشارك لحظاتك اليومية
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-5 h-5 text-zinc-400 shrink-0" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
