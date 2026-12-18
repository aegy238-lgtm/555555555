import React, { useState } from 'react';
import { X, Crown, Trophy, Check, Copy } from 'lucide-react';
import {
  CommanderId,
  COMMANDERS,
  COMMANDER_ORDER,
  DynastyResolvedConfig,
  DynastyRoundRecord,
} from './dynastyTypes';
import { CommanderAvatar, PlayingCardView } from './CommanderArtwork';

export type ActiveGameModal = 'rules' | 'history' | 'leaderboard' | 'champions' | 'last10' | 'fairness' | null;

export const DynastyGameModals: React.FC<{
  activeModal: ActiveGameModal;
  onClose: () => void;
  config: DynastyResolvedConfig;
  playerName: string;
  recentRounds: DynastyRoundRecord[];
  last10Percentages: Record<CommanderId, number>;
  leaderboard: Array<{ playerId: string; username: string; totalWon: number; roundsPlayed: number }>;
  nextRoundNumber: number;
  nextRoundCommitmentHash: string;
  latestRound: DynastyRoundRecord | null;
}> = ({
  activeModal,
  onClose,
  config,
  playerName,
  recentRounds,
  last10Percentages,
  leaderboard,
  nextRoundNumber,
  nextRoundCommitmentHash,
  latestRound,
}) => {
  const [historyTab, setHistoryTab] = useState<'all' | 'mine'>('all');
  const [copiedHash, setCopiedHash] = useState(false);

  if (!activeModal) return null;

  const myRounds = recentRounds.filter((r) => r.totalBet > 0);
  const lastCompleted = latestRound ?? recentRounds[0] ?? null;

  const handleCopyHash = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedHash(true);
    window.setTimeout(() => setCopiedHash(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-500/60 bg-gradient-to-b from-[#451A0E] via-[#311108] to-[#230B05] text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-[#522011]/85 px-5 py-3.5">
          <h3 className="text-base font-extrabold text-amber-200">
            {activeModal === 'rules' && 'قواعد اللعبة'}
            {activeModal === 'history' && 'سجلات المعارك'}
            {activeModal === 'leaderboard' && 'قائمة المتصدرين'}
            {activeModal === 'champions' && 'قائمة الأبطال'}
            {activeModal === 'last10' && 'نتائج آخر 10 جولات'}
            {activeModal === 'fairness' && 'العدالة القابلة للتحقق (SHA-256)'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/40 bg-black/30 text-amber-200 hover:bg-black/50"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-5">
          {activeModal === 'rules' && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-amber-100/90">
                اختر القائد الفائز باستخدام رهانك (بحد أقصى{' '}
                <span className="font-bold text-amber-300">{config.maxBetSlots}</span> مناطق
                في كل جولة). يحصل الفائز على مضاعف{' '}
                <span className="font-mono-num font-bold text-amber-300">x{config.multiplier}</span>.
              </p>
              <div className="space-y-2.5">
                {[
                  {
                    rank: 1,
                    name: 'ثلاثي',
                    cards: [
                      { rank: 12 as const, suit: 'spades' as const, label: 'Q' },
                      { rank: 12 as const, suit: 'hearts' as const, label: 'Q' },
                      { rank: 12 as const, suit: 'clubs' as const, label: 'Q' },
                    ],
                  },
                  {
                    rank: 2,
                    name: 'ستريت فلاش',
                    cards: [
                      { rank: 13 as const, suit: 'hearts' as const, label: 'K' },
                      { rank: 12 as const, suit: 'hearts' as const, label: 'Q' },
                      { rank: 11 as const, suit: 'hearts' as const, label: 'J' },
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
                إعدادات الطاولة · الرهان: {config.minBet.toLocaleString('en-US')} –{' '}
                {config.maxBet.toLocaleString('en-US')} · الحد الأقصى: {config.maxBetSlots} ·{' '}
                {config.roundDurationSec}s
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
                  {recentRounds.slice(0, 18).map((r) => (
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

          {activeModal === 'champions' && lastCompleted && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-[#3A160C] p-3">
                <CommanderAvatar id={lastCompleted.winnerId} size={46} />
                <div className="flex-1">
                  <div className="text-xs text-amber-300/80">القائد الفائز (#{lastCompleted.roundNumber})</div>
                  <div className="text-base font-extrabold text-amber-100">
                    {COMMANDERS[lastCompleted.winnerId].nameAr} ·{' '}
                    <span className="text-amber-300">{lastCompleted.hands[lastCompleted.winnerId].categoryAr}</span>
                  </div>
                </div>
                <div className="font-mono-num text-sm font-extrabold text-amber-300">
                  x{config.multiplier}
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

              <div className="flex items-center justify-between rounded-xl border-2 border-amber-400/60 bg-[#431B0E] px-4 py-3">
                <div>
                  <div className="text-sm font-bold text-amber-100">{playerName} (أنت)</div>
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
              <div className="grid grid-cols-3 gap-2">
                {COMMANDER_ORDER.map((cid) => (
                  <div
                    key={cid}
                    className="flex items-center justify-between rounded-xl border border-amber-500/35 bg-[#38160C] px-2.5 py-2"
                  >
                    <CommanderAvatar id={cid} size={30} />
                    <span className="font-mono-num text-sm font-extrabold text-amber-100">
                      {last10Percentages[cid]}%
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {recentRounds.slice(0, 10).map((r, idx) => (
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

          {activeModal === 'leaderboard' && (
            <div className="space-y-2.5">
              {leaderboard.length === 0 ? (
                <div className="py-10 text-center text-sm text-amber-200/75">
                  لا توجد سجلات بعد — ابدأ اللعب الآن!
                </div>
              ) : (
                leaderboard.map((entry, idx) => (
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

          {activeModal === 'fairness' && (
            <div className="space-y-4 text-sm">
              <p className="leading-relaxed text-amber-100/90">
                قبل بدء كل جولة يلتزم النظام ببصمة <span className="font-mono-num">SHA-256</span>{' '}
                لبذرة الجولة. وبعد كشف الأوراق يمكنك التحقق من القائد الفائز والأوراق التسع.
              </p>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-amber-300/85">
                  <span>البصمة الملتزم بها للجولة #{nextRoundNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyHash(nextRoundCommitmentHash)}
                    className="inline-flex items-center gap-1 text-amber-200 hover:text-white"
                  >
                    {copiedHash ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedHash ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>
                <div className="break-all rounded-lg border border-amber-500/30 bg-black/45 p-3 font-mono-num text-xs text-amber-200">
                  {nextRoundCommitmentHash}
                </div>
              </div>
              {lastCompleted && (
                <div className="space-y-2 rounded-lg border border-amber-500/30 bg-black/40 p-3 font-mono-num text-xs">
                  <div className="flex justify-between text-amber-200">
                    <span>الجولة:</span>
                    <span>#{lastCompleted.roundNumber}</span>
                  </div>
                  <div className="flex justify-between text-amber-200">
                    <span>الفائز:</span>
                    <span>{COMMANDERS[lastCompleted.winnerId].nameAr}</span>
                  </div>
                  <div className="text-amber-300/85">البصمة:</div>
                  <div className="break-all text-amber-100">{lastCompleted.sha256Hash}</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
