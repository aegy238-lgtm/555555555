import {
  Card,
  CommanderId,
  COMMANDER_ORDER,
  DynastyResolvedConfig,
  HandCategory,
  HandEvaluation,
  Rank,
  Suit,
} from './dynastyTypes';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function secureRandomFloat(maxExclusive: number): number {
  return (secureRandomInt(1_000_000) / 1_000_000) * maxExclusive;
}

export function generateRandomSeedHex(bytes = 24): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let out = '';
  for (let i = 0; i < bytes * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback hash below if Web Crypto subtle is unavailable
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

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
  for (let i = deck.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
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
  const deck = createShuffledDeck();
  return [
    evaluateThreeCardHand(deck.slice(0, 3)),
    evaluateThreeCardHand(deck.slice(3, 6)),
    evaluateThreeCardHand(deck.slice(6, 9)),
  ].sort((a, b) => b.score - a.score);
}

function pickWeightedCommander(
  candidates: CommanderId[],
  rates: DynastyResolvedConfig['commanderRates']
): CommanderId {
  if (candidates.length === 1) return candidates[0];
  const weights = candidates.map((id) => Math.max(0, Number(rates[id]) || 0));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight <= 0) {
    return candidates[secureRandomInt(candidates.length)];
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
  config: DynastyResolvedConfig,
  bets: Partial<Record<CommanderId, number>>
): { winnerId: CommanderId; effectiveWinChance: number } {
  const betCommanders = COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) > 0);
  const unbetCommanders = COMMANDER_ORDER.filter((id) => (bets[id] ?? 0) <= 0);

  if (betCommanders.length === 0) {
    const winnerId = pickWeightedCommander(COMMANDER_ORDER, config.commanderRates);
    return { winnerId, effectiveWinChance: config.globalWinRate };
  }

  if (config.globalWinRate <= 0) {
    if (unbetCommanders.length > 0) {
      const winnerId = pickWeightedCommander(unbetCommanders, config.commanderRates);
      return { winnerId, effectiveWinChance: 0 };
    }
    const lowest = [...betCommanders].sort((a, b) => (bets[a] ?? 0) - (bets[b] ?? 0))[0];
    return { winnerId: lowest, effectiveWinChance: 0 };
  }

  let effectiveWinChance = 0;
  if (config.distributionMode === 'split_three') {
    effectiveWinChance = betCommanders.reduce(
      (sum, id) => sum + Math.max(0, Number(config.commanderRates[id]) || 0),
      0
    );
    effectiveWinChance = Math.min(100, Math.max(0, effectiveWinChance));
  } else {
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

export async function generateRoundOutcome(
  roundNumber: number,
  config: DynastyResolvedConfig,
  bets: Partial<Record<CommanderId, number>>,
  preCommittedSeed?: string
): Promise<{
  winnerId: CommanderId;
  hands: Record<CommanderId, HandEvaluation>;
  effectiveWinChance: number;
  serverSeed: string;
  sha256Hash: string;
}> {
  const { winnerId, effectiveWinChance } = chooseWinnerCommander(config, bets);
  const sortedHands = dealThreeDistinctHands();
  const losers = COMMANDER_ORDER.filter((id) => id !== winnerId);
  const shuffleLosers = secureRandomInt(2) === 1 ? [losers[1], losers[0]] : losers;

  const hands: Record<CommanderId, HandEvaluation> = {
    [winnerId]: sortedHands[0],
    [shuffleLosers[0]]: sortedHands[1],
    [shuffleLosers[1]]: sortedHands[2],
  } as Record<CommanderId, HandEvaluation>;

  const serverSeed = preCommittedSeed || generateRandomSeedHex(24);
  const cardDigest = COMMANDER_ORDER.map(
    (id) => `${id}:${hands[id].cards.map((c) => `${c.label}${c.suit[0]}`).join(',')}`
  ).join('|');
  const sha256Hash = await sha256Hex(`${serverSeed}:${roundNumber}:${winnerId}:${cardDigest}`);

  return {
    winnerId,
    hands,
    effectiveWinChance,
    serverSeed,
    sha256Hash,
  };
}
