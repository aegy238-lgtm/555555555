import { useState } from 'react';
import type { Card, CommanderId, Suit } from '../../types/game';
import { COMMANDERS } from '../../types/game';

export const COMMANDER_IMAGE_SRC: Record<CommanderId, string> = {
  cao_cao: '/src/assets/images/commander_cao_cao_1797602665313.jpg',
  liu_bei: '/src/assets/images/commander_liu_bei_1797602667323.jpg',
  sun_quan: '/src/assets/images/commander_sun_quan_1797602668606.jpg',
};

export function CommanderAvatar({
  id,
  size = 56,
  className = '',
  rounded = true,
  objectPosition = 'center top',
}: {
  id: CommanderId;
  size?: number;
  className?: string;
  rounded?: boolean;
  objectPosition?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const meta = COMMANDERS[id];

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: meta.bgFrom,
      }}
      className={`relative shrink-0 overflow-hidden ${
        rounded ? 'rounded-full border-2 border-amber-300/80 shadow-md' : ''
      } ${className}`}
    >
      {!imgError ? (
        <img
          src={COMMANDER_IMAGE_SRC[id]}
          alt={meta.nameAr}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          style={{ objectPosition }}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-display font-extrabold text-white"
          style={{
            background: `linear-gradient(150deg, ${meta.bgFrom}, ${meta.bgTo})`,
            fontSize: Math.max(12, Math.floor(size * 0.4)),
          }}
        >
          {meta.nameAr[0]}
        </div>
      )}
    </div>
  );
}

