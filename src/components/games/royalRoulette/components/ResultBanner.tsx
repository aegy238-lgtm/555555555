import { getNumberColor } from '../types/roulette';

interface ResultBannerProps {
  winningNumber: number;
  myBet: number;
  myGrades: number;
}

export function ResultBanner({ winningNumber, myBet, myGrades }: ResultBannerProps) {
  const color = getNumberColor(winningNumber);

  const pocketColor =
    color === 'red' ? '#cf1928' : color === 'green' ? '#149a47' : '#1b1d22';

  return (
    <div
      className="absolute left-0 right-0 z-30 pointer-events-none animate-modal-pop"
      style={{ top: '124px' }}
    >
      <div
        className="relative mx-auto w-[96%] py-3 px-4 flex flex-col items-center"
        style={{
          background:
            'linear-gradient(180deg, rgba(61, 31, 9, 0.9) 0%, rgba(79, 41, 12, 0.94) 52%, rgba(49, 24, 7, 0.92) 100%)',
          borderTop: '1.5px solid rgba(235, 195, 96, 0.72)',
          borderBottom: '1.5px solid rgba(235, 195, 96, 0.78)',
          boxShadow: '0 8px 26px rgba(0, 0, 0, 0.65)',
        }}
      >
        {/* Top winning pocket badge + "Number XX" */}
        <div
          className="flex items-center gap-3.5 px-3 py-1.5 rounded-md mb-2"
          style={{
            background: 'linear-gradient(180deg, #3c1f08 0%, #241104 100%)',
            border: '1.5px solid #d5a64a',
            boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.45)',
          }}
        >
          {/* Miniature angled roulette pocket with resting white ball (exact match to WA0243) */}
          <div
            className="relative w-12 h-11 rounded-[3px] overflow-hidden shrink-0"
            style={{
              background: '#1c1917',
              border: '1.5px solid #b88a38',
            }}
          >
            <svg viewBox="0 0 60 56" className="w-full h-full">
              {/* Outer brass/dark wood edge */}
              <rect x="0" y="0" width="60" height="56" fill="#231811" />
              {/* Diagonal pocket slice */}
              <polygon points="10,0 56,0 38,56 0,44" fill={pocketColor} />
              {/* Metallic fret dividers */}
              <line x1="10" y1="0" x2="0" y2="44" stroke="#d4d7de" strokeWidth="2" />
              <line x1="56" y1="0" x2="38" y2="56" stroke="#d4d7de" strokeWidth="2" />
              <line x1="3" y1="26" x2="46" y2="38" stroke="#d4d7de" strokeWidth="1.5" />
              {/* Angled winning number */}
              <text
                x="33"
                y="19"
                fill="#ffffff"
                fontSize="16"
                fontWeight="800"
                textAnchor="middle"
                transform="rotate(24, 33, 19)"
              >
                {winningNumber}
              </text>
              {/* Glossy 3D white ball resting inside the pocket */}
              <defs>
                <radialGradient id="pocketBallGrad" cx="35%" cy="30%" r="65%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#e4e6ec" />
                  <stop offset="100%" stopColor="#7a7e8a" />
                </radialGradient>
              </defs>
              <circle cx="17" cy="39" r="7.5" fill="url(#pocketBallGrad)" />
            </svg>
          </div>

          <div className="flex items-baseline gap-2 pr-2">
            <span className="text-[19px] font-medium text-[#f5ddb0] tracking-tight">
              Number
            </span>
            <span className="text-[30px] font-extrabold text-white leading-none tabular-nums">
              {winningNumber}
            </span>
          </div>
        </div>

        {/* My bet & My grades rows */}
        <div className="w-[210px] space-y-0.5 text-[18px] leading-snug">
          <div className="flex items-center justify-between">
            <span className="text-white/95 font-medium">My bet:</span>
            <span className="font-bold text-[#ffd94a] tabular-nums">
              {myBet.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-white/95 font-medium">My grades:</span>
            <span
              className={`font-bold tabular-nums ${
                myGrades > 0 ? 'text-[#7dff7d] scale-105' : 'text-[#ffd94a]'
              }`}
            >
              {myGrades > 0 ? `+${myGrades.toLocaleString()}` : '0'}
            </span>
          </div>
        </div>

        {/* Bottom centered golden chevron accent */}
        <div
          className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-3 h-3 rotate-45"
          style={{
            background: '#432109',
            borderTop: '2px solid #f2cc6c',
            borderLeft: '2px solid #f2cc6c',
          }}
        />
      </div>
    </div>
  );
}
