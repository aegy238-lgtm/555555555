import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { sound } from '../utils/audio';
import { BettingGameConfig } from '../types';
import { Trophy, Coins, X } from 'lucide-react';

const FishHunterGame = lazy(() =>
  import('./FishHunterGame').then((m) => ({ default: m.FishHunterGame }))
);
const GoldenFoodWheelGame = lazy(() =>
  import('./foodWheel/GoldenFoodWheelGame').then((m) => ({ default: m.GoldenFoodWheelGame }))
);
const FruitJackpotGame = lazy(() =>
  import('./games/fruitJackpot/FruitJackpotGame').then((m) => ({ default: m.FruitJackpotGame }))
);
const WorldCupGame = lazy(() =>
  import('./games/worldCup/WorldCupGame').then((m) => ({ default: m.WorldCupGame }))
);
const Lucky77HDGame = lazy(() =>
  import('./games/lucky77/Lucky77HDGame').then((m) => ({ default: m.Lucky77HDGame }))
);
const RoyalRouletteGame = lazy(() =>
  import('./games/royalRoulette/RoyalRouletteGame').then((m) => ({ default: m.RoyalRouletteGame }))
);
const DynastyClashGame = lazy(() =>
  import('./games/dynastyClash/DynastyClashGame').then((m) => ({ default: m.DynastyClashGame }))
);

const GameChunkFallback: React.FC = () => (
  <div className="w-full min-h-[380px] flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#0d1222] text-amber-300">
    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
    <span className="text-xs font-bold">جاري تحميل اللعبة...</span>
  </div>
);

type SymbolType = 'watermelon' | 'plum' | '77';

interface WheelSlice {
  index: number;
  symbol: SymbolType;
  bg: string;
  bgDark: string;
}

interface PlacedChip {
  id: string;
  symbol: SymbolType;
  amount: number;
  xPct: number;
  yPct: number;
}

interface WinnerEntry {
  rank: 1 | 2 | 3;
  name: string;
  avatar: string;
  cost: number;
  win: number;
}

// 9 equal 40° slices starting straight up (0° = index 0 inside the golden V-arms), clockwise
const WHEEL_SLICES: WheelSlice[] = [
  { index: 0, symbol: 'plum', bg: '#1349a8', bgDark: '#0c3075' },
  { index: 1, symbol: 'watermelon', bg: '#1c95eb', bgDark: '#106eb8' },
  { index: 2, symbol: 'plum', bg: '#1349a8', bgDark: '#0c3075' },
  { index: 3, symbol: '77', bg: '#ea3ad1', bgDark: '#a71493' },
  { index: 4, symbol: 'watermelon', bg: '#1c95eb', bgDark: '#106eb8' },
  { index: 5, symbol: 'plum', bg: '#1349a8', bgDark: '#0c3075' },
  { index: 6, symbol: 'watermelon', bg: '#1c95eb', bgDark: '#106eb8' },
  { index: 7, symbol: 'plum', bg: '#1349a8', bgDark: '#0c3075' },
  { index: 8, symbol: 'watermelon', bg: '#1c95eb', bgDark: '#106eb8' },
];

const CHIPS = [
  { value: 100, label: '100', outer: '#7c3aed', rim: '#ede9fe', inner: '#6d28d9' },
  { value: 1000, label: '1K', outer: '#ea580c', rim: '#ffedd5', inner: '#c2410c' },
  { value: 10000, label: '10K', outer: '#65a30d', rim: '#ecfccb', inner: '#4d7c0f' },
  { value: 100000, label: '100K', outer: '#2563eb', rim: '#dbeafe', inner: '#1d4ed8' },
] as const;

const MULTIPLIER: Record<SymbolType, number> = {
  watermelon: 2,
  '77': 8,
  plum: 2,
};

const INITIAL_HISTORY_49: SymbolType[] = [
  'plum', 'plum', 'plum', 'watermelon', 'watermelon', 'watermelon', 'plum',
  'watermelon', 'plum', 'plum', 'watermelon', '77', 'plum', 'plum',
  '77', 'plum', 'watermelon', 'plum', 'watermelon', 'plum', 'plum',
  '77', 'plum', '77', 'watermelon', 'watermelon', 'plum', '77',
  'watermelon', 'watermelon', 'watermelon', 'plum', 'plum', 'plum', 'watermelon',
  'plum', '77', 'watermelon', '77', 'watermelon', 'watermelon', 'watermelon',
  'plum', 'watermelon', 'watermelon', 'plum', 'plum', 'watermelon', 'plum',
];

function formatCompactNum(val: number): string {
  if (val <= 0) return '0';
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return val.toLocaleString('en-US');
}

function getChipVisual(amount: number) {
  if (amount >= 100000) return CHIPS[3];
  if (amount >= 10000) return CHIPS[2];
  if (amount >= 1000) return CHIPS[1];
  return CHIPS[0];
}

// High-craft vector Watermelon slice matching screenshot
const WatermelonArtwork: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="wmRindGrad" cx="65%" cy="45%" r="60%">
        <stop offset="0%" stopColor="#84cc16" />
        <stop offset="65%" stopColor="#3f8f22" />
        <stop offset="100%" stopColor="#1b5e18" />
      </radialGradient>
      <radialGradient id="wmFleshGrad" cx="42%" cy="42%" r="65%">
        <stop offset="0%" stopColor="#ff6b81" />
        <stop offset="60%" stopColor="#ef233c" />
        <stop offset="100%" stopColor="#b91c1c" />
      </radialGradient>
    </defs>
    {/* Green outer rind */}
    <ellipse cx="34" cy="33" rx="22" ry="26" transform="rotate(-14 34 33)" fill="url(#wmRindGrad)" stroke="#14532d" strokeWidth="1.5" />
    {/* Dark green watermelon stripes */}
    <path d="M40 10 C49 20, 50 42, 41 55" fill="none" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
    <path d="M47 16 C54 25, 55 39, 47 50" fill="none" stroke="#166534" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    {/* Pale green pith */}
    <ellipse cx="29" cy="33" rx="16.5" ry="22.5" transform="rotate(-14 29 33)" fill="#d9f99d" />
    {/* Red juicy flesh */}
    <ellipse cx="28.5" cy="33" rx="14.5" ry="20.5" transform="rotate(-14 28.5 33)" fill="url(#wmFleshGrad)" />
    {/* Glossy highlight */}
    <ellipse cx="23" cy="24" rx="4" ry="8" transform="rotate(-14 23 24)" fill="#ffffff" opacity="0.22" />
    {/* Black seeds */}
    <ellipse cx="25" cy="23" rx="1.4" ry="2.4" transform="rotate(-25 25 23)" fill="#1c1917" />
    <ellipse cx="31" cy="26" rx="1.4" ry="2.4" transform="rotate(15 31 26)" fill="#1c1917" />
    <ellipse cx="23" cy="33" rx="1.4" ry="2.4" transform="rotate(-10 23 33)" fill="#1c1917" />
    <ellipse cx="32" cy="36" rx="1.4" ry="2.4" transform="rotate(20 32 36)" fill="#1c1917" />
    <ellipse cx="27" cy="43" rx="1.4" ry="2.4" transform="rotate(-5 27 43)" fill="#1c1917" />
  </svg>
);

// High-craft vector Plum fruit with green leaf matching screenshot
const PlumArtwork: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="plumBodyGrad" cx="35%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#9d4edd" />
        <stop offset="45%" stopColor="#5a189a" />
        <stop offset="100%" stopColor="#240046" />
      </radialGradient>
      <linearGradient id="plumLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#a3e635" />
        <stop offset="100%" stopColor="#15803d" />
      </linearGradient>
    </defs>
    {/* Stem */}
    <path d="M35 16 C35 11, 38 7, 41 6" fill="none" stroke="#65a30d" strokeWidth="2.6" strokeLinecap="round" />
    {/* Green Leaf */}
    <path
      d="M36 16 C43 9, 55 12, 57 20 C49 23, 41 21, 36 16 Z"
      fill="url(#plumLeafGrad)"
      stroke="#14532d"
      strokeWidth="1.2"
    />
    <path d="M38 16 C44 15, 50 17, 55 19" fill="none" stroke="#ecfccb" strokeWidth="1" opacity="0.7" />
    {/* Plum body */}
    <ellipse cx="30" cy="36" rx="19" ry="21" transform="rotate(-12 30 36)" fill="url(#plumBodyGrad)" stroke="#1a0033" strokeWidth="1.4" />
    {/* Crease */}
    <path d="M32 18 C28 28, 28 42, 33 53" fill="none" stroke="#1a0033" strokeWidth="1.8" opacity="0.45" strokeLinecap="round" />
    {/* Glossy shine */}
    <ellipse cx="22" cy="27" rx="4.5" ry="8" transform="rotate(-24 22 27)" fill="#e0aaff" opacity="0.38" />
    <circle cx="19.5" cy="23" r="2" fill="#ffffff" opacity="0.55" />
  </svg>
);

