import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutGrid,
  Lock,
  Plus,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CommanderId, GameStateResponse, RoundRecord } from '../../types/game';
import { COMMANDERS, COMMANDER_ORDER } from '../../types/game';
import { soundEngine } from '../../utils/sound';
import {
  CommanderAvatar,
  CommanderShieldArtwork,
  PlayingCardView,
  PokerChipSvg,
} from './CommanderArtwork';
import { GameModals, type GameModalType } from './GameModals';

type GamePhase = 'BETTING' | 'DEALING' | 'REVEAL' | 'RESULT';

interface DynastyGameProps {
  playerId: string;
  externalUsername?: string;
  embedMode?: boolean;
  syncSignal?: number;
  onRoundSettled?: () => void;
  onRequestTopUp?: () => void;
}

const CHIP_VALUES = [
  { value: 100, label: '100' },
  { value: 1000, label: '1K' },
  { value: 5000, label: '5K' },
  { value: 10000, label: '10K' },
];

export function DynastyGame({
  playerId,
  externalUsername,
  embedMode = false,
  syncSignal = 0,
  onRoundSettled,
  onRequestTopUp,
}: DynastyGameProps) {
  const [gameState, setGameState] = useState<GameStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [showStartSplash, setShowStartSplash] = useState(false);
  const [selectedChip, setSelectedChip] = useState(100);
  const [bets, setBets] = useState<Partial<Record<CommanderId, number>>>({});
  const [betHistoryStack, setBetHistoryStack] = useState<
    Array<{ commander: CommanderId; amount: number }>
  >([]);
  const [lastBets, setLastBets] = useState<Partial<Record<CommanderId, number>>>({});
  const [autoRebet, setAutoRebet] = useState(false);
  const [muted, setMuted] = useState(false);
  const [activeModal, setActiveModal] = useState<GameModalType>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [currentRound, setCurrentRound] = useState<RoundRecord | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);

  const resolvingRef = useRef(false);
  const betsRef = useRef(bets);
  betsRef.current = bets;
  const autoRebetRef = useRef(autoRebet);
  autoRebetRef.current = autoRebet;
  const lastBetsRef = useRef(lastBets);
  lastBetsRef.current = lastBets;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const fetchGameState = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ playerId });
      if (externalUsername) qs.set('username', externalUsername);
      const res = await fetch(`/api/game/state?${qs.toString()}`);
      if (!res.ok) throw new Error('تعذر تحميل حالة اللعبة');
      const data = (await res.json()) as GameStateResponse;
      setGameState(data);
      setSecondsLeft((prev) => (prev <= 0 ? data.config.roundDurationSec : prev));
    } catch {
      showToast('تعذر الاتصال بخادم اللعبة');
    } finally {
      setLoading(false);
    }
  }, [playerId, externalUsername, showToast]);

  useEffect(() => {
    void fetchGameState();
  }, [fetchGameState, syncSignal]);

  // Listen to parent window postMessage events for external embed integration
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'DYNASTY_REFRESH') {
        void fetchGameState();
      }
    };
    window.addEventListener('message', handleMessage);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'DYNASTY_READY', playerId }, '*');
    }
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchGameState, playerId]);

  const activeCommanderCount = useMemo(
    () => COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) > 0).length,
    [bets]
  );

  const totalCurrentBet = useMemo(
    () => COMMANDER_ORDER.reduce((sum, id) => sum + (bets[id] ?? 0), 0),
    [bets]
  );

  const maxSlots = gameState?.config.maxBetSlots ?? 2;

  const resolveRound = useCallback(async () => {
    if (resolvingRef.current || !gameState) return;
    resolvingRef.current = true;
    setPhase('DEALING');
    setRevealedCount(0);

    const submittedBets = { ...betsRef.current };
    const hadBets = COMMANDER_ORDER.some((id) => (submittedBets[id] ?? 0) > 0);
    if (hadBets) {
      setLastBets(submittedBets);
    }

    try {
      const res = await fetch('/api/game/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, bets: submittedBets }),
      });

      const payload = await res.json();
      if (!res.ok) {
        showToast(payload.error || 'تعذر تنفيذ الجولة');
        setPhase('BETTING');
        setSecondsLeft(gameState.config.roundDurationSec);
        resolvingRef.current = false;
        return;
      }

      const round = payload.round as RoundRecord;
      setCurrentRound(round);

      // Staggered reveal matching video timing: Cao Cao -> Liu Bei -> Sun Quan
      setTimeout(() => {
        setPhase('REVEAL');
        setRevealedCount(1);
        soundEngine.playCardFlip();
      }, 450);

      setTimeout(() => {
        setRevealedCount(2);
        soundEngine.playCardFlip();
      }, 950);

      setTimeout(() => {
        setRevealedCount(3);
        soundEngine.playCardFlip();
      }, 1450);

      setTimeout(() => {
        setPhase('RESULT');
        setGameState((prev) =>
          prev
            ? {
                ...prev,
                player: payload.player,
                recentRounds: [round, ...prev.recentRounds].slice(0, 30),
                last10Percentages: payload.last10Percentages,
                nextRoundNumber: payload.nextRoundNumber,
                nextRoundCommitmentHash: payload.nextRoundCommitmentHash,
              }
            : prev
        );

        if (round.totalBet > 0) {
          if (round.totalPayout > 0) soundEngine.playWin();
          else soundEngine.playLoss();
        }

        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            {
              type: 'DYNASTY_ROUND_RESULT',
              roundNumber: round.roundNumber,
              winnerId: round.winnerId,
              totalBet: round.totalBet,
              totalPayout: round.totalPayout,
              balance: payload.player.balance,
            },
            '*'
          );
        }

        onRoundSettled?.();
      }, 2050);

      // Reset to next betting round with START splash (just like video 00:17)
      setTimeout(() => {
        setPhase('BETTING');
        setCurrentRound(null);
        setRevealedCount(0);
        setBetHistoryStack([]);

        if (autoRebetRef.current) {
          const prev = lastBetsRef.current;
          const prevTotal = COMMANDER_ORDER.reduce((s, id) => s + (prev[id] ?? 0), 0);
          if (prevTotal > 0 && payload.player.balance >= prevTotal) {
            setBets({ ...prev });
          } else {
            setBets({});
          }
        } else {
          setBets({});
        }

        setSecondsLeft(gameState.config.roundDurationSec);
        setShowStartSplash(true);
        setTimeout(() => setShowStartSplash(false), 1200);
        resolvingRef.current = false;
      }, 4800);
    } catch {
      showToast('حدث خطأ في الاتصال بالخادم');
      setPhase('BETTING');
      setSecondsLeft(gameState.config.roundDurationSec);
      resolvingRef.current = false;
    }
  }, [gameState, playerId, showToast, onRoundSettled]);

  useEffect(() => {
    if (loading || !gameState || phase !== 'BETTING') return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void resolveRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [loading, gameState, phase, resolveRound]);

  const handlePlaceBet = (commanderId: CommanderId) => {
    if (!gameState || phase !== 'BETTING') return;

    const alreadyBetOnThis = (bets[commanderId] ?? 0) > 0;
    if (!alreadyBetOnThis && activeCommanderCount >= maxSlots) {
      soundEngine.playLocked();
      showToast(`مسموح بالرهان على ${maxSlots} فقط في كل جولة — تراجع أو امسح لتغيير اختيارك`);
      return;
    }

    const available = gameState.player.balance - totalCurrentBet;
    if (available < selectedChip) {
      soundEngine.playLocked();
      showToast('الرصيد غير كافٍ — اطلب الشحن من السيلر أو اختر قيمة أقل');
      return;
    }

    const nextAmount = (bets[commanderId] ?? 0) + selectedChip;
    if (nextAmount > gameState.config.maxBet) {
      showToast(`الحد الأقصى للرهان هو ${gameState.config.maxBet.toLocaleString('en-US')}`);
      return;
    }

    soundEngine.playChip();
    setBets((prev) => ({ ...prev, [commanderId]: nextAmount }));
    setBetHistoryStack((prev) => [...prev, { commander: commanderId, amount: selectedChip }]);
  };

  const handleUndo = () => {
    if (phase !== 'BETTING' || betHistoryStack.length === 0) return;
    const lastAction = betHistoryStack[betHistoryStack.length - 1];
    setBetHistoryStack((prev) => prev.slice(0, -1));
    setBets((prev) => {
      const remaining = (prev[lastAction.commander] ?? 0) - lastAction.amount;
      const next = { ...prev };
      if (remaining <= 0) delete next[lastAction.commander];
      else next[lastAction.commander] = remaining;
      return next;
    });
  };

  const handleClear = () => {
    if (phase !== 'BETTING') return;
    setBets({});
    setBetHistoryStack([]);
  };

  const handleDouble = () => {
    if (!gameState || phase !== 'BETTING' || totalCurrentBet === 0) return;
    if (totalCurrentBet * 2 > gameState.player.balance) {
      showToast('الرصيد غير كافٍ لمضاعفة الرهان');
      return;
    }
    const doubled: Partial<Record<CommanderId, number>> = {};
    for (const id of COMMANDER_ORDER) {
      if ((bets[id] ?? 0) > 0) {
        doubled[id] = Math.min(gameState.config.maxBet, (bets[id] ?? 0) * 2);
      }
    }
    soundEngine.playChip();
    setBets(doubled);
  };

  const handleRebet = () => {
    if (!gameState || phase !== 'BETTING') return;
    const prevTotal = COMMANDER_ORDER.reduce((s, id) => s + (lastBets[id] ?? 0), 0);
    if (prevTotal <= 0) {
      showToast('لا يوجد رهان سابق لإعادته');
      return;
    }
    if (prevTotal > gameState.player.balance) {
      showToast('الرصيد غير كافٍ لإعادة الرهان السابق');
      return;
    }
    soundEngine.playChip();
    setBets({ ...lastBets });
  };

  const toggleMute = () => {
    soundEngine.muted = !muted;
    setMuted(!muted);
  };

  const streakInfo = useMemo(() => {
    if (!gameState || gameState.recentRounds.length === 0) return null;
    const firstWinner = gameState.recentRounds[0].winnerId;
    let count = 0;
    for (const r of gameState.recentRounds) {
      if (r.winnerId === firstWinner) count++;
      else break;
    }
    return { commanderId: firstWinner, count };
  }, [gameState]);

  if (loading || !gameState) {
    return (
      <div className="flex min-h-[640px] items-center justify-center rounded-2xl border border-amber-500/30 bg-[#2A0E08]">
        <div className="text-sm font-semibold text-amber-200">جارٍ تجهيز طاولة صراع الممالك...</div>
      </div>
    );
  }

  const displayedBalance = Math.max(
    0,
    gameState.player.balance - (phase === 'BETTING' ? totalCurrentBet : 0)
  );

  return (
    <div
      className={`relative overflow-hidden ${
        embedMode ? 'min-h-screen w-full' : 'rounded-2xl border-2 border-amber-500/45 shadow-2xl'
      } bg-[radial-gradient(circle_at_50%_42%,_#F06E28_0%,_#A63718_42%,_#47150C_78%,_#240905_100%)] text-amber-50 select-none flex flex-col justify-between`}
    >
      {/* Top HUD Bar — Exact match to video icons & circular emerald/gold center timer */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
        {/* Right-side icons (in RTL): Trophy, History Grid, Rules Scroll, Fairness Shield */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveModal('leaderboard')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-300 shadow-inner hover:bg-[#43190F] transition-colors"
            title="لوحة المتصدرين"
            aria-label="لوحة المتصدرين"
          >
            <Trophy className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('history')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F] transition-colors"
            title="سجل المعارك"
            aria-label="سجل المعارك"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rules')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F] transition-colors"
            title="طريقة اللعب"
            aria-label="طريقة اللعب"
          >
            <ScrollText className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('fairness')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-emerald-300 shadow-inner hover:bg-[#43190F] transition-colors"
            title="العدالة القابلة للتحقق SHA-256"
            aria-label="العدالة القابلة للتحقق"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>
        </div>

        {/* Center Circular Emerald & Gold Timer Ring (exact video style) */}
        <div className="flex items-center gap-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-amber-300 bg-gradient-to-b from-[#1D5432] to-[#0F2F1B] shadow-[0_0_16px_rgba(251,191,36,0.45)]">
            <span className="font-mono-num text-sm font-extrabold text-amber-50">
              {phase === 'BETTING' && secondsLeft}
              {phase === 'DEALING' && 'توزيع'}
              {phase === 'REVEAL' && 'كشف'}
              {phase === 'RESULT' && 'الربح'}
            </span>
          </div>
          {phase === 'BETTING' && (
            <button
              type="button"
              onClick={() => void resolveRound()}
              className="rounded-full border border-amber-200/80 bg-gradient-to-b from-amber-300 to-amber-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow-md hover:brightness-105 whitespace-nowrap"
            >
              كشف الآن
            </button>
          )}
        </div>

        {/* Left-side (in RTL): Mute Button */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F] transition-colors"
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="mx-auto max-w-md px-4 pt-1">
          <div className="rounded-full border border-amber-300/60 bg-black/80 px-4 py-1.5 text-center text-xs font-bold text-amber-100 shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Center Arena */}
      <div className="relative mx-auto w-full max-w-xl px-3 py-2 space-y-2.5">
        {/* 9 Cards Row (3 Groups of 3 Cards matching video) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1" dir="ltr">
          {COMMANDER_ORDER.map((cid, idx) => {
            const isRevealed = Boolean(currentRound && revealedCount > idx);
            const hand = currentRound?.hands[cid];
            const isWinner = phase === 'RESULT' && currentRound?.winnerId === cid;

            return (
              <div key={cid} className="flex flex-col items-center">
                {/* Floating Golden Crown above Winning Hand */}
                <div className="h-5 flex items-center justify-center mb-0.5">
                  {isWinner && (
                    <span className="inline-flex items-center justify-center text-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)] text-lg leading-none">
                      ♛
                    </span>
                  )}
                </div>

                {/* 3 Overlapping Cards */}
                <div
                  className={`flex items-center justify-center -space-x-4 sm:-space-x-3 rounded-lg p-1 transition-all duration-300 ${
                    isWinner
                      ? 'bg-amber-300/20 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.5)]'
                      : ''
                  }`}
                >
                  {[0, 1, 2].map((cardIdx) => (
                    <PlayingCardView
                      key={cardIdx}
                      card={hand?.cards[cardIdx]}
                      revealed={isRevealed}
                      isWinner={isWinner}
                    />
                  ))}
                </div>

                {/* Hand Category Strip below cards (`فردي` / `زوج` / `متتالية`) */}
                <div className="mt-1 h-5 flex items-center justify-center">
                  {isRevealed && hand && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-xs ${
                        isWinner
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-black/45 text-amber-100/90'
                      }`}
                    >
                      {hand.categoryAr}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* "إجمالي الرهان : X" Divider */}
        <div className="text-center text-xs font-bold text-amber-100 drop-shadow-xs tabular-nums">
          إجمالي الرهان :{' '}
          <span className="font-mono-num text-amber-300">
            {totalCurrentBet.toLocaleString('en-US')}
          </span>
        </div>

        {/* Phase Middle Announcement Ribbon (exact match to video 00:00 & 00:07 & 00:49) */}
        <div className="relative">
          {phase === 'DEALING' && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2 flex justify-center">
              <div className="w-full max-w-sm rounded-full bg-gradient-to-r from-transparent via-black/80 to-transparent py-2 text-center text-sm font-extrabold text-amber-200 shadow-lg">
                انتهى الرهان — جاري توزيع الأوراق
              </div>
            </div>
          )}

          {phase === 'RESULT' && currentRound && (
            <div className="pointer-events-none absolute inset-x-0 -top-6 z-30 flex justify-center">
              <div className="rounded-full border border-amber-300/80 bg-gradient-to-r from-amber-700/90 via-amber-500/95 to-amber-700/90 px-5 py-1 text-center shadow-[0_0_20px_rgba(251,191,36,0.7)]">
                <div className="font-display text-sm font-extrabold text-white drop-shadow">
                  {COMMANDERS[currentRound.winnerId].nameAr} ينتصر!
                </div>
                <div className="text-[11px] font-bold text-amber-100">
                  {currentRound.hands[currentRound.winnerId].categoryAr} · x
                  {gameState.config.multiplier}
                </div>
              </div>
            </div>
          )}

          {/* START Splash at Beginning of Round (exact match to video 00:17) */}
          {showStartSplash && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/25 rounded-2xl">
              <span className="font-mono-num text-4xl sm:text-5xl font-black tracking-wider text-amber-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                START
              </span>
            </div>
          )}

          {/* 3 Pentagon Commander Shields (EXACT shapes & colors from video!) */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3.5" dir="ltr">
            {COMMANDER_ORDER.map((cid) => {
              const meta = COMMANDERS[cid];
              const myBet = bets[cid] ?? 0;
              const isLockedByTwoBetRule =
                phase === 'BETTING' && myBet === 0 && activeCommanderCount >= maxSlots;
              const isWinner = phase === 'RESULT' && currentRound?.winnerId === cid;

              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => handlePlaceBet(cid)}
                  disabled={phase !== 'BETTING'}
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 85%, 50% 100%, 0 85%)',
                  }}
                  className={`group relative h-[182px] sm:h-[202px] w-full p-[2.5px] transition-all duration-200 ${
                    isWinner
                      ? 'scale-[1.04] bg-gradient-to-b from-yellow-200 via-amber-400 to-emerald-400 drop-shadow-[0_0_22px_rgba(251,191,36,0.95)]'
                      : myBet > 0
                        ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-amber-300'
                        : isLockedByTwoBetRule
                          ? 'bg-white/20 opacity-60 cursor-not-allowed'
                          : 'bg-gradient-to-b from-amber-200/75 via-amber-500/60 to-amber-200/75 hover:from-amber-200 hover:to-amber-300'
                  }`}
                >
                  {/* Inner Pentagon Shield Body */}
                  <div
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 100% 85%, 50% 100%, 0 85%)',
                      background: `linear-gradient(180deg, ${meta.bgFrom} 0%, ${meta.bgTo} 100%)`,
                    }}
                    className="relative flex h-full w-full flex-col justify-between overflow-hidden"
                  >
                    {/* Full-bleed Chibi Commander Illustration */}
                    <div className="absolute inset-0">
                      <CommanderShieldArtwork id={cid} />
                      {/* Subtle gradient scrim for crisp name & counters legibility */}
                      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />
                    </div>

                    {/* Top Banner: Commander Name & x2.9 Multiplier */}
                    <div className="relative z-10 flex flex-col items-center pt-1.5 px-1.5">
                      <span className="font-display text-xs sm:text-sm font-extrabold text-white drop-shadow">
                        {meta.nameAr}
                      </span>
                      <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-amber-300">
                        x{gameState.config.multiplier}
                      </span>
                    </div>

                    {/* Winning Emerald/Gold Flare */}
                    {isWinner && (
                      <div
                        className="pointer-events-none absolute inset-0 z-10 bg-radial from-amber-300/35 via-emerald-400/20 to-transparent"
                        aria-hidden="true"
                      />
                    )}

                    {/* Bottom Stacked Bet Readouts (exact match to the 2 dark boxes in video) */}
                    <div className="relative z-10 mx-auto mb-5 w-[84%] space-y-1">
                      <div className="rounded bg-black/65 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-100 text-center">
                        {myBet.toLocaleString('en-US')}
                      </div>
                      <div
                        className={`rounded px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-center ${
                          myBet > 0
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-black/65 text-amber-300/90'
                        }`}
                      >
                        {myBet > 0 ? `رهانك ${myBet.toLocaleString('en-US')}` : '0'}
                      </div>
                    </div>

                    {/* Strict 2-Bet Rule Lock Overlay */}
                    {isLockedByTwoBetRule && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-black/65 p-2 backdrop-blur-[1px]">
                        <Lock className="h-5 w-5 text-amber-300" />
                        <span className="text-[11px] font-extrabold text-amber-100">
                          مغلق (حد {maxSlots})
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* "إجمالي رهاني : X" + Last 10 Rounds Pill Track (clickable for modal) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-3 text-xs font-bold text-amber-100 tabular-nums">
            <span>
              إجمالي رهاني :{' '}
              <span className="font-mono-num text-amber-300">
                {totalCurrentBet.toLocaleString('en-US')}
              </span>
            </span>
            <span className="text-amber-300/70">·</span>
            <span className="text-amber-200/90">
              الرهانات المختارة: {activeCommanderCount}/{maxSlots}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveModal('last10')}
            className="mx-auto flex w-full max-w-md items-center justify-between gap-2 rounded-full border border-amber-400/35 bg-[#2A1008]/90 px-3 py-1.5 shadow-inner hover:border-amber-300/60 transition-colors"
            title="عرض آخر 10 جولات"
          >
            {streakInfo ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <CommanderAvatar id={streakInfo.commanderId} size={20} />
                <span className="text-[11px] font-bold text-amber-200">
                  {COMMANDERS[streakInfo.commanderId].nameAr} {streakInfo.count}x
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-amber-200/70">آخر 10 جولات</span>
            )}

            <div className="flex items-center gap-1 overflow-hidden" dir="ltr">
              {gameState.recentRounds.slice(0, 10).map((r, idx) => (
                <div key={r.roundNumber} className="relative shrink-0">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      idx === 0 ? 'border-amber-300 ring-1 ring-amber-300' : 'border-white/50'
                    }`}
                    style={{ backgroundColor: COMMANDERS[r.winnerId].dotColor }}
                  >
                    <CommanderAvatar id={r.winnerId} size={18} className="border-0" />
                  </span>
                </div>
              ))}
            </div>
          </button>
        </div>

        {/* Result Notification Bar with Champions Button */}
        {phase === 'RESULT' && currentRound && (
          <div className="flex items-center justify-between rounded-xl border border-amber-300/70 bg-[#2E1109]/95 px-3.5 py-2 shadow-lg">
            <div className="text-xs font-bold text-amber-100">
              {currentRound.totalBet === 0
                ? `فاز ${COMMANDERS[currentRound.winnerId].nameAr}`
                : currentRound.totalPayout > 0
                  ? `ربحت +${currentRound.totalPayout.toLocaleString('en-US')} عملة!`
                  : `خسارة الجولة (${COMMANDERS[currentRound.winnerId].nameAr} فاز)`}
            </div>
            <button
              type="button"
              onClick={() => setActiveModal('champions')}
              className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
            >
              أبطال الجولة
            </button>
          </div>
        )}
      </div>

      {/* Bottom Betting Deck — Exact match to video poker chips, circular Undo/2X/Clear, and Wallet bar */}
      <div className="border-t border-amber-400/25 bg-[#2A0E07]/95 px-3.5 py-3">
        <div className="mx-auto max-w-xl space-y-2.5">
          {/* Chips + Circular Undo / 2X / Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {CHIP_VALUES.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setSelectedChip(chip.value)}
                  className="focus:outline-none"
                  aria-label={`رقاقة ${chip.label}`}
                >
                  <PokerChipSvg
                    value={chip.value}
                    label={chip.label}
                    selected={selectedChip === chip.value}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={phase !== 'BETTING' || betHistoryStack.length === 0}
                className="flex h-10 w-10 flex-col items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] text-[10px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
                title="تراجع"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={handleDouble}
                disabled={phase !== 'BETTING' || totalCurrentBet === 0}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] font-mono-num text-xs font-extrabold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
                title="مضاعفة 2X"
              >
                2X
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={phase !== 'BETTING' || totalCurrentBet === 0}
                className="flex h-10 w-10 flex-col items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] text-[10px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
                title="مسح"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>مسح</span>
              </button>
            </div>
          </div>

          {/* Wallet + Rebet / Auto */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              {onRequestTopUp && (
                <button
                  type="button"
                  onClick={onRequestTopUp}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow hover:bg-emerald-400"
                  title="شحن الرصيد عبر السيلر"
                >
                  <Plus className="h-4 w-4 stroke-[3]" />
                </button>
              )}
              <div className="flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-black/45 px-3 py-1">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-amber-500 font-mono-num text-[11px] font-black text-amber-950 shadow">
                  $
                </span>
                <span className="font-mono-num text-sm font-extrabold text-amber-100">
                  {displayedBalance.toLocaleString('en-US')}
                </span>
              </div>
              <span className="text-xs font-semibold text-amber-200/80">
                {gameState.player.username}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRebet}
                disabled={phase !== 'BETTING'}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-[#3B170D] px-3 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة الرهان</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoRebet((v) => !v)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  autoRebet
                    ? 'border-emerald-400 bg-emerald-600 text-white'
                    : 'border-amber-400/40 bg-[#3B170D] text-amber-200 hover:bg-[#4F2013]'
                }`}
              >
                تلقائي {autoRebet ? '✓' : ''}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Exact Video Modals */}
      <GameModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        gameState={gameState}
        latestRound={currentRound}
      />
    </div>
  );
}
