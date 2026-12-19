import { FoodWheelAdminSettings } from '../../types';

export type PlayableFoodId =
  | 'sausage'
  | 'chicken'
  | 'shrimp'
  | 'steak'
  | 'tomato'
  | 'radish'
  | 'mushroom'
  | 'corn';

export type OutcomeId = PlayableFoodId | 'pizza' | 'salad';

export type FoodCategory = 'meat' | 'veggie' | 'special';

export interface FoodItemConfig {
  id: OutcomeId;
  nameAr: string;
  multiplier: number;
  category: FoodCategory;
  icon: string;
  whiteIcon: string;
  weight: number;
}

const ICON_BASE = '/assets/food-wheel/icons';

export const FOOD_WHEEL_COIN_ICON = `${ICON_BASE}/coin.png`;
export const FOOD_WHEEL_SAD_EMOJI_ICON = `${ICON_BASE}/sad_emoji.png`;

export const FOOD_ITEMS: Record<OutcomeId, FoodItemConfig> = {
  sausage: {
    id: 'sausage',
    nameAr: 'سجق',
    multiplier: 10,
    category: 'meat',
    icon: `${ICON_BASE}/sausage.png`,
    whiteIcon: `${ICON_BASE}/sausage_white.png`,
    weight: 9,
  },
  chicken: {
    id: 'chicken',
    nameAr: 'دجاج',
    multiplier: 15,
    category: 'meat',
    icon: `${ICON_BASE}/chicken.png`,
    whiteIcon: `${ICON_BASE}/chicken_white.png`,
    weight: 6,
  },
  shrimp: {
    id: 'shrimp',
    nameAr: 'جمبري',
    multiplier: 25,
    category: 'meat',
    icon: `${ICON_BASE}/shrimp.png`,
    whiteIcon: `${ICON_BASE}/shrimp_white.png`,
    weight: 3.5,
  },
  steak: {
    id: 'steak',
    nameAr: 'ستيك',
    multiplier: 45,
    category: 'meat',
    icon: `${ICON_BASE}/steak.png`,
    whiteIcon: `${ICON_BASE}/steak_white.png`,
    weight: 1.8,
  },
  tomato: {
    id: 'tomato',
    nameAr: 'طماطم',
    multiplier: 5,
    category: 'veggie',
    icon: `${ICON_BASE}/tomato.png`,
    whiteIcon: `${ICON_BASE}/tomato_white.png`,
    weight: 19,
  },
  radish: {
    id: 'radish',
    nameAr: 'فجل',
    multiplier: 5,
    category: 'veggie',
    icon: `${ICON_BASE}/radish.png`,
    whiteIcon: `${ICON_BASE}/radish_white.png`,
    weight: 19,
  },
  mushroom: {
    id: 'mushroom',
    nameAr: 'فطر',
    multiplier: 5,
    category: 'veggie',
    icon: `${ICON_BASE}/mushroom.png`,
    whiteIcon: `${ICON_BASE}/mushroom_white.png`,
    weight: 19,
  },
  corn: {
    id: 'corn',
    nameAr: 'ذرة',
    multiplier: 5,
    category: 'veggie',
    icon: `${ICON_BASE}/corn.png`,
    whiteIcon: `${ICON_BASE}/corn_white.png`,
    weight: 19,
  },
  pizza: {
    id: 'pizza',
    nameAr: 'بيتزا',
    multiplier: 0, // Pays ALL 4 meats by their individual multipliers
    category: 'special',
    icon: `${ICON_BASE}/pizza.png`,
    whiteIcon: `${ICON_BASE}/pizza_white.png`,
    weight: 1.5,
  },
  salad: {
    id: 'salad',
    nameAr: 'سلطة',
    multiplier: 0, // Pays ALL 4 vegetables by their individual multipliers
    category: 'special',
    icon: `${ICON_BASE}/salad.png`,
    whiteIcon: `${ICON_BASE}/salad_white.png`,
    weight: 2.2,
  },
};

