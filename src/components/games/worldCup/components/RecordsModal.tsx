import React from 'react';
import { BetRecord } from '../types/game';
import { formatCoinsCompact, TEAM_MAP } from '../data/gameData';

interface RecordsModalProps {
  records: BetRecord[];
  onClose: () => void;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({
  records,
  onClose,
}) => {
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
        {/* Header bar */}
        <div
          className="relative h-12 rounded-t-[10px] flex items-center justify-center border-b border-[#5b7063]"
          style={{
            background:
              'linear-gradient(180deg, #8b9491 0%, #5c6562 45%, #464e4c 100%)',
          }}
        >
          <div
            className="relative flex items-center justify-center gap-5 px-8 h-9 border border-[#a5b8ac]"
            style={{
              background:
                'linear-gradient(180deg, #1d4e27 0%, #0f3518 60%, #0a2811 100%)',
              clipPath:
                'polygon(14px 0%, calc(100% - 14px) 0%, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0% 50%)',
            }}
          >
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
            <h2 className="text-[18px] font-black text-white tracking-wide whitespace-nowrap">
              سجل الرهانات
            </h2>
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
          </div>
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute -top-3.5 -right-2.5 z-20 w-10 h-10 rounded-full active:scale-90 transition-transform cursor-pointer"
        >
          <img
            src="/assets/games/world-cup/btn_close.png"
            alt="إغلاق"
            className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]"
          />
        </button>

        {/* Records List */}
        <div className="h-[370px] overflow-y-auto game-scroll px-3 py-3 space-y-2">
          {records.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 text-emerald-100/70">
              <img
                src="/assets/games/world-cup/trophy.png"
                alt="كأس هرقل"
                className="h-20 w-auto opacity-45 mb-3"
              />
              <p className="text-[14px] font-bold text-white/85">
                لا توجد رهانات مسجلة بعد
              </p>
              <p className="text-[12px] mt-1 text-emerald-200/70">
                اختر شريحة وضع رهانك على أحد المنتخبات لتظهر تفاصيل جولاتك هنا.
              </p>
            </div>
          ) : (
            records.map((rec) => {
              const champ = TEAM_MAP[rec.champion];
              const totalWon = rec.totalWin + rec.jackpotWin;
              const isProfit = totalWon >= rec.totalBet;
              return (
                <div
                  key={`${rec.roundNumber}-${rec.timestamp}`}
                  className="rounded-lg border border-emerald-200/25 bg-[#12401d]/85 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs border-b border-white/10 pb-1.5">
                    <div className="flex items-center gap-2">
                      <img
                        src={champ.circleFlag}
                        alt={champ.nameAr}
                        className="w-6 h-6 rounded-full"
                      />
                      <span className="font-extrabold text-white">
                        الجولة #{rec.roundNumber} · {champ.nameAr} (X{champ.multiplier})
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-200/75 font-numeric">
                      {rec.timestamp}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <div className="flex items-center gap-1.5 text-emerald-100/90">
                      <span>الرهان:</span>
                      <span className="font-bold text-yellow-300 font-numeric">
                        {formatCoinsCompact(rec.totalBet)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-100/90">الفوز:</span>
                      <span
                        className={`font-black font-numeric ${
                          isProfit && totalWon > 0
                            ? 'text-[#4ade80]'
                            : totalWon > 0
                              ? 'text-yellow-300'
                              : 'text-rose-300'
                        }`}
                      >
                        {totalWon > 0 ? `+${formatCoinsCompact(totalWon)}` : '0'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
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
