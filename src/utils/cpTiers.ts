export interface CpTierVisual {
  tier: 1 | 2 | 3 | 4;
  titleAr: string;
  badgeText: string;
  heartIcon: string;
  wingIcon: string;
  cardGradient: string;
  borderHex: string;
  glowShadow: string;
  ringClass: string;
  badgeBgClass: string;
  seatBadgeClass: string;
  nextLevelPoints: number;
}

export function getCpTierVisual(levelRaw: number): CpTierVisual {
  const level = Math.max(1, Math.round(levelRaw || 1));
  if (level >= 20) {
    return {
      tier: 4,
      titleAr: 'العهد السماوي الأسطوري',
      badgeText: `Lv.${level} أسطوري`,
      heartIcon: '💖',
      wingIcon: '🪽✨',
      cardGradient:
        'linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(168,85,247,0.94) 35%, rgba(236,72,153,0.94) 68%, rgba(245,158,11,0.94) 100%)',
      borderHex: '#fde047',
      glowShadow: '0 16px 52px rgba(250,204,21,0.65), 0 0 30px rgba(236,72,153,0.55)',
      ringClass:
        'ring-2 ring-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.9),0_0_12px_rgba(236,72,153,0.75)] animate-pulse',
      badgeBgClass:
        'bg-gradient-to-r from-amber-300 via-yellow-400 to-pink-400 text-slate-950 border border-white/70',
      seatBadgeClass:
        'bg-gradient-to-r from-amber-400 via-pink-500 to-purple-600 text-white border border-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.85)] animate-pulse',
      nextLevelPoints: Math.pow(level, 2) * 1000,
    };
  }
  if (level >= 10) {
    return {
      tier: 3,
      titleAr: 'العهد الإمبراطوري الذهبي',
      badgeText: `Lv.${level} ملكي`,
      heartIcon: '❤️‍🔥',
      wingIcon: '👑',
      cardGradient:
        'linear-gradient(135deg, rgba(120,53,15,0.94) 0%, rgba(190,24,93,0.93) 50%, rgba(180,83,9,0.94) 100%)',
      borderHex: '#fbbf24',
      glowShadow: '0 14px 44px rgba(251,191,36,0.58)',
      ringClass:
        'ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.75)] animate-pulse',
      badgeBgClass:
        'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 border border-amber-200/80',
      seatBadgeClass:
        'bg-gradient-to-r from-amber-500 to-rose-500 text-white border border-amber-300/80 shadow-[0_0_10px_rgba(251,191,36,0.65)]',
      nextLevelPoints: Math.pow(level, 2) * 1000,
    };
  }
  if (level >= 5) {
    return {
      tier: 2,
      titleAr: 'العهد الماسي المتوهج',
      badgeText: `Lv.${level} ماسي`,
      heartIcon: '💜',
      wingIcon: '💎',
      cardGradient:
        'linear-gradient(135deg, rgba(49,46,129,0.94) 0%, rgba(147,51,234,0.93) 52%, rgba(219,39,119,0.93) 100%)',
      borderHex: '#c084fc',
      glowShadow: '0 14px 42px rgba(168,85,247,0.58)',
      ringClass:
        'ring-2 ring-purple-400 shadow-[0_0_16px_rgba(192,132,252,0.75)] animate-pulse',
      badgeBgClass:
        'bg-gradient-to-r from-purple-400 to-pink-400 text-slate-950 border border-purple-200/70',
      seatBadgeClass:
        'bg-gradient-to-r from-purple-500 to-pink-500 text-white border border-purple-300/75 shadow-[0_0_8px_rgba(192,132,252,0.6)]',
      nextLevelPoints: Math.pow(level, 2) * 1000,
    };
  }
  return {
    tier: 1,
    titleAr: 'عهد السي بي الوردي',
    badgeText: `Lv.${level}`,
    heartIcon: '💗',
    wingIcon: '🌸',
    cardGradient:
      'linear-gradient(135deg, rgba(76,29,149,0.92) 0%, rgba(190,24,93,0.92) 50%, rgba(91,33,182,0.92) 100%)',
    borderHex: '#f3c363',
    glowShadow: '0 14px 40px rgba(236,72,153,0.55)',
    ringClass:
      'ring-2 ring-pink-400/90 shadow-[0_0_16px_rgba(244,114,182,0.68)] animate-pulse',
    badgeBgClass:
      'bg-white/20 text-pink-100 border border-pink-300/50',
    seatBadgeClass:
      'bg-gradient-to-r from-pink-500 to-rose-500 text-white border border-pink-200/60',
    nextLevelPoints: Math.pow(level, 2) * 1000,
  };
}
