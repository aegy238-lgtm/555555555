import { X, ArrowUp } from 'lucide-react';
import {
  BET_ZONES,
  BetRecord,
  formatCompactNumber,
  RankingPlayer,
} from '../types/roulette';
import { NumberBall } from './NumberBall';

interface BaseModalProps {
  onClose: () => void;
}

/* =========================================================================
   1. HOW TO PLAY MODAL — Exact replica of IMG-20261126-WA0241
   ========================================================================= */
export function HowToPlayModal({ onClose }: BaseModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[395px] rounded-xl overflow-hidden animate-modal-pop"
        style={{
          background: 'linear-gradient(180deg, #1ea768 0%, #106c45 100%)',
          border: '2px solid #59e39d',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Emerald Header */}
        <div
          className="relative flex items-center justify-center py-3 px-10"
          style={{
            background: 'linear-gradient(180deg, #27b975 0%, #148b55 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <h2
            className="text-[22px] font-semibold tracking-wide"
            style={{
              color: '#e8ff78',
              textShadow: '0 1px 4px rgba(0, 45, 22, 0.75)',
            }}
          >
            How to play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to play"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>
        </div>

        {/* Cream Parchment Body */}
        <div className="p-2.5">
          <div
            className="rounded-lg px-4 py-3.5 text-[#7a4b21] text-[13.5px] leading-[1.45] max-h-[65vh] overflow-y-auto casino-scroll"
            style={{
              background: 'linear-gradient(180deg, #fdf8ea 0%, #f6eed8 100%)',
              boxShadow: 'inset 0 1px 4px rgba(120, 75, 25, 0.14)',
            }}
          >
            <h3 className="text-[15px] font-bold text-[#c77b24] mb-1.5">
              Basic Instructions
            </h3>
            <p className="mb-1.5">
              1. Select the chip block and click the betting area to place a bet
            </p>
            <p className="mb-3.5">
              2. After the countdown is over, the turntable starts to rotate and a small
              ball appears. When the small ball stays in the turntable area to get a
              certain result, you can get the gold coin reward of the bet amount * odds
              in the betting area corresponding to the result.
            </p>

            <h3 className="text-[15px] font-bold text-[#c77b24] mb-1.5">
              Odds Explained
            </h3>
            <p className="mb-2.5">
              1. There are 8 betting areas in the game, and the corresponding odds of
              each betting area are as follows:
            </p>

            <div className="w-[62%] mx-auto space-y-1 text-[14.5px] font-medium text-[#70431c] tabular-nums pb-1">
              {BET_ZONES.map((zone) => (
                <div key={zone.id} className="flex items-center justify-between">
                  <span>{zone.label}</span>
                  <span>{zone.oddsLabel}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   2. NEARLY TWENTY INNINGS MODAL — Exact replica of IMG-20261126-WA0242
   ========================================================================= */
interface TwentyInningsModalProps extends BaseModalProps {
  history: number[];
}

export function TwentyInningsModal({ history, onClose }: TwentyInningsModalProps) {
  const recentTwenty = history.slice(0, 20);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-3 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[404px] rounded-xl overflow-hidden animate-modal-pop"
        style={{
          background: 'linear-gradient(180deg, #1ea768 0%, #106c45 100%)',
          border: '2px solid #59e39d',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative flex items-center justify-center py-3 px-10"
          style={{
            background: 'linear-gradient(180deg, #27b975 0%, #148b55 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <h2
            className="text-[21px] font-semibold tracking-wide whitespace-nowrap"
            style={{
              color: '#e8ff78',
              textShadow: '0 1px 4px rgba(0, 45, 22, 0.75)',
            }}
          >
            Nearly twenty innings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Nearly twenty innings"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>
        </div>

        <div className="p-2.5">
          <div
            className="rounded-lg px-2.5 py-4"
            style={{
              background: 'linear-gradient(180deg, #fdf8ea 0%, #f6eed8 100%)',
              boxShadow: 'inset 0 1px 4px rgba(120, 75, 25, 0.14)',
            }}
          >
            <div className="grid grid-cols-10 gap-y-3 gap-x-1 place-items-center">
              {recentTwenty.map((num, idx) => (
                <div key={`${idx}-${num}`} className="relative flex items-center justify-center">
                  <NumberBall num={num} size="sm" />
                  {idx === 0 && (
                    <span
                      className="absolute -top-2 -right-1 text-[8px] font-extrabold px-1 rounded bg-[#ffd83d] text-[#3d2000] leading-tight"
                      aria-label="Latest result"
                    >
                      N
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   3. DAILY ROULETTE RANKING MODAL — Exact replica of IMG-20261126-WA0244
   ========================================================================= */
interface DailyRankingModalProps extends BaseModalProps {
  players: RankingPlayer[];
  myTotalWins: number;
}

export function DailyRankingModal({
  players,
  myTotalWins,
  onClose,
}: DailyRankingModalProps) {
  const combined: RankingPlayer[] = [
    ...players,
    {
      id: 'me',
      name: 'You',
      avatar: '/assets/games/royal-roulette/avatar_2.png',
      expectedShare: Math.max(1200, Math.floor(myTotalWins * 0.015)),
      totalWin: myTotalWins,
      isMe: true,
    },
  ].sort((a, b) => b.totalWin - a.totalWin);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-3 bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[395px] pt-7 pb-5 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Daily Roulette Ranking"
          className="absolute right-0 top-0 z-30 w-9 h-9 rounded-full flex items-center justify-center bg-black/50 text-white hover:bg-black/75 active:scale-90 transition cursor-pointer"
        >
          <X className="w-6 h-6 stroke-[3]" />
        </button>

        {/* Ornate Top Header Plaque */}
        <div className="relative z-20 mx-auto w-[76%] -mb-5">
          <div
            className="rounded-2xl py-2.5 px-4 text-center relative"
            style={{
              background: 'linear-gradient(180deg, #1b8c3e 0%, #0b5a23 100%)',
              border: '3px solid #f7d463',
              boxShadow:
                '0 6px 18px rgba(0,0,0,0.65), inset 0 1px 2px rgba(255,255,255,0.4)',
            }}
          >
            {/* Left & Right Cropped Gold Coins */}
            <img
              src="/assets/games/royal-roulette/icon_coin.png"
              alt=""
              className="w-8 h-8 absolute -left-3 -bottom-2 drop-shadow-md pointer-events-none"
            />
            <img
              src="/assets/games/royal-roulette/icon_coin.png"
              alt=""
              className="w-8 h-8 absolute -right-3 -bottom-2 drop-shadow-md pointer-events-none"
            />
            <h2
              className="text-[20px] font-extrabold leading-tight tracking-tight"
              style={{
                color: '#fff17a',
                textShadow: '0 2px 4px rgba(0, 35, 10, 0.9)',
              }}
            >
              Daily Roulette
              <br />
              Ranking
            </h2>
          </div>
        </div>

        {/* Golden Framed Emerald Board */}
        <div
          className="relative rounded-2xl p-[3px]"
          style={{
            background:
              'linear-gradient(180deg, #ffe784 0%, #c78b1b 35%, #f9dc6d 68%, #9b640e 100%)',
            boxShadow: '0 18px 42px rgba(0, 0, 0, 0.8)',
          }}
        >
          <div
            className="relative rounded-[14px] pt-7 pb-6 px-3 overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, #2bb863 0%, #158240 55%, #0c5829 100%)',
            }}
          >
            {/* Subtle decorative wheel watermark inside ranking table */}
            <img
              src="/assets/games/royal-roulette/wheel_outer.png"
              alt=""
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] opacity-[0.12] pointer-events-none"
            />

            {/* Scrollable Player List */}
            <div className="relative z-10 max-h-[54vh] overflow-y-auto casino-scroll divide-y divide-white/20 pr-0.5">
              {combined.map((player, index) => {
                const rank = index + 1;
                return (
                  <div
                    key={player.id}
                    className={`flex items-center gap-2.5 py-2.5 px-1.5 rounded-lg ${
                      player.isMe ? 'bg-yellow-300/15' : ''
                    }`}
                  >
                    {/* Rank Number */}
                    <span
                      className="w-5 text-center font-extrabold text-[17px] tabular-nums shrink-0"
                      style={{
                        color: rank <= 3 ? '#fff280' : '#ffffff',
                        textShadow: '0 1px 3px rgba(0,0,0,0.65)',
                      }}
                    >
                      {rank}
                    </span>

                    {/* Circular Gold-Bordered Cropped Avatar */}
                    <div
                      className="w-12 h-12 rounded-full p-[2px] shrink-0"
                      style={{
                        background:
                          'linear-gradient(180deg, #ffe98a 0%, #b87a14 100%)',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                      }}
                    >
                      <img
                        src={player.avatar}
                        alt={player.name}
                        className="w-full h-full rounded-full object-cover bg-emerald-950"
                      />
                    </div>

                    {/* Name + Expected Share */}
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-bold text-white truncate drop-shadow-sm">
                        {player.name}
                      </div>
                      <div
                        className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold"
                        style={{
                          background: 'rgba(128, 224, 96, 0.35)',
                          border: '1px solid rgba(162, 245, 130, 0.55)',
                          color: '#ffe356',
                          textShadow: '0 1px 2px rgba(0,0,0,0.55)',
                        }}
                      >
                        <span className="tabular-nums">
                          Expected share: {player.expectedShare.toLocaleString()}
                        </span>
                        <img
                          src="/assets/games/royal-roulette/icon_coin.png"
                          alt=""
                          className="w-3.5 h-3.5 inline-block shrink-0"
                        />
                      </div>
                    </div>

                    {/* Right Arrow + Total Win */}
                    <div className="flex items-center gap-0.5 shrink-0 pl-1">
                      <ArrowUp className="w-4 h-4 text-[#ffd740] stroke-[3] drop-shadow" />
                      <span
                        className="text-[15px] font-bold text-white tabular-nums"
                        style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}
                      >
                        {formatCompactNumber(player.totalWin)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Decorative Bottom Casino Chips & Coins Cluster */}
        <div className="relative z-20 -mt-4 flex items-center justify-between px-4 pointer-events-none">
          <div className="flex items-center -space-x-2">
            <img
              src="/assets/games/royal-roulette/chip_10k.png"
              alt=""
              className="w-10 h-10 drop-shadow-lg -rotate-12"
            />
            <img
              src="/assets/games/royal-roulette/icon_coin.png"
              alt=""
              className="w-8 h-8 drop-shadow-lg translate-y-1"
            />
          </div>
          <div
            className="w-5 h-5 rotate-45 rounded-[2px]"
            style={{
              background: 'linear-gradient(135deg, #ff5f5f 0%, #c9121e 100%)',
              border: '2px solid #ffe47a',
              boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
            }}
          />
          <div className="flex items-center -space-x-2">
            <img
              src="/assets/games/royal-roulette/icon_coin.png"
              alt=""
              className="w-8 h-8 drop-shadow-lg translate-y-1"
            />
            <img
              src="/assets/games/royal-roulette/chip_100.png"
              alt=""
              className="w-10 h-10 drop-shadow-lg rotate-12"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   4. BETTING RECORD MODAL — Triggered by bottom-right clock icon
   ========================================================================= */
interface BetHistoryModalProps extends BaseModalProps {
  records: BetRecord[];
}

export function BetHistoryModal({ records, onClose }: BetHistoryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[395px] rounded-xl overflow-hidden animate-modal-pop"
        style={{
          background: 'linear-gradient(180deg, #1ea768 0%, #106c45 100%)',
          border: '2px solid #59e39d',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative flex items-center justify-center py-3 px-10"
          style={{
            background: 'linear-gradient(180deg, #27b975 0%, #148b55 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <h2
            className="text-[21px] font-semibold tracking-wide"
            style={{
              color: '#e8ff78',
              textShadow: '0 1px 4px rgba(0, 45, 22, 0.75)',
            }}
          >
            Betting Record
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Betting Record"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>
        </div>

        <div className="p-2.5">
          <div
            className="rounded-lg p-3 max-h-[55vh] overflow-y-auto casino-scroll"
            style={{
              background: 'linear-gradient(180deg, #fdf8ea 0%, #f6eed8 100%)',
            }}
          >
            {records.length === 0 ? (
              <div className="py-10 text-center text-[#87582c] text-sm font-medium">
                No betting records yet. Select a chip and tap any betting area to play.
              </div>
            ) : (
              <div className="space-y-2">
                {records.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#efe4c8]/75 border border-[#dfc999]"
                  >
                    <div className="flex items-center gap-2.5">
                      <NumberBall num={rec.winningNumber} size="sm" />
                      <div>
                        <div className="text-[13px] font-bold text-[#613813]">
                          Round #{rec.roundNumber}
                        </div>
                        <div className="text-[11px] text-[#8d6136] tabular-nums">
                          {rec.timestamp}
                        </div>
                      </div>
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="text-[12px] text-[#7a4b21]">
                        Bet: <span className="font-bold">{rec.myBet.toLocaleString()}</span>
                      </div>
                      <div
                        className={`text-[13px] font-extrabold ${
                          rec.myGrades > 0 ? 'text-[#128044]' : 'text-[#b5332b]'
                        }`}
                      >
                        {rec.myGrades > 0
                          ? `Win +${rec.myGrades.toLocaleString()}`
                          : `-${rec.myBet.toLocaleString()}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   5. FREE COIN REFILL MODAL — Triggered by tapping gold coin balance
   ========================================================================= */
interface CoinRefillModalProps extends BaseModalProps {
  balance: number;
  onAddCoins: (amount: number) => void;
}

export function CoinRefillModal({
  balance,
  onAddCoins,
  onClose,
}: CoinRefillModalProps) {
  const packs = [
    { amount: 5000, label: '+5,000' },
    { amount: 25000, label: '+25,000' },
    { amount: 100000, label: '+100,000' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[350px] rounded-xl overflow-hidden animate-modal-pop"
        style={{
          background: 'linear-gradient(180deg, #1ea768 0%, #106c45 100%)',
          border: '2px solid #59e39d',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative flex items-center justify-center py-3 px-10"
          style={{
            background: 'linear-gradient(180deg, #27b975 0%, #148b55 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <h2
            className="text-[20px] font-semibold tracking-wide"
            style={{
              color: '#e8ff78',
              textShadow: '0 1px 4px rgba(0, 45, 22, 0.75)',
            }}
          >
            Gold Coins
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gold Coins"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>
        </div>

        <div className="p-3">
          <div
            className="rounded-lg p-4 text-center"
            style={{
              background: 'linear-gradient(180deg, #fdf8ea 0%, #f6eed8 100%)',
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-3">
              <img src="/assets/games/royal-roulette/icon_coin.png" alt="" className="w-7 h-7" />
              <span className="text-xl font-extrabold text-[#613813] tabular-nums">
                {balance.toLocaleString()}
              </span>
            </div>
            <p className="text-xs text-[#8a5d32] mb-3.5">
              Claim free virtual gold coins to continue playing.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {packs.map((pack) => (
                <button
                  key={pack.amount}
                  type="button"
                  onClick={() => {
                    onAddCoins(pack.amount);
                    onClose();
                  }}
                  className="py-2.5 px-2 rounded-lg font-bold text-sm text-white active:scale-95 transition cursor-pointer whitespace-nowrap"
                  style={{
                    background: 'linear-gradient(180deg, #27b874 0%, #0f7a48 100%)',
                    border: '1.5px solid #59e39d',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.2)',
                  }}
                >
                  {pack.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
