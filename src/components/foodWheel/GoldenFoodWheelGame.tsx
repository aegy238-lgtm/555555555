import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BettingGameConfig } from '../../types';
import {
  FoodWheelBetHistoryModal,
  FoodWheelResultModal,
  FoodWheelRulesModal,
  FoodWheelTrendModal,
} from './FoodWheelModals';
import { foodWheelSound } from './foodWheelSound';
import {
  BOTTOM_ROW_FOODS,
  BetHistoryEntry,
  CLOCKWISE_RING,
  FOOD_ITEMS,
  FOOD_WHEEL_COIN_ICON,
  GamePhase,
  INITIAL_ROUND_HISTORY,
  INITIAL_ROUND_NUMBER,
  OutcomeId,
  PlayableFoodId,
  RESULT_MODAL_DURATION_SECONDS,
  RoundRecord,
  TOP_ROW_FOODS,
  TopWinnerInfo,
  calculatePayout,
  formatCompactNumber,
  formatRoundCode,
  generateTopWinner,
  getWinningFoods,
  pickControlledOutcome,
  resolveFoodWheelSettings,
} from './foodWheelTypes';

const STORAGE_KEY_TODAY_EARNINGS = 'auravoice_food_wheel_today_v1';

interface CoinPop {
  id: number;
  foodId: PlayableFoodId;
  amount: number;
}

interface GoldenFoodWheelGameProps {
  gameConfig: BettingGameConfig;
  compact?: boolean;
  onOpenWallet?: () => void;
  onExit?: () => void;
  onWinAnnouncement?: (
    gameName: string,
    gameIcon: string,
    winCoins: number,
    mult: number
  ) => void;
}