export const TOP_ROW_FOODS: PlayableFoodId[] = ['sausage', 'chicken', 'shrimp', 'steak'];
export const BOTTOM_ROW_FOODS: PlayableFoodId[] = ['tomato', 'radish', 'mushroom', 'corn'];
export const ALL_PLAYABLE_FOODS: PlayableFoodId[] = [...TOP_ROW_FOODS, ...BOTTOM_ROW_FOODS];

export const CLOCKWISE_RING: PlayableFoodId[] = [
  'sausage',
  'chicken',
  'shrimp',
  'steak',
  'corn',
  'mushroom',
  'radish',
  'tomato',
];

export const TREND_ROW_ORDER: OutcomeId[] = [
  'sausage',
  'chicken',
  'shrimp',
  'steak',
  'tomato',
  'radish',
  'mushroom',
  'corn',
  'pizza',
  'salad',
];

export const DEFAULT_FOOD_WHEEL_CHIPS: [number, number, number, number] = [
  2000, 10000, 50000, 100000,
];

export const DEFAULT_FOOD_WHEEL_SETTINGS: Required<{
  bettingDurationSec: number;
  chips: [number, number, number, number];
  specialEnabled: boolean;
  pizzaWeight: number;
  saladWeight: number;
  multipliers: Record<PlayableFoodId, number>;
}> = {
  bettingDurationSec: 20,
  chips: [2000, 10000, 50000, 100000],
  specialEnabled: true,
  pizzaWeight: 1.5,
  saladWeight: 2.2,
  multipliers: {
    sausage: 10,
    chicken: 15,
    shrimp: 25,
    steak: 45,
    tomato: 5,
    radish: 5,
    mushroom: 5,
    corn: 5,
  },
};

export function resolveFoodWheelSettings(config?: FoodWheelAdminSettings) {
  const rawChips = config?.chips;
  const chips: [number, number, number, number] =
    Array.isArray(rawChips) && rawChips.length === 4
      ? [
          Math.max(10, Math.round(Number(rawChips[0]) || 2000)),
          Math.max(10, Math.round(Number(rawChips[1]) || 10000)),
          Math.max(10, Math.round(Number(rawChips[2]) || 50000)),
          Math.max(10, Math.round(Number(rawChips[3]) || 100000)),
        ]
      : [...DEFAULT_FOOD_WHEEL_SETTINGS.chips] as [number, number, number, number];

  const m: Partial<NonNullable<FoodWheelAdminSettings['multipliers']>> = config?.multipliers || {};
  const multipliers: Record<PlayableFoodId, number> = {
    sausage: Math.max(2, Math.min(200, Math.round(Number(m.sausage ?? 10)))),
    chicken: Math.max(2, Math.min(200, Math.round(Number(m.chicken ?? 15)))),
    shrimp: Math.max(2, Math.min(200, Math.round(Number(m.shrimp ?? 25)))),
    steak: Math.max(2, Math.min(200, Math.round(Number(m.steak ?? 45)))),
    tomato: Math.max(2, Math.min(200, Math.round(Number(m.tomato ?? 5)))),
    radish: Math.max(2, Math.min(200, Math.round(Number(m.radish ?? 5)))),
    mushroom: Math.max(2, Math.min(200, Math.round(Number(m.mushroom ?? 5)))),
    corn: Math.max(2, Math.min(200, Math.round(Number(m.corn ?? 5)))),
  };

  return {
    bettingDurationSec: Math.max(
      8,
      Math.min(60, Math.round(Number(config?.bettingDurationSec ?? 20)))
    ),
    chips,
    specialEnabled: config?.specialEnabled !== false,
    pizzaWeight: Math.max(0, Math.min(20, Number(config?.pizzaWeight ?? 1.5))),
    saladWeight: Math.max(0, Math.min(20, Number(config?.saladWeight ?? 2.2))),
    multipliers,
  };
}

export type GamePhase = 'BETTING' | 'SPINNING' | 'RESULT';

