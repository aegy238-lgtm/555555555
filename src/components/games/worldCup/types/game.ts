export type TeamId = 'es' | 'br' | 'pt' | 'ma' | 'fr' | 'ar' | 'de' | 'sa';

export interface Team {
  id: TeamId;
  nameAr: string;
  nameEn: string;
  multiplier: number;
  weight: number;
  circleFlag: string;
  waveFlag: string;
  side: 'left' | 'right';
  slotIndex: number; // 0..3 on each side
  gridOrder: number; // 0..7 in 4x2 betting table (row 1: es, br, pt, ma; row 2: fr, ar, de, sa)
}

export type ChipValue = 1000 | 10000 | 50000 | 200000;

export interface ChipOption {
  value: ChipValue;
  label: string;
  image: string;
  glowColor: string;
}

export type GamePhase =
  | 'BETTING'
  | 'QUARTER_FINALS'
  | 'SEMI_FINALS'
  | 'FINAL'
  | 'RESULT';

export interface TournamentBracket {
  // 4 quarter-final winners: [L1(es vs br), L2(pt vs ma), R1(fr vs ar), R2(de vs sa)]
  qfWinners: [TeamId, TeamId, TeamId, TeamId];
  // 2 semi-final winners: [Left Finalist, Right Finalist]
  sfWinners: [TeamId, TeamId];
  // Champion
  champion: TeamId;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  reward: number;
  isUser?: boolean;
}

export interface RoundWinnerEntry {
  rank: 1 | 2 | 3;
  name: string;
  avatar: string;
  reward: number;
  isUser?: boolean;
}

export interface BetRecord {
  roundNumber: number;
  timestamp: string;
  champion: TeamId;
  totalBet: number;
  totalWin: number;
  jackpotWin: number;
  bets: Partial<Record<TeamId, number>>;
}

export interface FlyingChip {
  id: number;
  chipImage: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}
