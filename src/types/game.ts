export type CommanderId = 'cao_cao' | 'liu_bei' | 'sun_quan';

export type WinDistributionMode = 'split_three' | 'direct_global';

export type DatabaseMode = 'builtin' | 'external_rest' | 'webhook_sync';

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
  categoryRank: number; // 6 highest -> 1 lowest
  score: number;
  cards: Card[];
}

export interface CommanderRates {
  cao_cao: number;
  liu_bei: number;
  sun_quan: number;
}

export interface GameConfig {
  globalWinRate: number; // 0 to 100
  commanderRates: CommanderRates; // Each >= 0, sum === globalWinRate
  distributionMode: WinDistributionMode;
  maxBetSlots: number; // 1 or 2 (default 2 out of 3 commanders)
  multiplier: number; // Default 2.9
  roundDurationSec: number; // 10 to 60
  minBet: number;
  maxBet: number;
}

export interface PublicGameConfig {
  maxBetSlots: number;
  multiplier: number;
  roundDurationSec: number;
  minBet: number;
  maxBet: number;
}

export interface ExternalIntegrationConfig {
  embedEnabled: boolean;
  allowedOrigins: string[];
  databaseMode: DatabaseMode;
  externalDbUrl: string;
  externalServerUrl: string;
  hasWebhookSecret: boolean;
  syncOnEveryRound: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
}

export interface PlayerRecord {
  id: string;
  username: string;
  balance: number;
  totalWagered: number;
  totalWon: number;
  roundsPlayed: number;
  sellerId: string | null;
  createdAt: string;
}

export interface SellerPublicRecord {
  id: string;
  name: string;
  code: string;
  apiKeyPrefix: string;
  coinStock: number;
  commissionRate: number;
  totalCharged: number;
  totalDebited: number;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface SellerTransaction {
  id: string;
  sellerId: string;
  sellerName: string;
  playerId: string;
  playerName: string;
  type: 'credit' | 'debit';
  amount: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export interface RoundChampion {
  playerId: string;
  username: string;
  bet: number;
  payout: number;
}

export interface RoundRecord {
  roundNumber: number;
  timestamp: string;
  winnerId: CommanderId;
  hands: Record<CommanderId, HandEvaluation>;
  playerId: string;
  playerName: string;
  bets: Partial<Record<CommanderId, number>>;
  totalBet: number;
  totalPayout: number;
  houseNet: number;
  winRateUsed: number;
  playerWon: boolean;
  sha256Hash: string;
  serverSeed: string;
  champions: RoundChampion[];
}

export interface GameStateResponse {
  config: PublicGameConfig;
  player: PlayerRecord;
  recentRounds: RoundRecord[];
  last10Percentages: Record<CommanderId, number>;
  leaderboard: Array<{
    playerId: string;
    username: string;
    totalWon: number;
    roundsPlayed: number;
  }>;
  nextRoundNumber: number;
  nextRoundCommitmentHash: string;
  embedEnabled: boolean;
}

export interface AdminOverviewResponse {
  config: GameConfig;
  integration: ExternalIntegrationConfig;
  stats: {
    totalRounds: number;
    playerWinRounds: number;
    actualWinRate: number;
    totalWagered: number;
    totalPayout: number;
    houseNetProfit: number;
    winnerCounts: Record<CommanderId, number>;
  };
  rounds: RoundRecord[];
  players: PlayerRecord[];
  sellers: SellerPublicRecord[];
  transactions: SellerTransaction[];
  serverInfo: {
    databaseEngine: string;
    totalStoredRecords: number;
  };
}

export interface SimulationResult {
  iterations: number;
  betSlotsTested: number;
  playerWins: number;
  playerLosses: number;
  empiricalWinRate: number;
  totalWagered: number;
  totalPayout: number;
  houseNet: number;
  winnerBreakdown: Record<CommanderId, number>;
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
