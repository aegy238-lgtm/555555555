import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { BettingGameConfig } from '../../../types';
import {
  CommanderId,
  COMMANDERS,
  COMMANDER_ORDER,
  DynastyResolvedConfig,
  DynastyRoundChampion,
  DynastyRoundRecord,
  GamePhase,
} from './dynastyTypes';
import { generateRandomSeedHex, generateRoundOutcome, sha256Hex } from './dynastyEngine';
import { dynastySoundEngine } from './dynastySound';
import { CommanderAvatar, CommanderShieldArtwork, PlayingCardView, PokerChipSvg } from './CommanderArtwork';
import { ActiveGameModal, DynastyGameModals } from './DynastyGameModals';

interface Props {
  gameConfig: BettingGameConfig;
  onExit: () => void;
  onOpenWallet: () => void;
  onWinAnnouncement?: (amountWon: number, gameName: string) => void;
}

const CHIP_VALUES = [
  { value: 100, label: '100' },
  { value: 1000, label: '1K' },
  { value: 5000, label: '5K' },
  { value: 10000, label: '10K' },
] as const;

const DEFAULT_CHAMPION_NAMES = ['أبو سيف', 'القيصر', 'نجم الخليج', 'ليث العرب', 'ملك الورق'];

export const DynastyClashGame: React.FC<Props> = ({
  gameConfig,
  onExit,
  onOpenWallet,
  onWinAnnouncement,
}) => {
  const { currentUser, users, applyGameRoundResult } = useApp();

  const resolvedConfig = useMemo<DynastyResolvedConfig>(() => {
    const dc: Partial<NonNullable<typeof gameConfig.dynastyConfig>> = gameConfig.dynastyConfig || {};
    const globalWinRate = Math.min(100, Math.max(0, Number(gameConfig.winRatePercent ?? 35)));
    const rawRates = dc.commanderRates || {
      cao_cao: Math.round((globalWinRate / 3) * 10) / 10,
      liu_bei: Math.round((globalWinRate / 3) * 10) / 10,
      sun_quan: Math.max(0, Math.round((globalWinRate - Math.round((globalWinRate / 3) * 10) / 5) * 10) / 10),
    };
    return {
      globalWinRate,
      commanderRates: rawRates,
      distributionMode: dc.distributionMode === 'split_three' ? 'split_three' : 'direct_global',
      maxBetSlots: dc.maxBetSlots === 1 ? 1 : 2,
      multiplier: Number(dc.multiplier) > 1 ? Number(dc.multiplier) : 2.9,
      roundDurationSec: Math.min(45, Math.max(10, Number(dc.roundDurationSec) || 20)),
      minBet: Math.max(10, Number(dc.minBet) || 100),
      maxBet: Math.max(1000, Number(dc.maxBet) || 500000),
    };
  }, [gameConfig]);

  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [secondsLeft, setSecondsLeft] = useState<number>(resolvedConfig.roundDurationSec);
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [bets, setBets] = useState<Partial<Record<CommanderId, number>>>({});
  const [betHistoryStack, setBetHistoryStack] = useState<Array<{ commander: CommanderId; amount: number }>>([]);
  const [lastBets, setLastBets] = useState<Partial<Record<CommanderId, number>>>({});
  const [autoRebet, setAutoRebet] = useState(false);
  const [muted, setMuted] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);
  const [currentRound, setCurrentRound] = useState<DynastyRoundRecord | null>(null);
  const [recentRounds, setRecentRounds] = useState<DynastyRoundRecord[]>([]);
  const [roundNumber, setRoundNumber] = useState(1);
  const [nextSeed, setNextSeed] = useState(() => generateRandomSeedHex(24));
  const [nextCommitmentHash, setNextCommitmentHash] = useState('sha256-initializing...');
  const [showStartSplash, setShowStartSplash] = useState(true);
  const [activeModal, setActiveModal] = useState<ActiveGameModal>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [playerStats, setPlayerStats] = useState<
    Record<string, { playerId: string; username: string; totalWon: number; roundsPlayed: number }>
  >({});

  const phaseRef = useRef<GamePhase>('BETTING');
  const resolvingRef = useRef(false);
  const betsRef = useRef<Partial<Record<CommanderId, number>>>({});
  const currentCoinsRef = useRef<number>(currentUser.coins);
  const roundTimersRef = useRef<number[]>([]);

  phaseRef.current = phase;
  betsRef.current = bets;
  currentCoinsRef.current = currentUser.coins;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    let active = true;
    void sha256Hex(nextSeed).then((h) => {
      if (active) setNextCommitmentHash(h);
    });
    return () => {
      active = false;
    };
  }, [nextSeed]);

  useEffect(() => {
    const t = window.setTimeout(() => setShowStartSplash(false), 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    return () => {
      roundTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const totalCurrentBet = useMemo(
    () => COMMANDER_ORDER.reduce((sum, id) => sum + (bets[id] ?? 0), 0),
    [bets]
  );

  const activeCommanderCount = useMemo(
    () => COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) > 0).length,
    [bets]
  );

  const resolveRound = useCallback(async () => {
    if (resolvingRef.current || phaseRef.current !== 'BETTING') return;
    resolvingRef.current = true;
    roundTimersRef.current.forEach((id) => window.clearTimeout(id));
    roundTimersRef.current = [];

    let activeBetsSnapshot = { ...betsRef.current };
    let totalBet = COMMANDER_ORDER.reduce((s, id) => s + (activeBetsSnapshot[id] ?? 0), 0);

    if (totalBet > currentCoinsRef.current) {
      showToast('رصيدك غير كافٍ — تم إلغاء الرهان لهذه الجولة');
      activeBetsSnapshot = {};
      totalBet = 0;
      setBets({});
      setBetHistoryStack([]);
    }

    if (totalBet > 0) {
      setLastBets(activeBetsSnapshot);
    }

    setPhase('DEALING');
    setRevealedCount(0);

    const outcome = await generateRoundOutcome(roundNumber, resolvedConfig, activeBetsSnapshot, nextSeed);
    const winningBet = activeBetsSnapshot[outcome.winnerId] ?? 0;
    const totalPayout = Math.round(winningBet * resolvedConfig.multiplier);
    const playerWon = totalPayout > 0;

    // Generate authentic champions row including real room user if they won
    const champions: DynastyRoundChampion[] = [];
    if (playerWon) {
      champions.push({
        playerId: currentUser.id,
        username: currentUser.displayName,
        bet: winningBet,
        payout: totalPayout,
      });
    }
    const candidateBotPool = users
      .filter((u) => u.id !== currentUser.id)
      .slice(0, 4)
      .map((u) => u.displayName);
    const botNames = candidateBotPool.length > 0 ? candidateBotPool : DEFAULT_CHAMPION_NAMES;
    for (let i = 0; i < 3; i++) {
      const sampleBet = [1000, 5000, 10000][i % 3];
      champions.push({
        playerId: `champ_${roundNumber}_${i}`,
        username: botNames[i % botNames.length],
        bet: sampleBet,
        payout: Math.round(sampleBet * resolvedConfig.multiplier),
      });
    }
    champions.sort((a, b) => b.payout - a.payout);

    const record: DynastyRoundRecord = {
      roundNumber,
      timestamp: new Date().toISOString(),
      winnerId: outcome.winnerId,
      hands: outcome.hands,
      playerId: currentUser.id,
      playerName: currentUser.displayName,
      bets: activeBetsSnapshot,
      totalBet,
      totalPayout,
      winRateUsed: outcome.effectiveWinChance,
      playerWon,
      sha256Hash: outcome.sha256Hash,
      serverSeed: outcome.serverSeed,
      champions: champions.slice(0, 5),
    };

    const t1 = window.setTimeout(() => {
      setCurrentRound(record);
      setPhase('REVEAL');
      setRevealedCount(1);
      dynastySoundEngine.playCardFlip();
    }, 650);

    const t2 = window.setTimeout(() => {
      setRevealedCount(2);
      dynastySoundEngine.playCardFlip();
    }, 1200);

    const t3 = window.setTimeout(() => {
      setRevealedCount(3);
      dynastySoundEngine.playCardFlip();
    }, 1750);

    const t4 = window.setTimeout(() => {
      setPhase('RESULT');
      setRecentRounds((prev) => [record, ...prev].slice(0, 30));

      if (totalBet > 0) {
        applyGameRoundResult({
          betCoins: totalBet,
          winCoins: totalPayout,
          gameName: gameConfig.nameAr || 'صراع الممالك',
        });
        setPlayerStats((prev) => {
          const cur = prev[currentUser.id] || {
            playerId: currentUser.id,
            username: currentUser.displayName,
            totalWon: 0,
            roundsPlayed: 0,
          };
          return {
            ...prev,
            [currentUser.id]: {
              ...cur,
              totalWon: cur.totalWon + totalPayout,
              roundsPlayed: cur.roundsPlayed + 1,
            },
          };
        });
        if (totalPayout > 0) {
          dynastySoundEngine.playWin();
          if (totalPayout >= 10000 && onWinAnnouncement) {
            onWinAnnouncement(totalPayout, gameConfig.nameAr || 'صراع الممالك');
          }
        } else {
          dynastySoundEngine.playLoss();
        }
      }
    }, 2350);

    const t5 = window.setTimeout(() => {
      setPhase('BETTING');
      setRevealedCount(0);
      setCurrentRound(null);
      setRoundNumber((n) => n + 1);
      setNextSeed(generateRandomSeedHex(24));
      setSecondsLeft(resolvedConfig.roundDurationSec);
      setBetHistoryStack([]);

      if (autoRebet) {
        const rebetTotal = COMMANDER_ORDER.reduce((s, id) => s + (activeBetsSnapshot[id] ?? 0), 0);
        if (rebetTotal > 0 && rebetTotal <= currentCoinsRef.current) {
          setBets(activeBetsSnapshot);
        } else {
          setBets({});
        }
      } else {
        setBets({});
      }

      setShowStartSplash(true);
      const splashTimer = window.setTimeout(() => setShowStartSplash(false), 1100);
      roundTimersRef.current.push(splashTimer);
      resolvingRef.current = false;
    }, 5200);

    roundTimersRef.current = [t1, t2, t3, t4, t5];
  }, [
    roundNumber,
    resolvedConfig,
    nextSeed,
    currentUser.id,
    currentUser.displayName,
    users,
    applyGameRoundResult,
    gameConfig.nameAr,
    autoRebet,
    onWinAnnouncement,
    showToast,
  ]);

  const resolveRoundRef = useRef(resolveRound);
  resolveRoundRef.current = resolveRound;

  // Stable 1-second countdown during BETTING phase (never canceled by parent re-renders)
  useEffect(() => {
    if (phase !== 'BETTING') return;
    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          void resolveRoundRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [phase]);

  const handlePlaceBet = (commanderId: CommanderId) => {
    if (phase !== 'BETTING') return;

    const currentOnThis = bets[commanderId] ?? 0;
    if (currentOnThis === 0 && activeCommanderCount >= resolvedConfig.maxBetSlots) {
      dynastySoundEngine.playLocked();
      showToast(`يمكنك الرهان على ${resolvedConfig.maxBetSlots} قائد كحد أقصى في الجولة`);
      return;
    }

    if (totalCurrentBet + selectedChip > currentUser.coins) {
      dynastySoundEngine.playLocked();
      showToast('الرصيد غير كافٍ — اضغط + لشحن الكونز');
      return;
    }

    const nextAmount = currentOnThis + selectedChip;
    if (nextAmount > resolvedConfig.maxBet) {
      dynastySoundEngine.playLocked();
      showToast(`الحد الأقصى للرهان هو ${resolvedConfig.maxBet.toLocaleString('en-US')}`);
      return;
    }

    dynastySoundEngine.playChip();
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
    if (phase !== 'BETTING' || totalCurrentBet === 0) return;
    if (totalCurrentBet * 2 > currentUser.coins) {
      showToast('الرصيد غير كافٍ لمضاعفة الرهان');
      return;
    }
    const doubled: Partial<Record<CommanderId, number>> = {};
    for (const id of COMMANDER_ORDER) {
      if ((bets[id] ?? 0) > 0) {
        doubled[id] = Math.min(resolvedConfig.maxBet, (bets[id] ?? 0) * 2);
      }
    }
    dynastySoundEngine.playChip();
    setBets(doubled);
  };

  const handleRebet = () => {
    if (phase !== 'BETTING') return;
    const prevTotal = COMMANDER_ORDER.reduce((s, id) => s + (lastBets[id] ?? 0), 0);
    if (prevTotal <= 0) {
      showToast('لا يوجد رهان سابق لإعادته');
      return;
    }
    if (prevTotal > currentUser.coins) {
      showToast('الرصيد غير كافٍ لإعادة الرهان السابق');
      return;
    }
    dynastySoundEngine.playChip();
    setBets({ ...lastBets });
  };

  const toggleMute = () => {
    dynastySoundEngine.muted = !muted;
    setMuted(!muted);
  };

  const streakInfo = useMemo(() => {
    if (recentRounds.length === 0) return null;
    const firstWinner = recentRounds[0].winnerId;
    let count = 0;
    for (const r of recentRounds) {
      if (r.winnerId === firstWinner) count++;
      else break;
    }
    return { commanderId: firstWinner, count };
  }, [recentRounds]);

  const last10Percentages = useMemo<Record<CommanderId, number>>(() => {
    const slice = recentRounds.slice(0, 10);
    if (slice.length === 0) return { cao_cao: 34, liu_bei: 33, sun_quan: 33 };
    const counts: Record<CommanderId, number> = { cao_cao: 0, liu_bei: 0, sun_quan: 0 };
    slice.forEach((r) => {
      counts[r.winnerId] = (counts[r.winnerId] ?? 0) + 1;
    });
    return {
      cao_cao: Math.round((counts.cao_cao / slice.length) * 100),
      liu_bei: Math.round((counts.liu_bei / slice.length) * 100),
      sun_quan: Math.round((counts.sun_quan / slice.length) * 100),
    };
  }, [recentRounds]);

  const leaderboard = useMemo(
    () => Object.values(playerStats).sort((a, b) => b.totalWon - a.totalWon),
    [playerStats]
  );

  const displayedBalance = Math.max(
    0,
    currentUser.coins - (phase === 'BETTING' ? totalCurrentBet : 0)
  );

  return (
    <div
      dir="rtl"
      className="relative flex flex-col justify-between h-full min-h-[600px] w-full overflow-y-auto bg-[radial-gradient(circle_at_50%_42%,_#F06E28_0%,_#A63718_42%,_#47150C_78%,_#240905_100%)] text-amber-50 select-none"
    >
      {/* Top HUD Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-2.5 pb-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExit}
            className="flex h-8 px-2.5 items-center justify-center gap-1 rounded-full border border-amber-300/45 bg-black/45 text-xs font-bold text-amber-100 hover:bg-black/65"
            title="خروج لمركز الألعاب"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>خروج</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('leaderboard')}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-300 shadow-inner hover:bg-[#43190F]"
            title="لوحة المتصدرين"
          >
            <Trophy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('history')}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F]"
            title="سجل المعارك"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rules')}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F]"
            title="طريقة اللعب"
          >
            <ScrollText className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('fairness')}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-emerald-300 shadow-inner hover:bg-[#43190F]"
            title="العدالة SHA-256"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Center Timer Ring */}
        <div className="flex items-center gap-1.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] border-amber-300 bg-gradient-to-b from-[#1D5432] to-[#0F2F1B] shadow-[0_0_16px_rgba(251,191,36,0.45)]">
            <span className="font-mono-num text-xs font-extrabold text-amber-50">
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
              className="rounded-full border border-amber-200/80 bg-gradient-to-b from-amber-300 to-amber-500 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-md hover:brightness-105 whitespace-nowrap"
            >
              كشف الآن
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-[#2C1009]/80 text-amber-200 shadow-inner hover:bg-[#43190F]"
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      {toast && (
        <div className="mx-auto max-w-md px-4 pt-1">
          <div className="rounded-full border border-amber-300/60 bg-black/80 px-4 py-1 text-center text-xs font-bold text-amber-100 shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Center Arena */}
      <div className="relative mx-auto w-full max-w-xl px-3 py-1.5 space-y-2">
        {/* 9 Cards Row */}
        <div className="grid grid-cols-3 gap-2 pt-0.5" dir="ltr">
          {COMMANDER_ORDER.map((cid, idx) => {
            const isRevealed = Boolean(currentRound && revealedCount > idx);
            const hand = currentRound?.hands[cid];
            const isWinner = phase === 'RESULT' && currentRound?.winnerId === cid;
            return (
              <div key={cid} className="flex flex-col items-center">
                <div className="h-4 flex items-center justify-center mb-0.5">
                  {isWinner && (
                    <span className="inline-flex items-center justify-center text-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)] text-base leading-none">
                      ♛
                    </span>
                  )}
                </div>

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

                <div className="mt-1 h-4 flex items-center justify-center">
                  {isRevealed && hand && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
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

        <div className="text-center text-xs font-bold text-amber-100 tabular-nums">
          إجمالي الرهان :{' '}
          <span className="font-mono-num text-amber-300">
            {totalCurrentBet.toLocaleString('en-US')}
          </span>
        </div>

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
                <div className="text-sm font-extrabold text-white drop-shadow">
                  {COMMANDERS[currentRound.winnerId].nameAr} ينتصر!
                </div>
                <div className="text-[11px] font-bold text-amber-100">
                  {currentRound.hands[currentRound.winnerId].categoryAr} · x{resolvedConfig.multiplier}
                </div>
              </div>
            </div>
          )}

          {showStartSplash && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/25 rounded-2xl">
              <span className="font-mono-num text-4xl font-black tracking-wider text-amber-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                START
              </span>
            </div>
          )}

          {/* 3 Pentagon Commander Shields */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3" dir="ltr">
            {COMMANDER_ORDER.map((cid) => {
              const meta = COMMANDERS[cid];
              const myBet = bets[cid] ?? 0;
              const isLockedByTwoBetRule =
                phase === 'BETTING' && myBet === 0 && activeCommanderCount >= resolvedConfig.maxBetSlots;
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
                  className={`group relative h-[168px] sm:h-[188px] w-full p-[2.5px] transition-all duration-200 ${
                    isWinner
                      ? 'scale-[1.04] bg-gradient-to-b from-yellow-200 via-amber-400 to-emerald-400 drop-shadow-[0_0_22px_rgba(251,191,36,0.95)]'
                      : myBet > 0
                        ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-amber-300'
                        : isLockedByTwoBetRule
                          ? 'bg-white/20 opacity-60 cursor-not-allowed'
                          : 'bg-gradient-to-b from-amber-200/75 via-amber-500/60 to-amber-200/75 hover:from-amber-200 hover:to-amber-300'
                  }`}
                >
                  <div
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 100% 85%, 50% 100%, 0 85%)',
                      background: `linear-gradient(180deg, ${meta.bgFrom} 0%, ${meta.bgTo} 100%)`,
                    }}
                    className="relative flex h-full w-full flex-col justify-between overflow-hidden"
                  >
                    <div className="absolute inset-0">
                      <CommanderShieldArtwork id={cid} />
                      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />
                    </div>

                    <div className="relative z-10 flex flex-col items-center pt-1.5 px-1.5">
                      <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow">
                        {meta.nameAr}
                      </span>
                      <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-amber-300">
                        x{resolvedConfig.multiplier}
                      </span>
                    </div>

                    <div className="relative z-10 mx-auto mb-5 w-[84%] space-y-1">
                      <div className="rounded bg-black/65 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-100 text-center">
                        {myBet.toLocaleString('en-US')}
                      </div>
                      <div
                        className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-center ${
                          myBet > 0
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-black/65 text-amber-300/90'
                        }`}
                      >
                        {myBet > 0 ? `رهانك ${myBet.toLocaleString('en-US')}` : '0'}
                      </div>
                    </div>

                    {isLockedByTwoBetRule && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-black/65 p-2 backdrop-blur-[1px]">
                        <Lock className="h-5 w-5 text-amber-300" />
                        <span className="text-[11px] font-extrabold text-amber-100">
                          مغلق (حد {resolvedConfig.maxBetSlots})
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Last 10 rounds strip */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-3 text-xs font-bold text-amber-100/90 tabular-nums">
            <span>
              إجمالي رهاني :{' '}
              <span className="font-mono-num text-amber-300">
                {totalCurrentBet.toLocaleString('en-US')}
              </span>
            </span>
            <span className="text-amber-300/70">·</span>
            <span className="text-amber-200/90">
              الرهانات: {activeCommanderCount}/{resolvedConfig.maxBetSlots}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveModal('last10')}
            className="mx-auto flex w-full max-w-md items-center justify-between gap-2 rounded-full border border-amber-400/35 bg-[#2A1008]/90 px-3 py-1.5 shadow-inner hover:border-amber-300/60"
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
              {recentRounds.slice(0, 10).map((r, idx) => (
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

      {/* Bottom Betting Deck */}
      <div className="border-t border-amber-400/25 bg-[#2A0E07]/95 px-3 py-2.5">
        <div className="mx-auto max-w-xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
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
                className="flex h-9 w-9 flex-col items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] text-[9px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
              >
                <Undo2 className="h-3 w-3" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={handleDouble}
                disabled={phase !== 'BETTING' || totalCurrentBet === 0}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] font-mono-num text-[11px] font-extrabold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
              >
                2X
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={phase !== 'BETTING' || totalCurrentBet === 0}
                className="flex h-9 w-9 flex-col items-center justify-center rounded-full border border-amber-400/45 bg-[#3B170D] text-[9px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
                <span>مسح</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenWallet}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow hover:bg-emerald-400"
                title="شحن الكونز"
              >
                <Plus className="h-4 w-4 stroke-[3]" />
              </button>
              <div className="flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-black/45 px-3 py-1">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-amber-500 font-mono-num text-[10px] font-black text-amber-950 shadow">
                  🪙
                </span>
                <span className="font-mono-num text-xs font-extrabold text-amber-100">
                  {displayedBalance.toLocaleString('en-US')}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-amber-200/80 max-w-[100px] truncate">
                {currentUser.displayName}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRebet}
                disabled={phase !== 'BETTING'}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-[#3B170D] px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-[#4F2013] disabled:opacity-40 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>إعادة</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoRebet((v) => !v)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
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

      <DynastyGameModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        config={resolvedConfig}
        playerName={currentUser.displayName}
        recentRounds={recentRounds}
        last10Percentages={last10Percentages}
        leaderboard={leaderboard}
        nextRoundNumber={roundNumber}
        nextRoundCommitmentHash={nextCommitmentHash}
        latestRound={currentRound}
      />
    </div>
  );
};
