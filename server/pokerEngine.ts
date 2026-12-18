import crypto from 'node:crypto';
import type {
  Card,
  CommanderId,
  GameConfig,
  HandCategory,
  HandEvaluation,
  Rank,
  Suit,
} from '../src/types/game.ts';
import { COMMANDER_ORDER } from '../src/types/game.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

function rankToLabel(rank: Rank): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit, label: rankToLabel(rank) });
    }
  }
  // Cryptographically secure Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

function secureRandomFloat(maxExclusive: number): number {
  // 32-bit uniform random float in [0, maxExclusive)
  const val = crypto.randomInt(0, 1_000_000) / 1_000_000;
  return val * maxExclusive;
}

export function evaluateThreeCardHand(cards: Card[]): HandEvaluation {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const [r1, r2, r3] = sorted.map((c) => c.rank);

  const isFlush = sorted[0].suit === sorted[1].suit && sorted[1].suit === sorted[2].suit;
  const isNormalStraight = r1 - 1 === r2 && r2 - 1 === r3;
  const isAceLowStraight = r1 === 14 && r2 === 3 && r3 === 2;
  const isStraight = isNormalStraight || isAceLowStraight;
  const straightHigh = isAceLowStraight ? 3 : r1;

  const isThree = r1 === r2 && r2 === r3;
  const isPair = !isThree && (r1 === r2 || r2 === r3 || r1 === r3);

  let category: HandCategory = 'high_card';
  let categoryAr = 'فردي';
  let categoryRank = 1;
  let tiebreakers: [number, number, number] = [r1, r2, r3];

  if (isThree) {
    // Matches the game's Rules modal: 1. ثلاثي (highest), 2. ستريت فلاش, 3. متتالية, 4. لون, 5. زوج, 6. فردي
    category = 'three_of_a_kind';
    categoryAr = 'ثلاثي';
    categoryRank = 6;
    tiebreakers = [r1, r2, r3];
  } else if (isStraight && isFlush) {
    category = 'straight_flush';
    categoryAr = 'ستريت فلاش';
    categoryRank = 5;
    tiebreakers = [straightHigh, 0, 0];
  } else if (isStraight) {
    category = 'straight';
    categoryAr = 'متتالية';
    categoryRank = 4;
    tiebreakers = [straightHigh, 0, 0];
  } else if (isFlush) {
    category = 'flush';
    categoryAr = 'لون';
    categoryRank = 3;
    tiebreakers = [r1, r2, r3];
  } else if (isPair) {
    category = 'pair';
    categoryAr = 'زوج';
    categoryRank = 2;
    const pairRank = r1 === r2 ? r1 : r2;
    const kicker = r1 === r2 ? r3 : r1;
    tiebreakers = [pairRank, kicker, 0];
  }

  const score =
    categoryRank * 1_000_000 +
    tiebreakers[0] * 10_000 +
    tiebreakers[1] * 100 +
    tiebreakers[2];

  return {
    category,
    categoryAr,
    categoryRank,
    score,
    cards: sorted,
  };
}

function dealThreeDistinctHands(): HandEvaluation[] {
  for (let attempt = 0; attempt < 25; attempt++) {
    const deck = createShuffledDeck();
    const h1 = evaluateThreeCardHand(deck.slice(0, 3));
    const h2 = evaluateThreeCardHand(deck.slice(3, 6));
    const h3 = evaluateThreeCardHand(deck.slice(6, 9));
    if (h1.score !== h2.score && h2.score !== h3.score && h1.score !== h3.score) {
      return [h1, h2, h3].sort((a, b) => b.score - a.score);
    }
  }
  // Fallback deterministic distinct deal
  const deck = createShuffledDeck();
  return [
    evaluateThreeCardHand(deck.slice(0, 3)),
    evaluateThreeCardHand(deck.slice(3, 6)),
    evaluateThreeCardHand(deck.slice(6, 9)),
  ].sort((a, b) => b.score - a.score);
}

