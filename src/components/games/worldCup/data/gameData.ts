import { ChipOption, LeaderboardEntry, Team, TeamId } from '../types/game';

export const TEAMS: Team[] = [
  {
    id: 'es',
    nameAr: 'إسبانيا',
    nameEn: 'Spain',
    multiplier: 4,
    weight: 22.5,
    circleFlag: '/assets/games/world-cup/flag_circle_es.png',
    waveFlag: '/assets/games/world-cup/flag_wave_es.png',
    side: 'left',
    slotIndex: 0,
    gridOrder: 0,
  },
  {
    id: 'br',
    nameAr: 'البرازيل',
    nameEn: 'Brazil',
    multiplier: 6,
    weight: 15.2,
    circleFlag: '/assets/games/world-cup/flag_circle_br.png',
    waveFlag: '/assets/games/world-cup/flag_wave_br.png',
    side: 'left',
    slotIndex: 1,
    gridOrder: 1,
  },
  {
    id: 'pt',
    nameAr: 'البرتغال',
    nameEn: 'Portugal',
    multiplier: 12,
    weight: 7.6,
    circleFlag: '/assets/games/world-cup/flag_circle_pt.png',
    waveFlag: '/assets/games/world-cup/flag_wave_pt.png',
    side: 'left',
    slotIndex: 2,
    gridOrder: 2,
  },
  {
    id: 'ma',
    nameAr: 'المغرب',
    nameEn: 'Morocco',
    multiplier: 40,
    weight: 2.3,
    circleFlag: '/assets/games/world-cup/flag_circle_ma.png',
    waveFlag: '/assets/games/world-cup/flag_wave_ma.png',
    side: 'left',
    slotIndex: 3,
    gridOrder: 3,
  },
  {
    id: 'fr',
    nameAr: 'فرنسا',
    nameEn: 'France',
    multiplier: 4,
    weight: 22.5,
    circleFlag: '/assets/games/world-cup/flag_circle_fr.png',
    waveFlag: '/assets/games/world-cup/flag_wave_fr.png',
    side: 'right',
    slotIndex: 0,
    gridOrder: 4,
  },
  {
    id: 'ar',
    nameAr: 'الأرجنتين',
    nameEn: 'Argentina',
    multiplier: 6,
    weight: 15.2,
    circleFlag: '/assets/games/world-cup/flag_circle_ar.png',
    waveFlag: '/assets/games/world-cup/flag_wave_ar.png',
    side: 'right',
    slotIndex: 1,
    gridOrder: 5,
  },
  {
    id: 'de',
    nameAr: 'ألمانيا',
    nameEn: 'Germany',
    multiplier: 12,
    weight: 7.6,
    circleFlag: '/assets/games/world-cup/flag_circle_de.png',
    waveFlag: '/assets/games/world-cup/flag_wave_de.png',
    side: 'right',
    slotIndex: 2,
    gridOrder: 6,
  },
  {
    id: 'sa',
    nameAr: 'السعودية',
    nameEn: 'Saudi Arabia',
    multiplier: 40,
    weight: 2.3,
    circleFlag: '/assets/games/world-cup/flag_circle_sa.png',
    waveFlag: '/assets/games/world-cup/flag_wave_sa.png',
    side: 'right',
    slotIndex: 3,
    gridOrder: 7,
  },
];

export const TEAM_MAP: Record<TeamId, Team> = TEAMS.reduce(
  (acc, team) => {
    acc[team.id] = team;
    return acc;
  },
  {} as Record<TeamId, Team>
);

export const CHIPS: ChipOption[] = [
  {
    value: 1000,
    label: '1K',
    image: '/assets/games/world-cup/chip_1k.png',
    glowColor: 'rgba(59, 130, 246, 0.9)',
  },
  {
    value: 10000,
    label: '10K',
    image: '/assets/games/world-cup/chip_10k.png',
    glowColor: 'rgba(34, 197, 94, 0.9)',
  },
  {
    value: 50000,
    label: '50K',
    image: '/assets/games/world-cup/chip_50k.png',
    glowColor: 'rgba(250, 204, 21, 0.95)',
  },
  {
    value: 200000,
    label: '200K',
    image: '/assets/games/world-cup/chip_200k.png',
    glowColor: 'rgba(239, 68, 68, 0.95)',
  },
];

