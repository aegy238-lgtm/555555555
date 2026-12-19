import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { BettingGameConfig } from '../../../types';
import {
  BET_MULTIPLIERS,
  BetOption,
  CHIP_VALUES,
  ChipValue,
  GamePhase,
  ModalType,
  OPTION_ICONS,
  PersonalRecord,
  PlacedChip,
  RoundResultData,
  WHEEL_SLICES,
} from './types/game';
import {
  buildTopWinners,
  formatExactCoins,
  INITIAL_HISTORY,
  pickRandomBotChip,
} from './utils/gameHelpers';
import { soundEngine } from './utils/sound';
import { FruitWheel } from './components/FruitWheel';
import { BettingPanel } from './components/BettingPanel';
import {
  CasinoChipIcon,
  GoldCoinIcon,
  GoldPlusIcon,
  HudCircleIcon,
  NewBadgeIcon,
} from './components/GameIcons';
import { GameModals } from './components/Modals';

const EMPTY_BETS: Record<BetOption, number> = {
  watermelon: 0,
  seven: 0,
  plum: 0,
};

const RESULT_DISPLAY_MS = 3800;

interface Lucky77HDGameProps {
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

function pickControlledSlice(
  bets: Record<BetOption, number>,
  winRatePercent: number
): number {
  const betOptions = (['watermelon', 'seven', 'plum'] as BetOption[]).filter((o) => bets[o] > 0);
  const unbetOptions = (['watermelon', 'seven', 'plum'] as BetOption[]).filter((o) => bets[o] <= 0);

  if (betOptions.length === 0) {
    return Math.floor(Math.random() * WHEEL_SLICES.length);
  }

  const clamped = Math.max(0, Math.min(100, Number(winRatePercent) || 0));
  const winSlices = WHEEL_SLICES.filter((s) => betOptions.includes(s.option));
  const loseSlices = WHEEL_SLICES.filter((s) => unbetOptions.includes(s.option));

  const shouldWin = Math.random() * 100 < clamped;
  if (shouldWin && winSlices.length > 0) {
    return winSlices[Math.floor(Math.random() * winSlices.length)].index;
  }
  if (!shouldWin && loseSlices.length > 0) {
    return loseSlices[Math.floor(Math.random() * loseSlices.length)].index;
  }
  return Math.floor(Math.random() * WHEEL_SLICES.length);
}

export const Lucky77HDGame: React.FC<Lucky77HDGameProps> = ({
  gameConfig,
  onOpenWallet,
  onExit,
  onWinAnnouncement,
}) => {
  const { currentUser, applyGameRoundResult, setActiveModal: setAppModal } = useApp();

  const resolvedConfig = useMemo(() => {
    const m: Partial<NonNullable<NonNullable<typeof gameConfig.lucky77Config>['multipliers']>> = gameConfig.lucky77Config?.multipliers || {};
    return {
      winRate: Math.max(0, Math.min(100, Math.round(gameConfig.winRatePercent ?? 35))),
      bettingDurationSec: Math.max(
        8,
        Math.min(30, Math.round(gameConfig.lucky77Config?.bettingDurationSec ?? 15))
      ),
      lucky77BonusChance: Math.max(
        0,
        Math.min(50, Math.round(gameConfig.lucky77Config?.lucky77BonusChance ?? 15))
      ),
      multipliers: {
        watermelon: Math.max(2, Math.min(50, Math.round(m.watermelon ?? BET_MULTIPLIERS.watermelon))),
        seven: Math.max(2, Math.min(100, Math.round(m.seven ?? BET_MULTIPLIERS.seven))),
        plum: Math.max(2, Math.min(50, Math.round(m.plum ?? BET_MULTIPLIERS.plum))),
      } as Record<BetOption, number>,
    };
  }, [gameConfig.winRatePercent, gameConfig.lucky77Config]);

  const [selectedChip, setSelectedChip] = useState<ChipValue>(100);
  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [countdown, setCountdown] = useState<number>(resolvedConfig.bettingDurationSec);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [rotationDeg, setRotationDeg] = useState<number>(0);

  const [playerBets, setPlayerBets] = useState<Record<BetOption, number>>({ ...EMPTY_BETS });
  const [lastRoundBets, setLastRoundBets] = useState<Record<BetOption, number>>({ ...EMPTY_BETS });
  const [poolBets, setPoolBets] = useState<Record<BetOption, number>>({
    watermelon: 6000,
    seven: 2500,
    plum: 5000,
  });
  const [placedChips, setPlacedChips] = useState<PlacedChip[]>([]);
  const [winningOption, setWinningOption] = useState<BetOption | null>(null);
  const [bonusOption, setBonusOption] = useState<BetOption | null>(null);

  const [history, setHistory] = useState<BetOption[]>(INITIAL_HISTORY);
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [lastResult, setLastResult] = useState<RoundResultData | null>(null);

  const [activeModal, setActiveModal] = useState<ModalType>('none');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const totalStakedNow = playerBets.watermelon + playerBets.seven + playerBets.plum;
  const displayedBalance = Math.max(
    0,
    currentUser.coins - (phase === 'RESULT' ? 0 : totalStakedNow)
  );

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const playerBetsRef = useRef(playerBets);
  playerBetsRef.current = playerBets;
  const roundNumberRef = useRef(roundNumber);
  roundNumberRef.current = roundNumber;
  const rotationRef = useRef<number>(0);
  const configRef = useRef(resolvedConfig);
  configRef.current = resolvedConfig;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const gameNameRef = useRef(gameConfig.nameAr || 'عجلة الحظ 77 الملكية');
  gameNameRef.current = gameConfig.nameAr || 'عجلة الحظ 77 الملكية';
  const applyGameRoundResultRef = useRef(applyGameRoundResult);
  applyGameRoundResultRef.current = applyGameRoundResult;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;

  const mountedRef = useRef<boolean>(true);
  const chipCounterRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const resultTimeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => {
      if (mountedRef.current) setToastMsg(null);
    }, 1800);
  }, []);

  const openRealWallet = useCallback(() => {
    soundEngine.playClick();
    if (onOpenWallet) {
      onOpenWallet();
    } else {
      setAppModal('wallet');
    }
  }, [onOpenWallet, setAppModal]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (resultTimeoutRef.current !== null) window.clearTimeout(resultTimeoutRef.current);
      if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const handleAppBack = (ev: Event) => {
      if (activeModal !== 'none') {
        ev.preventDefault();
        setActiveModal('none');
        return;
      }
      if (onExit) {
        ev.preventDefault();
        onExit();
      }
    };
    window.addEventListener('auravoice:back', handleAppBack);
    return () => window.removeEventListener('auravoice:back', handleAppBack);
  }, [activeModal, onExit]);

  const spawnChipVisual = useCallback(
    (option: BetOption, value: ChipValue, isPlayer: boolean) => {
      const id = `c-${++chipCounterRef.current}`;
      const chip: PlacedChip = {
        id,
        option,
        value,
        xPct: 18 + Math.random() * 64,
        yPct: 24 + Math.random() * 50,
        rotation: Math.round((Math.random() - 0.5) * 32),
        isPlayer,
      };
      setPlacedChips((prev) => [...prev.slice(-36), chip]);
    },
    []
  );

  const startNewBettingRound = useCallback(() => {
    if (!mountedRef.current) return;
    setRoundNumber((r) => r + 1);
    setPhase('BETTING');
    setWinningOption(null);
    setBonusOption(null);
    setPlayerBets({ ...EMPTY_BETS });
    setPoolBets({
      watermelon: (Math.floor(Math.random() * 5) + 2) * 1000,
      seven: (Math.floor(Math.random() * 3) + 1) * 500,
      plum: (Math.floor(Math.random() * 5) + 2) * 1000,
    });
    setPlacedChips([]);
    setCountdown(configRef.current.bettingDurationSec);
    setActiveModal((cur) => (cur === 'goodLuck' ? 'none' : cur));
  }, []);

  const triggerSpinSequence = useCallback(() => {
    if (phaseRef.current !== 'BETTING') return;
    setPhase('SPINNING');
    phaseRef.current = 'SPINNING';

    const currentBets = { ...playerBetsRef.current };
    const totalCost = currentBets.watermelon + currentBets.seven + currentBets.plum;
    if (totalCost > 0) {
      setLastRoundBets(currentBets);
    }

    const cfg = configRef.current;
    const winningSliceIndex = pickControlledSlice(currentBets, cfg.winRate);
    const targetSlice = WHEEL_SLICES[winningSliceIndex] ?? WHEEL_SLICES[0];
    const resolvedOption = targetSlice.option;
    const resolvedBonus: BetOption | null =
      resolvedOption === 'seven' &&
      cfg.winRate > 0 &&
      Math.random() * 100 < cfg.lucky77BonusChance
        ? Math.random() < 0.5
          ? 'watermelon'
          : 'plum'
        : null;

    const resolvedWin =
      currentBets[resolvedOption] * cfg.multipliers[resolvedOption] +
      (resolvedBonus ? currentBets[resolvedBonus] * cfg.multipliers[resolvedBonus] : 0);

    const startRot = rotationRef.current;
    const currentMod = ((startRot % 360) + 360) % 360;
    const desiredMod = (360 - targetSlice.angleDeg) % 360;
    const deltaToTarget = (desiredMod - currentMod + 360) % 360;
    const jitter = (Math.random() - 0.5) * 14;
    const totalDelta = 6 * 360 + deltaToTarget + jitter;

    const durationMs = 4300;
    const startTime = performance.now();
    let lastTickBucket = Math.floor(startRot / 40);

    const animateWheel = (now: number) => {
      if (!mountedRef.current) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 4);
      const curRot = startRot + totalDelta * eased;
      rotationRef.current = curRot;
      setRotationDeg(curRot);

      const bucket = Math.floor(curRot / 40);
      if (bucket !== lastTickBucket) {
        lastTickBucket = bucket;
        soundEngine.playWheelTick();
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(animateWheel);
      } else {
        rafRef.current = null;
        setPhase('RESULT');
        phaseRef.current = 'RESULT';
        setWinningOption(resolvedOption);
        setBonusOption(resolvedBonus);
        setHistory((prev) => [resolvedOption, ...prev].slice(0, 49));

        if (totalCost > 0) {
          applyGameRoundResultRef.current({
            betCoins: totalCost,
            winCoins: resolvedWin,
            gameName: gameNameRef.current,
          });
        }

        if (resolvedWin > 0) {
          soundEngine.playWin(resolvedOption === 'seven');
          if (onWinAnnouncementRef.current && totalCost > 0) {
            const effMult = Math.max(1, Math.round(resolvedWin / totalCost));
            onWinAnnouncementRef.current(gameNameRef.current, '🎰', resolvedWin, effMult);
          }
        } else {
          soundEngine.playRoundEnd();
        }

        const topWinners = buildTopWinners(
          resolvedOption,
          resolvedBonus,
          currentUserRef.current.displayName,
          currentUserRef.current.avatar || '/assets/games/lucky-77/player_avatar.jpg',
          totalCost,
          resolvedWin
        );

        const roundData: RoundResultData = {
          roundNumber: roundNumberRef.current,
          winningSliceIndex,
          winningOption: resolvedOption,
          bonusOption: resolvedBonus,
          playerCost: totalCost,
          playerWin: resolvedWin,
          topWinners,
        };
        setLastResult(roundData);

        if (totalCost > 0) {
          setPersonalRecords((prev) => [
            {
              id: `rec-${roundNumberRef.current}-${Date.now()}`,
              roundNumber: roundNumberRef.current,
              result: resolvedOption,
              bonusResult: resolvedBonus,
              bets: { ...currentBets },
              totalCost,
              totalWin: resolvedWin,
              timestamp: Date.now(),
            },
            ...prev.slice(0, 39),
          ]);
        }

        setActiveModal((cur) => (cur === 'none' ? 'goodLuck' : cur));

        resultTimeoutRef.current = window.setTimeout(() => {
          startNewBettingRound();
        }, RESULT_DISPLAY_MS);
      }
    };

    rafRef.current = window.requestAnimationFrame(animateWheel);
  }, [startNewBettingRound]);

  // Countdown during BETTING
  useEffect(() => {
    if (phase !== 'BETTING') return;
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          window.setTimeout(() => triggerSpinSequence(), 80);
          return 0;
        }
        if (prev <= 4) soundEngine.playCountdownTick();
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, triggerSpinSequence]);

  // Organic room bot bets during BETTING
  useEffect(() => {
    if (phase !== 'BETTING') return;
    const interval = window.setInterval(() => {
      const botChip = pickRandomBotChip();
      setPoolBets((prev) => ({ ...prev, [botChip.option]: prev[botChip.option] + botChip.value }));
      spawnChipVisual(botChip.option, botChip.value, false);
    }, 850);
    return () => window.clearInterval(interval);
  }, [phase, spawnChipVisual]);

  const handlePlaceBet = useCallback(
    (option: BetOption) => {
      if (phase !== 'BETTING') {
        showToast('انتظر بدء الجولة القادمة...');
        return;
      }
      const cur = playerBetsRef.current;
      const activeChoices = (['watermelon', 'seven', 'plum'] as BetOption[]).filter(
        (o) => cur[o] > 0
      );
      if (cur[option] === 0 && activeChoices.length >= 2) {
        soundEngine.playClick();
        showToast('يمكنك الرهان على خيارين كحد أقصى في الجولة');
        return;
      }
      if (displayedBalance < selectedChip) {
        showToast('رصيدك غير كافٍ! اضغط + للشحن');
        return;
      }
      soundEngine.playChipPlace();
      setPlayerBets((prev) => ({ ...prev, [option]: prev[option] + selectedChip }));
      setPoolBets((prev) => ({ ...prev, [option]: prev[option] + selectedChip }));
      spawnChipVisual(option, selectedChip, true);
    },
    [phase, displayedBalance, selectedChip, showToast, spawnChipVisual]
  );

  const handleRepeatBet = useCallback(() => {
    if (phase !== 'BETTING') {
      showToast('انتظر مرحلة الرهان...');
      return;
    }
    const needed = lastRoundBets.watermelon + lastRoundBets.seven + lastRoundBets.plum;
    if (needed <= 0) {
      showToast('لا يوجد رهان سابق للتكرار');
      return;
    }
    const cur = playerBetsRef.current;
    const combinedChoices = (['watermelon', 'seven', 'plum'] as BetOption[]).filter(
      (o) => cur[o] + lastRoundBets[o] > 0
    ).length;
    if (combinedChoices > 2) {
      soundEngine.playClick();
      showToast('يمكنك الرهان على خيارين كحد أقصى في الجولة');
      return;
    }
    if (displayedBalance < needed) {
      showToast('الرصيد غير كافٍ لتكرار الرهان');
      return;
    }
    soundEngine.playChipPlace();
    setPlayerBets((prev) => ({
      watermelon: prev.watermelon + lastRoundBets.watermelon,
      seven: prev.seven + lastRoundBets.seven,
      plum: prev.plum + lastRoundBets.plum,
    }));
    setPoolBets((prev) => ({
      watermelon: prev.watermelon + lastRoundBets.watermelon,
      seven: prev.seven + lastRoundBets.seven,
      plum: prev.plum + lastRoundBets.plum,
    }));
    (['watermelon', 'seven', 'plum'] as BetOption[]).forEach((opt) => {
      if (lastRoundBets[opt] > 0) spawnChipVisual(opt, selectedChip, true);
    });
  }, [phase, lastRoundBets, displayedBalance, selectedChip, showToast, spawnChipVisual]);

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    soundEngine.setMuted(nextMuted);
    setIsMuted(nextMuted);
    if (!nextMuted) soundEngine.playClick();
  };

  const hasPreviousBet =
    lastRoundBets.watermelon + lastRoundBets.seven + lastRoundBets.plum > 0;
  const recentStrip = history.slice(0, 8);

  return (
    <div
      dir="ltr"
      className="l77-scope relative w-full max-w-[445px] mx-auto aspect-[576/944] overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.82)] rounded-[18px] border border-amber-400/35 bg-[#15043a] select-none"
      aria-label="Lucky Fruit Wheel 77 Game Stage"
    >
      <img
        src="/assets/games/lucky-77/stage_bg.png"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-fill select-none"
      />

      {/* Top-Left: Back / Exit Button */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          if (phase === 'BETTING' && totalStakedNow > 0) {
            setPlayerBets({ ...EMPTY_BETS });
            showToast('تم استرداد الرهان — اضغط مرة أخرى للخروج');
            return;
          }
          onExit?.();
        }}
        aria-label="العودة لمركز الألعاب"
        className="absolute left-[3.6%] top-[4.1%] z-30 w-[10.8%] aspect-square rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <HudCircleIcon type="back" />
      </button>

      {/* Top-Center: Round Pill */}
      <div className="pointer-events-none absolute left-1/2 top-[4.8%] z-20 -translate-x-1/2">
        <div className="rounded-full border border-[#f5c85c]/65 bg-[#1b064c]/85 px-3.5 py-0.5 shadow-[0_3px_10px_rgba(0,0,0,0.55)] backdrop-blur-[2px]">
          <span className="text-[12px] sm:text-[13.5px] font-bold tracking-wide text-[#ffe88a] tabular-nums whitespace-nowrap">
            Round:{roundNumber}
          </span>
        </div>
      </div>

      {/* Top-Right HUD Stack */}
      <button
        type="button"
        onClick={handleToggleMute}
        aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
        className="absolute right-[14.2%] top-[4.1%] z-30 w-[10.8%] aspect-square rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <HudCircleIcon type={isMuted ? 'soundMuted' : 'sound'} />
      </button>

      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setActiveModal('personalLog');
        }}
        aria-label="My Betting Record"
        className="absolute right-[2.8%] top-[4.1%] z-30 w-[10.8%] aspect-square rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <HudCircleIcon type="profile" />
      </button>

      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setActiveModal('howToPlay');
        }}
        aria-label="How to Play"
        className="absolute right-[2.8%] top-[10.9%] z-30 w-[10.8%] aspect-square rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <HudCircleIcon type="help" />
      </button>

      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setActiveModal('gameHistory');
        }}
        aria-label="Game History"
        className="absolute right-[2.8%] top-[17.6%] z-30 w-[10.8%] aspect-square rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <HudCircleIcon type="history" />
      </button>

      <FruitWheel
        rotationDeg={rotationDeg}
        phase={phase}
        countdown={countdown}
        winningOption={winningOption}
        bonusOption={bonusOption}
        multipliers={resolvedConfig.multipliers}
      />

      {/* Recent Results History Strip */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setActiveModal('gameHistory');
        }}
        aria-label="Open 49-round Game History"
        className="history-strip-bar absolute left-[2.6%] right-[2.6%] z-20 flex items-center justify-between rounded-full px-2.5 cursor-pointer transition hover:brightness-110"
        style={{ top: '61.9%', height: '5.8%' }}
      >
        {recentStrip.map((opt, idx) => (
          <div
            key={`${idx}-${opt}`}
            className={`relative flex h-[78%] aspect-square items-center justify-center rounded-full ${
              idx === 0
                ? 'bg-[#361580]/90 ring-2 ring-[#ffe45e] shadow-[0_0_8px_rgba(255,228,94,0.75)]'
                : 'bg-[#210b59]/65'
            }`}
          >
            {idx === 0 && (
              <div className="pointer-events-none absolute -top-[42%] -left-[22%] h-[58%] z-20">
                <NewBadgeIcon className="h-full w-auto drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]" />
              </div>
            )}
            <img
              src={OPTION_ICONS[opt]}
              alt={opt}
              referrerPolicy="no-referrer"
              draggable={false}
              className="h-[80%] w-[80%] object-contain"
            />
          </div>
        ))}
      </button>

      <BettingPanel
        phase={phase}
        poolBets={poolBets}
        playerBets={playerBets}
        placedChips={placedChips}
        winningOption={winningOption}
        bonusOption={bonusOption}
        multipliers={resolvedConfig.multipliers}
        onPlaceBet={handlePlaceBet}
      />

      {/* Bottom Chips + Repeat + Player Footer */}
      <div
        className="absolute inset-x-[2.2%] bottom-[1.2%] z-20 flex flex-col justify-between"
        style={{ top: '85.7%' }}
      >
        <div className="flex items-center justify-between gap-1.5 px-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {CHIP_VALUES.map((val) => {
              const isSelected = selectedChip === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    soundEngine.playChipSelect();
                    setSelectedChip(val);
                  }}
                  aria-label={`Select ${val} chip`}
                  aria-pressed={isSelected}
                  className={`relative h-[40px] w-[40px] sm:h-[44px] sm:w-[44px] rounded-full transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'chip-selected-ring -translate-y-1 scale-105'
                      : 'opacity-90 hover:opacity-100 hover:-translate-y-0.5 active:scale-95'
                  }`}
                >
                  <CasinoChipIcon value={val} />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleRepeatBet}
            disabled={phase !== 'BETTING' || !hasPreviousBet}
            className="repeat-btn-gloss rounded-full px-3.5 py-2 text-[13px] sm:text-[14px] font-extrabold tracking-wide text-white text-stroke-dark transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Repeat
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-purple-400/25 bg-[#120436]/90 px-2.5 py-1.5 shadow-inner">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={currentUser.avatar || '/assets/games/lucky-77/player_avatar.jpg'}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              draggable={false}
              className="h-8 w-8 shrink-0 rounded-lg border-2 border-[#f4c85a] object-cover shadow"
            />
            <span className="truncate text-[13px] sm:text-[14px] font-bold text-[#f4ecff]">
              {currentUser.displayName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-[#f5c85c]/55 bg-[#230b5c] pl-2 pr-1 py-0.5 shrink-0">
            <GoldCoinIcon className="h-5 w-5 shrink-0" />
            <span className="text-[13.5px] sm:text-[15px] font-extrabold tabular-nums text-[#ffe663] px-1">
              {formatExactCoins(displayedBalance)}
            </span>
            <button
              type="button"
              onClick={openRealWallet}
              aria-label="Add Coins"
              className="h-6 w-6 rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <GoldPlusIcon />
            </button>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="pointer-events-none absolute inset-x-8 top-[54%] z-40 flex justify-center">
          <div className="rounded-lg border border-yellow-300/60 bg-[#14053a]/92 px-3.5 py-1.5 text-center text-[12.5px] font-bold text-yellow-200 shadow-xl">
            {toastMsg}
          </div>
        </div>
      )}

      <GameModals
        activeModal={activeModal}
        onClose={() => setActiveModal('none')}
        history={history}
        lastResult={lastResult}
        personalRecords={personalRecords}
        playerName={currentUser.displayName}
        playerBalance={displayedBalance}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onAddCoins={() => openRealWallet()}
        onUpdateName={() => {}}
        onResetSession={() => setPersonalRecords([])}
      />
    </div>
  );
};