function pickWeightedCommander(
  candidates: CommanderId[],
  rates: GameConfig['commanderRates']
): CommanderId {
  if (candidates.length === 1) return candidates[0];
  const weights = candidates.map((id) => Math.max(0, Number(rates[id]) || 0));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight <= 0) {
    return candidates[crypto.randomInt(0, candidates.length)];
  }
  const roll = secureRandomFloat(totalWeight);
  let cumulative = 0;
  for (let i = 0; i < candidates.length; i++) {
    cumulative += weights[i];
    if (roll < cumulative) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function chooseWinnerCommander(
  config: GameConfig,
  bets: Partial<Record<CommanderId, number>>
): { winnerId: CommanderId; effectiveWinChance: number } {
  const betCommanders = COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) > 0);
  const unbetCommanders = COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) <= 0);

  // Spectator round (no player bets)
  if (betCommanders.length === 0) {
    const winnerId = pickWeightedCommander(COMMANDER_ORDER, config.commanderRates);
    return { winnerId, effectiveWinChance: config.globalWinRate };
  }

  // Strictly 0% global win rate: nobody wins at all!
  if (config.globalWinRate <= 0) {
    if (unbetCommanders.length > 0) {
      const winnerId = pickWeightedCommander(unbetCommanders, config.commanderRates);
      return { winnerId, effectiveWinChance: 0 };
    }
    // Safety fallback if somehow all 3 were bet: choose lowest-bet commander
    const lowest = [...betCommanders].sort((a, b) => (bets[a] ?? 0) - (bets[b] ?? 0))[0];
    return { winnerId: lowest, effectiveWinChance: 0 };
  }

  let effectiveWinChance = 0;
  if (config.distributionMode === 'split_three') {
    // Divided across the 3 commanders: each commander carries its own % slice (sum = globalWinRate)
    effectiveWinChance = betCommanders.reduce(
      (sum, id) => sum + Math.max(0, Number(config.commanderRates[id]) || 0),
      0
    );
    effectiveWinChance = Math.min(100, Math.max(0, effectiveWinChance));
  } else {
    // Direct global win probability applied directly to the player's bets
    effectiveWinChance = Math.min(100, Math.max(0, config.globalWinRate));
  }

  const roll = secureRandomFloat(100);
  const playerShouldWin = effectiveWinChance >= 100 || roll < effectiveWinChance;

  if (playerShouldWin) {
    const winnerId = pickWeightedCommander(betCommanders, config.commanderRates);
    return { winnerId, effectiveWinChance };
  }

  if (unbetCommanders.length > 0) {
    const winnerId = pickWeightedCommander(unbetCommanders, config.commanderRates);
    return { winnerId, effectiveWinChance };
  }

  const lowest = [...betCommanders].sort((a, b) => (bets[a] ?? 0) - (bets[b] ?? 0))[0];
  return { winnerId: lowest, effectiveWinChance };
}

export function generateRoundOutcome(
  roundNumber: number,
  config: GameConfig,
  bets: Partial<Record<CommanderId, number>>,
  preCommittedSeed?: string
): {
  winnerId: CommanderId;
  hands: Record<CommanderId, HandEvaluation>;
  effectiveWinChance: number;
  serverSeed: string;
  sha256Hash: string;
} {
  const { winnerId, effectiveWinChance } = chooseWinnerCommander(config, bets);
  const sortedHands = dealThreeDistinctHands(); // [strongest, middle, weakest]

  const losers = COMMANDER_ORDER.filter((id) => id !== winnerId);
  const shuffleLosers = crypto.randomInt(0, 2) === 1 ? [losers[1], losers[0]] : losers;

  const hands: Record<CommanderId, HandEvaluation> = {
    [winnerId]: sortedHands[0],
    [shuffleLosers[0]]: sortedHands[1],
    [shuffleLosers[1]]: sortedHands[2],
  } as Record<CommanderId, HandEvaluation>;

  const serverSeed = preCommittedSeed || crypto.randomBytes(24).toString('hex');
  const cardDigest = COMMANDER_ORDER.map(
    (id) => `${id}:${hands[id].cards.map((c) => `${c.label}${c.suit[0]}`).join(',')}`
  ).join('|');

  const sha256Hash = crypto
    .createHash('sha256')
    .update(`${serverSeed}:${roundNumber}:${winnerId}:${cardDigest}`)
    .digest('hex');

  return {
    winnerId,
    hands,
    effectiveWinChance,
    serverSeed,
    sha256Hash,
  };
}

export function computeCommitmentHash(seed: string): string {
  return crypto.createHash('sha256').update(seed).digest('hex');
}
