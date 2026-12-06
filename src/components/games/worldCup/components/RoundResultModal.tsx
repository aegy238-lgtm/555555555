import React from 'react';
import { RoundWinnerEntry, TeamId } from '../types/game';
import { formatCoinsCompact, TEAM_MAP } from '../data/gameData';

interface RoundResultModalProps {
  roundNumber: number;
  champion: TeamId;
  userBet: number;
  userWin: number;
  jackpotWin: number;
  luckyViewerName: string | null;
  topWinners: RoundWinnerEntry[];
  secondsLeft: number;
  onDismiss: () => void;
}

export const RoundResultModal: React.FC<RoundResultModalProps> = ({
  roundNumber,
  champion,
  userBet,
  userWin,
  jackpotWin,
  luckyViewerName,
  topWinners,
  secondsLeft,
  onDismiss,
}) => {
  const team = TEAM_MAP[champion];

  const rankFrameClass = (rank: 1 | 2 | 3) => {
    if (rank === 1) return 'border-[#ef4444]';
    if (rank === 2) return 'border-[#f59e0b]';
    return 'border-[#94a3b8]';
  };

  const rankRowBg = (rank: 1 | 2 | 3) => {
    if (rank === 1)
      return 'linear-gradient(90deg, rgba(127,29,29,0.55) 0%, rgba(69,10,10,0.25) 100%)';
    if (rank === 2)
      return 'linear-gradient(90deg, rgba(146,64,14,0.55) 0%, rgba(69,26,3,0.25) 100%)';
    return 'linear-gradient(90deg, rgba(51,65,85,0.55) 0%, rgba(15,23,42,0.25) 100%)';
  };

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/72 px-3.5"
      onClick={onDismiss}
    >
      {/* Top round number ribbon (exact match to Screenshot 6: "الجولة: 955") */}
      <div
        className="w-[82%] max-w-[330px] mb-3 py-1.5 px-6 flex items-center justify-center border-y border-[#c7a14a]/80"
        style={{
          background:
            'linear-gradient(90deg, rgba(20,25,20,0) 0%, rgba(42,35,14,0.92) 22%, rgba(42,35,14,0.92) 78%, rgba(20,25,20,0) 100%)',
        }}
      >
        <div className="flex items-center gap-2 text-white font-black text-[20px] tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          <span>الجولة:</span>
          <span className="font-digital text-[22px]">{roundNumber}</span>
        </div>
      </div>

      {/* Main Dark-Navy Framed Gold-Bordered Result Panel */}
      <div
        dir="ltr"
        className="relative w-full max-w-[400px] rounded-lg border-2 border-[#d4af37] shadow-[0_16px_50px_rgba(0,0,0,0.9)] overflow-hidden"
        style={{
          background:
            'linear-gradient(180deg, #142736 0%, #0d1d2b 58%, #0a1824 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top subtle gold shine line */}
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#fde047] to-transparent opacity-80" />

        {/* Two-column body: Trophy+Winner on Left, Round Top 3 on Right (matching Screenshot 6) */}
        <div className="grid grid-cols-12 gap-2 px-3 pt-4 pb-3 items-center">
          {/* Left Column: فوز + Golden Trophy with Winning Flag inside ball */}
          <div className="col-span-5 flex flex-col items-center justify-center relative">
            <span
              className="text-[24px] font-black tracking-wide mb-1"
              style={{
                background:
                  'linear-gradient(180deg, #fff6b7 0%, #facc15 55%, #b45309 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.85))',
              }}
            >
              فوز
            </span>

            {/* Trophy + Rotating Sunburst + Champion Flag Overlay */}
            <div className="relative w-[112px] h-[154px] flex items-center justify-center">
              {/* Rotating sunburst aura behind trophy ball */}
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-[116px] h-[116px] rounded-full animate-sunburst pointer-events-none opacity-80"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.55) 0deg 10deg, rgba(253,224,71,0) 10deg 22.5deg)',
                  maskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 72%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 72%)',
                }}
              />

              {/* Cropped golden trophy */}
              <img
                src="/assets/games/world-cup/trophy.png"
                alt="كأس هرقل"
                className="relative z-10 h-[146px] w-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]"
              />

              {/* Winning country flag nested perfectly inside the trophy's golden ball */}
              <div className="absolute top-[11px] left-1/2 -translate-x-1/2 z-20 w-[44px] h-[44px] rounded-full border-2 border-[#fef08a] overflow-hidden shadow-[0_0_12px_rgba(250,204,21,0.95)]">
                <img
                  src={team.circleFlag}
                  alt={team.nameAr}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <span className="text-[11.5px] font-bold text-yellow-200/95 -mt-1">
              {team.nameAr} · X{team.multiplier}
            </span>
          </div>

          {/* Right Column: ترتيب هذه الجولة (Top 3) */}
          <div className="col-span-7 flex flex-col">
            <h3
              className="text-center text-[15px] font-black mb-2.5"
              style={{
                background:
                  'linear-gradient(180deg, #fff6b7 0%, #facc15 65%, #ca8a04 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              ترتيب هذه الجولة
            </h3>

            <div className="space-y-2">
              {topWinners.map((w) => (
                <div
                  key={w.rank}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded border border-white/10"
                  style={{ background: rankRowBg(w.rank) }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[16px] font-black italic text-white w-4 text-center font-numeric">
                      {w.rank}
                    </span>
                    <div
                      className={`w-9 h-9 rounded border-2 ${rankFrameClass(w.rank)} overflow-hidden shrink-0 bg-slate-900`}
                    >
                      <img
                        src={w.avatar}
                        alt={w.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[11.5px] font-bold text-slate-100 truncate max-w-[72px]">
                      {w.name}
                    </span>
                  </div>

                  <div className="flex flex-col items-center shrink-0 min-w-[56px]">
                    <span className="text-[9.5px] font-bold text-slate-300 bg-black/35 px-2 py-0.5 rounded-sm">
                      المكافأة
                    </span>
                    <span className="text-[12px] font-black text-[#fde047] font-numeric mt-0.5">
                      {w.reward > 0 ? formatCoinsCompact(w.reward) : '--'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Optional Jackpot Banner if Lucky Viewer triggered */}
        {luckyViewerName && (
          <div className="mx-3 mb-2.5 px-3 py-1.5 rounded border border-yellow-300/80 bg-gradient-to-r from-amber-700/70 via-yellow-500/35 to-amber-700/70 flex items-center justify-between text-xs font-extrabold text-yellow-100">
            <span>جائزة المشاهد المحظوظ (Jackpot)</span>
            <span className="text-yellow-300 font-numeric">
              {luckyViewerName} · +{formatCoinsCompact(jackpotWin)}
            </span>
          </div>
        )}

        {/* Bottom Split Footer: رهاني | فوزي (matching Screenshot 6) */}
        <div
          dir="rtl"
          className="grid grid-cols-2 border-t border-[#d4af37]/60 bg-[#0b1722]/95 py-2.5"
        >
          <div className="flex items-center justify-center gap-2 border-l border-white/20 px-2">
            <span className="text-[14px] font-extrabold text-white">رهاني:</span>
            <span className="font-digital text-[18px] font-bold text-[#fde047] italic">
              {userBet > 0 ? formatCoinsCompact(userBet) : '0'}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 px-2">
            <span className="text-[14px] font-extrabold text-white">فوزي:</span>
            <span
              className={`font-digital text-[18px] font-bold italic ${
                userWin + jackpotWin > 0 ? 'text-[#4ade80]' : 'text-[#fde047]'
              }`}
            >
              {userWin + jackpotWin > 0
                ? `+${formatCoinsCompact(userWin + jackpotWin)}`
                : '0'}
            </span>
          </div>
        </div>
      </div>

      {/* Auto-close countdown below panel */}
      <p className="mt-3 text-[13px] font-bold text-white/90 drop-shadow">
        الإغلاق بعد <span className="font-numeric text-yellow-300">{secondsLeft}</span> ثانية
      </p>
    </div>
  );
};