export interface RoundRecord {
  roundNumber: number;
  outcome: OutcomeId;
}

export interface BetHistoryEntry {
  id: string;
  roundNumber: number;
  bets: Partial<Record<PlayableFoodId, number>>;
  totalStaked: number;
  outcome: OutcomeId;
  totalWon: number;
  timestamp: number;
}

export interface TopWinnerInfo {
  name: string;
  winAmount: number;
  isCurrentUser: boolean;
  avatarBg: string;
  initials: string;
  avatarUrl?: string;
}

export const BASE_OMISSION_BEFORE_763: Record<OutcomeId, number> = {
  sausage: 5,
  chicken: 9,
  shrimp: 5,
  steak: 32,
  tomato: 4,
  radish: 1,
  mushroom: 0,
  corn: 6,
  pizza: 520,
  salad: 44,
};

export const INITIAL_ROUND_HISTORY: RoundRecord[] = [
  { roundNumber: 772, outcome: 'radish' },
  { roundNumber: 771, outcome: 'mushroom' },
  { roundNumber: 770, outcome: 'corn' },
  { roundNumber: 769, outcome: 'corn' },
  { roundNumber: 768, outcome: 'radish' },
  { roundNumber: 767, outcome: 'corn' },
  { roundNumber: 766, outcome: 'tomato' },
  { roundNumber: 765, outcome: 'corn' },
  { roundNumber: 764, outcome: 'sausage' },
  { roundNumber: 763, outcome: 'mushroom' },
  { roundNumber: 762, outcome: 'radish' },
];

export const INITIAL_ROUND_NUMBER = 773;
export const RESULT_MODAL_DURATION_SECONDS = 5;

export function getWinningFoods(outcome: OutcomeId): PlayableFoodId[] {
  if (outcome === 'pizza') return [...TOP_ROW_FOODS];
  if (outcome === 'salad') return [...BOTTOM_ROW_FOODS];
  return [outcome];
}

export function calculatePayout(
  bets: Partial<Record<PlayableFoodId, number>>,
  outcome: OutcomeId,
  multipliers?: Record<PlayableFoodId, number>
): number {
  const winners = getWinningFoods(outcome);
  let total = 0;
  for (const foodId of winners) {
    const staked = bets[foodId] || 0;
    if (staked > 0) {
      const mult = multipliers ? multipliers[foodId] : FOOD_ITEMS[foodId].multiplier;
      total += staked * mult;
    }
  }
  return total;
}

function pickFromWeightedList(items: { id: OutcomeId; weight: number }[]): OutcomeId {
  const totalWeight = items.reduce((sum, it) => sum + Math.max(0.01, it.weight), 0);
  let r = Math.random() * totalWeight;
  for (const it of items) {
    r -= Math.max(0.01, it.weight);
    if (r <= 0) return it.id;
  }
  return items[items.length - 1]?.id || 'corn';
}

/**
 * Picks the round outcome honoring the Admin Dashboard's 0-100% win rate slider
 * and special Pizza/Salad settings.
 */