// Exact history sequence from the reference screenshot (newest on left -> oldest on right)
export const INITIAL_HISTORY: TeamId[] = [
  'sa',
  'fr',
  'fr',
  'pt',
  'ar',
  'es',
  'br',
  'es',
  'br',
  'br',
  'br',
];

export const INITIAL_DAILY_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'p1', name: '⚜️ 🅱️🅿️...', avatar: '/assets/games/world-cup/avatar_rank_1.png', reward: 476000 },
  { id: 'p2', name: 'HADI', avatar: '/assets/games/world-cup/avatar_rank_2.png', reward: 372000 },
  { id: 'p3', name: '..بركان..', avatar: '/assets/games/world-cup/avatar_rank_3.png', reward: 160000 },
  { id: 'p4', name: '★الاصيل★', avatar: '/assets/games/world-cup/avatar_rank_4.png', reward: 70000 },
  { id: 'p5', name: '∴ ༄Nåďå...', avatar: '/assets/games/world-cup/avatar_rank_5.png', reward: 40000 },
  { id: 'p6', name: '🅣🅕🅐...', avatar: '/assets/games/world-cup/avatar_rank_6.png', reward: 6000 },
  { id: 'p7', name: '🐉DA...', avatar: '/assets/games/world-cup/avatar_rank_7.png', reward: 4000 },
];

export const INITIAL_WEEKLY_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'p7', name: '🐉DA...', avatar: '/assets/games/world-cup/avatar_rank_7.png', reward: 4000 },
];

export const BOT_PLAYERS = [
  { name: '⚜️ 🅱️🅿️...', avatar: '/assets/games/world-cup/avatar_rank_1.png' },
  { name: 'HADI', avatar: '/assets/games/world-cup/avatar_rank_2.png' },
  { name: '..بركان..', avatar: '/assets/games/world-cup/avatar_rank_3.png' },
  { name: '★الاصيل★', avatar: '/assets/games/world-cup/avatar_rank_4.png' },
  { name: '∴ ༄Nåďå...', avatar: '/assets/games/world-cup/avatar_rank_5.png' },
  { name: '🅣🅕🅐...', avatar: '/assets/games/world-cup/avatar_rank_6.png' },
  { name: '🐉DA...', avatar: '/assets/games/world-cup/avatar_rank_7.png' },
];

export const USER_PROFILE = {
  name: '🔥 ابوعدي 🔥',
  avatar: '/assets/games/world-cup/avatar_user.png',
};

export function formatCoinsCompact(amount: number): string {
  if (amount <= 0) return '0';
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    const k = amount / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return amount.toLocaleString('en-US');
}

export function pickWeightedChampion(): TeamId {
  const totalWeight = TEAMS.reduce((sum, t) => sum + t.weight, 0);
  let r = Math.random() * totalWeight;
  for (const team of TEAMS) {
    r -= team.weight;
    if (r <= 0) return team.id;
  }
  return 'es';
}

export function generateTournamentForChampion(champion: TeamId) {
  const pickPair = (a: TeamId, b: TeamId): TeamId => {
    if (a === champion) return a;
    if (b === champion) return b;
    const wa = TEAM_MAP[a].weight;
    const wb = TEAM_MAP[b].weight;
    return Math.random() * (wa + wb) < wa ? a : b;
  };

  const qfL1 = pickPair('es', 'br');
  const qfL2 = pickPair('pt', 'ma');
  const qfR1 = pickPair('fr', 'ar');
  const qfR2 = pickPair('de', 'sa');

  const sfL = pickPair(qfL1, qfL2);
  const sfR = pickPair(qfR1, qfR2);

  return {
    qfWinners: [qfL1, qfL2, qfR1, qfR2] as [TeamId, TeamId, TeamId, TeamId],
    sfWinners: [sfL, sfR] as [TeamId, TeamId],
    champion,
  };
}
