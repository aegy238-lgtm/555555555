import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Power, Volume2, VolumeX, ChevronRight, ArrowLeft } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { BettingGameConfig } from '../../../types';
import {
  BetEntry,
  BonusType,
  CHIPS,
  FRUITS,
  FRUIT_MAP,
  FruitId,
  GamePhase,
  INITIAL_HISTORY_STRIP,
  INITIAL_RECORDS,
  RoundRankPlayer,
  RoundRecord,
} from './types/game';
import { arcadeSound } from './utils/sound';
import { JackpotHeader } from './components/JackpotHeader';
import { SevenSegmentDisplay } from './components/SevenSegmentDisplay';
import { FruitTile } from './components/FruitTile';
import { RoundResultModal } from './components/RoundResultModal';
import { HistoryModal } from './components/HistoryModal';
import { RulesModal } from './components/RulesModal';

const BOT_NAMES = [
  'الأسطورة',
  'ملك الحظ',
  'أبو فهد',
  'نور القمر',
  'الذئب الذهبي',
  'سارة VIP',
  'فارس الليل',
  'سلطان',
  'ليلى',
  'الزعيم',
];

const GRID_SLOTS: Array<FruitId | 'CENTER'> = [
  'lemon',
  'raspberry',
  'kiwi',
  'cherry',
  'CENTER',
  'plum',
  'watermelon',
  'banana',
  'strawberry',
];

const SIDE_BULB_COUNT = 12;

function pickWeightedFromList(candidates: FruitId[]): FruitId {
  const pool = candidates.length > 0 ? candidates : FRUITS.map((f) => f.id);
  const totalWeight = pool.reduce((sum, id) => sum + FRUIT_MAP[id].weight, 0);
  let r = Math.random() * totalWeight;
  for (const id of pool) {
    r -= FRUIT_MAP[id].weight;
    if (r <= 0) return id;
  }
  return pool[0];
}

function pickFruitByWinRate(
  currentBets: Partial<Record<FruitId, number>>,
  winRate: number
): FruitId {
  const betFruits = FRUITS.map((f) => f.id).filter((id) => (currentBets[id] ?? 0) > 0);
  const unbetFruits = FRUITS.map((f) => f.id).filter((id) => (currentBets[id] ?? 0) === 0);

  if (betFruits.length === 0) {
    return pickWeightedFromList(FRUITS.map((f) => f.id));
  }
  if (winRate <= 0 && unbetFruits.length > 0) {
    return pickWeightedFromList(unbetFruits);
  }
  if (winRate >= 100) {
    return pickWeightedFromList(betFruits);
  }
  const playerWinsRoll = Math.random() * 100 < winRate;
  if (playerWinsRoll) {
    return pickWeightedFromList(betFruits);
  }
  return unbetFruits.length > 0 ? pickWeightedFromList(unbetFruits) : pickWeightedFromList(betFruits);
}

function getJackpotPercent(totalBet: number): number {
  if (totalBet >= 1_000_000) return 1.0;
  if (totalBet >= 100_000) return 0.5;
  if (totalBet >= 10_000) return 0.25;
  if (totalBet >= 1_000) return 0.1;
  return 0;
}

function formatNowParts() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    dateStr: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    timeStr: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
  };
}

interface FruitJackpotGameProps {
  gameConfig: BettingGameConfig;
  onOpenWallet?: () => void;
  onExit?: () => void;
  onWinAnnouncement?: (
    gameName: string,
    gameIcon: string,
    winCoins: number,
    mult: number
  ) => void;
}