// Bold 77 Lucky Emblem matching screenshot
const Lucky77Artwork: React.FC<{ className?: string }> = ({ className = 'w-11 h-9' }) => (
  <svg viewBox="0 0 84 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="lucky77Fill" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ff4dd2" />
        <stop offset="50%" stopColor="#e11d48" />
        <stop offset="100%" stopColor="#9333ea" />
      </linearGradient>
    </defs>
    {/* Left 7 */}
    <g transform="rotate(-10 26 32)">
      <path
        d="M12 14 H42 L25 52 H14 L29 22 H12 Z"
        fill="#facc15"
        stroke="#78350f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M14 16 H40 L24 50 H16 L31 20 H14 Z" fill="url(#lucky77Fill)" />
    </g>
    {/* Right 7 */}
    <g transform="rotate(-10 56 32)">
      <path
        d="M40 16 H70 L53 54 H42 L57 24 H40 Z"
        fill="#facc15"
        stroke="#78350f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M42 18 H68 L52 52 H44 L59 22 H42 Z" fill="url(#lucky77Fill)" />
    </g>
  </svg>
);

const SymbolIcon: React.FC<{ symbol: SymbolType; sizeClass?: string }> = ({ symbol, sizeClass }) => {
  if (symbol === 'watermelon') return <WatermelonArtwork className={sizeClass || 'w-9 h-9'} />;
  if (symbol === 'plum') return <PlumArtwork className={sizeClass || 'w-9 h-9'} />;
  return <Lucky77Artwork className={sizeClass || 'w-11 h-9'} />;
};

// Polar SVG wedge path helper (0° = straight up 12 o'clock)
function describeSector(cx: number, cy: number, r: number, startAngleDeg: number, endAngleDeg: number): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngleDeg));
  const y1 = cy + r * Math.sin(rad(startAngleDeg));
  const x2 = cx + r * Math.cos(rad(endAngleDeg));
  const y2 = cy + r * Math.sin(rad(endAngleDeg));
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
}

