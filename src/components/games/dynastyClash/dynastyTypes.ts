export type CommanderId = 'cao_cao' | 'liu_bei' | 'sun_quan';

export type GamePhase = 'BETTING' | 'DEALING' | 'REVEAL' | 'RESULT';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  rank: Rank;
  suit: Suit;
  label: string;
}

export type HandCategory =
  | 'three_of_a_kind'
  | 'straight_flush'
  | 'straight'
  | 'flush'
  | 'pair'
  | 'high_card';

export interface HandEvaluation {
  category: HandCategory;
  categoryAr: string;
  categoryRank: number;
  score: number;
  cards: Card[];
}

export type WinDistributionMode = 'direct_global' | 'split_three';

export interface CommanderRates {
  cao_cao: number;
  liu_bei: number;
  sun_quan: number;
}

export interface DynastyResolvedConfig {
  globalWinRate: number;
  commanderRates: CommanderRates;
  distributionMode: WinDistributionMode;
  maxBetSlots: number;
  multiplier: number;
  roundDurationSec: number;
  minBet: number;
  maxBet: number;
}

export interface DynastyRoundChampion {
  playerId: string;
  username: string;
  bet: number;
  payout: number;
}

export interface DynastyRoundRecord {
  roundNumber: number;
  timestamp: string;
  winnerId: CommanderId;
  hands: Record<CommanderId, HandEvaluation>;
  playerId: string;
  playerName: string;
  bets: Partial<Record<CommanderId, number>>;
  totalBet: number;
  totalPayout: number;
  winRateUsed: number;
  playerWon: boolean;
  sha256Hash: string;
  serverSeed: string;
  champions: DynastyRoundChampion[];
}

export const COMMANDERS: Record<
  CommanderId,
  {
    id: CommanderId;
    nameAr: string;
    titleAr: string;
    accentHex: string;
    bgFrom: string;
    bgTo: string;
    borderHex: string;
    dotColor: string;
  }
> = {
  cao_cao: {
    id: 'cao_cao',
    nameAr: 'تساو تساو',
    titleAr: 'مملكة وي',
    accentHex: '#DC2626',
    bgFrom: '#7C2D12',
    bgTo: '#B91C1C',
    borderHex: '#F59E0B',
    dotColor: '#DC2626',
  },
  liu_bei: {
    id: 'liu_bei',
    nameAr: 'ليو بي',
    titleAr: 'مملكة شو',
    accentHex: '#16A34A',
    bgFrom: '#14532D',
    bgTo: '#15803D',
    borderHex: '#86EFAC',
    dotColor: '#16A34A',
  },
  sun_quan: {
    id: 'sun_quan',
    nameAr: 'صان تشوان',
    titleAr: 'مملكة وو',
    accentHex: '#2563EB',
    bgFrom: '#1E3A8A',
    bgTo: '#1D4ED8',
    borderHex: '#93C5FD',
    dotColor: '#2563EB',
  },
};

export const COMMANDER_ORDER: CommanderId[] = ['cao_cao', 'liu_bei', 'sun_quan'];