export const FruitJackpotGame: React.FC<FruitJackpotGameProps> = ({
  gameConfig,
  onOpenWallet,
  onExit,
  onWinAnnouncement,
}) => {
  const { currentUser, applyGameRoundResult, setActiveModal } = useApp();

  const resolvedConfig = useMemo(
    () => ({
      winRate: Math.max(0, Math.min(100, Math.round(gameConfig.winRatePercent ?? 35))),
      maxFruitSelections: Math.max(
        1,
        Math.min(8, Math.round(gameConfig.fruitJackpotConfig?.maxFruitSelections ?? 6))
      ),
      bonusChance: Math.max(
        0,
        Math.min(50, Math.round(gameConfig.fruitJackpotConfig?.bonusChance ?? 15))
      ),
      roundDuration: Math.max(
        8,
        Math.min(35, Math.round(gameConfig.fruitJackpotConfig?.roundDuration ?? 15))
      ),
      jackpotBasePool: Math.max(
        100_000,
        Math.round(gameConfig.fruitJackpotConfig?.jackpotBasePool ?? 2_893_571)
      ),
    }),
    [gameConfig.winRatePercent, gameConfig.fruitJackpotConfig]
  );

  const [todayWins, setTodayWins] = useState<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(937);
  const [jackpotPool, setJackpotPool] = useState<number>(resolvedConfig.jackpotBasePool);
  const [historyStrip, setHistoryStrip] = useState<FruitId[]>(INITIAL_HISTORY_STRIP);
  const [records, setRecords] = useState<RoundRecord[]>(INITIAL_RECORDS);

  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [countdown, setCountdown] = useState<number>(resolvedConfig.roundDuration);
  const [resultCountdown, setResultCountdown] = useState<number>(3);
  const [selectedChipIndex, setSelectedChipIndex] = useState<number>(1);
  const [bets, setBets] = useState<Partial<Record<FruitId, number>>>({});
  const [lastRoundBets, setLastRoundBets] = useState<Partial<Record<FruitId, number>>>({});
  const [autoBet, setAutoBet] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const [activeRingIndex, setActiveRingIndex] = useState<number>(0);
  const [winningFruit, setWinningFruit] = useState<FruitId | null>(null);
  const [bonusFruits, setBonusFruits] = useState<FruitId[]>([]);
  const [reelsSpinning, setReelsSpinning] = useState<boolean>(false);
  const [leverPulled, setLeverPulled] = useState<boolean>(false);
  const [bonusBadgeText, setBonusBadgeText] = useState<string | null>(null);
  const [pulseFruit, setPulseFruit] = useState<FruitId | null>(null);

  const [showResultModal, setShowResultModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastResultSummary, setLastResultSummary] = useState<{
    roundNumber: number;
    winningFruit: FruitId;
    bonusFruits: FruitId[];
    bonusLabel: string | null;
    roundWin: number;
    roundBet: number;
    rankings: RoundRankPlayer[];
  } | null>(null);

  const totalStakedNow = useMemo(
    () => Object.values(bets).reduce((s, v) => s + (v ?? 0), 0),
    [bets]
  );

  const displayedBalance = Math.max(
    0,
    currentUser.coins - (phase === 'RESULT' ? 0 : totalStakedNow)
  );

  const configRef = useRef(resolvedConfig);
  configRef.current = resolvedConfig;
  const betsRef = useRef(bets);
  betsRef.current = bets;
  const lastRoundBetsRef = useRef(lastRoundBets);
  lastRoundBetsRef.current = lastRoundBets;
  const autoBetRef = useRef(autoBet);
  autoBetRef.current = autoBet;
  const displayedBalanceRef = useRef(displayedBalance);
  displayedBalanceRef.current = displayedBalance;
  const currentCoinsRef = useRef(currentUser.coins);
  currentCoinsRef.current = currentUser.coins;
  const userDisplayNameRef = useRef(currentUser.displayName);
  userDisplayNameRef.current = currentUser.displayName;
  const roundNumberRef = useRef(roundNumber);
  roundNumberRef.current = roundNumber;
  const jackpotPoolRef = useRef(jackpotPool);
  jackpotPoolRef.current = jackpotPool;
  const activeRingRef = useRef(activeRingIndex);
  activeRingRef.current = activeRingIndex;
  const gameNameRef = useRef(gameConfig.nameAr || 'جاكبوت الفواكه');
  gameNameRef.current = gameConfig.nameAr || 'جاكبوت الفواكه';
  const applyGameRoundResultRef = useRef(applyGameRoundResult);
  applyGameRoundResultRef.current = applyGameRoundResult;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;

  const timersRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setJackpotPool(resolvedConfig.jackpotBasePool);
  }, [resolvedConfig.jackpotBasePool]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduledTimeouts = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimeouts();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearScheduledTimeouts]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!isPaused) {
        setJackpotPool((jp) => jp + Math.floor(Math.random() * 48) + 12);
      }
    }, 1800);
    return () => window.clearInterval(id);
  }, [isPaused]);

  const openRealWallet = useCallback(() => {
    arcadeSound.playButtonClick();
    if (onOpenWallet) {
      onOpenWallet();
    } else {
      setActiveModal('wallet');
    }
  }, [onOpenWallet, setActiveModal]);

  const startNextRound = useCallback(() => {
    clearScheduledTimeouts();
    setShowResultModal(false);
    setWinningFruit(null);
    setBonusFruits([]);
    setBonusBadgeText(null);
    setLeverPulled(false);
    setReelsSpinning(false);
    setRoundNumber((r) => r + 1);
    setCountdown(configRef.current.roundDuration);
    setPhase('BETTING');

    if (autoBetRef.current) {
      const prev = lastRoundBetsRef.current;
      const entries = Object.entries(prev).filter(([, amt]) => (amt ?? 0) > 0) as Array<
        [FruitId, number]
      >;
      const maxAllowed = configRef.current.maxFruitSelections;
      const trimmedEntries = entries.slice(0, maxAllowed);
      const needed = trimmedEntries.reduce((s, [, amt]) => s + amt, 0);
      if (needed > 0 && currentCoinsRef.current >= needed) {
        const nextBets: Partial<Record<FruitId, number>> = {};
        for (const [fId, amt] of trimmedEntries) {
          nextBets[fId] = amt;
        }
        setBets(nextBets);
        setJackpotPool((jp) => jp + Math.floor(needed * 0.02));
        arcadeSound.playBetCoin();
        return;
      } else if (needed > 0) {
        setAutoBet(false);
        showToast('الرصيد غير كافٍ للرهان التلقائي');
      }
    }
    setBets({});
  }, [clearScheduledTimeouts, showToast]);

  // Hardware / app back button
  useEffect(() => {
    const handleAppBack = (ev: Event) => {
      if (showRulesModal) {
        ev.preventDefault();
        setShowRulesModal(false);
        return;
      }
      if (showHistoryModal) {
        ev.preventDefault();
        setShowHistoryModal(false);
        return;
      }
      if (showResultModal) {
        ev.preventDefault();
        startNextRound();
        return;
      }
      if (onExit) {
        ev.preventDefault();
        onExit();
      }
    };
    window.addEventListener('auravoice:back', handleAppBack);
    return () => window.removeEventListener('auravoice:back', handleAppBack);
  }, [showRulesModal, showHistoryModal, showResultModal, startNextRound, onExit]);

  const finalizeRound = useCallback(
    (primaryWinner: FruitId) => {
      const currentBets = { ...betsRef.current };
      const betEntries: BetEntry[] = Object.entries(currentBets)
        .filter(([, amt]) => (amt ?? 0) > 0)
        .map(([fId, amt]) => ({ fruitId: fId as FruitId, amount: amt as number }));
      const totalBet = betEntries.reduce((s, b) => s + b.amount, 0);
      if (totalBet > 0) {
        setLastRoundBets(currentBets);
      }

      const cfg = configRef.current;
      const canTriggerBonus = cfg.winRate > 0 && cfg.bonusChance > 0;
      const bonusRoll = canTriggerBonus ? Math.random() * 100 : 100;
      let bonusType: BonusType = 'NONE';
      let extraFruits: FruitId[] = [];
      let globalMultiplier = 1;
      let bonusLabel: string | null = null;
      let jackpotAward = 0;

      if (bonusRoll < cfg.bonusChance) {
        const subRoll = Math.random();
        const otherFruits = FRUITS.map((f) => f.id).filter((id) => id !== primaryWinner);
        const shuffleOthers = [...otherFruits].sort(() => Math.random() - 0.5);
        if (subRoll < 0.35) {
          bonusType = 'EXTRA_1';
          extraFruits = [shuffleOthers[0]];
          bonusLabel = 'مكافأة +1 فاكهة!';
        } else if (subRoll < 0.6) {
          bonusType = 'EXTRA_2';
          extraFruits = [shuffleOthers[0], shuffleOthers[1]];
          bonusLabel = 'مكافأة +2 فاكهة!';
        } else if (subRoll < 0.8) {
          bonusType = 'MULT_2';
          globalMultiplier = 2;
          bonusLabel = 'مكافأة مضاعفة ×2!';
        } else if (subRoll < 0.94) {
          bonusType = 'MULT_3';
          globalMultiplier = 3;
          bonusLabel = 'مكافأة مضاعفة ×3!';
        } else {
          bonusType = 'JACKPOT';
          const pct = getJackpotPercent(totalBet);
          jackpotAward = pct > 0 ? Math.floor(jackpotPoolRef.current * pct) : 0;
          bonusLabel = 'جائزة JACKPOT كبرى!';
        }
      }

      const allWinningFruits = [primaryWinner, ...extraFruits];
      let fruitWin = 0;
      for (const wf of allWinningFruits) {
        const betOnThis = currentBets[wf] ?? 0;
        if (betOnThis > 0) {
          fruitWin += betOnThis * FRUIT_MAP[wf].multiplier * globalMultiplier;
        }
      }
      const totalWin = fruitWin + jackpotAward;

      setWinningFruit(primaryWinner);
      setBonusFruits(extraFruits);
      setReelsSpinning(false);
      setLeverPulled(false);
      setBonusBadgeText(bonusLabel);

      // Settle against real user wallet + Firestore
      if (totalBet > 0) {
        applyGameRoundResultRef.current({
          betCoins: totalBet,
          winCoins: totalWin,
          gameName: gameNameRef.current,
        });
      }

      if (totalWin > 0) {
        setTodayWins((tw) => tw + totalWin);
        if (jackpotAward > 0) {
          setJackpotPool((jp) => Math.max(1_000_000, jp - jackpotAward));
        }
        if (bonusType !== 'NONE' || totalWin >= 100_000) {
          arcadeSound.playJackpotFanfare();
        } else {
          arcadeSound.playLanded(true);
        }
        if (onWinAnnouncementRef.current && totalBet > 0) {
          const mult = Math.max(1, Math.round(totalWin / totalBet));
          onWinAnnouncementRef.current(gameNameRef.current, '🍒', totalWin, mult);
        }
      } else {
        arcadeSound.playLanded(false);
      }

      setHistoryStrip((prev) => [primaryWinner, ...prev.slice(0, 7)]);

      const { dateStr, timeStr } = formatNowParts();
      const roundNo = roundNumberRef.current;
      if (totalBet > 0) {
        const newRec: RoundRecord = {
          roundNumber: roundNo,
          dateStr,
          timeStr,
          bets: betEntries,
          winningFruit: primaryWinner,
          bonusFruits: extraFruits.length > 0 ? extraFruits : undefined,
          bonusLabel: bonusLabel ?? undefined,
          totalBet,
          totalWin,
        };
        setRecords((prev) => [newRec, ...prev].slice(0, 40));
      }

      const mult = FRUIT_MAP[primaryWinner].multiplier;
      const shuffledBots = [...BOT_NAMES].sort(() => Math.random() - 0.5).slice(0, 3);
      const candidates: Array<{ name: string; win: number; isMe?: boolean }> = shuffledBots.map(
        (name, i) => ({
          name,
          win: (i === 0 ? 50_000 : i === 1 ? 20_000 : 10_000) * mult,
        })
      );
      if (totalWin > 0) {
        candidates.push({ name: userDisplayNameRef.current || 'أنت', win: totalWin, isMe: true });
      }
      candidates.sort((a, b) => b.win - a.win);
      const rankings: RoundRankPlayer[] = candidates.slice(0, 3).map((c, idx) => ({
        rank: idx + 1,
        name: c.name,
        win: c.win,
        isMe: c.isMe,
      }));

      setLastResultSummary({
        roundNumber: roundNo,
        winningFruit: primaryWinner,
        bonusFruits: extraFruits,
        bonusLabel,
        roundWin: totalWin,
        roundBet: totalBet,
        rankings,
      });

      setPhase('RESULT');
      setResultCountdown(3);
      scheduleTimeout(() => {
        setShowResultModal(true);
      }, 650);
    },
    [scheduleTimeout]
  );

  const startSpinSequence = useCallback(() => {
    setPhase('SPINNING');
    setShowHistoryModal(false);
    setShowRulesModal(false);
    setLeverPulled(true);
    setReelsSpinning(true);

    const targetFruitId = pickFruitByWinRate(betsRef.current, configRef.current.winRate);
    const targetRingIdx = FRUIT_MAP[targetFruitId].ringIndex;
    const startRingIdx = activeRingRef.current;
    const delta = (targetRingIdx - startRingIdx + 8) % 8;
    const totalSteps = 24 + delta;

    let elapsed = 0;
    for (let step = 1; step <= totalSteps; step++) {
      let delay: number;
      const remaining = totalSteps - step;
      if (step <= 3) {
        delay = 115 - step * 18;
      } else if (remaining > 9) {
        delay = 58;
      } else {
        const decelTable = [440, 355, 285, 225, 175, 140, 115, 95, 80, 68];
        delay = decelTable[remaining] ?? 68;
      }
      elapsed += delay;
      const nextRingIdx = (startRingIdx + step) % 8;
      const isFinalStep = step === totalSteps;
      scheduleTimeout(() => {
        setActiveRingIndex(nextRingIdx);
        arcadeSound.playSpinStep(step);
        if (isFinalStep) {
          finalizeRound(targetFruitId);
        }
      }, elapsed);
    }
  }, [finalizeRound, scheduleTimeout]);

  useEffect(() => {
    if (phase !== 'BETTING' || isPaused) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          arcadeSound.playCountdownTick(true);
          window.setTimeout(() => startSpinSequence(), 120);
          return 0;
        }
        const next = prev - 1;
        if (next <= 3) {
          arcadeSound.playCountdownTick(false);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, isPaused, startSpinSequence]);

  useEffect(() => {
    if (phase !== 'RESULT' || !showResultModal || isPaused) return;
    const timer = window.setInterval(() => {
      setResultCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          window.setTimeout(() => startNextRound(), 80);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, showResultModal, isPaused, startNextRound]);

  const handleBetFruit = useCallback(
    (fruitId: FruitId) => {
      if (phase !== 'BETTING' || isPaused) return;
      const currentBets = betsRef.current;
      const alreadyBetOnThisFruit = (currentBets[fruitId] ?? 0) > 0;
      const distinctCount = Object.values(currentBets).filter((amt) => (amt ?? 0) > 0).length;
      const maxAllowed = configRef.current.maxFruitSelections;
      if (!alreadyBetOnThisFruit && distinctCount >= maxAllowed) {
        arcadeSound.playError();
        showToast(`لا يمكنك الرهان على أكثر من ${maxAllowed} اختيارات فقط في الجولة`);
        return;
      }
      const chip = CHIPS[selectedChipIndex];
      if (displayedBalanceRef.current < chip.value) {
        arcadeSound.playError();
        showToast('الرصيد غير كافٍ — اضغط "أنا" لشحن الرصيد');
        return;
      }
      setBets((prev) => ({
        ...prev,
        [fruitId]: (prev[fruitId] ?? 0) + chip.value,
      }));
      setJackpotPool((jp) => jp + Math.max(25, Math.floor(chip.value * 0.025)));
      setActiveRingIndex(FRUIT_MAP[fruitId].ringIndex);
      setPulseFruit(fruitId);
      window.setTimeout(() => setPulseFruit((curr) => (curr === fruitId ? null : curr)), 420);
      arcadeSound.playBetCoin();
    },
    [phase, isPaused, selectedChipIndex, showToast]
  );

  const handleSelectChip = useCallback((idx: number) => {
    setSelectedChipIndex(idx);
    arcadeSound.playButtonClick();
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      arcadeSound.setMuted(next);
      if (!next) arcadeSound.playButtonClick();
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    arcadeSound.playButtonClick();
    setIsPaused((prev) => {
      const next = !prev;
      showToast(next ? 'تم إيقاف اللعبة مؤقتاً' : 'تم استئناف اللعبة');
      return next;
    });
  }, [showToast]);

  const handleToggleAuto = useCallback(() => {
    arcadeSound.playButtonClick();
    setAutoBet((prev) => {
      const next = !prev;
      if (next) {
        const hasCurrentOrLast =
          Object.values(betsRef.current).some((v) => (v ?? 0) > 0) ||
          Object.values(lastRoundBetsRef.current).some((v) => (v ?? 0) > 0);
        showToast(
          hasCurrentOrLast
            ? 'تم تفعيل الرهان التلقائي للجولات القادمة'
            : 'ضع رهانك أولاً وسيتم تكراره تلقائياً'
        );
      } else {
        showToast('تم إيقاف الرهان التلقائي');
      }
      return next;
    });
  }, [showToast]);

  const isSpinning = phase === 'SPINNING';
  const selectedFruitCount = Object.values(bets).filter((amt) => (amt ?? 0) > 0).length;

  return (
    <div
      dir="ltr"
      className="fja-scope relative w-full max-w-[448px] mx-auto rounded-[24px] overflow-hidden shadow-[0_20px_55px_rgba(0,0,0,0.85)] border border-purple-400/35 select-none"
      style={{
        background: 'radial-gradient(circle at 50% 25%, #2a1252 0%, #120826 55%, #090414 100%)',
      }}
    >
      {/* Ambient backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25 bg-cover bg-center scale-105 blur-md"
        style={{ backgroundImage: 'url(/assets/games/fruit-jackpot/sprites/ambient_bg.jpg)' }}
        aria-hidden="true"
      />

      <main className="relative z-10 w-full flex flex-col justify-between px-1.5 sm:px-2 pt-2 pb-0">
        {/* ================= TOP BAR & JACKPOT CROWN ================= */}
        <header className="relative w-full pt-1">
          {/* Top-Left Controls: Back, Power, Sound, and Round Number */}
          <div className="absolute left-1 top-1 z-30 flex flex-col items-start gap-2">
            <div className="flex items-start gap-1.5">
              {onExit && (
                <button
                  type="button"
                  onClick={() => {
                    arcadeSound.playButtonClick();
                    onExit();
                  }}
                  className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                  style={{
                    background: 'linear-gradient(180deg, #1b2f4d 0%, #0d1b32 100%)',
                    border: '2px solid #5985b5',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.6), inset 0 1px 2px rgba(160,210,255,0.45)',
                  }}
                  aria-label="رجوع لمركز الألعاب"
                  title="رجوع لمركز الألعاب"
                >
                  <ArrowLeft className="w-[20px] h-[20px] text-[#87c3f0] stroke-[2.5]" />
                </button>
              )}
              <button
                type="button"
                onClick={handleTogglePause}
                className={`w-[38px] h-[38px] rounded-[11px] flex items-center justify-center cursor-pointer transition-transform active:scale-90 ${
                  isPaused ? 'ring-2 ring-amber-400' : ''
                }`}
                style={{
                  background: 'linear-gradient(180deg, #1b2f4d 0%, #0d1b32 100%)',
                  border: '2px solid #5985b5',
                  boxShadow: '0 3px 8px rgba(0,0,0,0.6), inset 0 1px 2px rgba(160,210,255,0.45)',
                }}
                aria-label={isPaused ? 'استئناف اللعبة' : 'إيقاف مؤقت'}
                title={isPaused ? 'استئناف اللعبة' : 'إيقاف مؤقت'}
              >
                <Power
                  className={`w-[20px] h-[20px] stroke-[2.5] ${
                    isPaused ? 'text-amber-300' : 'text-[#87c3f0]'
                  }`}
                />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleMute}
                className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                style={{
                  background: 'linear-gradient(180deg, #1b2f4d 0%, #0d1b32 100%)',
                  border: '2px solid #5985b5',
                  boxShadow: '0 3px 8px rgba(0,0,0,0.6), inset 0 1px 2px rgba(160,210,255,0.45)',
                }}
                aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
              >
                {isMuted ? (
                  <VolumeX className="w-[20px] h-[20px] text-[#87c3f0] stroke-[2.5]" />
                ) : (
                  <Volume2 className="w-[20px] h-[20px] text-[#87c3f0] stroke-[2.5]" />
                )}
              </button>
              <div className="text-[12px] font-bold text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap tabular-nums">
                {roundNumber} الجولة
              </div>
            </div>
          </div>

          {/* Top-Right Control: Rules Lightbulb */}
          <div className="absolute right-1 top-1 z-30">
            <button
              type="button"
              onClick={() => {
                arcadeSound.playButtonClick();
                setShowHistoryModal(false);
                setShowRulesModal((v) => !v);
              }}
              className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center cursor-pointer transition-transform active:scale-90"
              style={{
                background: 'linear-gradient(180deg, #1b2f4d 0%, #0d1b32 100%)',
                border: '2px solid #5985b5',
                boxShadow: '0 3px 8px rgba(0,0,0,0.6), inset 0 1px 2px rgba(160,210,255,0.45)',
              }}
              aria-label="قواعد اللعبة"
            >
              <Lightbulb className="w-[20px] h-[20px] text-[#98d3ff] stroke-[2.3] fill-[#98d3ff]/25" />
            </button>
          </div>

          <JackpotHeader
            jackpotPool={jackpotPool}
            reelsSpinning={reelsSpinning}
            leverPulled={leverPulled}
            bonusBadgeText={bonusBadgeText}
          />
        </header>

        {/* ================= MAIN PURPLE ARCADE CABINET ================= */}
        <section
          className="relative -mt-[42px] pt-[50px] pb-3 px-[14px] sm:px-[18px] rounded-t-[26px] z-10 flex-1 flex flex-col justify-between"
          style={{
            background:
              'linear-gradient(180deg, #7f68c4 0%, #6349ad 16%, #50369c 55%, #402685 100%)',
            boxShadow:
              '0 -4px 18px rgba(140, 100, 255, 0.35), inset 0 2px 3px rgba(235, 224, 255, 0.55), inset 3px 0 6px rgba(255,255,255,0.18), inset -3px 0 6px rgba(20,5,60,0.45)',
          }}
        >
          <div
            className="pointer-events-none absolute top-[18px] left-[22px] right-[22px] h-[22px] opacity-30"
            style={{
              backgroundImage: 'radial-gradient(circle, #2a145c 1.4px, transparent 1.6px)',
              backgroundSize: '8px 6px',
            }}
            aria-hidden="true"
          />

          {/* Left Neon Bulb Strip */}
          <div
            className="pointer-events-none absolute left-[2px] top-[56px] bottom-[88px] w-[10px] rounded-full flex flex-col items-center justify-between py-2.5"
            style={{
              background: 'linear-gradient(180deg, #5d2b8a 0%, #9b3cb8 50%, #5d2b8a 100%)',
              border: '1px solid rgba(255, 195, 255, 0.55)',
              boxShadow: '0 0 10px rgba(220, 80, 255, 0.65)',
            }}
            aria-hidden="true"
          >
            {Array.from({ length: SIDE_BULB_COUNT }).map((_, i) => (
              <span
                key={`l-${i}`}
                className={`w-[5px] h-[5px] rounded-full bg-[#fff5ff] ${
                  isSpinning
                    ? i % 2 === 0
                      ? 'animate-bulb-fast-a'
                      : 'animate-bulb-fast-b'
                    : i % 2 === 0
                    ? 'animate-bulb-a'
                    : 'animate-bulb-b'
                }`}
              />
            ))}
          </div>

          {/* Right Neon Bulb Strip */}
          <div
            className="pointer-events-none absolute right-[2px] top-[56px] bottom-[88px] w-[10px] rounded-full flex flex-col items-center justify-between py-2.5"
            style={{
              background: 'linear-gradient(180deg, #5d2b8a 0%, #9b3cb8 50%, #5d2b8a 100%)',
              border: '1px solid rgba(255, 195, 255, 0.55)',
              boxShadow: '0 0 10px rgba(220, 80, 255, 0.65)',
            }}
            aria-hidden="true"
          >
            {Array.from({ length: SIDE_BULB_COUNT }).map((_, i) => (
              <span
                key={`r-${i}`}
                className={`w-[5px] h-[5px] rounded-full bg-[#fff5ff] ${
                  isSpinning
                    ? i % 2 === 0
                      ? 'animate-bulb-fast-b'
                      : 'animate-bulb-fast-a'
                    : i % 2 === 0
                    ? 'animate-bulb-b'
                    : 'animate-bulb-a'
                }`}
              />
            ))}
          </div>

          {/* Inner Screen Container */}
          <div
            className="relative rounded-[20px] p-2 sm:p-2.5 overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #271554 0%, #1c0f40 100%)',
              border: '2px solid rgba(190, 175, 245, 0.45)',
              boxShadow: 'inset 0 4px 12px rgba(8, 2, 24, 0.85)',
            }}
          >
            {toastMessage && (
              <div
                dir="rtl"
                className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-full bg-black/85 border border-amber-300/65 text-amber-200 text-[11px] font-bold shadow-lg whitespace-nowrap"
              >
                {toastMessage}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {GRID_SLOTS.map((slot) => {
                  if (slot === 'CENTER') {
                    return (
                      <SevenSegmentDisplay
                        key="CENTER"
                        value={isSpinning ? null : countdown}
                        isSpinning={isSpinning}
                        isUrgent={phase === 'BETTING' && countdown <= 3}
                      />
                    );
                  }
                  const fruit = FRUIT_MAP[slot];
                  const isHighlighted = activeRingIndex === fruit.ringIndex;
                  const isWinner = winningFruit === fruit.id;
                  const isBonusWinner = bonusFruits.includes(fruit.id);
                  const fruitBet = bets[fruit.id] ?? 0;
                  const isLimitLocked =
                    phase === 'BETTING' &&
                    !isPaused &&
                    fruitBet === 0 &&
                    selectedFruitCount >= resolvedConfig.maxFruitSelections;
                  return (
                    <FruitTile
                      key={fruit.id}
                      fruit={fruit}
                      betAmount={fruitBet}
                      isHighlighted={isHighlighted}
                      isWinner={isWinner}
                      isBonusWinner={isBonusWinner}
                      canBet={phase === 'BETTING' && !isPaused}
                      isLimitLocked={isLimitLocked}
                      justBetPulse={pulseFruit === fruit.id}
                      onBet={handleBetFruit}
                    />
                  );
                })}
              </div>

              {/* Result History Strip */}
              <div
                className="w-full rounded-[11px] px-2.5 py-1.5 flex items-center justify-between gap-1.5"
                style={{
                  background: 'linear-gradient(180deg, #4b3194 0%, #3a227c 100%)',
                  boxShadow:
                    'inset 0 2px 5px rgba(15, 5, 42, 0.65), 0 1px 0 rgba(255,255,255,0.16)',
                }}
              >
                <span className="text-[13px] sm:text-[14px] font-bold text-white/95 shrink-0 pl-0.5 pr-1">
                  نتيجة
                </span>
                <div className="flex-1 grid grid-cols-8 items-center gap-0.5">
                  {historyStrip.map((fruitId, idx) => {
                    const f = FRUIT_MAP[fruitId];
                    return (
                      <div
                        key={`${fruitId}-${idx}`}
                        className="relative flex flex-col items-center justify-center py-0.5"
                      >
                        <img
                          src={f.sprite}
                          alt={f.nameAr}
                          className="w-[24px] h-[24px] sm:w-[27px] sm:h-[27px] object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
                          draggable={false}
                          referrerPolicy="no-referrer"
                        />
                        {idx === 0 && (
                          <span
                            className="mt-[-3px] px-1.5 py-[0.5px] rounded-full text-[8px] font-black uppercase tracking-wider text-white leading-tight shadow"
                            style={{
                              background: 'linear-gradient(180deg, #5da7ff 0%, #2f69db 100%)',
                              border: '0.5px solid rgba(255,255,255,0.75)',
                            }}
                          >
                            NEW
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {showResultModal && lastResultSummary && !showHistoryModal && !showRulesModal && (
                <RoundResultModal
                  roundNumber={lastResultSummary.roundNumber}
                  winningFruit={lastResultSummary.winningFruit}
                  bonusFruits={lastResultSummary.bonusFruits}
                  bonusLabel={lastResultSummary.bonusLabel}
                  roundWin={lastResultSummary.roundWin}
                  roundBet={lastResultSummary.roundBet}
                  countdown={resultCountdown}
                  rankings={lastResultSummary.rankings}
                  onClose={startNextRound}
                />
              )}

              {showHistoryModal && (
                <HistoryModal
                  records={records}
                  balance={displayedBalance}
                  onTopUp={() => openRealWallet()}
                  onClose={() => {
                    arcadeSound.playButtonClick();
                    setShowHistoryModal(false);
                  }}
                />
              )}

              {showRulesModal && (
                <RulesModal
                  onClose={() => {
                    arcadeSound.playButtonClick();
                    setShowRulesModal(false);
                  }}
                />
              )}
            </div>
          </div>

          {/* ================= 4 CHIP SELECTOR PILLS + 3D PUSH BUTTONS ================= */}
          <div className="mt-2.5 grid grid-cols-4 gap-2 px-0.5">
            {CHIPS.map((chip, idx) => {
              const isSelected = selectedChipIndex === idx;
              return (
                <div key={chip.id} className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectChip(idx)}
                    className="w-full h-[32px] sm:h-[34px] rounded-full flex items-center justify-center gap-1 px-1.5 cursor-pointer transition-transform active:scale-95"
                    style={
                      isSelected
                        ? {
                            background:
                              'linear-gradient(180deg, #ff7048 0%, #e63922 58%, #b91c14 100%)',
                            border: '1.5px solid #ffd5c2',
                            boxShadow:
                              '0 0 12px rgba(255, 82, 46, 0.8), inset 0 1px 2px rgba(255,255,255,0.55)',
                          }
                        : {
                            background:
                              'linear-gradient(180deg, #5c46b5 0%, #3d2a8c 65%, #2b1a70 100%)',
                            border: '1.5px solid rgba(196, 184, 248, 0.72)',
                            boxShadow:
                              '0 2px 6px rgba(15, 5, 42, 0.55), inset 0 1px 1px rgba(255,255,255,0.3)',
                          }
                    }
                    aria-pressed={isSelected}
                  >
                    <img
                      src={chip.sprite}
                      alt=""
                      className="w-[21px] h-[21px] sm:w-[23px] sm:h-[23px] object-contain shrink-0"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                    <span className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight leading-none whitespace-nowrap">
                      {chip.label}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectChip(idx)}
                    className="group relative w-[68%] h-[25px] flex items-end justify-center cursor-pointer"
                    aria-label={`زر رهان ${chip.label}`}
                  >
                    <span
                      className="absolute bottom-0 inset-x-0 h-[15px] rounded-[50%]"
                      style={{
                        background:
                          'linear-gradient(180deg, #e7e1f7 0%, #8f84b0 55%, #4d426c 100%)',
                        boxShadow: '0 3px 5px rgba(10, 3, 28, 0.7)',
                      }}
                    />
                    <span
                      className={`relative w-[84%] h-[19px] rounded-[50%] transition-transform duration-100 ${
                        isSelected
                          ? 'translate-y-[-3px] group-active:translate-y-[0px]'
                          : 'translate-y-[-5px] group-active:translate-y-[-1px]'
                      }`}
                      style={
                        isSelected
                          ? {
                              background:
                                'radial-gradient(ellipse at 50% 25%, #ffab8a 0%, #ff4726 48%, #ba1c0e 100%)',
                              boxShadow:
                                '0 4px 0 #8a1208, 0 0 14px rgba(255, 80, 42, 0.85), inset 0 2px 3px rgba(255,255,255,0.6)',
                            }
                          : {
                              background:
                                'radial-gradient(ellipse at 50% 25%, #a8e4ff 0%, #2f9bff 48%, #1055c9 100%)',
                              boxShadow:
                                '0 4px 0 #0a368a, 0 2px 8px rgba(35, 130, 255, 0.45), inset 0 2px 3px rgba(255,255,255,0.65)',
                            }
                      }
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================= BOTTOM CONSOLE DECK ================= */}
        <footer
          className="relative -mx-1.5 sm:-mx-2 px-3 pt-2.5 pb-3.5 z-20"
          style={{
            background:
              'linear-gradient(180deg, #8b76c8 0%, #5e47a8 12%, #a292d4 16%, #745eb8 45%, #8973c9 100%)',
            boxShadow: '0 -3px 12px rgba(14, 5, 38, 0.65), inset 0 2px 2px rgba(255,255,255,0.55)',
          }}
        >
          <div className="grid grid-cols-[1.22fr_1.15fr_0.95fr] gap-2 items-stretch">
            <button
              type="button"
              onClick={() => {
                arcadeSound.playButtonClick();
                setShowRulesModal(false);
                setShowHistoryModal((v) => !v);
              }}
              className="relative h-[52px] rounded-full px-3 flex items-center justify-between cursor-pointer transition-transform active:scale-95 hover:brightness-105"
              style={{
                background: 'linear-gradient(180deg, #9887c7 0%, #6f5ca4 52%, #8c7abd 100%)',
                border: '2px solid #dcd5f5',
                boxShadow:
                  '0 4px 8px rgba(20, 8, 50, 0.55), inset 0 2px 3px rgba(255,255,255,0.45)',
              }}
            >
              <div className="flex flex-col items-center flex-1 leading-tight">
                <span className="text-[12px] font-bold text-white/95">أنا</span>
                <div className="flex items-center justify-center gap-1 mt-0.5">
                  <img
                    src="/assets/games/fruit-jackpot/sprites/coin_gold.png"
                    alt=""
                    className="w-[17px] h-[17px] object-contain shrink-0"
                    draggable={false}
                    referrerPolicy="no-referrer"
                  />
                  <span className="text-[13px] font-extrabold text-[#ffbb40] tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                    {displayedBalance.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/90 shrink-0 -mr-1" />
            </button>

            <div
              className="h-[52px] rounded-full px-3 flex flex-col items-center justify-center leading-tight"
              style={{
                background: 'linear-gradient(180deg, #9887c7 0%, #6f5ca4 52%, #8c7abd 100%)',
                border: '2px solid #dcd5f5',
                boxShadow:
                  '0 4px 8px rgba(20, 8, 50, 0.55), inset 0 2px 3px rgba(255,255,255,0.45)',
              }}
            >
              <span className="text-[12px] font-bold text-white/95 whitespace-nowrap">
                اليوم يفوز
              </span>
              <div className="flex items-center justify-center gap-1 mt-0.5">
                <img
                  src="/assets/games/fruit-jackpot/sprites/coin_gold.png"
                  alt=""
                  className="w-[17px] h-[17px] object-contain shrink-0"
                  draggable={false}
                  referrerPolicy="no-referrer"
                />
                <span className="text-[13px] font-extrabold text-[#ffbb40] tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                  {todayWins.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleAuto}
              className="h-[52px] rounded-full px-2 flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95 hover:brightness-105"
              style={
                autoBet
                  ? {
                      background: 'linear-gradient(180deg, #ff8f4d 0%, #e04624 55%, #b82914 100%)',
                      border: '2px solid #ffe4b5',
                      boxShadow:
                        '0 0 14px rgba(255, 100, 45, 0.75), inset 0 2px 3px rgba(255,255,255,0.55)',
                    }
                  : {
                      background: 'linear-gradient(180deg, #9f8ece 0%, #7764ad 52%, #9280c4 100%)',
                      border: '2px solid #dcd5f5',
                      boxShadow:
                        '0 4px 8px rgba(20, 8, 50, 0.55), inset 0 2px 3px rgba(255,255,255,0.45)',
                    }
              }
              aria-pressed={autoBet}
            >
              <span className="text-[15px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] whitespace-nowrap">
                {autoBet ? 'تلقائي ✓' : 'تلقائي'}
              </span>
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};