export const InteractiveGamesHub: React.FC<{
  compact?: boolean;
  onOpenWallet?: () => void;
  onExitGame?: () => void;
  onWinAnnouncement?: (
    gameName: string,
    gameIcon: string,
    winCoins: number,
    mult: number
  ) => void;
}> = ({ compact = false, onOpenWallet, onExitGame, onWinAnnouncement }) => {
  const {
    currentUser,
    users,
    bettingGames,
    applyGameRoundResult,
    setActiveModal,
    setActiveTab,
  } = useApp();

  const enabledGames = useMemo(
    () => bettingGames.filter((g) => g.enabled),
    [bettingGames]
  );

  const [selectedGameId, setSelectedGameId] = useState<string | null>(() =>
    enabledGames.length === 1 ? enabledGames[0].id : null
  );

  const [recentGameIds, setRecentGameIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_recent_games_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [lobbyRankingOpen, setLobbyRankingOpen] = useState(false);

  const launchGame = (gameId: string) => {
    setSelectedGameId(gameId);
    setRecentGameIds((prev) => {
      const next = [gameId, ...prev.filter((id) => id !== gameId)].slice(0, 6);
      try {
        localStorage.setItem('auravoice_recent_games_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Keep selectedGameId synchronized when admin adds/toggles games
  useEffect(() => {
    if (enabledGames.length === 1) {
      setSelectedGameId(enabledGames[0].id);
    } else if (enabledGames.length > 1 && selectedGameId && !enabledGames.some((g) => g.id === selectedGameId)) {
      setSelectedGameId(null);
    }
  }, [enabledGames, selectedGameId]);

  const activeGame: BettingGameConfig | null = useMemo(() => {
    if (selectedGameId) {
      return enabledGames.find((g) => g.id === selectedGameId) || enabledGames[0] || null;
    }
    return enabledGames[0] || null;
  }, [enabledGames, selectedGameId]);

  // Game round state
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [timeLeft, setTimeLeft] = useState<number>(15);
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [wheelRotation, setWheelRotation] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [bulbTick, setBulbTick] = useState<boolean>(false);

  const [userBets, setUserBets] = useState<Record<SymbolType, number>>({
    watermelon: 0,
    '77': 0,
    plum: 0,
  });
  const [lastRoundBets, setLastRoundBets] = useState<Record<SymbolType, number>>({
    watermelon: 0,
    '77': 0,
    plum: 0,
  });
  const [zonePots, setZonePots] = useState<Record<SymbolType, number>>({
    watermelon: 0,
    '77': 0,
    plum: 0,
  });
  const [placedChips, setPlacedChips] = useState<PlacedChip[]>([]);
  const [history, setHistory] = useState<SymbolType[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_game_77_history_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_HISTORY_49;
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_game_77_history_v2', JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const [lastWinningSymbol, setLastWinningSymbol] = useState<SymbolType>('plum');
  const [lastRoundSummary, setLastRoundSummary] = useState<{ cost: number; win: number }>({
    cost: 0,
    win: 0,
  });

  // Popups ('help' = How to play, 'history' = Game History, 'winners' = Good Luck, 'leaderboard' = Trophy Top Winners)
  const [activePopup, setActivePopup] = useState<
    'none' | 'help' | 'history' | 'winners' | 'leaderboard'
  >('none');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Refs for accurate timer closure & leak-free spin settlement
  const userBetsRef = useRef(userBets);
  userBetsRef.current = userBets;
  const activeGameRef = useRef(activeGame);
  activeGameRef.current = activeGame;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;
  const onOpenWalletRef = useRef(onOpenWallet);
  onOpenWalletRef.current = onOpenWallet;
  const handleStableOpenWallet = useCallback(() => {
    if (onOpenWalletRef.current) onOpenWalletRef.current();
    else setActiveModal('wallet');
  }, [setActiveModal]);
  const handleStableWinAnnouncement = useCallback(
    (gameName: string, icon: string, amountWon: number, mult: number) => {
      onWinAnnouncementRef.current?.(gameName, icon, amountWon, mult);
    },
    []
  );
  const handleDynastyWinAnnouncement = useCallback(
    (amountWon: number, gameName: string) => {
      const mult = activeGameRef.current?.dynastyConfig?.multiplier || 2.9;
      onWinAnnouncementRef.current?.(gameName, '👑', amountWon, mult);
    },
    []
  );
  const applyResultRef = useRef(applyGameRoundResult);
  applyResultRef.current = applyGameRoundResult;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const cumulativeRotationRef = useRef(0);
  const spinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalCurrentBet = userBets.watermelon + userBets['77'] + userBets.plum;
  const availableDisplayCoins = Math.max(0, currentUser.coins - totalCurrentBet);

  // Register popup layers with hardware Back handler
  useEffect(() => {
    if (activePopup !== 'none') {
      window.dispatchEvent(new CustomEvent('auravoice:layer-opened'));
    }
  }, [activePopup]);

  useEffect(() => {
    const handleBack = (e: Event) => {
      if (activePopup !== 'none') {
        e.preventDefault();
        setActivePopup('none');
        return;
      }
      if (enabledGames.length > 1 && selectedGameId) {
        e.preventDefault();
        setSelectedGameId(null);
      }
    };
    window.addEventListener('auravoice:back', handleBack);
    return () => window.removeEventListener('auravoice:back', handleBack);
  }, [activePopup, enabledGames.length, selectedGameId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  // Decorative alternating light bulbs around rim
  useEffect(() => {
    const interval = setInterval(
      () => setBulbTick((prev) => !prev),
      phase === 'spinning' ? 180 : 650
    );
    return () => clearInterval(interval);
  }, [phase]);

  // Subtle background room pot accumulation matching live arena look
  useEffect(() => {
    if (phase !== 'betting') return;
    const potTimer = setInterval(() => {
      setZonePots((prev) => {
        const symbols: SymbolType[] = ['watermelon', '77', 'plum'];
        const pick = symbols[Math.floor(Math.random() * symbols.length)];
        const add = [0, 100, 1000, 1000, 10000][Math.floor(Math.random() * 5)];
        return add > 0 ? { ...prev, [pick]: prev[pick] + add } : prev;
      });
    }, 1100);
    return () => clearInterval(potTimer);
  }, [phase]);

  // Start round spin & settlement safely using refs (never cancelled by phase state change)
  const startSpinAndSettle = () => {
    if (phaseRef.current !== 'betting' || !activeGameRef.current) return;

    phaseRef.current = 'spinning';
    setPhase('spinning');
    const betsSnapshot = { ...userBetsRef.current };
    const totalBet = betsSnapshot.watermelon + betsSnapshot['77'] + betsSnapshot.plum;
    if (totalBet > 0) {
      setLastRoundBets(betsSnapshot);
    }

    // Choose winning wheel slice according to Admin 0% - 100% win rate slider
    const winChance = activeGameRef.current?.winRatePercent ?? 35;
    const betSymbols = (Object.keys(betsSnapshot) as SymbolType[]).filter(
      (s) => betsSnapshot[s] > 0
    );

    let chosenSlice: WheelSlice;
    if (betSymbols.length > 0) {
      const playerShouldWin = Math.random() * 100 < winChance;
      if (playerShouldWin) {
        const winningPool = WHEEL_SLICES.filter((s) => betSymbols.includes(s.symbol));
        chosenSlice = winningPool[Math.floor(Math.random() * winningPool.length)] || WHEEL_SLICES[0];
      } else {
        const losingPool = WHEEL_SLICES.filter((s) => !betSymbols.includes(s.symbol));
        if (losingPool.length > 0) {
          chosenSlice = losingPool[Math.floor(Math.random() * losingPool.length)];
        } else {
          // Player bet on all 3 symbols; pick lowest payout symbol
          const lowestSymbol = betSymbols.sort(
            (a, b) => betsSnapshot[a] * MULTIPLIER[a] - betsSnapshot[b] * MULTIPLIER[b]
          )[0];
          const fallbackPool = WHEEL_SLICES.filter((s) => s.symbol === lowestSymbol);
          chosenSlice = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || WHEEL_SLICES[0];
        }
      }
    } else {
      chosenSlice = WHEEL_SLICES[Math.floor(Math.random() * WHEEL_SLICES.length)];
    }

    // Center of slice i sits at i * 40° clockwise; rotating wheel by (360 - i * 40°) places it under top V-arms!
    const targetSectorAngle = (360 - chosenSlice.index * 40) % 360;
    const currentMod = ((cumulativeRotationRef.current % 360) + 360) % 360;
    let deltaToTarget = targetSectorAngle - currentMod;
    if (deltaToTarget <= 0) deltaToTarget += 360;
    const nextRotation = cumulativeRotationRef.current + 360 * 5 + deltaToTarget;
    cumulativeRotationRef.current = nextRotation;
    setWheelRotation(nextRotation);

    if (soundEnabledRef.current) {
      sound.playSlotTick();
    }

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = setTimeout(() => {
      const winSymbol = chosenSlice.symbol;
      const winCoins = betsSnapshot[winSymbol] * MULTIPLIER[winSymbol];

      if (totalBet > 0) {
        applyResultRef.current({
          betCoins: totalBet,
          winCoins,
          gameName: activeGameRef.current?.nameAr || 'عجلة الفواكه 77',
        });
      }

      setLastWinningSymbol(winSymbol);
      setLastRoundSummary({ cost: totalBet, win: winCoins });
      setHistory((prev) => [winSymbol, ...prev].slice(0, 49));
      phaseRef.current = 'result';
      setPhase('result');

      if (winCoins > 0) {
        if (soundEnabledRef.current) {
          sound.playWinChime();
        }
        const iconEmoji =
          winSymbol === '77' ? '🎰' : winSymbol === 'watermelon' ? '🍉' : '🫐';
        onWinAnnouncementRef.current?.(
          activeGameRef.current?.nameAr || 'عجلة الفواكه 77',
          iconEmoji,
          winCoins,
          MULTIPLIER[winSymbol]
        );
        setActivePopup('winners');
      }

      if (nextRoundTimeoutRef.current) clearTimeout(nextRoundTimeoutRef.current);
      nextRoundTimeoutRef.current = setTimeout(() => {
        setActivePopup((prevPopup) => (prevPopup === 'winners' ? 'none' : prevPopup));
        setUserBets({ watermelon: 0, '77': 0, plum: 0 });
        setZonePots({ watermelon: 0, '77': 0, plum: 0 });
        setPlacedChips([]);
        phaseRef.current = 'betting';
        setPhase('betting');
        setTimeLeft(15);
      }, 3200);
    }, 4200);
  };

  // Cleanup active timeouts cleanly on unmount or game switch
  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
      if (nextRoundTimeoutRef.current) clearTimeout(nextRoundTimeoutRef.current);
    };
  }, [activeGame?.id]);

  // Countdown tick every second during betting phase
  useEffect(() => {
    if (!activeGame) return;

    const timer = setInterval(() => {
      if (phaseRef.current !== 'betting') return;
      setTimeLeft((prev) => {
        if (prev > 1) return prev - 1;
        startSpinAndSettle();
        return 0;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeGame?.id]);

  const handlePlaceBet = (symbol: SymbolType) => {
    if (phase !== 'betting') {
      showToast('انتظر بدء الجولة الجديدة...');
      return;
    }
    if (availableDisplayCoins < selectedChip) {
      showToast('رصيد الكوينزات غير كافٍ — تواصل مع وكيل شحن أو اشحن المحفظة.');
      return;
    }

    if (soundEnabled) {
      sound.playMicClick(true);
    }

    setUserBets((prev) => ({
      ...prev,
      [symbol]: prev[symbol] + selectedChip,
    }));
    setZonePots((prev) => ({
      ...prev,
      [symbol]: prev[symbol] + selectedChip,
    }));
    setPlacedChips((prev) => [
      ...prev.filter((c) => c.symbol !== symbol).concat(
        prev.filter((c) => c.symbol === symbol).slice(-7)
      ),
      {
        id: `chip_${Date.now()}_${Math.random()}`,
        symbol,
        amount: selectedChip,
        xPct: 26 + Math.random() * 48,
        yPct: 28 + Math.random() * 44,
      },
    ]);
  };

  const handleRepeatBet = () => {
    if (phase !== 'betting') {
      showToast('التكرار متاح أثناء وقت الرهان فقط');
      return;
    }
    const lastTotal = lastRoundBets.watermelon + lastRoundBets['77'] + lastRoundBets.plum;
    if (lastTotal <= 0) {
      showToast('لا يوجد رهان سابق لتكراره');
      return;
    }
    if (availableDisplayCoins < lastTotal) {
      showToast('رصيدك الحالي لا يكفي لتكرار الرهان السابق');
      return;
    }
    if (soundEnabled) {
      sound.playMicClick(true);
    }

    setUserBets((prev) => ({
      watermelon: prev.watermelon + lastRoundBets.watermelon,
      '77': prev['77'] + lastRoundBets['77'],
      plum: prev.plum + lastRoundBets.plum,
    }));
    setZonePots((prev) => ({
      watermelon: prev.watermelon + lastRoundBets.watermelon,
      '77': prev['77'] + lastRoundBets['77'],
      plum: prev.plum + lastRoundBets.plum,
    }));

    const nextChips: PlacedChip[] = [];
    (['watermelon', '77', 'plum'] as SymbolType[]).forEach((sym) => {
      if (lastRoundBets[sym] > 0) {
        nextChips.push({
          id: `rep_${sym}_${Date.now()}`,
          symbol: sym,
          amount: lastRoundBets[sym],
          xPct: 32 + Math.random() * 36,
          yPct: 32 + Math.random() * 36,
        });
      }
    });
    setPlacedChips((prev) => [...prev, ...nextChips].slice(-24));
  };

  const handleBackPress = () => {
    if (activePopup !== 'none') {
      setActivePopup('none');
      return;
    }
    if (enabledGames.length > 1 && selectedGameId) {
      setSelectedGameId(null);
      return;
    }
    setActiveModal('none');
    if (!compact) {
      setActiveTab('room');
    }
  };

  // Top 3 podium winners built dynamically from real app users + current user round result
  const podiumWinners: WinnerEntry[] = useMemo(() => {
    const others = users.filter((u) => u.id !== currentUser.id).slice(0, 3);
    const mult = MULTIPLIER[lastWinningSymbol];
    const userEntry: WinnerEntry | null =
      lastRoundSummary.win > 0
        ? {
            rank: 1,
            name: currentUser.displayName,
            avatar: currentUser.avatar,
            cost: lastRoundSummary.cost,
            win: lastRoundSummary.win,
          }
        : null;

    const candidates: Omit<WinnerEntry, 'rank'>[] = others.map((u, idx) => {
      const baseCost = [40000, 15000, 7000][idx % 3];
      return {
        name: u.displayName,
        avatar: u.avatar,
        cost: baseCost,
        win: Math.round(baseCost * (mult === 8 ? 2.5 : 1.4)),
      };
    });

    if (userEntry) {
      candidates.unshift({
        name: userEntry.name,
        avatar: userEntry.avatar,
        cost: userEntry.cost,
        win: userEntry.win,
      });
    }

    const sorted = candidates.sort((a, b) => b.win - a.win).slice(0, 3);
    while (sorted.length < 3) {
      sorted.push({
        name: currentUser.displayName,
        avatar: currentUser.avatar,
        cost: 0,
        win: 0,
      });
    }
    return [
      { ...sorted[0], rank: 1 },
      { ...sorted[1], rank: 2 },
      { ...sorted[2], rank: 3 },
    ];
  }, [users, currentUser, lastWinningSymbol, lastRoundSummary]);

  if (enabledGames.length === 0) {
    return (
      <div className="rounded-3xl bg-[#160836] border border-purple-500/30 p-8 text-center text-white space-y-3">
        <div className="text-4xl">🎰</div>
        <p className="text-sm font-bold text-purple-200">
          لا توجد ألعاب مفعلة حالياً — يمكن تفعيل الألعاب من لوحة التحكم.
        </p>
      </div>
    );
  }

  // Redesigned Game Center ("مركز الألعاب") matching bronze-gold arcade lobby UI
  if (enabledGames.length > 1 && !selectedGameId) {
    const recentGamesList: BettingGameConfig[] = [];
    for (const rid of recentGameIds) {
      const match = enabledGames.find((g) => g.id === rid);
      if (match && !recentGamesList.some((x) => x.id === match.id)) {
        recentGamesList.push(match);
      }
    }
    for (const fallbackGame of enabledGames) {
      if (recentGamesList.length >= 3) break;
      if (!recentGamesList.some((x) => x.id === fallbackGame.id)) {
        recentGamesList.push(fallbackGame);
      }
    }
    const recentTop3 = recentGamesList.slice(0, 3);
    const recRow1 = enabledGames.slice(0, 4);
    const recRow2Side = enabledGames.slice(4, 6);
    const recRest = enabledGames.slice(6);
    const bottomDockShortcuts = enabledGames.slice(0, 2);

    const renderSquareGameThumb = (g: BettingGameConfig, compactBadge = false) => {
      const bgClass =
        g.engine === 'fish_hunter'
          ? 'bg-gradient-to-br from-[#0ea5e9] via-[#0369a1] to-[#082f49]'
          : g.engine === 'golden_food_wheel'
          ? 'bg-gradient-to-br from-[#fde047] via-[#f97316] to-[#c2410c]'
          : g.engine === 'fruit_jackpot_arcade'
          ? 'bg-gradient-to-br from-[#d946ef] via-[#7e22ce] to-[#3b0764]'
          : g.engine === 'world_cup_arena'
          ? 'bg-gradient-to-br from-[#10b981] via-[#047857] to-[#064e3b]'
          : g.engine === 'lucky_fruit_wheel_77'
          ? 'bg-gradient-to-br from-[#ec4899] via-[#9333ea] to-[#3b0764]'
          : g.engine === 'royal_roulette'
          ? 'bg-gradient-to-br from-[#22c55e] via-[#15803d] to-[#052e16]'
          : g.engine === 'dynasty_clash'
          ? 'bg-gradient-to-br from-[#dc2626] via-[#991b1b] to-[#450a0a]'
          : 'bg-gradient-to-br from-[#f59e0b] via-[#b45309] to-[#451a03]';

      return (
        <div
          className={`relative aspect-square w-full rounded-2xl overflow-hidden border border-amber-300/45 shadow-[0_6px_14px_rgba(0,0,0,0.45)] group-hover:scale-[1.03] transition-transform duration-200 ${bgClass}`}
        >
          {/* Glossy top arcade highlight */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent z-20" />
          {g.coverUrl ? (
            <img
              src={g.coverUrl}
              alt={g.nameAr}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : g.engine === 'fish_hunter' ? (
            <div className="w-full h-full flex items-center justify-center relative p-1.5">
              <img
                src="/assets/fish-hunter/fish_golden_whale.png"
                alt={g.nameAr}
                className="w-[84%] h-[84%] object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
              />
            </div>
          ) : g.engine === 'golden_food_wheel' ? (
            <div className="w-full h-full flex items-center justify-center relative p-1.5">
              <div className="w-[78%] h-[78%] rounded-full bg-[#fffbe6] border-2 border-[#ff9800] p-1.5 flex items-center justify-center shadow-lg">
                <img
                  src="/assets/food-wheel/icons/pizza.png"
                  alt={g.nameAr}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          ) : g.engine === 'fruit_jackpot_arcade' ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 relative p-1.5">
              <img
                src="/assets/games/fruit-jackpot/sprites/jackpot_header.png"
                alt={g.nameAr}
                className="w-[88%] h-[42%] object-contain drop-shadow-[0_2px_6px_rgba(250,204,21,0.65)]"
              />
              <div className="flex items-center justify-center gap-1">
                <img
                  src="/assets/games/fruit-jackpot/sprites/fruit_cherry.png"
                  alt=""
                  className="w-5 h-5 object-contain"
                />
                <img
                  src="/assets/games/fruit-jackpot/sprites/fruit_watermelon.png"
                  alt=""
                  className="w-5 h-5 object-contain"
                />
              </div>
            </div>
          ) : g.engine === 'world_cup_arena' ? (
            <div className="w-full h-full flex items-center justify-center relative p-1.5">
              <img
                src="/assets/games/world-cup/trophy.png"
                alt={g.nameAr}
                className="w-[78%] h-[86%] object-contain drop-shadow-[0_4px_10px_rgba(250,204,21,0.6)]"
              />
            </div>
          ) : g.engine === 'lucky_fruit_wheel_77' ? (
            <div className="w-full h-full flex items-center justify-center relative p-1.5">
              <img
                src="/assets/games/lucky-77/icon_77_large.png"
                alt={g.nameAr}
                className="w-[84%] h-[84%] object-contain drop-shadow-[0_4px_10px_rgba(236,72,153,0.65)]"
              />
            </div>
          ) : g.engine === 'royal_roulette' ? (
            <div className="w-full h-full flex items-center justify-center relative p-1.5">
              <img
                src="/assets/games/royal-roulette/wheel_outer.png"
                alt={g.nameAr}
                className="w-[86%] h-[86%] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
              />
            </div>
          ) : g.engine === 'dynasty_clash' ? (
            <div className="w-full h-full relative">
              <img
                src="/assets/games/dynasty-clash/commander_cao_cao_1797602665313.jpg"
                alt={g.nameAr}
                className="w-full h-full object-cover object-top"
              />
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className={compactBadge ? 'text-xl' : 'text-3xl'}>🎰</span>
            </div>
          )}
          {/* Inner glossy border */}
          <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/25 z-30" />
        </div>
      );
    };

    const topPodiumPreviewUsers = [
      podiumWinners[1] || { name: currentUser.displayName, avatar: currentUser.avatar, rank: 2 },
      podiumWinners[0] || { name: currentUser.displayName, avatar: currentUser.avatar, rank: 1 },
      podiumWinners[2] || { name: currentUser.displayName, avatar: currentUser.avatar, rank: 3 },
    ];

    return (
      <div
        dir="rtl"
        className="relative rounded-[26px] bg-gradient-to-b from-[#2f2014] via-[#26190f] to-[#1d130a] border border-amber-400/25 p-3 pt-4 text-[#f8ede0] space-y-3 shadow-[0_18px_48px_rgba(0,0,0,0.75)]"
      >
        {/* Top Ornate Diamond Crest & Title Header */}
        <div className="relative flex flex-col items-center pb-1">
          <div className="w-7 h-7 rounded-lg rotate-45 bg-gradient-to-br from-[#fef08a] via-[#f59e0b] to-[#dc2626] p-[2px] shadow-[0_0_16px_rgba(245,158,11,0.6)] -mt-7 mb-2 flex items-center justify-center">
            <div className="w-full h-full rounded-[5px] bg-gradient-to-tr from-[#e11d48] to-[#fbbf24] flex items-center justify-center -rotate-45 text-[11px]">
              ♦️
            </div>
          </div>
          <div className="flex items-center justify-center gap-2">
            <span className="text-[11px] text-amber-300/75">══✦</span>
            <h3 className="text-[16px] font-black tracking-wide text-[#f6e3ba] drop-shadow">
              مركز الألعاب
            </h3>
            <span className="text-[11px] text-amber-300/75">✦══</span>
          </div>
        </div>

        {/* 1. RECENTLY PLAYED PANEL ("لعبت مؤخراً") */}
        <section className="rounded-2xl bg-[#3c2b1e]/92 border border-white/[0.06] p-3 space-y-2.5 shadow-inner">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-black text-[#f5e7d6]">لعبت مؤخراً</h4>
            <span className="text-[10px] font-bold text-amber-200/70 tabular-nums">
              {recentTop3.length} ألعاب
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {recentTop3.map((g) => (
              <button
                key={`recent_${g.id}`}
                type="button"
                onClick={() => launchGame(g.id)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition-transform"
              >
                <div className="w-full max-w-[82px] mx-auto">{renderSquareGameThumb(g)}</div>
                <span className="text-[11px] font-bold text-[#efe0cd] truncate w-full text-center">
                  {g.nameAr}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 2. RECOMMENDED GAMES PANEL ("توصيات الألعاب") */}
        <section className="rounded-2xl bg-[#3c2b1e]/92 border border-white/[0.06] p-3 space-y-2.5 shadow-inner">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-black text-[#f5e7d6]">توصيات الألعاب</h4>
            <span className="text-[10px] font-bold text-amber-200/70 tabular-nums">
              الكل ({enabledGames.length})
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 items-start">
            {/* Row 1: First 4 Square Arcade Game Icons */}
            {recRow1.map((g) => (
              <button
                key={`rec1_${g.id}`}
                type="button"
                onClick={() => launchGame(g.id)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition-transform"
              >
                {renderSquareGameThumb(g)}
                <span className="text-[10.5px] font-bold text-[#efe0cd] truncate w-full text-center">
                  {g.nameAr}
                </span>
              </button>
            ))}

            {/* Row 2 Right (RTL Col 1-2): Side Game Icons */}
            {recRow2Side.map((g) => (
              <button
                key={`rec2_${g.id}`}
                type="button"
                onClick={() => launchGame(g.id)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition-transform"
              >
                {renderSquareGameThumb(g)}
                <span className="text-[10.5px] font-bold text-[#efe0cd] truncate w-full text-center">
                  {g.nameAr}
                </span>
              </button>
            ))}

            {/* Row 2 Left (RTL Col 3-4, 2 Columns Wide): Pastel Winners List Card ("قائمة") */}
            <button
              type="button"
              onClick={() => setLobbyRankingOpen(true)}
              className="col-span-2 h-[82px] sm:h-[88px] rounded-2xl bg-gradient-to-br from-[#d9e9ff] via-[#e7d8ff] to-[#c4d8ff] border border-white/70 p-2 relative overflow-hidden flex flex-col justify-between shadow-md active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[11px] font-black text-[#472c6b] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]">
                  قائمة
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white/60 text-[#4c1d95]">
                  🏆 الصدارة
                </span>
              </div>
              <div className="flex items-end justify-center gap-1.5 pb-0.5">
                {topPodiumPreviewUsers.map((entry, idx) => {
                  const isFirst = idx === 1;
                  return (
                    <div
                      key={idx}
                      className={`relative flex flex-col items-center ${isFirst ? '-translate-y-1.5' : ''}`}
                    >
                      <span className="text-[10px] leading-none -mb-1 z-10">
                        {isFirst ? '👑' : idx === 0 ? '🥈' : '🥉'}
                      </span>
                      <img
                        src={entry.avatar || currentUser.avatar}
                        alt={entry.name}
                        referrerPolicy="no-referrer"
                        className={`${
                          isFirst ? 'w-9 h-9 ring-2 ring-[#facc15]' : 'w-7 h-7 ring-2 ring-white'
                        } rounded-full object-cover bg-slate-800 shadow`}
                      />
                    </div>
                  );
                })}
              </div>
            </button>

            {/* Row 3+: Any Additional Enabled Games */}
            {recRest.map((g) => (
              <button
                key={`rec_more_${g.id}`}
                type="button"
                onClick={() => launchGame(g.id)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition-transform"
              >
                {renderSquareGameThumb(g)}
                <span className="text-[10.5px] font-bold text-[#efe0cd] truncate w-full text-center">
                  {g.nameAr}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 3. BOTTOM BRONZE CAPSULE BAR (Coins + Quick-Launch Featured Slots) */}
        <div className="rounded-[20px] border border-amber-400/35 bg-gradient-to-r from-[#5a371a] via-[#482b14] to-[#623c1d] px-3 py-2 flex items-center justify-between gap-2 shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={onOpenWallet || (() => setActiveModal('wallet'))}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/25 border border-amber-300/30 hover:bg-black/35 active:scale-95 transition"
          >
            <Coins className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs font-black font-mono tabular-nums text-amber-200">
              {formatCompactNum(availableDisplayCoins)}
            </span>
            <span className="w-4 h-4 rounded-full bg-amber-400 text-[#3b1f08] font-black text-xs flex items-center justify-center leading-none">
              +
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {bottomDockShortcuts.map((g) => (
              <button
                key={`dock_${g.id}`}
                type="button"
                onClick={() => launchGame(g.id)}
                className="flex flex-col items-center gap-0.5 group active:scale-95 transition-transform"
              >
                <div className="w-10 h-10">{renderSquareGameThumb(g, true)}</div>
                <span className="text-[9.5px] font-bold text-[#f3dfc4] max-w-[56px] truncate">
                  {g.nameAr}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Winners List Modal when tapping "قائمة" */}
        {lobbyRankingOpen && (
          <div
            className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLobbyRankingOpen(false)}
          >
            <div
              className="w-full max-w-[350px] rounded-3xl bg-gradient-to-b from-[#332215] to-[#1e130b] border border-amber-400/45 p-4 text-white space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-300" />
                  <h4 className="text-sm font-black text-amber-200">قائمة كبار الفائزين</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setLobbyRankingOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-amber-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto">
                {users
                  .slice()
                  .sort((a, b) => (b.coins || 0) - (a.coins || 0))
                  .slice(0, 8)
                  .map((u, idx) => (
                    <div
                      key={u.id}
                      className="rounded-xl bg-white/[0.06] border border-white/[0.08] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-amber-400 text-slate-950'
                              : idx === 1
                              ? 'bg-slate-200 text-slate-900'
                              : idx === 2
                              ? 'bg-orange-400 text-slate-950'
                              : 'bg-white/10 text-amber-100'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <img
                          src={u.avatar}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-amber-300/40 shrink-0"
                        />
                        <span className="text-xs font-bold text-white truncate">
                          {u.displayName}
                        </span>
                      </div>
                      <span className="text-xs font-black font-mono tabular-nums text-amber-300 shrink-0">
                        {formatCompactNum(u.coins)} 🪙
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeGame?.engine === 'fish_hunter') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <FishHunterGame
          gameConfig={activeGame}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={() => {
            if (enabledGames.length > 1) {
              setSelectedGameId(null);
            } else if (onExitGame) {
              onExitGame();
            } else {
              setActiveModal('none');
              if (!compact) setActiveTab('room');
            }
          }}
        />
      </Suspense>
    );
  }

  if (activeGame?.engine === 'golden_food_wheel') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <GoldenFoodWheelGame
          gameConfig={activeGame}
          compact={compact}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={() => {
            if (enabledGames.length > 1) {
              setSelectedGameId(null);
            } else if (onExitGame) {
              onExitGame();
            } else {
              setActiveModal('none');
              if (!compact) setActiveTab('room');
            }
          }}
        />
      </Suspense>
    );
  }

  const handleExitActiveGame = () => {
    if (enabledGames.length > 1) {
      setSelectedGameId(null);
    } else if (onExitGame) {
      onExitGame();
    } else {
      setActiveModal('none');
      if (!compact) setActiveTab('room');
    }
  };

  if (activeGame?.engine === 'fruit_jackpot_arcade') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <FruitJackpotGame
          gameConfig={activeGame}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={handleExitActiveGame}
        />
      </Suspense>
    );
  }

  if (activeGame?.engine === 'world_cup_arena') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <WorldCupGame
          gameConfig={activeGame}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={handleExitActiveGame}
        />
      </Suspense>
    );
  }

  if (activeGame?.engine === 'lucky_fruit_wheel_77') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <Lucky77HDGame
          gameConfig={activeGame}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={handleExitActiveGame}
        />
      </Suspense>
    );
  }

  if (activeGame?.engine === 'royal_roulette') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <RoyalRouletteGame
          gameConfig={activeGame}
          onOpenWallet={onOpenWallet}
          onWinAnnouncement={onWinAnnouncement}
          onExit={handleExitActiveGame}
        />
      </Suspense>
    );
  }

  if (activeGame?.engine === 'dynasty_clash') {
    return (
      <Suspense fallback={<GameChunkFallback />}>
        <DynastyClashGame
          gameConfig={activeGame}
          onOpenWallet={handleStableOpenWallet}
          onWinAnnouncement={handleDynastyWinAnnouncement}
          onExit={handleExitActiveGame}
        />
      </Suspense>
    );
  }

  return (
    <div
      dir="ltr"
      className={`relative w-full max-w-[430px] mx-auto overflow-hidden rounded-[22px] select-none text-white shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-[#6d28d9]/60 ${
        compact ? 'min-h-[515px]' : 'min-h-[580px]'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, #441693 0%, #240854 45%, #11032c 82%, #09011a 100%)',
      }}
    >
      {/* Theater Curtains & Glowing Columns Background */}
      <svg
        viewBox="0 0 400 640"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="curtainLeft" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1b0644" />
            <stop offset="45%" stopColor="#320b6d" />
            <stop offset="100%" stopColor="#1a0542" />
          </linearGradient>
          <linearGradient id="pillarGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#312e81" />
            <stop offset="50%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
          <radialGradient id="stageFloorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.5" />
            <stop offset="70%" stopColor="#2563eb" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#09011a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Top draped velvet curtains */}
        <path d="M0 0 H145 C115 110, 82 220, 42 320 L0 360 Z" fill="url(#curtainLeft)" opacity="0.92" />
        <path d="M400 0 H255 C285 110, 318 220, 358 320 L400 360 Z" fill="url(#curtainLeft)" opacity="0.92" />
        <path d="M0 0 Q100 135 200 115 Q300 135 400 0 Z" fill="#230750" opacity="0.9" />
        <path d="M45 0 Q120 95 200 80 Q280 95 355 0" fill="none" stroke="#6d28d9" strokeWidth="2" opacity="0.45" />
        {/* Left & Right Stage Pillars */}
        <rect x="8" y="135" width="46" height="390" rx="6" fill="url(#pillarGrad)" opacity="0.72" />
        <rect x="346" y="135" width="46" height="390" rx="6" fill="url(#pillarGrad)" opacity="0.72" />
        <rect x="2" y="128" width="58" height="14" rx="4" fill="#6366f1" opacity="0.8" />
        <rect x="340" y="128" width="58" height="14" rx="4" fill="#6366f1" opacity="0.8" />
        {/* Glowing Stage Floor */}
        <ellipse cx="200" cy="495" rx="220" ry="95" fill="url(#stageFloorGlow)" />
      </svg>

      {/* Main Vertical Stack */}
      <div className="relative z-10 flex flex-col justify-between min-h-[inherit] pt-2.5">
        {/* TOP HEADER BAR (Back + Signal Left | Audio + Winners + Help + History Right) */}
        <div className="px-3 flex items-start justify-between">
          {/* Top-Left: Back Button + Green Wi-Fi Signal */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={handleBackPress}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center active:scale-95 transition-transform"
              title="رجوع"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                <path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" />
              </svg>
            </button>

            <div className="flex flex-col items-center">
              <svg viewBox="0 0 28 22" className="w-6 h-5" aria-hidden="true">
                <path d="M3 8 C9 2, 19 2, 25 8" fill="none" stroke="#22c55e" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M7 12 C11 8, 17 8, 21 12" fill="none" stroke="#22c55e" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="14" cy="17.5" r="2.2" fill="#22c55e" />
              </svg>
              <span className="text-[10px] font-bold text-[#a3e635] -mt-0.5 font-mono">76ms</span>
            </div>
          </div>

          {/* Center Switch Button ONLY when multiple betting games are enabled */}
          {enabledGames.length > 1 && activeGame ? (
            <button
              type="button"
              onClick={() => setSelectedGameId(null)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1e0b43]/80 border border-[#a855f7]/50 text-[11px] font-bold text-amber-200 shadow-md"
            >
              {activeGame.coverUrl && (
                <img
                  src={activeGame.coverUrl}
                  alt={activeGame.nameAr}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover border border-amber-400"
                />
              )}
              <span>{activeGame.nameAr}</span>
            </button>
          ) : (
            <div />
          )}

          {/* Top-Right: Speaker + Winners + Question + History */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center active:scale-95 transition-transform"
                title="الصوت"
              >
                {soundEnabled ? (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white/80" fill="currentColor">
                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActivePopup('winners')}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center active:scale-95 transition-transform"
                title="Good Luck Winners"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h10.5c-.32-.62-.5-1.3-.5-2 0-1.44.71-2.72 1.81-3.51C14.74 14.18 13.34 14 12 14zm6.5 0c-1.93 0-3.5 1.57-3.5 3.5S16.57 21 18.5 21 22 19.43 22 17.5 20.43 14 18.5 14zm.75 4h-1.25v-2.25h.75v1.5h1.25V18h-.75z" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActivePopup('help')}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center font-black text-xl text-white active:scale-95 transition-transform"
              title="How to play"
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => setActivePopup('leaderboard')}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center active:scale-95 transition-transform"
              title="لوحة المتصدرين (كأس 77)"
            >
              <Trophy className="w-5 h-5 text-amber-300" />
            </button>

            <button
              type="button"
              onClick={() => setActivePopup('history')}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#e879f9] via-[#a21caf] to-[#6b21a8] border-[2.5px] border-[#e9d5ff] shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center active:scale-95 transition-transform"
              title="Game History"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                <path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h7.2c-.73-.81-1.2-1.87-1.2-3 0-2.49 2.01-4.5 4.5-4.5.89 0 1.71.26 2.41.7L19 7l-5-5zm-1 7V3.5L18.5 9H13zM7 11h7v1.5H7V11zm0 3h5v1.5H7V14zm10.5 1c-1.93 0-3.5 1.57-3.5 3.5s1.57 3.5 3.5 3.5 3.5-1.57 3.5-3.5-1.57-3.5-3.5-3.5zm.75 4h-1.25v-2.25h.75v1.5h1.25V19h-.75z" />
              </svg>
            </button>
          </div>
        </div>

        {/* CENTER FORTUNE WHEEL WITH WINGED FINS, TOP GEM CROWN & GOLD V-ARMS */}
        <div className="relative mx-auto -mt-10 mb-1 flex items-center justify-center w-[285px] h-[275px] sm:w-[305px] sm:h-[290px]">
          {/* Winged Left & Right Ribbed Ears + Scroll Feet (SVG behind wheel rim) */}
          <svg
            viewBox="0 0 360 330"
            className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.75)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="goldFrameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="40%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#854d0e" />
              </linearGradient>
              <linearGradient id="wingRibGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3b0764" />
                <stop offset="55%" stopColor="#6b21a8" />
                <stop offset="100%" stopColor="#2e1065" />
              </linearGradient>
            </defs>

            {/* Left Winged 5 Ribs */}
            {[-26, -13, 0, 13, 26].map((deg, idx) => (
              <g key={`lw-${idx}`} transform={`rotate(${deg} 180 155)`}>
                <polygon
                  points="10,141 62,147 62,163 10,169"
                  fill="url(#wingRibGrad)"
                  stroke="url(#goldFrameGrad)"
                  strokeWidth="2.5"
                />
              </g>
            ))}

            {/* Right Winged 5 Ribs */}
            {[-26, -13, 0, 13, 26].map((deg, idx) => (
              <g key={`rw-${idx}`} transform={`rotate(${deg} 180 155)`}>
                <polygon
                  points="350,141 298,147 298,163 350,169"
                  fill="url(#wingRibGrad)"
                  stroke="url(#goldFrameGrad)"
                  strokeWidth="2.5"
                />
              </g>
            ))}

            {/* Bottom Scroll Feet */}
            <path
              d="M115 268 C95 288, 70 296, 78 312 C86 324, 114 316, 128 294 C135 282, 148 278, 165 278 L165 264 Z"
              fill="url(#goldFrameGrad)"
              stroke="#713f12"
              strokeWidth="2"
            />
            <path
              d="M245 268 C265 288, 290 296, 282 312 C274 324, 246 316, 232 294 C225 282, 212 278, 195 278 L195 264 Z"
              fill="url(#goldFrameGrad)"
              stroke="#713f12"
              strokeWidth="2"
            />
          </svg>

          {/* Outer Gold Rim + 12 Bulbs */}
          <div
            className="relative w-[228px] h-[228px] sm:w-[244px] sm:h-[244px] rounded-full p-[10px] shadow-[0_0_28px_rgba(234,179,8,0.45),inset_0_2px_6px_rgba(255,255,255,0.75)]"
            style={{
              background:
                'conic-gradient(from 0deg, #facc15, #a16207, #fde047, #ca8a04, #fef08a, #a16207, #facc15)',
              border: '2px solid #78350f',
            }}
          >
            {/* 12 Perimeter Light Bulbs */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const angle = (idx * 30 * Math.PI) / 180;
              const radiusPct = 47.2;
              const leftPct = 50 + radiusPct * Math.sin(angle);
              const topPct = 50 - radiusPct * Math.cos(angle);
              const lit = idx % 2 === (bulbTick ? 0 : 1);
              return (
                <span
                  key={idx}
                  className="absolute w-2.5 h-2.5 -ml-1.5 -mt-1.5 rounded-full transition-all duration-150"
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    background: lit
                      ? 'radial-gradient(circle, #ffffff 10%, #fef08a 55%, #f59e0b 100%)'
                      : 'radial-gradient(circle, #fde68a 15%, #b45309 90%)',
                    boxShadow: lit ? '0 0 8px 2px rgba(254, 240, 138, 0.95)' : 'none',
                  }}
                />
              );
            })}

            {/* Rotating 9-Sector Wheel Disk */}
            <div
              className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#78350f] shadow-[inset_0_0_20px_rgba(0,0,0,0.65)]"
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transition:
                  phase === 'spinning'
                    ? 'transform 4.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                    : 'none',
              }}
            >
              {/* 9 SVG Sectors rotated -20..+20 around center 0 */}
              <svg viewBox="0 0 200 200" className="w-full h-full">
                {WHEEL_SLICES.map((slice) => {
                  const centerDeg = slice.index * 40;
                  const startDeg = centerDeg - 20;
                  const endDeg = centerDeg + 20;
                  return (
                    <g key={slice.index}>
                      <path
                        d={describeSector(100, 100, 100, startDeg, endDeg)}
                        fill={slice.bg}
                        stroke="#fde047"
                        strokeWidth="1.6"
                      />
                    </g>
                  );
                })}
                {/* Subtle circular radial depth overlay */}
                <circle
                  cx="100"
                  cy="100"
                  r="98"
                  fill="none"
                  stroke="#000000"
                  strokeOpacity="0.3"
                  strokeWidth="8"
                />
              </svg>

              {/* Sector Symbols positioned accurately inside each 40° slice */}
              {WHEEL_SLICES.map((slice) => {
                const centerDeg = slice.index * 40;
                return (
                  <div
                    key={`sym-${slice.index}`}
                    className="absolute inset-0 pointer-events-none flex justify-center"
                    style={{ transform: `rotate(${centerDeg}deg)` }}
                  >
                    <div
                      className="mt-3 sm:mt-3.5"
                      style={{
                        transform: slice.symbol === '77' ? 'rotate(10deg)' : 'none',
                      }}
                    >
                      <SymbolIcon
                        symbol={slice.symbol}
                        sizeClass={slice.symbol === '77' ? 'w-11 h-9' : 'w-9 h-9'}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Stationary Golden V-Needle Frame + Dark Hub + Timer (Foreground) */}
            <svg
              viewBox="0 0 240 240"
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="hubBgGrad" cx="45%" cy="40%" r="60%">
                  <stop offset="0%" stopColor="#6b21a8" stopOpacity="0.88" />
                  <stop offset="65%" stopColor="#2e1065" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0.98" />
                </radialGradient>
              </defs>
              {/* Translucent dark plum-violet ring under hub just like screenshot */}
              <circle cx="120" cy="120" r="46" fill="#2e1065" fillOpacity="0.55" />
              {/* Two stationary golden V-arms bounding top sector (at -20° and +20°) */}
              <line
                x1="120"
                y1="120"
                x2={120 + 112 * Math.sin((-20 * Math.PI) / 180)}
                y2={120 - 112 * Math.cos((-20 * Math.PI) / 180)}
                stroke="#facc15"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <line
                x1="120"
                y1="120"
                x2={120 + 112 * Math.sin((20 * Math.PI) / 180)}
                y2={120 - 112 * Math.cos((20 * Math.PI) / 180)}
                stroke="#facc15"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Central Countdown Hub */}
              <circle
                cx="120"
                cy="120"
                r="26"
                fill="url(#hubBgGrad)"
                stroke="#facc15"
                strokeWidth="4"
              />
              <circle
                cx="120"
                cy="120"
                r="22"
                fill="none"
                stroke="#fef08a"
                strokeOpacity="0.5"
                strokeWidth="1"
              />
            </svg>

            {/* Countdown Value inside Central Hub */}
            <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
              <span className="font-black text-2xl text-[#fde047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] tabular-nums">
                {phase === 'spinning' ? '••' : timeLeft}
              </span>
            </div>

            {/* Top Golden Crown & Purple Diamond Gem */}
            <svg
              viewBox="0 0 80 42"
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-16 h-9 z-30 pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
              aria-hidden="true"
            >
              <path
                d="M10 34 C22 22, 32 10, 40 4 C48 10, 58 22, 70 34 C56 30, 46 32, 40 38 C34 32, 24 30, 10 34 Z"
                fill="url(#goldFrameGrad)"
                stroke="#78350f"
                strokeWidth="2"
              />
              {/* Purple Diamond */}
              <polygon
                points="40,9 51,20 40,31 29,20"
                fill="#c026d3"
                stroke="#fef08a"
                strokeWidth="1.5"
              />
              <polygon points="40,12 47,20 40,28 33,20" fill="#e879f9" opacity="0.7" />
            </svg>
          </div>
        </div>

        {/* REPEAT BUTTON + 8-RESULT HISTORY PILL BAR */}
        <div className="px-3 space-y-1.5">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleRepeatBet}
              className="px-4 py-1 rounded-xl bg-gradient-to-b from-[#f472b6] via-[#ec4899] to-[#be185d] border border-[#fbcfe8] text-white font-black text-xs shadow-[0_4px_12px_rgba(236,72,153,0.45)] active:scale-95 transition-transform"
            >
              Repeat
            </button>
          </div>

          {/* 8 Recent Results Glass Pill Bar */}
          <div className="relative h-10 rounded-full bg-[#241354]/80 border border-[#8b5cf6]/55 px-2.5 flex items-center justify-between shadow-[inset_0_2px_8px_rgba(0,0,0,0.55)]">
            {history.slice(0, 8).map((sym, idx) => (
              <div key={`${sym}-${idx}`} className="relative flex items-center justify-center w-8 h-8">
                {idx === 0 && (
                  <span className="absolute -top-2.5 -left-1.5 z-10 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#ef4444] to-[#be185d] border border-[#fde047] text-[8px] font-black text-[#fef08a] -rotate-12 shadow">
                    NEW
                  </span>
                )}
                <SymbolIcon symbol={sym} sizeClass={sym === '77' ? 'w-8 h-7' : 'w-7 h-7'} />
              </div>
            ))}
          </div>
        </div>

        {/* 3 BETTING ZONE CARDS (Watermelon x2 | 77 x8 | Plum x2) */}
        <div className="px-2.5 pt-2.5 pb-2 grid grid-cols-3 gap-2">
          {(
            [
              { symbol: 'watermelon' as SymbolType, mult: 'x2', label: 'Watermelon' },
              { symbol: '77' as SymbolType, mult: 'x8', label: '77' },
              { symbol: 'plum' as SymbolType, mult: 'x2', label: 'Plum' },
            ] as const
          ).map(({ symbol, mult, label }) => {
            const zoneChips = placedChips.filter((c) => c.symbol === symbol);
            const isWinFlash = phase === 'result' && lastWinningSymbol === symbol;

            return (
              <button
                key={symbol}
                type="button"
                onClick={() => handlePlaceBet(symbol)}
                aria-label={label}
                className={`relative rounded-xl overflow-hidden text-center transition-transform active:scale-[0.97] ${
                  isWinFlash ? 'ring-2 ring-[#fef08a] shadow-[0_0_20px_rgba(250,204,21,0.9)]' : ''
                }`}
                style={{
                  background: 'linear-gradient(180deg, #df20bc 0%, #bd1199 68%, #8f0b75 100%)',
                  border: '2px solid #facc15',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.4), 0 6px 14px rgba(0,0,0,0.55)',
                }}
              >
                {/* Top Total Pot */}
                <div className="pt-1 pb-0.5 text-sm font-black text-white drop-shadow tabular-nums leading-none">
                  {formatCompactNum(zonePots[symbol])}
                </div>

                {/* Middle Symbol Medallion + Multiplier + Scattered Chips */}
                <div className="relative h-14 px-1 flex items-center justify-center gap-1">
                  {symbol === '77' ? (
                    <div className="shrink-0">
                      <Lucky77Artwork className="w-11 h-9" />
                    </div>
                  ) : (
                    <div
                      className="w-11 h-11 bg-[#e2e8f0] p-[2px] shadow-md flex items-center justify-center shrink-0"
                      style={{
                        clipPath:
                          'polygon(26% 0%, 74% 0%, 100% 26%, 100% 74%, 74% 100%, 26% 100%, 0% 74%, 0% 26%)',
                      }}
                    >
                      <div
                        className="w-full h-full bg-gradient-to-b from-[#bae6fd] via-[#38bdf8] to-[#0369a1] flex items-center justify-center"
                        style={{
                          clipPath:
                            'polygon(26% 0%, 74% 0%, 100% 26%, 100% 74%, 74% 100%, 26% 100%, 0% 74%, 0% 26%)',
                        }}
                      >
                        <SymbolIcon symbol={symbol} sizeClass="w-8 h-8" />
                      </div>
                    </div>
                  )}

                  <span className="font-black text-xl text-[#fde047] drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]">
                    {mult}
                  </span>

                  {/* Floating Mini Casino Chips placed on this card */}
                  {zoneChips.map((chip) => {
                    const cv = getChipVisual(chip.amount);
                    return (
                      <div
                        key={chip.id}
                        className="absolute w-6 h-6 rounded-full flex items-center justify-center text-[7px] font-black text-white shadow-[0_2px_6px_rgba(0,0,0,0.75)] pointer-events-none"
                        style={{
                          left: `${chip.xPct}%`,
                          top: `${chip.yPct}%`,
                          transform: 'translate(-50%, -50%)',
                          backgroundColor: cv.inner,
                          border: `2px dashed ${cv.rim}`,
                        }}
                      >
                        {formatCompactNum(chip.amount)}
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Player Bet Row */}
                <div className="py-0.5 bg-black/20 border-t border-white/15 text-sm font-black text-[#fde047] tabular-nums leading-tight">
                  {formatCompactNum(userBets[symbol])}
                </div>
              </button>
            );
          })}
        </div>

        {/* BOTTOM PLAYER & CHIPS BAR */}
        <div
          className="px-2.5 py-2 flex items-center justify-between gap-2 border-t border-[#4c1d95]/75"
          style={{
            background: 'linear-gradient(180deg, #17123b 0%, #09071d 100%)',
          }}
        >
          {/* Left: Square Avatar + Name + Gold Coin + Balance + Yellow (+) Button */}
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover border-2 border-[#facc15] shadow shrink-0 bg-slate-900"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate max-w-[78px]">
                {currentUser.displayName}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="w-4 h-4 rounded-full bg-gradient-to-b from-[#fde047] to-[#ca8a04] border border-[#fef9c3] flex items-center justify-center text-[9px] font-black text-[#713f12] shrink-0">
                  $
                </span>
                <span className="text-xs font-black text-white tabular-nums truncate max-w-[66px]">
                  {availableDisplayCoins.toLocaleString('en-US')}
                </span>
                <button
                  type="button"
                  onClick={() => (onOpenWallet ? onOpenWallet() : setActiveModal('wallet'))}
                  className="w-5 h-5 rounded-full bg-gradient-to-b from-[#fef08a] to-[#eab308] border border-white/80 text-white font-black text-sm leading-none flex items-center justify-center shadow shrink-0 active:scale-95"
                  title="شحن المحفظة"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Right: 4 Casino Chips (100 | 1K | 10K | 100K) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {CHIPS.map((chip) => {
              const isSelected = selectedChip === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    setSelectedChip(chip.value);
                    if (soundEnabled) sound.playMicClick(true);
                  }}
                  className={`relative w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all ${
                    isSelected
                      ? 'ring-[3px] ring-[#fde047] shadow-[0_0_14px_rgba(250,204,21,0.95)] scale-105'
                      : 'opacity-90 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: chip.outer,
                    border: `3.5px dashed ${chip.rim}`,
                  }}
                >
                  <span
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[9px] sm:text-[10px] font-black text-white shadow-inner border border-white/60"
                    style={{ backgroundColor: chip.inner }}
                  >
                    {chip.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Toast Notification */}
      {toastMsg && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-black/85 border border-[#facc15]/60 text-[11px] font-bold text-[#fef08a] shadow-xl whitespace-nowrap pointer-events-none">
          {toastMsg}
        </div>
      )}

      {/* POPUP 1: HOW TO PLAY (Matches Screenshot 2 Exact Layout & Copy) */}
      {activePopup === 'help' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActivePopup('none')}
        >
          <div
            className="relative w-full max-w-[330px] rounded-2xl bg-[#230b4a] border-2 border-[#eab308] p-5 pt-7 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Golden Crest */}
            <svg
              viewBox="0 0 90 36"
              className="absolute -top-4 left-1/2 -translate-x-1/2 w-20 h-8 pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="helpGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#eab308" />
                  <stop offset="100%" stopColor="#854d0e" />
                </linearGradient>
              </defs>
              <path
                d="M6 30 C24 20, 34 8, 45 2 C56 8, 66 20, 84 30 C64 26, 52 28, 45 34 C38 28, 26 26, 6 30 Z"
                fill="url(#helpGoldGrad)"
                stroke="#78350f"
                strokeWidth="2"
              />
              <polygon points="45,7 54,17 45,27 36,17" fill="#c026d3" stroke="#fef08a" strokeWidth="1.2" />
            </svg>

            <h3 className="text-center font-black text-lg mb-3 tracking-wide">How to play</h3>
            <div className="space-y-2.5 text-[12px] leading-relaxed text-slate-100">
              <p>1.Players can place cost on the fruit or 77 they predict the wheel will stop on, in order to earn rewards.</p>
              <p>2.Players need to select the cost amount before starting the game.</p>
              <p>3.Players can choose fruit or 77 on the wheel.</p>
              <p>4.If the result matches the player&apos;s choose, they will receive rewards based on the odds.</p>
              <p>5.Different options have different odds, players can analyze the probability of options by observing the game history.</p>
              <p>6.When lucky 77 occurs, there is a chance to hit multiple awards at the same time.</p>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 2: GAME HISTORY (Matches Screenshot 3 Exact 7x7 Grid & Golden Banner) */}
      {activePopup === 'history' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActivePopup('none')}
        >
          <div
            className="relative w-full max-w-[330px] rounded-2xl bg-[#230b4a] border-2 border-[#eab308] p-3.5 pt-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Crown & Curved Ribbon Header */}
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 w-[250px] flex flex-col items-center pointer-events-none">
              <svg viewBox="0 0 90 28" className="w-16 h-6 -mb-1" aria-hidden="true">
                <defs>
                  <linearGradient id="histGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="50%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#854d0e" />
                  </linearGradient>
                </defs>
                <path
                  d="M10 26 C26 16, 36 6, 45 2 C54 6, 64 16, 80 26 Z"
                  fill="url(#histGoldGrad)"
                  stroke="#78350f"
                  strokeWidth="2"
                />
                <polygon points="45,5 52,14 45,23 38,14" fill="#c026d3" stroke="#fef08a" strokeWidth="1.2" />
              </svg>
              <div
                className="w-full py-1.5 rounded-t-xl rounded-b-md text-center font-black text-base text-[#1e293b] shadow-lg border border-[#78350f]"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #eab308 100%)',
                }}
              >
                Game History
              </div>
            </div>

            {/* 7x7 = 49 History Cells Grid */}
            <div className="grid grid-cols-7 gap-1.5 mt-2">
              {history.slice(0, 49).map((sym, idx) => (
                <div
                  key={`${sym}-grid-${idx}`}
                  className={`aspect-square rounded-lg bg-[#351668] flex items-center justify-center ${
                    idx === 0
                      ? 'ring-2 ring-[#bef264] shadow-[0_0_8px_rgba(190,242,100,0.85)]'
                      : 'border border-white/5'
                  }`}
                >
                  <SymbolIcon
                    symbol={sym}
                    sizeClass={sym === '77' ? 'w-7 h-6' : 'w-6 h-6'}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* POPUP 3: GOOD LUCK WINNERS PODIUM (Matches Screenshot 4 Exact Layout) */}
      {activePopup === 'winners' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActivePopup('none')}
        >
          <div
            className="relative w-full max-w-[330px] rounded-2xl bg-[#230b4a] border-2 border-[#eab308] p-4 pt-10 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Golden Arch Medallion displaying Winning Symbol */}
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
              <div className="w-20 h-14 rounded-t-full bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8] border-[3px] border-[#facc15] shadow-lg flex items-center justify-center overflow-hidden">
                <SymbolIcon symbol={lastWinningSymbol} sizeClass="w-10 h-10" />
              </div>
              <div
                className="w-[240px] -mt-2 py-1.5 rounded-t-xl rounded-b-md text-center font-black text-base text-[#1e293b] shadow-lg border border-[#78350f]"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #eab308 100%)',
                }}
              >
                Good Luck
              </div>
            </div>

            <p className="text-center text-xs font-semibold text-slate-200 mt-1 mb-4">
              Congratulations to the following winners
            </p>

            {/* 3-Column Winners Podium (#2 Silver Left | #1 Gold Center | #3 Bronze Right) */}
            <div className="grid grid-cols-3 gap-2 items-end text-center mb-4">
              {[podiumWinners[1], podiumWinners[0], podiumWinners[2]].map((winner) => {
                const ribbonColor =
                  winner.rank === 1
                    ? 'bg-[#facc15] text-[#1e293b]'
                    : winner.rank === 2
                    ? 'bg-[#e2e8f0] text-[#334155]'
                    : 'bg-[#fb923c] text-[#431407]';

                return (
                  <div key={winner.rank} className="flex flex-col items-center">
                    <div className="relative w-9 h-6 -mb-2 z-10 flex items-center justify-center">
                      <svg viewBox="0 0 40 26" className="w-9 h-6 drop-shadow" aria-hidden="true">
                        <path
                          d="M4 22 L2 6 L12 13 L20 2 L28 13 L38 6 L36 22 Z"
                          fill={
                            winner.rank === 1
                              ? '#facc15'
                              : winner.rank === 2
                              ? '#cbd5e1'
                              : '#f97316'
                          }
                          stroke={
                            winner.rank === 1
                              ? '#854d0e'
                              : winner.rank === 2
                              ? '#475569'
                              : '#7c2d12'
                          }
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="absolute inset-0 pt-1.5 flex items-center justify-center text-[9px] font-black text-slate-950">
                        {winner.rank}
                      </span>
                    </div>
                    <img
                      src={winner.avatar}
                      alt={winner.name}
                      referrerPolicy="no-referrer"
                      className={`${
                        winner.rank === 1 ? 'w-14 h-14' : 'w-12 h-12'
                      } rounded-full object-cover border-2 ${
                        winner.rank === 1
                          ? 'border-[#facc15]'
                          : winner.rank === 2
                          ? 'border-slate-200'
                          : 'border-orange-300'
                      } bg-slate-900`}
                    />
                    <div
                      className={`-mt-2 px-2 py-0.5 rounded-sm text-[10px] font-black max-w-[82px] truncate -rotate-2 shadow ${ribbonColor}`}
                    >
                      {winner.name}
                    </div>
                    <div className="mt-1.5 text-[10px] text-slate-200 leading-tight tabular-nums">
                      <div>Cost: {winner.cost}</div>
                      <div>Win: {winner.win}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Current User Strip */}
            <div className="rounded-xl bg-[#34156b] border border-white/10 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover border border-[#facc15] shrink-0"
                />
                <span className="text-xs font-bold text-white truncate">
                  {currentUser.displayName}
                </span>
              </div>
              <div className="text-right text-[11px] font-bold text-slate-200 tabular-nums shrink-0 leading-tight">
                <div>Cost: {lastRoundSummary.cost}</div>
                <div>Win: {lastRoundSummary.win}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POPUP: LEADERBOARD TROPHY (كأس 77 المتصدرين) */}
      {activePopup === 'leaderboard' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActivePopup('none')}
        >
          <div
            className="relative w-full max-w-[340px] rounded-2xl bg-[#230b4a] border-2 border-[#eab308] p-4 pt-12 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Golden Trophy Medallion */}
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
              <div className="w-20 h-14 rounded-t-full bg-gradient-to-b from-[#fef08a] to-[#eab308] border-[3px] border-[#facc15] shadow-lg flex items-center justify-center">
                <Trophy className="w-8 h-8 text-slate-950" />
              </div>
              <div
                className="w-[240px] -mt-2 py-1.5 rounded-t-xl rounded-b-md text-center font-black text-base text-[#1e293b] shadow-lg border border-[#78350f]"
                style={{
                  background: 'linear-gradient(180deg, #fef08a 0%, #eab308 100%)',
                }}
              >
                كأس المتصدرين 77
              </div>
            </div>

            <p className="text-center text-xs font-semibold text-slate-200 mt-2 mb-3">
              قائمة أفضل الرابحين في عجلة الفواكه 77
            </p>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {users.slice(0, 8).map((u, idx) => (
                <div
                  key={u.id}
                  className="rounded-xl bg-[#34156b] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-6 h-6 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                      idx === 0 ? 'bg-amber-400 text-slate-950' : idx === 1 ? 'bg-slate-300 text-slate-950' : idx === 2 ? 'bg-orange-500 text-white' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {idx + 1}
                    </span>
                    <img
                      src={u.avatar}
                      alt={u.displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-amber-400/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{u.displayName}</div>
                      <div className="text-[10px] text-amber-300 font-mono">السطوة الملكية</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-amber-300 tabular-nums">
                      {formatCompactNum((u.coins || 1000) * (idx + 2))} 🪙
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