export function pickControlledOutcome(params: {
  bets: Partial<Record<PlayableFoodId, number>>;
  winRatePercent: number;
  settings: ReturnType<typeof resolveFoodWheelSettings>;
}): OutcomeId {
  const { bets, winRatePercent, settings } = params;
  const clampedWinRate = Math.max(0, Math.min(100, Number(winRatePercent) || 0));

  const candidateItems: { id: OutcomeId; weight: number }[] = Object.values(FOOD_ITEMS)
    .filter((item) => {
      if (!settings.specialEnabled && (item.id === 'pizza' || item.id === 'salad')) {
        return false;
      }
      if (item.id === 'pizza' && settings.pizzaWeight <= 0) return false;
      if (item.id === 'salad' && settings.saladWeight <= 0) return false;
      return true;
    })
    .map((item) => ({
      id: item.id,
      weight:
        item.id === 'pizza'
          ? settings.pizzaWeight
          : item.id === 'salad'
          ? settings.saladWeight
          : item.weight,
    }));

  const totalStaked = Object.values(bets).reduce((sum, v) => sum + (v || 0), 0);
  if (totalStaked <= 0) {
    return pickFromWeightedList(candidateItems);
  }

  const winningOutcomes = candidateItems.filter(
    (c) => calculatePayout(bets, c.id, settings.multipliers) > 0
  );
  const losingOutcomes = candidateItems.filter(
    (c) => calculatePayout(bets, c.id, settings.multipliers) === 0
  );

  const shouldWin = Math.random() * 100 < clampedWinRate;

  if (shouldWin) {
    if (winningOutcomes.length > 0) {
      return pickFromWeightedList(winningOutcomes);
    }
    return pickFromWeightedList(candidateItems);
  }

  // Player loses this roll
  if (losingOutcomes.length > 0) {
    return pickFromWeightedList(losingOutcomes);
  }

  // If player hedged every single food item on the board, pick the lowest-payout outcome
  const sortedByPayout = [...candidateItems].sort(
    (a, b) =>
      calculatePayout(bets, a.id, settings.multipliers) -
      calculatePayout(bets, b.id, settings.multipliers)
  );
  const lowestPayout = calculatePayout(bets, sortedByPayout[0].id, settings.multipliers);
  const lowestGroup = sortedByPayout.filter(
    (c) => calculatePayout(bets, c.id, settings.multipliers) === lowestPayout
  );
  return pickFromWeightedList(lowestGroup);
}

export function formatRoundCode(num: number): string {
  return String(num).padStart(4, '0');
}

export function formatCompactNumber(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(val);
}

const ROOM_PLAYERS = [
  { name: 'tuấn anh', avatarBg: 'linear-gradient(135deg, #4b5563, #1f2937)', initials: 'TA' },
  { name: 'أبو فهد', avatarBg: 'linear-gradient(135deg, #0d9488, #0f766e)', initials: 'أف' },
  { name: 'سارة الملكة', avatarBg: 'linear-gradient(135deg, #db2777, #9d174d)', initials: 'سم' },
  { name: 'كريم VIP', avatarBg: 'linear-gradient(135deg, #2563eb, #1d4ed8)', initials: 'كر' },
  { name: 'محمد علي', avatarBg: 'linear-gradient(135deg, #d97706, #b45309)', initials: 'مع' },
  { name: 'نور الهدى', avatarBg: 'linear-gradient(135deg, #7c3aed, #5b21b6)', initials: 'نه' },
  { name: 'Khaled_99', avatarBg: 'linear-gradient(135deg, #059669, #047857)', initials: 'KH' },
];

export function generateTopWinner(
  userWin: number,
  outcome: OutcomeId,
  currentUserInfo?: { displayName: string; avatar?: string }
): TopWinnerInfo {
  const baseMult =
    outcome === 'pizza' ? 25 : outcome === 'salad' ? 15 : FOOD_ITEMS[outcome].multiplier;
  const botBaseBets = [10000, 20000, 50000, 100000];
  const botBet = botBaseBets[Math.floor(Math.random() * botBaseBets.length)];
  const botWin = Math.min(botBet * baseMult, 900_000);

  if (userWin > 0 && userWin >= botWin * 0.4) {
    const displayName = currentUserInfo?.displayName || 'أنت';
    return {
      name: displayName,
      winAmount: userWin,
      isCurrentUser: true,
      avatarBg: 'linear-gradient(135deg, #f59e0b, #ea580c)',
      initials: displayName.slice(0, 2),
      avatarUrl: currentUserInfo?.avatar,
    };
  }

  const pick = ROOM_PLAYERS[Math.floor(Math.random() * ROOM_PLAYERS.length)];
  return {
    name: pick.name,
    winAmount: Math.max(50_000, botWin),
    isCurrentUser: false,
    avatarBg: pick.avatarBg,
    initials: pick.initials,
  };
}