export function CommanderShieldArtwork({
  id,
  className = '',
}: {
  id: CommanderId;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const meta = COMMANDERS[id];

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      {!imgError ? (
        <img
          src={COMMANDER_IMAGE_SRC[id]}
          alt={meta.nameAr}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-top scale-105"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-display text-2xl font-extrabold text-white"
          style={{ background: `linear-gradient(160deg, ${meta.bgFrom}, ${meta.bgTo})` }}
        >
          {meta.nameAr}
        </div>
      )}
    </div>
  );
}

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function PlayingCardView({
  card,
  revealed,
  compact = false,
  isWinner = false,
}: {
  card?: Card;
  revealed: boolean;
  compact?: boolean;
  isWinner?: boolean;
}) {
  const isRed = card ? card.suit === 'hearts' || card.suit === 'diamonds' : false;
  const symbol = card ? SUIT_SYMBOL[card.suit] : '♠';

  const dims = compact ? 'w-9 h-[50px]' : 'w-[42px] h-[60px] sm:w-[50px] sm:h-[70px]';

  return (
    <div className={`card-scene ${dims} shrink-0`}>
      <div className={`card-flipper relative w-full h-full ${revealed && card ? 'is-flipped' : ''}`}>
        {/* Back Face — Exact Ornate Golden Filigree Medallion Card Back from video */}
        <div className="card-face absolute inset-0 rounded-[5px] border-[1.5px] border-amber-100 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 p-[2px] shadow-md">
          <div className="w-full h-full rounded-[3px] border border-amber-600/60 bg-gradient-to-b from-amber-200 via-amber-300 to-yellow-500 flex items-center justify-center overflow-hidden">
            <svg viewBox="0 0 44 62" className="w-full h-full" aria-hidden="true">
              <rect x="2.5" y="2.5" width="39" height="57" rx="2.5" fill="none" stroke="#B45309" strokeWidth="1.2" strokeOpacity="0.55" />
              <rect x="5" y="5" width="34" height="52" rx="1.5" fill="none" stroke="#FEF9C3" strokeWidth="1" />
              {/* Ornate Corner Rosettes */}
              <circle cx="8" cy="8" r="2.2" fill="#D97706" fillOpacity="0.5" />
              <circle cx="36" cy="8" r="2.2" fill="#D97706" fillOpacity="0.5" />
              <circle cx="8" cy="54" r="2.2" fill="#D97706" fillOpacity="0.5" />
              <circle cx="36" cy="54" r="2.2" fill="#D97706" fillOpacity="0.5" />
              {/* Center Filigree Mandala */}
              <circle cx="22" cy="31" r="12" fill="#FEF3C7" fillOpacity="0.55" stroke="#B45309" strokeWidth="1.1" strokeOpacity="0.65" />
              <circle cx="22" cy="31" r="8.5" fill="none" stroke="#D97706" strokeWidth="1" strokeDasharray="2 1.5" />
              <polygon points="22,19 26.5,27 34,31 26.5,35 22,43 17.5,35 10,31 17.5,27" fill="#F59E0B" fillOpacity="0.55" stroke="#FEF9C3" strokeWidth="0.9" />
              <circle cx="22" cy="31" r="3" fill="#FFFBEB" />
            </svg>
          </div>
        </div>

        {/* Front Face — Crisp White Card with Top-Left Rank/Suit + Giant Center Suit */}
        <div
          className={`card-face card-face-front absolute inset-0 rounded-[5px] bg-[#FFFDF9] border ${
            isWinner
              ? 'border-amber-400 ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
              : 'border-slate-300'
          } shadow-md flex flex-col justify-between p-1 select-none`}
        >
          {card && (
            <>
              <div
                className={`flex flex-col items-center self-start leading-none font-extrabold font-mono-num ${
                  isRed ? 'text-red-600' : 'text-slate-900'
                } ${compact ? 'text-[10px]' : 'text-[12px] sm:text-[13px]'}`}
              >
                <span>{card.label}</span>
                <span className={compact ? 'text-[9px]' : 'text-[11px]'}>{symbol}</span>
              </div>
              <div
                className={`self-center leading-none pb-0.5 ${
                  isRed ? 'text-red-600' : 'text-slate-900'
                } ${compact ? 'text-lg' : 'text-2xl sm:text-[28px]'}`}
              >
                {symbol}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function PokerChipSvg({
  value,
  label,
  selected,
}: {
  value: number;
  label: string;
  selected: boolean;
}) {
  const palette =
    value === 100
      ? { outer: '#7C3AED', inner: '#5B21B6', rim: '#DDD6FE', glow: 'rgba(167,139,250,0.7)' }
      : value === 1000
        ? { outer: '#2563EB', inner: '#1E40AF', rim: '#BFDBFE', glow: 'rgba(96,165,250,0.7)' }
        : value === 5000
          ? { outer: '#DC2626', inner: '#991B1B', rim: '#FECACA', glow: 'rgba(248,113,113,0.7)' }
          : { outer: '#D97706', inner: '#92400E', rim: '#FDE68A', glow: 'rgba(251,191,36,0.85)' };

  return (
    <div className="relative flex items-center justify-center">
      {selected && (
        <span
          className="absolute -inset-1.5 rounded-full border-2 border-amber-300"
          style={{ boxShadow: `0 0 16px ${palette.glow}` }}
          aria-hidden="true"
        />
      )}
      <svg
        width={52}
        height={52}
        viewBox="0 0 60 60"
        className={`transition-transform duration-150 ${selected ? 'scale-110' : 'hover:scale-105'}`}
        aria-hidden="true"
      >
        <circle cx="30" cy="30" r="28" fill={palette.outer} stroke="#FEF3C7" strokeWidth="1.5" />
        {/* Dashed white casino chip edge segments */}
        <circle
          cx="30"
          cy="30"
          r="24.5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeDasharray="6 6.8"
          strokeOpacity="0.92"
        />
        <circle cx="30" cy="30" r="20" fill={palette.inner} stroke={palette.rim} strokeWidth="1.2" />
        <circle
          cx="30"
          cy="30"
          r="16.5"
          fill="none"
          stroke="#FEF9C3"
          strokeWidth="0.9"
          strokeDasharray="2 2.5"
          strokeOpacity="0.7"
        />
        <text
          x="30"
          y="34.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12.5"
          fontWeight="800"
          fontFamily="JetBrains Mono, monospace"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}
