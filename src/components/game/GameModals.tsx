import { useState } from 'react';
import { Check, Copy, Crown, ShieldCheck, Trophy, X } from 'lucide-react';
import type { GameStateResponse, RoundRecord } from '../../types/game';
import { COMMANDERS, COMMANDER_ORDER } from '../../types/game';
import { CommanderAvatar, PlayingCardView } from './CommanderArtwork';

export type GameModalType =
  | null
  | 'champions'
  | 'last10'
  | 'fairness'
  | 'rules'
  | 'history'
  | 'leaderboard';

interface GameModalsProps {
  activeModal: GameModalType;
  onClose: () => void;
  gameState: GameStateResponse;
  latestRound: RoundRecord | null;
}

export function GameModals({ activeModal, onClose, gameState, latestRound }: GameModalsProps) {
  const [historyTab, setHistoryTab] = useState<'all' | 'mine'>('all');
  const [copiedHash, setCopiedHash] = useState(false);

  if (!activeModal) return null;

  const myRounds = gameState.recentRounds.filter((r) => r.totalBet > 0);
  const lastCompleted = latestRound ?? gameState.recentRounds[0] ?? null;

  const handleCopyHash = (val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl border-2 border-amber-500/75 bg-[#2A1109] text-amber-50 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Exact Video Modal Header: Centered Title + Orange-Red Circular X Button */}
        <div className="sticky top-0 z-10 relative flex items-center justify-center border-b border-amber-500/30 bg-[#32140A] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-amber-300/90 bg-gradient-to-b from-amber-500 to-red-600 text-white shadow-md hover:brightness-110 transition-all"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4 stroke-[3]" />
          </button>
          <h3 className="font-display text-base font-extrabold text-amber-200">
            {activeModal === 'champions' && 'أبطال الجولة'}
            {activeModal === 'last10' && 'آخر 10 جولات'}
            {activeModal === 'fairness' && 'العدالة القابلة للتحقق (SHA-256)'}
            {activeModal === 'rules' && 'طريقة اللعب — صراع الممالك'}
            {activeModal === 'history' && 'سجل المعارك'}
            {activeModal === 'leaderboard' && 'لوحة المتصدرين'}
          </h3>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5">
          {activeModal === 'champions' && lastCompleted && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-center gap-3 rounded-xl border border-amber-500/35 bg-[#3B180E] p-3">
                <CommanderAvatar id={lastCompleted.winnerId} size={46} />
                <div>
                  <div className="font-display text-base font-bold text-amber-200">
                    {COMMANDERS[lastCompleted.winnerId].nameAr} ينتصر! ·{' '}
                    {lastCompleted.hands[lastCompleted.winnerId].categoryAr}
                  </div>
                  <div className="text-xs text-amber-300/80 font-mono-num">
                    x{gameState.config.multiplier}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {lastCompleted.champions.length === 0 ? (
                  <div className="rounded-xl border border-amber-500/20 bg-black/25 p-4 text-center text-sm text-amber-200/75">
                    لا يوجد فائزون في هذه الجولة
                  </div>
                ) : (
                  lastCompleted.champions.map((champ, idx) => (
                    <div
                      key={`${champ.playerId}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-[#38160C] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/25 font-mono-num text-xs font-extrabold text-amber-300">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-amber-50">{champ.username}</div>
                          <div className="text-xs text-amber-300/75 tabular-nums">
                            الرهان: {champ.bet.toLocaleString('en-US')}
                          </div>
                        </div>
                      </div>
                      <div className="font-mono-num text-sm font-extrabold text-amber-300">
                        +{champ.payout.toLocaleString('en-US')}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Current Player Summary */}
              <div className="flex items-center justify-between rounded-xl border-2 border-amber-400/60 bg-[#431B0E] px-4 py-3">
                <div>
                  <div className="text-sm font-bold text-amber-100">
                    {gameState.player.username} (أنت)
                  </div>
                  <div className="text-xs text-amber-300/80 tabular-nums">
                    الرهان: {lastCompleted.totalBet.toLocaleString('en-US')}
                  </div>
                </div>
                <div
                  className={`font-mono-num text-base font-extrabold ${
                    lastCompleted.totalPayout > 0 ? 'text-emerald-400' : 'text-amber-200/75'
                  }`}
                >
                  {lastCompleted.totalPayout > 0
                    ? `+${lastCompleted.totalPayout.toLocaleString('en-US')}`
                    : '0'}
                </div>
              </div>
            </div>
          )}

          {activeModal === 'last10' && (
            <div className="space-y-3.5">
              {/* Top 3 Commander Percentage Badges exactly matching video */}
              <div className="grid grid-cols-3 gap-2">
                {COMMANDER_ORDER.map((cid) => (
                  <div
                    key={cid}
                    className="flex items-center justify-between rounded-xl border border-amber-500/35 bg-[#38160C] px-2.5 py-2"
                  >
                    <CommanderAvatar id={cid} size={30} />
                    <span className="font-mono-num text-sm font-extrabold text-amber-100">
                      {gameState.last10Percentages[cid]}%
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {gameState.recentRounds.slice(0, 10).map((r, idx) => (
                  <div
                    key={r.roundNumber}
                    className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-[#35140B] px-3.5 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <CommanderAvatar id={r.winnerId} size={30} />
                      <div>
                        <div className="text-sm font-bold text-amber-100">
                          {COMMANDERS[r.winnerId].nameAr}
                        </div>
                        <div className="text-xs text-amber-300/70">
                          {r.hands[r.winnerId].categoryAr}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {idx === 0 && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          جديد
                        </span>
                      )}
                      <span className="font-mono-num text-xs text-amber-300/80">
                        #{r.roundNumber}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeModal === 'fairness' && (
            <div className="space-y-4 text-sm">
              <p className="leading-relaxed text-amber-100/90">
                قبل بدء كل جولة يلتزم الخادم ببصمة <span className="font-mono-num">SHA-256</span>{' '}
                لبذرة الجولة. وبعد كشف الأوراق يمكنك التحقق مستقلاً من القائد الفائز وجميع الأوراق التسع.
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-amber-300/85">
                  <span>البصمة الملتزم بها للجولة #{gameState.nextRoundNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyHash(gameState.nextRoundCommitmentHash)}
                    className="inline-flex items-center gap-1 text-amber-200 hover:text-white"
                  >
                    {copiedHash ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedHash ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>
                <div className="break-all rounded-lg border border-amber-500/30 bg-black/45 p-3 font-mono-num text-xs text-amber-200">
                  {gameState.nextRoundCommitmentHash}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-amber-300/85">آخر بذرة مكشوفة</div>
                {lastCompleted ? (
                  <div className="space-y-2 rounded-lg border border-amber-500/30 bg-black/40 p-3 font-mono-num text-xs">
                    <div className="flex justify-between text-amber-200">
                      <span>الجولة:</span>
                      <span>#{lastCompleted.roundNumber}</span>
                    </div>
                    <div className="text-amber-300/70">البذرة (Seed):</div>
                    <div className="break-all text-amber-100">{lastCompleted.serverSeed}</div>
                    <div className="text-amber-300/70">بصمة SHA-256:</div>
                    <div className="break-all text-emerald-300">{lastCompleted.sha256Hash}</div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-500/20 bg-black/25 p-3 text-center text-xs text-amber-200/75">
                    أكمل جولة واحدة للتحقق من بذرتها المكشوفة.
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>بصمات SHA-256 مُولّدة فعلياً من الخادم عند كل جولة.</span>
              </div>
            </div>
          )}

          {activeModal === 'rules' && (
            <div className="space-y-4 text-sm">
              <p className="leading-relaxed text-amber-100/90">
                يتواجه ثلاثة من أشهر قادة الممالك الثلاث — تساو تساو، ليو بي، وصان تشوان — في جولة
                أوراق بوكر ثلاثية تُسحب من مجموعة 52 ورقة حقيقية.
              </p>

              <ol className="list-decimal space-y-2 pr-5 text-xs leading-relaxed text-amber-100/90">
                <li>
                  اختر قيمة الرقائق من الأسفل واضغط على{' '}
                  <strong className="text-amber-300">
                    قائد واحد أو قائدين فقط كحد أقصى ({gameState.config.maxBetSlots} رهان)
                  </strong>{' '}
                  خلال مهلة الرهان ({gameState.config.roundDurationSec} ثانية).
                </li>
                <li>عند إغلاق الرهان تُوزّع 9 أوراق مختلفة (3 أوراق لكل قائد) وتُكشف بالتتابع.</li>
                <li>
                  القائد صاحب أقوى يد ثلاثية يحسم المعركة ويمنح داعميه المضاعف{' '}
                  <span className="font-mono-num font-bold text-amber-300">
                    x{gameState.config.multiplier}
                  </span>
                  .
                </li>
              </ol>

              <div className="space-y-2 pt-1">
                <div className="font-display text-xs font-bold text-amber-300">
                  ترتيب الأوراق الثلاثية (من الأقوى إلى الأضعف)
                </div>
                {[
                  {
                    rank: 1,
                    name: 'ثلاثي',
                    cards: [
                      { rank: 14 as const, suit: 'spades' as const, label: 'A' },
                      { rank: 14 as const, suit: 'hearts' as const, label: 'A' },
                      { rank: 14 as const, suit: 'clubs' as const, label: 'A' },
                    ],
                  },
                  {
                    rank: 2,
                    name: 'ستريت فلاش',
                    cards: [
                      { rank: 14 as const, suit: 'hearts' as const, label: 'A' },
                      { rank: 13 as const, suit: 'hearts' as const, label: 'K' },
                      { rank: 12 as const, suit: 'hearts' as const, label: 'Q' },
                    ],
                  },
                  {
                    rank: 3,
                    name: 'متتالية',
                    cards: [
                      { rank: 10 as const, suit: 'spades' as const, label: '10' },
                      { rank: 9 as const, suit: 'diamonds' as const, label: '9' },
                      { rank: 8 as const, suit: 'clubs' as const, label: '8' },
                    ],
                  },
                  {
                    rank: 4,
                    name: 'لون',
                    cards: [
                      { rank: 13 as const, suit: 'diamonds' as const, label: 'K' },
                      { rank: 9 as const, suit: 'diamonds' as const, label: '9' },
                      { rank: 5 as const, suit: 'diamonds' as const, label: '5' },
                    ],
                  },
                  {
                    rank: 5,
                    name: 'زوج',
                    cards: [
                      { rank: 11 as const, suit: 'spades' as const, label: 'J' },
                      { rank: 11 as const, suit: 'hearts' as const, label: 'J' },
                      { rank: 6 as const, suit: 'clubs' as const, label: '6' },
                    ],
                  },
                  {
                    rank: 6,
                    name: 'فردي',
                    cards: [
                      { rank: 14 as const, suit: 'clubs' as const, label: 'A' },
                      { rank: 9 as const, suit: 'hearts' as const, label: '9' },
                      { rank: 4 as const, suit: 'spades' as const, label: '4' },
                    ],
                  },
                ].map((item) => (
                  <div
                    key={item.rank}
                    className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-[#35150C] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-xs font-bold text-amber-400">
                        {item.rank}
                      </span>
                      <span className="text-sm font-semibold text-amber-100">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-1" dir="ltr">
                      {item.cards.map((c, idx) => (
                        <PlayingCardView key={idx} card={c} revealed compact />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-amber-500/20 pt-2.5 text-center text-xs text-amber-300/80 tabular-nums">
                إعدادات الطاولة الحالية · الرهان: {gameState.config.minBet.toLocaleString('en-US')} –{' '}
                {gameState.config.maxBet.toLocaleString('en-US')} · الحد الأقصى:{' '}
                {gameState.config.maxBetSlots} · {gameState.config.roundDurationSec}s
              </div>
            </div>
          )}

          {activeModal === 'history' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setHistoryTab('all')}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                    historyTab === 'all'
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-200/75 hover:text-amber-100'
                  }`}
                >
                  النتائج الأخيرة
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTab('mine')}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                    historyTab === 'mine'
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-200/75 hover:text-amber-100'
                  }`}
                >
                  رهاناتي ({myRounds.length})
                </button>
              </div>

              {historyTab === 'all' ? (
                <div className="grid grid-cols-3 gap-2">
                  {gameState.recentRounds.slice(0, 18).map((r) => (
                    <div
                      key={r.roundNumber}
                      className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-500/25 bg-[#36160D] p-2.5 text-center"
                    >
                      <CommanderAvatar id={r.winnerId} size={36} />
                      <span className="text-xs font-bold text-amber-100">
                        {COMMANDERS[r.winnerId].nameAr}
                      </span>
                      <span className="font-mono-num text-[11px] text-amber-300/75">
                        #{r.roundNumber}
                      </span>
                    </div>
                  ))}
                </div>
              ) : myRounds.length === 0 ? (
                <div className="py-10 text-center text-sm text-amber-200/75">
                  لا توجد سجلات بعد — ضع رهانك في الجولة الحالية!
                </div>
              ) : (
                <div className="space-y-2">
                  {myRounds.map((r) => (
                    <div
                      key={r.roundNumber}
                      className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-[#36160D] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <CommanderAvatar id={r.winnerId} size={30} />
                        <div>
                          <div className="text-xs font-bold text-amber-100">
                            جولة #{r.roundNumber} · {COMMANDERS[r.winnerId].nameAr}
                          </div>
                          <div className="text-[11px] text-amber-300/75 tabular-nums">
                            الرهان: {r.totalBet.toLocaleString('en-US')}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`font-mono-num text-sm font-bold ${
                          r.totalPayout > 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {r.totalPayout > 0
                          ? `+${r.totalPayout.toLocaleString('en-US')}`
                          : `-${r.totalBet.toLocaleString('en-US')}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeModal === 'leaderboard' && (
            <div className="space-y-2.5">
              {gameState.leaderboard.length === 0 ? (
                <div className="py-10 text-center text-sm text-amber-200/75">
                  لا توجد سجلات بعد
                </div>
              ) : (
                gameState.leaderboard.map((entry, idx) => (
                  <div
                    key={entry.playerId}
                    className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-[#36160D] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/25 font-mono-num text-xs font-bold text-amber-300">
                        {idx === 0 ? <Crown className="h-4 w-4 text-amber-300" /> : idx + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-amber-50">{entry.username}</div>
                        <div className="text-xs text-amber-300/75 tabular-nums">
                          {entry.roundsPlayed} جولة
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num text-sm font-bold text-amber-300">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      <span>{entry.totalWon.toLocaleString('en-US')}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
