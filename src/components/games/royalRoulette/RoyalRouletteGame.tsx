import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { BettingGameConfig } from '../../../types';
import {
  BET_ZONES,
  BetRecord,
  BetZoneId,
  CHIPS,
  ChipValue,
  createEmptyBets,
  EUROPEAN_WHEEL_NUMBERS,
  getChipSprite,
  INITIAL_HISTORY_NUMBERS,
  INITIAL_RANKING_PLAYERS,
  PlacedChip,
  RoundPhase,
} from './types/roulette';
import { RouletteWheel } from './components/RouletteWheel';
import { NumberBall } from './components/NumberBall';
import { ResultBanner } from './components/ResultBanner';
import {
  BetHistoryModal,
  DailyRankingModal,
  HowToPlayModal,
  TwentyInningsModal,
} from './components/Modals';
import { casinoAudio } from './utils/sound';

const RESULT_DURATION_MS = 4500;
const MAX_VISUAL_CHIPS_PER_ZONE = 22;

type ActiveModal = 'none' | 'help' | 'innings' | 'ranking' | 'history';

interface RoyalRouletteGameProps {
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

export const RoyalRouletteGame: React.FC<RoyalRouletteGameProps> = ({
  gameConfig,
  onOpenWallet,
  onExit,
  onWinAnnouncement,
}) => {
  const { currentUser, applyGameRoundResult, setActiveModal: setAppModal } = useApp();

  const resolvedConfig = useMemo(() => {
    const r: Partial<NonNullable<typeof gameConfig.rouletteConfig>> = gameConfig.rouletteConfig || {};
    return {
      winRate: Math.max(0, Math.min(100, Math.round(gameConfig.winRatePercent ?? 35))),
      bettingDurationSec: Math.max(10, Math.min(35, Math.round(r.bettingDurationSec ?? 15))),
      zeroMultiplier: Math.max(5, Math.min(100, Math.round(r.zeroMultiplier ?? 36))),
      dozenMultiplier: Math.max(2, Math.min(20, Math.round(r.dozenMultiplier ?? 3))),
      evenMoneyMultiplier: Math.max(2, Math.min(10, Math.round(r.evenMoneyMultiplier ?? 2))),
    };
  }, [gameConfig.winRatePercent, gameConfig.rouletteConfig]);

  const dynamicZones = useMemo(
    () =>
      BET_ZONES.map((z) => {
        const odds =
          z.id === 'zero'
            ? resolvedConfig.zeroMultiplier
            : z.id === '1-12' || z.id === '13-24' || z.id === '25-36'
            ? resolvedConfig.dozenMultiplier
            : resolvedConfig.evenMoneyMultiplier;
        return {
          ...z,
          odds,
          oddsLabel: `1:${odds}`,
        };
      }),
    [resolvedConfig]
  );

  const [selectedChip, setSelectedChip] = useState<ChipValue>(100);
  const [phase, setPhase] = useState<RoundPhase>('BETTING');
  const [countdown, setCountdown] = useState<number>(resolvedConfig.bettingDurationSec);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [spinId, setSpinId] = useState<number>(0);

  const [myBets, setMyBets] = useState<Record<BetZoneId, number>>(createEmptyBets);
  const [otherBets, setOtherBets] = useState<Record<BetZoneId, number>>(createEmptyBets);
  const [placedChips, setPlacedChips] = useState<PlacedChip[]>([]);

  const [winningNumber, setWinningNumber] = useState<number | null>(null);
  const [lastRoundResult, setLastRoundResult] = useState<{
    winningNumber: number;
    myBet: number;
    myGrades: number;
  } | null>(null);

  const [historyNumbers, setHistoryNumbers] = useState<number[]>(INITIAL_HISTORY_NUMBERS);
  const [betRecords, setBetRecords] = useState<BetRecord[]>([]);
  const [myCumulativeWins, setMyCumulativeWins] = useState<number>(0);

  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [muted, setMuted] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const myTotalBet = useMemo(
    () => Object.values(myBets).reduce((sum, val) => sum + val, 0),
    [myBets]
  );

  const displayedBalance = Math.max(0, currentUser.coins - (phase === 'RESULT' ? 0 : myTotalBet));

  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const winningNumberRef = useRef(winningNumber);
  winningNumberRef.current = winningNumber;
  const roundNumberRef = useRef(roundNumber);
  roundNumberRef.current = roundNumber;
  const configRef = useRef(resolvedConfig);
  configRef.current = resolvedConfig;
  const dynamicZonesRef = useRef(dynamicZones);
  dynamicZonesRef.current = dynamicZones;
  const gameNameRef = useRef(gameConfig.nameAr || 'الروليت الملكي');
  gameNameRef.current = gameConfig.nameAr || 'الروليت الملكي';
  const applyGameRoundResultRef = useRef(applyGameRoundResult);
  applyGameRoundResultRef.current = applyGameRoundResult;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 1800);
  }, []);

  const openRealWallet = useCallback(() => {
    if (onOpenWallet) {
      onOpenWallet();
    } else {
      setAppModal('wallet');
    }
  }, [onOpenWallet, setAppModal]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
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

  useEffect(() => {
    if (displayedBalance < selectedChip) {
      const affordable = [...CHIPS].reverse().find((c) => displayedBalance >= c.value);
      if (affordable) setSelectedChip(affordable.value);
    }
  }, [displayedBalance, selectedChip]);

  const tableTotalBet = useMemo(() => {
    const others = Object.values(otherBets).reduce((sum, val) => sum + val, 0);
    return others + myTotalBet;
  }, [otherBets, myTotalBet]);

  const winningZoneIds = useMemo(() => {
    if (phase !== 'RESULT' || winningNumber === null) return new Set<BetZoneId>();
    const set = new Set<BetZoneId>();
    for (const z of dynamicZones) {
      if (z.isWinner(winningNumber)) set.add(z.id);
    }
    return set;
  }, [phase, winningNumber, dynamicZones]);

  const chipsByZone = useMemo(() => {
    const map: Record<BetZoneId, PlacedChip[]> = {
      zero: [],
      '1-12': [],
      '13-24': [],
      '25-36': [],
      red: [],
      black: [],
      odd: [],
      even: [],
    };
    for (const chip of placedChips) map[chip.zoneId].push(chip);
    return map;
  }, [placedChips]);

  const addVisualChip = useCallback((zoneId: BetZoneId, value: ChipValue, isMine: boolean) => {
    const chip: PlacedChip = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      zoneId,
      value,
      xPct: 22 + Math.random() * 56,
      yPct: 32 + Math.random() * 48,
      rotation: Math.floor(Math.random() * 44 - 22),
      isMine,
    };
    setPlacedChips((prev) => {
      const zoneCount = prev.filter((c) => c.zoneId === zoneId).length;
      if (zoneCount >= MAX_VISUAL_CHIPS_PER_ZONE) {
        const idx = prev.findIndex((c) => c.zoneId === zoneId);
        const next = [...prev];
        if (idx !== -1) next.splice(idx, 1);
        return [...next, chip];
      }
      return [...prev, chip];
    });
  }, []);

  // Controlled roulette number selection honoring Admin Dashboard winRatePercent (0-100%)
  const startSpin = useCallback(() => {
    const currentMyBets = myBetsRef.current;
    const totalBet = Object.values(currentMyBets).reduce((s, v) => s + v, 0);
    const zones = dynamicZonesRef.current;
    const winRate = configRef.current.winRate;

    let chosen: number;
    if (totalBet <= 0) {
      chosen = EUROPEAN_WHEEL_NUMBERS[Math.floor(Math.random() * EUROPEAN_WHEEL_NUMBERS.length)];
    } else {
      const calcPayout = (num: number) => {
        let p = 0;
        for (const z of zones) {
          const stake = currentMyBets[z.id];
          if (stake > 0 && z.isWinner(num)) p += stake * z.odds;
        }
        return p;
      };
      const winningNums = EUROPEAN_WHEEL_NUMBERS.filter((n) => calcPayout(n) > 0);
      const losingNums = EUROPEAN_WHEEL_NUMBERS.filter((n) => calcPayout(n) === 0);
      const shouldWin = Math.random() * 100 < winRate;

      if (shouldWin && winningNums.length > 0) {
        chosen = winningNums[Math.floor(Math.random() * winningNums.length)];
      } else if (!shouldWin && losingNums.length > 0) {
        chosen = losingNums[Math.floor(Math.random() * losingNums.length)];
      } else {
        // If every number pays something (e.g. bet both Red & Black + Zero), pick lowest payout on loss
        const sorted = [...EUROPEAN_WHEEL_NUMBERS].sort((a, b) => calcPayout(a) - calcPayout(b));
        chosen = shouldWin
          ? sorted[sorted.length - 1]
          : sorted[0];
      }
    }

    setWinningNumber(chosen);
    setSpinId((id) => id + 1);
    setPhase('SPINNING');
  }, []);

  useEffect(() => {
    if (phase !== 'BETTING') return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          startSpin();
          return 0;
        }
        if (prev <= 4) casinoAudio.playCountdownTick(prev === 2);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, startSpin]);

  useEffect(() => {
    if (phase !== 'BETTING') return;
    const botPool: ChipValue[] = [100, 100, 100, 1000, 1000, 1000, 10000];
    const zonePool: BetZoneId[] = [
      'zero',
      '1-12',
      '1-12',
      '13-24',
      '13-24',
      '25-36',
      '25-36',
      'red',
      'red',
      'black',
      'black',
      'odd',
      'even',
    ];
    const interval = window.setInterval(() => {
      const count = Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const zone = zonePool[Math.floor(Math.random() * zonePool.length)];
        const val = botPool[Math.floor(Math.random() * botPool.length)];
        setOtherBets((prev) => ({ ...prev, [zone]: prev[zone] + val }));
        addVisualChip(zone, val, false);
      }
      casinoAudio.playChipClick(1000, true);
    }, 850);
    return () => window.clearInterval(interval);
  }, [phase, addVisualChip]);

  const handleSpinComplete = useCallback(() => {
    const num = winningNumberRef.current;
    if (num === null) return;
    const currentMyBets = myBetsRef.current;
    const totalBet = Object.values(currentMyBets).reduce((s, v) => s + v, 0);
    let totalPayout = 0;
    for (const zone of dynamicZonesRef.current) {
      const stake = currentMyBets[zone.id];
      if (stake > 0 && zone.isWinner(num)) {
        totalPayout += stake * zone.odds;
      }
    }

    if (totalBet > 0) {
      applyGameRoundResultRef.current({
        betCoins: totalBet,
        winCoins: totalPayout,
        gameName: gameNameRef.current,
      });
    }

    if (totalPayout > 0) {
      setMyCumulativeWins((w) => w + totalPayout);
      casinoAudio.playWinFanfare(totalPayout >= 10000);
      if (onWinAnnouncementRef.current && totalBet > 0) {
        const effMult = Math.max(1, Math.round(totalPayout / totalBet));
        onWinAnnouncementRef.current(gameNameRef.current, '🎡', totalPayout, effMult);
      }
    } else {
      casinoAudio.playResultChime();
    }

    setLastRoundResult({
      winningNumber: num,
      myBet: totalBet,
      myGrades: totalPayout,
    });
    setHistoryNumbers((prev) => [num, ...prev].slice(0, 20));

    if (totalBet > 0) {
      const timestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setBetRecords((prev) => [
        {
          id: `${Date.now()}-${roundNumberRef.current}`,
          roundNumber: roundNumberRef.current,
          winningNumber: num,
          myBet: totalBet,
          myGrades: totalPayout,
          netProfit: totalPayout - totalBet,
          timestamp,
        },
        ...prev.slice(0, 49),
      ]);
    }
    setPhase('RESULT');
  }, []);

  useEffect(() => {
    if (phase !== 'RESULT') return;
    const timeout = window.setTimeout(() => {
      setMyBets(createEmptyBets());
      setOtherBets(createEmptyBets());
      setPlacedChips([]);
      setWinningNumber(null);
      setLastRoundResult(null);
      setRoundNumber((r) => r + 1);
      setCountdown(configRef.current.bettingDurationSec);
      setPhase('BETTING');
    }, RESULT_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  const handlePlaceBet = (zoneId: BetZoneId) => {
    if (phase !== 'BETTING') {
      showToast('انتظر الجولة القادمة للرهان');
      return;
    }
    if (displayedBalance < selectedChip) {
      showToast('الرصيد غير كافٍ — اضغط على رصيدك للشحن');
      return;
    }
    setMyBets((prev) => ({ ...prev, [zoneId]: prev[zoneId] + selectedChip }));
    addVisualChip(zoneId, selectedChip, true);
    casinoAudio.playChipClick(selectedChip, false);
  };

  const handleSelectChip = (chipValue: ChipValue) => {
    if (displayedBalance < chipValue) {
      showToast(`تحتاج إلى ${chipValue.toLocaleString()} عملة لاختيار هذه الفيشة`);
      return;
    }
    setSelectedChip(chipValue);
    casinoAudio.playChipClick(chipValue, true);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    casinoAudio.setMuted(next);
  };

  const handleFastForward = () => {
    if (phase === 'BETTING' && countdown > 1) {
      setCountdown(1);
    }
  };

  const latestNumber = historyNumbers[0] ?? 11;

  return (
    <div
      dir="ltr"
      className="rr-scope relative w-full max-w-[440px] mx-auto min-h-[670px] flex flex-col casino-cosmic-bg overflow-hidden shadow-[0_0_60px_rgba(88,28,135,0.5)] rounded-[24px] border border-amber-400/30 select-none"
    >
      {/* Top-Left Back Button */}
      {onExit && (
        <button
          type="button"
          onClick={() => {
            if (phase === 'BETTING' && myTotalBet > 0) {
              setMyBets(createEmptyBets());
              setPlacedChips((prev) => prev.filter((c) => !c.isMine));
              showToast('تم استرداد الرهان — اضغط مرة أخرى للخروج');
              return;
            }
            onExit();
          }}
          aria-label="العودة لمركز الألعاب"
          className="absolute top-3 left-3 z-30 w-9 h-9 rounded-full flex items-center justify-center bg-black/45 border border-white/20 text-white/90 hover:bg-black/70 active:scale-90 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
      )}

      {/* Top-Right Mute Toggle */}
      <button
        type="button"
        onClick={handleToggleMute}
        aria-label={muted ? 'Unmute casino sound' : 'Mute casino sound'}
        className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full flex items-center justify-center bg-black/35 border border-white/15 text-white/85 hover:text-white hover:bg-black/55 active:scale-90 transition cursor-pointer"
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {/* TOP AREA: ROULETTE WHEEL + FELT TABLE */}
      <div className="relative flex-1 flex flex-col justify-end min-h-0">
        <div
          className="absolute top-2 left-1/2 -translate-x-1/2 w-[310px] h-[240px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(167, 107, 255, 0.36) 0%, rgba(124, 58, 237, 0.12) 55%, transparent 75%)',
          }}
        />

        <div className="relative z-20 pt-2 sm:pt-3 -mb-[98px] sm:-mb-[108px] pointer-events-none">
          <RouletteWheel
            phase={phase}
            winningNumber={winningNumber}
            spinId={spinId}
            onSpinComplete={handleSpinComplete}
          />
        </div>

        {phase === 'RESULT' && lastRoundResult && (
          <ResultBanner
            winningNumber={lastRoundResult.winningNumber}
            myBet={lastRoundResult.myBet}
            myGrades={lastRoundResult.myGrades}
          />
        )}

        <div className="relative z-10 flex-1 flex flex-col rounded-t-[44px] p-[4px] pb-0 casino-gold-rim min-h-0">
          <div className="flex-1 flex flex-col justify-between rounded-t-[40px] casino-felt-surface px-2.5 pt-3 pb-2.5 relative overflow-hidden">
            {/* Upper Felt Row: ? Help & Trophy Ranking */}
            <div className="flex items-start justify-between px-3 pt-4 sm:pt-5 relative z-20">
              <button
                type="button"
                onClick={() => setActiveModal('help')}
                aria-label="How to play"
                className="w-[46px] h-[46px] sm:w-[50px] sm:h-[50px] rounded-full active:scale-90 hover:brightness-110 transition-transform cursor-pointer drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
              >
                <img
                  src="/assets/games/royal-roulette/btn_help.png"
                  alt="How to play"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('ranking')}
                aria-label="Daily Roulette Ranking"
                className="w-[48px] h-[48px] sm:w-[52px] sm:h-[52px] rounded-full active:scale-90 hover:brightness-110 transition-transform cursor-pointer drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
              >
                <img
                  src="/assets/games/royal-roulette/btn_trophy.png"
                  alt="Daily Roulette Ranking"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </button>
            </div>

            {/* Middle Strip: New > | Total/My Bet | Digital Timer */}
            <div className="grid grid-cols-[84px_1fr_76px] items-center gap-1 px-1.5 pt-2 pb-2 relative z-20">
              <button
                type="button"
                onClick={() => setActiveModal('innings')}
                aria-label="Open nearly twenty innings history"
                className="flex flex-col items-center justify-center rounded-md py-1.5 px-2 active:scale-95 transition cursor-pointer"
                style={{
                  background: 'rgba(6, 52, 27, 0.42)',
                  border: '1px solid rgba(114, 240, 165, 0.35)',
                  boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.3)',
                }}
              >
                <span className="text-[13px] font-medium text-white/95 leading-none mb-1.5 tracking-tight">
                  New &gt;
                </span>
                <NumberBall num={latestNumber} size="sm" />
              </button>

              <div className="flex flex-col items-center justify-center text-[13px] sm:text-[14px] leading-snug">
                <div className="flex items-center gap-1.5">
                  <span className="text-white/95 font-medium">Total bet:</span>
                  <span className="font-bold text-[#ffe14d] tabular-nums">{tableTotalBet}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-white/95 font-medium">My bet:</span>
                  <span className="font-bold text-[#ffe14d] tabular-nums">{myTotalBet}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleFastForward}
                title={phase === 'BETTING' ? 'اضغط للدوران فوراً' : 'جاري الدوران'}
                className="timer-housing rounded-lg p-[5px] pt-[7px] w-[70px] ml-auto active:scale-95 transition cursor-pointer"
              >
                <div className="timer-screen rounded-[5px] py-1 flex items-center justify-center">
                  <span
                    className={`font-mono-num text-[22px] font-bold leading-none ${
                      phase === 'BETTING' && countdown <= 3
                        ? 'text-[#ffdf5d] animate-pulse'
                        : 'text-[#66f3ea]'
                    }`}
                    style={{ textShadow: '0 0 8px rgba(79, 243, 232, 0.65)' }}
                  >
                    {phase === 'BETTING'
                      ? String(countdown).padStart(2, '0')
                      : phase === 'SPINNING'
                      ? '--'
                      : '00'}
                  </span>
                </div>
              </button>
            </div>

            {/* 8 BETTING AREAS */}
            <div className="grid grid-cols-4 gap-[7px] px-0.5 pb-1 relative z-20 min-h-[210px]">
              {dynamicZones.map((zone) => {
                const myZoneBet = myBets[zone.id];
                const totalZoneBet = myZoneBet + otherBets[zone.id];
                const isWinner = winningZoneIds.has(zone.id);
                const zoneChips = chipsByZone[zone.id];
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handlePlaceBet(zone.id)}
                    className={`relative rounded-[7px] flex flex-col items-center justify-between py-1.5 px-1 overflow-hidden active:scale-[0.97] transition-transform cursor-pointer ${
                      isWinner ? 'bet-box-winner' : 'bet-box-base'
                    }`}
                  >
                    <div className="relative z-20 text-[11px] sm:text-[12px] font-semibold leading-none tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                      <span className="text-[#dbff57]">{myZoneBet}</span>
                      <span className="text-white">/{totalZoneBet}</span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center justify-center my-auto pointer-events-none select-none">
                      <span
                        className={`font-semibold tracking-tight leading-none text-[#064323]/90 ${
                          zone.label.length >= 5
                            ? 'text-[20px] sm:text-[23px]'
                            : 'text-[24px] sm:text-[28px]'
                        }`}
                      >
                        {zone.label}
                      </span>
                      <span className="text-[17px] sm:text-[19px] font-medium text-[#064323]/85 leading-tight mt-1">
                        {zone.oddsLabel}
                      </span>
                    </div>

                    <div className="absolute inset-0 pointer-events-none z-15">
                      {zoneChips.map((chip) => (
                        <img
                          key={chip.id}
                          src={getChipSprite(chip.value)}
                          alt=""
                          draggable={false}
                          className="absolute w-7 h-7 sm:w-8 sm:h-8 object-contain animate-chip-drop drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
                          style={{
                            left: `${chip.xPct}%`,
                            top: `${chip.yPct}%`,
                            transform: `translate(-50%, -50%) rotate(${chip.rotation}deg)`,
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {toastMessage && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-lg bg-black/80 border border-amber-400/50 text-amber-200 text-xs font-medium whitespace-nowrap shadow-lg animate-modal-pop">
                {toastMessage}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM LEATHER RAIL */}
      <div className="relative z-20 casino-leather-rail px-2.5 py-2.5 flex items-center justify-between gap-1.5 border-t border-amber-500/35">
        <button
          type="button"
          onClick={openRealWallet}
          aria-label={`Balance ${displayedBalance} gold coins`}
          className="flex items-center gap-1.5 pl-0.5 pr-3 py-0.5 rounded-full bg-black/60 border border-white/10 hover:border-amber-400/45 active:scale-95 transition cursor-pointer shrink-0 min-w-[94px]"
        >
          <img
            src="/assets/games/royal-roulette/icon_coin.png"
            alt="Gold coin"
            draggable={false}
            className="w-8 h-8 object-contain drop-shadow"
          />
          <span className="text-[14px] font-semibold text-white tabular-nums tracking-tight">
            {displayedBalance.toLocaleString()}
          </span>
        </button>

        <div className="flex items-center justify-center gap-1 sm:gap-1.5">
          {CHIPS.map((chip) => {
            const canAfford = displayedBalance >= chip.value;
            const isSelected = selectedChip === chip.value && canAfford;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => handleSelectChip(chip.value)}
                aria-label={`Select ${chip.label} chip`}
                aria-pressed={isSelected}
                className={`relative w-[46px] h-[46px] sm:w-[52px] sm:h-[52px] rounded-full transition-transform duration-150 cursor-pointer ${
                  isSelected
                    ? '-translate-y-1.5 scale-110 z-10'
                    : canAfford
                    ? 'hover:-translate-y-0.5 active:scale-95'
                    : 'opacity-85 active:scale-95'
                }`}
                style={
                  isSelected
                    ? { filter: 'drop-shadow(0 0 10px rgba(255, 232, 95, 0.9))' }
                    : { filter: 'drop-shadow(0 3px 5px rgba(0, 0, 0, 0.65))' }
                }
              >
                <img
                  src={canAfford ? chip.activeSprite : chip.disabledSprite}
                  alt={`${chip.label} chip`}
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setActiveModal('history')}
          aria-label="Open betting record"
          className="w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] rounded-full shrink-0 active:scale-90 hover:brightness-110 transition cursor-pointer drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
        >
          <img
            src="/assets/games/royal-roulette/btn_history.png"
            alt="Betting record"
            draggable={false}
            className="w-full h-full object-contain"
          />
        </button>
      </div>

      {/* MODALS */}
      {activeModal === 'help' && <HowToPlayModal onClose={() => setActiveModal('none')} />}
      {activeModal === 'innings' && (
        <TwentyInningsModal history={historyNumbers} onClose={() => setActiveModal('none')} />
      )}
      {activeModal === 'ranking' && (
        <DailyRankingModal
          players={INITIAL_RANKING_PLAYERS}
          myTotalWins={myCumulativeWins}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'history' && (
        <BetHistoryModal records={betRecords} onClose={() => setActiveModal('none')} />
      )}
    </div>
  );
};
