export type NumberColor = 'green' | 'red' | 'black';

export type BetZoneId =
  | 'zero'
  | '1-12'
  | '13-24'
  | '25-36'
  | 'red'
  | 'black'
  | 'odd'
  | 'even';

export type ChipValue = 100 | 1000 | 10000 | 100000;

export type RoundPhase = 'BETTING' | 'SPINNING' | 'RESULT';

/**
 * Exact clockwise European single-zero roulette sequence matching wheel_rotor.png
 * Index 0 is number 0 (green), centered at -4.865 deg from 12 o'clock.
 */
export const EUROPEAN_WHEEL_NUMBERS: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const POCKET_ANGLE_STEP = 360 / EUROPEAN_WHEEL_NUMBERS.length;
export const ZERO_POCKET_OFFSET_DEG = -4.865;

export const RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getNumberColor(num: number): NumberColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function getPocketCenterAngle(num: number): number {
  const index = EUROPEAN_WHEEL_NUMBERS.indexOf(num);
  if (index === -1) return 0;
  return index * POCKET_ANGLE_STEP + ZERO_POCKET_OFFSET_DEG;
}

export interface BetZoneConfig {
  id: BetZoneId;
  label: string;
  odds: number;
  oddsLabel: string;
  isWinner: (winningNumber: number) => boolean;
}

export const BET_ZONES: readonly BetZoneConfig[] = [
  {
    id: 'zero',
    label: '0',
    odds: 36,
    oddsLabel: 'x36',
    isWinner: (n) => n === 0,
  },
  {
    id: '1-12',
    label: '1-12',
    odds: 3,
    oddsLabel: 'x3',
    isWinner: (n) => n >= 1 && n <= 12,
  },
  {
    id: '13-24',
    label: '13-24',
    odds: 3,
    oddsLabel: 'x3',
    isWinner: (n) => n >= 13 && n <= 24,
  },
  {
    id: '25-36',
    label: '25-36',
    odds: 3,
    oddsLabel: 'x3',
    isWinner: (n) => n >= 25 && n <= 36,
  },
  {
    id: 'red',
    label: 'Red',
    odds: 2,
    oddsLabel: 'x2',
    isWinner: (n) => n !== 0 && RED_NUMBERS.has(n),
  },
  {
    id: 'black',
    label: 'Black',
    odds: 2,
    oddsLabel: 'x2',
    isWinner: (n) => n !== 0 && !RED_NUMBERS.has(n),
  },
  {
    id: 'odd',
    label: 'Odd',
    odds: 2,
    oddsLabel: 'x2',
    isWinner: (n) => n !== 0 && n % 2 === 1,
  },
  {
    id: 'even',
    label: 'Even',
    odds: 2,
    oddsLabel: 'x2',
    isWinner: (n) => n !== 0 && n % 2 === 0,
  },
];

export interface ChipConfig {
  value: ChipValue;
  label: string;
  activeSprite: string;
  disabledSprite: string;
}

export const CHIPS: readonly ChipConfig[] = [
  {
    value: 100,
    label: '100',
    activeSprite: '/assets/games/royal-roulette/chip_100.png',
    disabledSprite: '/assets/games/royal-roulette/chip_100_disabled.png',
  },
  {
    value: 1000,
    label: '1000',
    activeSprite: '/assets/games/royal-roulette/chip_1000.png',
    disabledSprite: '/assets/games/royal-roulette/chip_1000_disabled.png',
  },
  {
    value: 10000,
    label: '10k',
    activeSprite: '/assets/games/royal-roulette/chip_10k.png',
    disabledSprite: '/assets/games/royal-roulette/chip_10k_disabled.png',
  },
  {
    value: 100000,
    label: '100k',
    activeSprite: '/assets/games/royal-roulette/chip_100k.png',
    disabledSprite: '/assets/games/royal-roulette/chip_100k_disabled.png',
  },
];

export function getChipSprite(value: ChipValue): string {
  const found = CHIPS.find((c) => c.value === value);
  return found ? found.activeSprite : '/assets/games/royal-roulette/chip_100.png';
}

export interface PlacedChip {
  id: string;
  zoneId: BetZoneId;
  value: ChipValue;
  xPct: number;
  yPct: number;
  rotation: number;
  isMine: boolean;
}

export interface BetRecord {
  id: string;
  roundNumber: number;
  winningNumber: number;
  myBet: number;
  myGrades: number;
  netProfit: number;
  timestamp: string;
}

export interface RankingPlayer {
  id: string;
  name: string;
  avatar: string;
  expectedShare: number;
  totalWin: number;
  isMe?: boolean;
}

/**
 * Initial last 20 innings matching the exact sequence in IMG-20261126-WA0242
 */
export const INITIAL_HISTORY_NUMBERS: number[] = [
  35, 36, 11, 35, 24, 28, 25, 11, 3, 11,
  22, 3, 3, 1, 13, 26, 10, 13, 17, 35,
];

/**
 * Initial Daily Roulette Ranking players with cropped avatars from IMG-20261126-WA0244
 */
export const INITIAL_RANKING_PLAYERS: RankingPlayer[] = [
  {
    id: 'p1',
    name: 'سلمان . VIP',
    avatar: '/assets/games/royal-roulette/avatar_4.png',
    expectedShare: 104534,
    totalWin: 38200000,
  },
  {
    id: 'p2',
    name: 'تخلني 💋',
    avatar: '/assets/games/royal-roulette/avatar_1.png',
    expectedShare: 37187,
    totalWin: 26400000,
  },
  {
    id: 'p3',
    name: 'gold.Sea',
    avatar: '/assets/games/royal-roulette/avatar_2.png',
    expectedShare: 20396,
    totalWin: 6600000,
  },
  {
    id: 'p4',
    name: '...برومكس 🔥',
    avatar: '/assets/games/royal-roulette/avatar_3.png',
    expectedShare: 15809,
    totalWin: 1800000,
  },
  {
    id: 'p5',
    name: '4G 🦅 POTIN',
    avatar: '/assets/games/royal-roulette/avatar_5.png',
    expectedShare: 10948,
    totalWin: 1400000,
  },
  {
    id: 'p6',
    name: 'علاء الملكي',
    avatar: '/assets/games/royal-roulette/avatar_4.png',
    expectedShare: 8420,
    totalWin: 522700,
  },
];

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K`;
  }
  return String(num);
}

export function createEmptyBets(): Record<BetZoneId, number> {
  return {
    zero: 0,
    '1-12': 0,
    '13-24': 0,
    '25-36': 0,
    red: 0,
    black: 0,
    odd: 0,
    even: 0,
  };
}