export const GoldenFoodWheelGame: React.FC<GoldenFoodWheelGameProps> = ({
  gameConfig,
  onOpenWallet,
  onExit,
  onWinAnnouncement,
}) => {
  const { currentUser, applyGameRoundResult, setActiveModal } = useApp();

  const resolvedSettings = useMemo(
    () => resolveFoodWheelSettings(gameConfig.foodWheelConfig),
    [gameConfig.foodWheelConfig]
  );

  const [todayEarnings, setTodayEarnings] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TODAY_EARNINGS);
      if (saved !== null) {
        const parsed = JSON.parse(saved) as { date?: string; total?: number };
        const todayKey = new Date().toISOString().slice(0, 10);
        if (parsed?.date === todayKey && typeof parsed.total === 'number' && parsed.total >= 0) {
          return parsed.total;
        }
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const [selectedChip, setSelectedChip] = useState<number>(resolvedSettings.chips[0]);
  const [roundNumber, setRoundNumber] = useState<number>(INITIAL_ROUND_NUMBER);
  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [timeLeft, setTimeLeft] = useState<number>(resolvedSettings.bettingDurationSec);
  const [resultCountdown, setResultCountdown] = useState<number>(RESULT_MODAL_DURATION_SECONDS);

  const [bets, setBets] = useState<Partial<Record<PlayableFoodId, number>>>({});
  const [highlightedFood, setHighlightedFood] = useState<PlayableFoodId | null>(null);
  const [winningReveal, setWinningReveal] = useState<OutcomeId | null>(null);
  const [history, setHistory] = useState<RoundRecord[]>(INITIAL_ROUND_HISTORY);
  const [betHistory, setBetHistory] = useState<BetHistoryEntry[]>([]);
  const [coinPops, setCoinPops] = useState<CoinPop[]>([]);

  const [resultInfo, setResultInfo] = useState<{
    roundNumber: number;
    outcome: OutcomeId;
    userStaked: number;
    userWon: number;
    topWinner: TopWinnerInfo;
  } | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showTrend, setShowTrend] = useState<boolean>(false);
  const [showBetHistory, setShowBetHistory] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Sync selected chip if admin updated chip tiers in Dashboard
  useEffect(() => {
    if (!resolvedSettings.chips.includes(selectedChip)) {
      setSelectedChip(resolvedSettings.chips[0]);
    }
  }, [resolvedSettings.chips, selectedChip]);

  // Keep refs fresh for leak-free timer callbacks
  const betsRef = useRef(bets);
  betsRef.current = bets;
  const roundRef = useRef(roundNumber);
  roundRef.current = roundNumber;
  const settingsRef = useRef(resolvedSettings);
  settingsRef.current = resolvedSettings;
  const winRateRef = useRef(gameConfig.winRatePercent);
  winRateRef.current = gameConfig.winRatePercent;
  const gameNameRef = useRef(gameConfig.nameAr || 'عجلة الأطعمة الذهبية');
  gameNameRef.current = gameConfig.nameAr || 'عجلة الأطعمة الذهبية';
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const applyGameRoundResultRef = useRef(applyGameRoundResult);
  applyGameRoundResultRef.current = applyGameRoundResult;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;

  const spinTimeoutsRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const popIdRef = useRef<number>(1);

  // Persist today's earnings
  useEffect(() => {
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        STORAGE_KEY_TODAY_EARNINGS,
        JSON.stringify({ date: todayKey, total: todayEarnings })
      );
    } catch {
      // ignore
    }
  }, [todayEarnings]);

  const totalStakedNow = useMemo(
    () => Object.values(bets).reduce((sum, v) => sum + (v || 0), 0),
    [bets]
  );

  // During BETTING, show user's available balance minus their currently placed round stakes
  const displayedBalance = Math.max(0, currentUser.coins - (phase === 'RESULT' ? 0 : totalStakedNow));

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  const clearSpinTimeouts = useCallback(() => {
    spinTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    spinTimeoutsRef.current = [];
  }, []);

  const startNextRound = useCallback(() => {
    clearSpinTimeouts();
    setResultInfo(null);
    setWinningReveal(null);
    setHighlightedFood(null);
    setBets({});
    setRoundNumber((prev) => prev + 1);
    setTimeLeft(settingsRef.current.bettingDurationSec);
    setPhase('BETTING');
  }, [clearSpinTimeouts]);

  // Handle hardware / browser back event cleanly
  useEffect(() => {
    const handleAppBack = (ev: Event) => {
      if (showRules) {
        ev.preventDefault();
        setShowRules(false);
        return;
      }
      if (showTrend) {
        ev.preventDefault();
        setShowTrend(false);
        return;
      }
      if (showBetHistory) {
        ev.preventDefault();
        setShowBetHistory(false);
        return;
      }
      if (phase === 'RESULT' && resultInfo) {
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
  }, [showRules, showTrend, showBetHistory, phase, resultInfo, startNextRound, onExit]);

  // Execute clockwise roulette spin and settle the round using real wallet & admin winRatePercent
  const runSpinSequence = useCallback(() => {
    clearSpinTimeouts();
    setPhase('SPINNING');
    setWinningReveal(null);

    const activeBets = { ...betsRef.current };
    const activeSettings = settingsRef.current;
    const outcome = pickControlledOutcome({
      bets: activeBets,
      winRatePercent: winRateRef.current,
      settings: activeSettings,
    });

    const targetRingIndex =
      outcome === 'pizza'
        ? Math.floor(Math.random() * 4)
        : outcome === 'salad'
        ? 4 + Math.floor(Math.random() * 4)
        : CLOCKWISE_RING.indexOf(outcome);

    const totalSteps = CLOCKWISE_RING.length * 3 + targetRingIndex;
    let elapsed = 0;

    for (let step = 0; step <= totalSteps; step++) {
      const progress = step / totalSteps;
      const delay =
        progress < 0.55
          ? 70
          : Math.round(70 + Math.pow((progress - 0.55) / 0.45, 2.2) * 265);
      elapsed += delay;

      const ringFood = CLOCKWISE_RING[step % CLOCKWISE_RING.length];
      const isFinalStep = step === totalSteps;

      const tId = window.setTimeout(() => {
        setHighlightedFood(ringFood);
        foodWheelSound.playSpinTick(progress * 6);

        if (isFinalStep) {
          setWinningReveal(outcome);
          setHighlightedFood(null);

          const currentBets = activeBets;
          const currentRound = roundRef.current;
          const totalStaked = Object.values(currentBets).reduce((acc, v) => acc + (v || 0), 0);
          const totalWon = calculatePayout(currentBets, outcome, activeSettings.multipliers);

          // Settle against real user wallet in AppContext + Firestore ledger
          if (totalStaked > 0) {
            applyGameRoundResultRef.current({
              betCoins: totalStaked,
              winCoins: totalWon,
              gameName: gameNameRef.current,
            });
          }

          if (totalWon > 0) {
            setTodayEarnings((prev) => prev + totalWon);
            foodWheelSound.playWinFanfare(outcome === 'pizza' || outcome === 'salad');
            if (onWinAnnouncementRef.current && totalStaked > 0) {
              const effectiveMult = Math.max(1, Math.round(totalWon / totalStaked));
              onWinAnnouncementRef.current(
                gameNameRef.current,
                outcome === 'pizza' ? '🍕' : outcome === 'salad' ? '🥗' : '🍗',
                totalWon,
                effectiveMult
              );
            }
          } else if (totalStaked > 0) {
            foodWheelSound.playLossTone();
          } else if (outcome === 'pizza' || outcome === 'salad') {
            foodWheelSound.playWinFanfare(true);
          }

          setHistory((prev) => [{ roundNumber: currentRound, outcome }, ...prev].slice(0, 80));

          if (totalStaked > 0) {
            setBetHistory((prev) =>
              [
                {
                  id: `${currentRound}-${Date.now()}`,
                  roundNumber: currentRound,
                  bets: { ...currentBets },
                  totalStaked,
                  outcome,
                  totalWon,
                  timestamp: Date.now(),
                },
                ...prev,
              ].slice(0, 40)
            );
          }

          const topWinner = generateTopWinner(totalWon, outcome, {
            displayName: currentUserRef.current.displayName,
            avatar: currentUserRef.current.avatar,
          });

          const revealModalTimer = window.setTimeout(() => {
            setResultInfo({
              roundNumber: currentRound,
              outcome,
              userStaked: totalStaked,
              userWon: totalWon,
              topWinner,
            });
            setResultCountdown(RESULT_MODAL_DURATION_SECONDS);
            setPhase('RESULT');
          }, 850);
          spinTimeoutsRef.current.push(revealModalTimer);
        }
      }, elapsed);

      spinTimeoutsRef.current.push(tId);
    }
  }, [clearSpinTimeouts]);

  // Betting countdown ticker
  useEffect(() => {
    if (phase !== 'BETTING') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          runSpinSequence();
          return 0;
        }
        if (prev <= 4) {
          foodWheelSound.playCountdownBeep();
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, runSpinSequence]);

  // Result modal auto-countdown -> starts next round
  useEffect(() => {
    if (phase !== 'RESULT') return;
    const interval = window.setInterval(() => {
      setResultCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          startNextRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, startNextRound]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearSpinTimeouts();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearSpinTimeouts]);

  const handlePlaceBet = (foodId: PlayableFoodId) => {
    if (phase !== 'BETTING') {
      showToast('انتظر بدء الجولة القادمة للرهان');
      return;
    }
    if (displayedBalance < selectedChip) {
      foodWheelSound.playInsufficient();
      showToast('الرصيد غير كافٍ — اضغط رصيد الشحن');
      return;
    }
    foodWheelSound.playBetCoin();
    setBets((prev) => ({
      ...prev,
      [foodId]: (prev[foodId] || 0) + selectedChip,
    }));
    const popId = popIdRef.current++;
    setCoinPops((prev) => [...prev, { id: popId, foodId, amount: selectedChip }]);
    window.setTimeout(() => {
      setCoinPops((prev) => prev.filter((p) => p.id !== popId));
    }, 550);
  };

  // Top-left back/refund button: refunds bets if active during BETTING, otherwise exits to Game Center
  const handleBackOrRefund = () => {
    foodWheelSound.playChipSelect();
    if (phase === 'BETTING' && totalStakedNow > 0) {
      setBets({});
      showToast(`تم استرداد ${totalStakedNow.toLocaleString('en-US')} عملة — اضغط مرة أخرى للخروج`);
      return;
    }
    if (onExit) {
      onExit();
    } else {
      setActiveModal('none');
    }
  };

  const handleSelectChip = (val: number) => {
    foodWheelSound.playChipSelect();
    setSelectedChip(val);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    foodWheelSound.setEnabled(next);
    if (next) {
      foodWheelSound.playChipSelect();
    }
  };

  const handleOpenRecharge = () => {
    foodWheelSound.playChipSelect();
    if (onOpenWallet) {
      onOpenWallet();
    } else {
      setActiveModal('wallet');
    }
  };

  const winningFoodsSet = winningReveal ? new Set(getWinningFoods(winningReveal)) : null;
  const recentTen = history.slice(0, 10);

  const renderFoodCircle = (foodId: PlayableFoodId) => {
    const item = FOOD_ITEMS[foodId];
    const mult = resolvedSettings.multipliers[foodId];
    const staked = bets[foodId] || 0;
    const isSpinHighlight = highlightedFood === foodId;
    const isWinner = winningFoodsSet ? winningFoodsSet.has(foodId) : false;
    const activePops = coinPops.filter((p) => p.foodId === foodId);

    return (
      <div key={foodId} className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => handlePlaceBet(foodId)}
          disabled={phase !== 'BETTING'}
          aria-label={`${item.nameAr} فوز ${mult}`}
          className={`group relative w-full aspect-square max-w-[104px] rounded-full bg-[#fffef2] flex items-center justify-center p-[12%] transition-transform duration-150 cursor-pointer disabled:cursor-default ${
            isWinner
              ? 'border-[4px] border-[#ff9800] fw-food-circle-winner z-20'
              : isSpinHighlight
              ? 'border-[4px] border-[#ff9d0a] scale-[1.07] shadow-[0_0_20px_5px_rgba(255,166,0,0.85)] z-10'
              : 'border-[3px] border-[#29b63c] shadow-[0_3px_8px_rgba(165,134,20,0.18)] hover:scale-[1.03] active:scale-[0.95]'
          }`}
        >
          <img
            src={item.icon}
            alt={item.nameAr}
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.08)]"
          />

          {staked > 0 && (
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-20 px-2 py-[1px] rounded-full bg-gradient-to-b from-[#ffae19] to-[#ef7d00] border-[1.5px] border-white text-white text-[10px] sm:text-[11px] font-extrabold tabular-nums shadow-sm whitespace-nowrap">
              {formatCompactNumber(staked)}
            </div>
          )}

          {activePops.map((pop) => (
            <span
              key={pop.id}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 text-[#f57c00] font-black text-xs sm:text-sm drop-shadow-[0_1px_1px_#ffffff] fw-animate-coin-pop whitespace-nowrap tabular-nums"
            >
              +{formatCompactNumber(pop.amount)}
            </span>
          ))}
        </button>

        <span
          dir="rtl"
          className="mt-1.5 text-[#b66d26] font-bold text-[13px] sm:text-[15px] leading-none tabular-nums"
        >
          فوز {mult}
        </span>
      </div>
    );
  };

  return (
    <div
      dir="ltr"
      className="relative w-full max-w-[520px] mx-auto fw-canvas-bg rounded-[26px] border-2 border-[#7ae070]/60 shadow-[0_20px_55px_rgba(16,80,32,0.35)] overflow-hidden select-none"
    >
      <div className="relative w-full flex flex-col justify-between px-3 sm:px-5 pt-3.5 pb-4 sm:py-5">
        {/* Subtle Toast Banner */}
        {toastMsg && (
          <div
            dir="rtl"
            className="absolute top-3 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#2e9c38]/95 text-white text-xs sm:text-sm font-bold shadow-lg whitespace-nowrap"
          >
            {toastMsg}
          </div>
        )}

        {/* ==================== TOP BAR ==================== */}
        <header className="flex items-center justify-between gap-2 mb-1 relative z-20">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBackOrRefund}
              title={
                totalStakedNow > 0 && phase === 'BETTING'
                  ? 'استرداد رهانات الجولة'
                  : 'العودة لمركز الألعاب'
              }
              aria-label="رجوع أو استرداد الرهان"
              className="w-9 h-9 rounded-full border-[1.8px] border-[#4cc456] bg-white/45 hover:bg-white/75 active:scale-95 text-[#3ca844] flex items-center justify-center transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <span
              dir="rtl"
              className="text-[#3aa843] font-bold text-[17px] sm:text-[19px] tracking-tight tabular-nums whitespace-nowrap"
            >
              جولة {formatRoundCode(roundNumber)}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                foodWheelSound.playChipSelect();
                setShowBetHistory(true);
              }}
              aria-label="سجل الرهانات"
              className="w-9 h-9 rounded-full border-[1.8px] border-[#4cc456] bg-[#e5f8cf]/75 hover:bg-[#d8f4ba] active:scale-95 text-[#3ca844] flex items-center justify-center transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[18px] h-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="6" y="4" width="12" height="16" rx="2" fill="#4cc456" fillOpacity="0.18" />
                <path d="M9 4.5h6v2H9z" fill="currentColor" />
                <path d="M9.5 11h5M9.5 15h5" />
              </svg>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              className={`relative w-9 h-9 rounded-full text-white flex items-center justify-center shadow-xs active:scale-95 transition-all cursor-pointer ${
                soundEnabled ? 'bg-[#4ec54d] hover:bg-[#42b441]' : 'bg-[#94c98f]'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[18px] h-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 18V6l10-2v12" />
                <circle cx="6.5" cy="18" r="2.5" fill="currentColor" />
                <circle cx="16.5" cy="16" r="2.5" fill="currentColor" />
              </svg>
              {!soundEnabled && (
                <span className="absolute w-6 h-[2.5px] bg-white rotate-45 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                foodWheelSound.playChipSelect();
                setShowRules(true);
              }}
              aria-label="قواعد اللعبة"
              className="w-9 h-9 rounded-full bg-[#4ec54d] hover:bg-[#42b441] active:scale-95 text-white font-extrabold text-[17px] flex items-center justify-center shadow-xs transition-all cursor-pointer"
            >
              ?
            </button>
          </div>
        </header>

        {/* ==================== BOARD CROWN + MAIN YELLOW FOOD BOARD ==================== */}
        <section className="relative mt-2">
          <div className="relative z-10 flex items-end justify-center gap-2 sm:gap-3 -mb-[6px]">
            {/* Salad Special Lottery Bubble */}
            <div
              title={
                resolvedSettings.specialEnabled
                  ? 'السلطة: جميع الخضراوات تفوز!'
                  : 'الجائزة الخاصة معطلة حالياً'
              }
              className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] rounded-full border-[2.5px] flex items-center justify-center p-1.5 transition-all duration-300 ${
                !resolvedSettings.specialEnabled
                  ? 'opacity-45 grayscale bg-white/50 border-white/70'
                  : winningReveal === 'salad'
                  ? 'bg-[#fff7a8] border-[#ff9800] scale-110 shadow-[0_0_24px_6px_rgba(255,176,0,0.9)]'
                  : 'bg-gradient-to-b from-[#d8fbd9]/85 to-[#b4efc9]/70 border-white/85 shadow-[inset_0_2px_6px_rgba(255,255,255,0.85)]'
              }`}
            >
              <img
                src={FOOD_ITEMS.salad.icon}
                alt="سلطة"
                className="w-full h-full object-contain drop-shadow-xs"
              />
            </div>

            {/* Glossy Golden-Orange Countdown Tab */}
            <div className="fw-timer-tab-surface min-w-[110px] sm:min-w-[130px] h-[44px] sm:h-[50px] rounded-t-[18px] rounded-b-[6px] px-5 flex items-center justify-center">
              <span className="text-white font-bold text-[22px] sm:text-[26px] leading-none tabular-nums drop-shadow-[0_1px_2px_rgba(180,92,0,0.35)]">
                {phase === 'BETTING'
                  ? `${timeLeft}s`
                  : phase === 'SPINNING'
                  ? 'جاري...'
                  : 'انتهى'}
              </span>
            </div>

            {/* Pizza Special Lottery Bubble */}
            <div
              title={
                resolvedSettings.specialEnabled
                  ? 'البيتزا: جميع اللحوم تفوز!'
                  : 'الجائزة الخاصة معطلة حالياً'
              }
              className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] rounded-full border-[2.5px] flex items-center justify-center p-1.5 transition-all duration-300 ${
                !resolvedSettings.specialEnabled
                  ? 'opacity-45 grayscale bg-white/50 border-white/70'
                  : winningReveal === 'pizza'
                  ? 'bg-[#fff7a8] border-[#ff9800] scale-110 shadow-[0_0_24px_6px_rgba(255,176,0,0.9)]'
                  : 'bg-gradient-to-b from-[#d8fbd9]/85 to-[#b4efc9]/70 border-white/85 shadow-[inset_0_2px_6px_rgba(255,255,255,0.85)]'
              }`}
            >
              <img
                src={FOOD_ITEMS.pizza.icon}
                alt="بيتزا"
                className="w-full h-full object-contain drop-shadow-xs"
              />
            </div>
          </div>

          {/* Main Golden-Yellow Stadium Board */}
          <div className="relative z-10 fw-board-surface rounded-[42px] sm:rounded-[52px] border-[4.5px] sm:border-[5px] border-white px-4 sm:px-6 pt-5 sm:pt-6 pb-5 sm:pb-6">
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
              {TOP_ROW_FOODS.map(renderFoodCircle)}
            </div>
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 mt-4 sm:mt-5">
              {BOTTOM_ROW_FOODS.map(renderFoodCircle)}
            </div>
          </div>
        </section>

        {/* ==================== 4 GLOSSY 3D BETTING CHIPS ==================== */}
        <section className="grid grid-cols-4 gap-2.5 sm:gap-3.5 mt-3 relative z-20">
          {resolvedSettings.chips.map((val) => {
            const isSelected = selectedChip === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handleSelectChip(val)}
                className="fw-chip-btn-shell cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2e9c38]"
              >
                <div
                  className={`w-full py-2 sm:py-2.5 rounded-full flex items-center justify-center transition-all ${
                    isSelected ? 'fw-chip-btn-top-orange' : 'fw-chip-btn-top-green'
                  }`}
                >
                  <span className="text-white font-semibold text-[16px] sm:text-[20px] leading-none tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.16)]">
                    {val >= 1000000 ? formatCompactNumber(val) : val}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* ==================== WALLET, RECHARGE & TODAY'S EARNINGS ROW ==================== */}
        <section className="grid grid-cols-[1.55fr_0.95fr_1fr] items-center gap-2 sm:gap-2.5 mt-3.5 sm:mt-4">
          <div className="fw-balance-pill-surface h-[44px] sm:h-[48px] rounded-full px-2 sm:px-3 flex items-center gap-2 overflow-hidden">
            <img
              src={FOOD_WHEEL_COIN_ICON}
              alt="عملة"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0 drop-shadow-xs"
            />
            <span className="text-white font-bold text-[18px] sm:text-[21px] leading-none tabular-nums truncate drop-shadow-[0_1px_1px_rgba(32,102,28,0.3)]">
              {displayedBalance.toLocaleString('en-US')}
            </span>
          </div>

          <button
            type="button"
            onClick={handleOpenRecharge}
            className="fw-recharge-pill-surface h-[44px] sm:h-[48px] rounded-full px-2 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <span
              dir="rtl"
              className="text-white font-bold text-[13px] sm:text-[15px] whitespace-nowrap"
            >
              رصيد الشحن
            </span>
          </button>

          <div className="h-[46px] sm:h-[50px] rounded-[10px] overflow-hidden shadow-[0_2px_6px_rgba(74,158,88,0.18)] flex flex-col border border-[#67cf59]/40">
            <div
              dir="rtl"
              className="bg-[#56c949] text-white text-[11px] sm:text-[12px] font-bold text-center py-[2px] leading-tight whitespace-nowrap"
            >
              أرباح اليوم
            </div>
            <div className="flex-1 bg-[#fffff0] flex items-center justify-center px-1">
              <span className="text-[#e3962e] font-extrabold text-[15px] sm:text-[17px] leading-none tabular-nums truncate">
                {todayEarnings.toLocaleString('en-US')}
              </span>
            </div>
          </div>
        </section>

        {/* ==================== BOTTOM RECENT WINNERS BAR + TREND BUTTON ==================== */}
        <section className="mt-3.5 sm:mt-4">
          <div className="relative h-[48px] sm:h-[52px] rounded-full bg-[#fffff2] border-[2px] border-[#f4cf58] shadow-[0_4px_12px_rgba(128,176,120,0.18)] flex items-center overflow-visible">
            <div className="flex-1 grid grid-cols-10 items-center px-2 sm:px-3 h-full">
              {recentTen.map((rec, idx) => {
                const item = FOOD_ITEMS[rec.outcome];
                const isNewest = idx === 0;
                return (
                  <div
                    key={`${rec.roundNumber}-${idx}`}
                    title={`جولة ${formatRoundCode(rec.roundNumber)}: ${item.nameAr}`}
                    className="relative flex items-center justify-center h-full"
                  >
                    <img
                      src={item.icon}
                      alt={item.nameAr}
                      className="w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] object-contain"
                    />
                    {isNewest && (
                      <span className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 px-1 py-[0.5px] rounded-[4px] bg-[#fffef2] border border-[#f5c74c] text-[#f08314] font-black text-[8px] sm:text-[9px] leading-none tracking-tight shadow-2xs">
                        NEW
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                foodWheelSound.playChipSelect();
                setShowTrend(true);
              }}
              aria-label="تفاصيل الاتجاه"
              className="h-full w-[66px] sm:w-[76px] shrink-0 rounded-r-full bg-gradient-to-b from-[#ffb824] via-[#ff9d0d] to-[#f48500] hover:brightness-105 active:scale-95 flex items-center justify-center shadow-[inset_0_2px_4px_rgba(255,255,255,0.45)] transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 32 22"
                className="w-7 h-5 text-white drop-shadow-xs"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 17L11 9.5L16.5 14L26 5" />
                <path d="M19.5 5H26V11.5" />
              </svg>
            </button>
          </div>
        </section>
      </div>

      {/* ==================== MODALS ==================== */}
      {phase === 'RESULT' && resultInfo && (
        <FoodWheelResultModal
          roundNumber={resultInfo.roundNumber}
          outcome={resultInfo.outcome}
          userStaked={resultInfo.userStaked}
          userWon={resultInfo.userWon}
          secondsLeft={resultCountdown}
          topWinner={resultInfo.topWinner}
          onClose={startNextRound}
        />
      )}

      {showRules && (
        <FoodWheelRulesModal
          chips={resolvedSettings.chips}
          bettingDurationSec={resolvedSettings.bettingDurationSec}
          multipliers={resolvedSettings.multipliers}
          specialEnabled={resolvedSettings.specialEnabled}
          onClose={() => setShowRules(false)}
        />
      )}

      {showTrend && (
        <FoodWheelTrendModal history={history} onClose={() => setShowTrend(false)} />
      )}

      {showBetHistory && (
        <FoodWheelBetHistoryModal
          entries={betHistory}
          onClose={() => setShowBetHistory(false)}
        />
      )}
    </div>
  );
};
