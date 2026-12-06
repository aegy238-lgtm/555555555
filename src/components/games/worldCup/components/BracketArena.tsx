import React from 'react';
import { GamePhase, TeamId, TournamentBracket } from '../types/game';
import { TEAM_MAP } from '../data/gameData';

interface BracketArenaProps {
  phase: GamePhase;
  countdown: number;
  jackpot: number;
  bracket: TournamentBracket | null;
}

const LEFT_TEAMS: TeamId[] = ['es', 'br', 'pt', 'ma'];
const RIGHT_TEAMS: TeamId[] = ['fr', 'ar', 'de', 'sa'];

export const BracketArena: React.FC<BracketArenaProps> = ({
  phase,
  countdown,
  jackpot,
  bracket,
}) => {
  const showQfWinners =
    bracket !== null &&
    (phase === 'QUARTER_FINALS' ||
      phase === 'SEMI_FINALS' ||
      phase === 'FINAL' ||
      phase === 'RESULT');

  const showSfHighlight =
    bracket !== null &&
    (phase === 'SEMI_FINALS' || phase === 'FINAL' || phase === 'RESULT');

  const showChampion =
    bracket !== null && (phase === 'FINAL' || phase === 'RESULT');

  const isEliminatedInQf = (id: TeamId) => {
    if (!showQfWinners || !bracket) return false;
    return !bracket.qfWinners.includes(id);
  };

  const isQfWinner = (id: TeamId) => {
    if (!showQfWinners || !bracket) return false;
    return bracket.qfWinners.includes(id);
  };

  const isSfWinner = (id: TeamId) => {
    if (!showSfHighlight || !bracket) return false;
    return bracket.sfWinners.includes(id);
  };

  const isEliminatedInSf = (id: TeamId) => {
    if (!showSfHighlight || !bracket) return false;
    return !bracket.sfWinners.includes(id);
  };

  const jackpotDigits = String(Math.floor(jackpot))
    .padStart(9, '0')
    .slice(-9)
    .split('');

  const formattedCountdown = `00:${String(Math.max(0, countdown)).padStart(2, '0')}`;

  const phaseTitle =
    phase === 'BETTING'
      ? 'العد التنازلي'
      : phase === 'QUARTER_FINALS'
        ? 'ربع النهائي'
        : phase === 'SEMI_FINALS'
          ? 'نصف النهائي'
          : 'نهائي الكأس';

  const phaseValue =
    phase === 'BETTING'
      ? formattedCountdown
      : phase === 'QUARTER_FINALS'
        ? 'QF'
        : phase === 'SEMI_FINALS'
          ? 'SF'
          : 'WIN';

  return (
    <div dir="ltr" className="relative w-full flex flex-col items-center px-1.5 pt-1">
      {/* Main 3-Zone Bracket + Central Trophy Stage */}
      <div className="relative w-full h-[212px] sm:h-[224px] flex items-center justify-between">
        {/* LEFT SIDE: 4 Teams + Bracket Lines + 2 Semi Nodes */}
        <div className="relative w-[33%] h-full flex items-center">
          {/* 4 Left Circular Flags */}
          <div className="flex flex-col justify-between h-full py-0.5 z-10">
            {LEFT_TEAMS.map((teamId) => {
              const team = TEAM_MAP[teamId];
              const dimmed = isEliminatedInQf(teamId);
              const glowing = isQfWinner(teamId) && !isEliminatedInSf(teamId);
              return (
                <div
                  key={teamId}
                  className={`relative w-[42px] h-[42px] sm:w-[45px] sm:h-[45px] rounded-full transition-all duration-300 ${
                    dimmed
                      ? 'opacity-35 grayscale-[55%] scale-90'
                      : glowing
                        ? 'animate-pulse-glow scale-105'
                        : 'drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  <img
                    src={team.circleFlag}
                    alt={team.nameAr}
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>

          {/* Left Bracket SVG Connectors */}
          <svg
            viewBox="0 0 60 216"
            className="w-[38px] h-full -mx-1 pointer-events-none shrink-0"
            preserveAspectRatio="none"
          >
            {/* Top Pair Bracket (es vs br) */}
            <path
              d="M 4 24 H 30 V 80 H 4 M 30 52 H 56"
              fill="none"
              stroke={showQfWinners ? '#fde047' : 'rgba(215,240,225,0.65)'}
              strokeWidth={showQfWinners ? '2.5' : '2'}
              className="transition-colors duration-300"
            />
            {/* Bottom Pair Bracket (pt vs ma) */}
            <path
              d="M 4 136 H 30 V 192 H 4 M 30 164 H 56"
              fill="none"
              stroke={showQfWinners ? '#fde047' : 'rgba(215,240,225,0.65)'}
              strokeWidth={showQfWinners ? '2.5' : '2'}
              className="transition-colors duration-300"
            />
          </svg>

          {/* 2 Left Semi-Final Nodes (? -> Revealed QF Winners) */}
          <div className="flex flex-col justify-around h-full py-2 z-10">
            {[0, 1].map((idx) => {
              const winnerId = showQfWinners && bracket ? bracket.qfWinners[idx] : null;
              const isFinalist = winnerId ? isSfWinner(winnerId) : false;
              const sfElim = winnerId ? isEliminatedInSf(winnerId) : false;
              return (
                <div
                  key={idx}
                  className={`relative w-[42px] h-[42px] sm:w-[45px] sm:h-[45px] rounded-full transition-all duration-300 ${
                    isFinalist
                      ? 'animate-pulse-glow scale-110 ring-2 ring-yellow-300'
                      : sfElim
                        ? 'opacity-40 grayscale-[50%] scale-90'
                        : 'drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  <img
                    src={
                      winnerId
                        ? TEAM_MAP[winnerId].circleFlag
                        : '/assets/games/world-cup/node_question.png'
                    }
                    alt={winnerId ? TEAM_MAP[winnerId].nameAr : 'مجهول'}
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER: Golden Hercules Trophy + Champion Sunburst */}
        <div className="relative w-[34%] h-full flex flex-col items-center justify-center">
          {/* Glowing stadium radial beam behind trophy */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150px] h-[150px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(94,234,212,0.34) 0%, rgba(16,185,129,0.12) 48%, rgba(0,0,0,0) 75%)',
            }}
          />

          {/* Spinning golden sunrays when Finalist/Champion reveals */}
          {showChampion && (
            <div
              className="absolute top-1 left-1/2 -translate-x-1/2 w-[132px] h-[132px] rounded-full animate-sunburst pointer-events-none"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.75) 0deg 10deg, rgba(253,224,71,0) 10deg 22.5deg)',
                maskImage:
                  'radial-gradient(circle, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 72%)',
                WebkitMaskImage:
                  'radial-gradient(circle, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 72%)',
              }}
            />
          )}

          {/* Main Cropped Golden Trophy */}
          <div className="relative z-10 animate-trophy-float -mt-3">
            <img
              src="/assets/games/world-cup/trophy.png"
              alt="كأس هرقل الذهبي"
              className="h-[138px] sm:h-[148px] w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.75)]"
            />
            {/* Champion flag inside trophy football during Final/Result */}
            {showChampion && bracket && (
              <div className="absolute top-[9px] left-1/2 -translate-x-1/2 w-[42px] h-[42px] sm:w-[45px] sm:h-[45px] rounded-full border-2 border-yellow-200 overflow-hidden shadow-[0_0_16px_rgba(250,204,21,1)] animate-pulse-glow">
                <img
                  src={TEAM_MAP[bracket.champion].circleFlag}
                  alt={TEAM_MAP[bracket.champion].nameAr}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Countdown Box directly under trophy (exact match to Screenshot 1) */}
          <div className="relative z-20 -mt-1 flex flex-col items-center">
            <div className="bg-[#0d1c23]/95 border border-[#8ca6b0]/55 rounded-t-md px-3.5 py-0.5 text-[10.5px] font-bold text-[#e2f5eb] leading-tight">
              {phaseTitle}
            </div>
            <div
              className={`relative -mt-[1px] min-w-[92px] h-[30px] px-3 rounded-md border-2 flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.75)] ${
                phase === 'BETTING' && countdown <= 5
                  ? 'border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.75)]'
                  : 'border-[#b9c7ce]'
              }`}
              style={{
                background:
                  'linear-gradient(180deg, #1b313e 0%, #0f1f29 52%, #182b36 100%)',
              }}
            >
              <span
                className={`font-digital italic font-bold text-[19px] tracking-wider leading-none ${
                  phase === 'BETTING' && countdown <= 5
                    ? 'text-[#fde047]'
                    : 'text-white'
                }`}
              >
                {phaseValue}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE: 2 Semi Nodes + Bracket Lines + 4 Right Teams */}
        <div className="relative w-[33%] h-full flex items-center justify-end">
          {/* 2 Right Semi-Final Nodes */}
          <div className="flex flex-col justify-around h-full py-2 z-10">
            {[2, 3].map((idx) => {
              const winnerId = showQfWinners && bracket ? bracket.qfWinners[idx] : null;
              const isFinalist = winnerId ? isSfWinner(winnerId) : false;
              const sfElim = winnerId ? isEliminatedInSf(winnerId) : false;
              return (
                <div
                  key={idx}
                  className={`relative w-[42px] h-[42px] sm:w-[45px] sm:h-[45px] rounded-full transition-all duration-300 ${
                    isFinalist
                      ? 'animate-pulse-glow scale-110 ring-2 ring-yellow-300'
                      : sfElim
                        ? 'opacity-40 grayscale-[50%] scale-90'
                        : 'drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  <img
                    src={
                      winnerId
                        ? TEAM_MAP[winnerId].circleFlag
                        : '/assets/games/world-cup/node_question.png'
                    }
                    alt={winnerId ? TEAM_MAP[winnerId].nameAr : 'مجهول'}
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>

          {/* Right Bracket SVG Connectors */}
          <svg
            viewBox="0 0 60 216"
            className="w-[38px] h-full -mx-1 pointer-events-none shrink-0"
            preserveAspectRatio="none"
          >
            {/* Top Pair Bracket (fr vs ar) */}
            <path
              d="M 56 24 H 30 V 80 H 56 M 30 52 H 4"
              fill="none"
              stroke={showQfWinners ? '#fde047' : 'rgba(215,240,225,0.65)'}
              strokeWidth={showQfWinners ? '2.5' : '2'}
              className="transition-colors duration-300"
            />
            {/* Bottom Pair Bracket (de vs sa) */}
            <path
              d="M 56 136 H 30 V 192 H 56 M 30 164 H 4"
              fill="none"
              stroke={showQfWinners ? '#fde047' : 'rgba(215,240,225,0.65)'}
              strokeWidth={showQfWinners ? '2.5' : '2'}
              className="transition-colors duration-300"
            />
          </svg>

          {/* 4 Right Circular Flags */}
          <div className="flex flex-col justify-between h-full py-0.5 z-10">
            {RIGHT_TEAMS.map((teamId) => {
              const team = TEAM_MAP[teamId];
              const dimmed = isEliminatedInQf(teamId);
              const glowing = isQfWinner(teamId) && !isEliminatedInSf(teamId);
              return (
                <div
                  key={teamId}
                  className={`relative w-[42px] h-[42px] sm:w-[45px] sm:h-[45px] rounded-full transition-all duration-300 ${
                    dimmed
                      ? 'opacity-35 grayscale-[55%] scale-90'
                      : glowing
                        ? 'animate-pulse-glow scale-105'
                        : 'drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  <img
                    src={team.circleFlag}
                    alt={team.nameAr}
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* JACKPOT Odometer Strip (exact match to Screenshot 1) */}
      <div className="w-full flex flex-col items-center mt-1 mb-1.5">
        <div
          className="px-6 py-0.5 text-[11px] font-digital font-bold tracking-[0.42em] text-[#d5e3df] drop-shadow"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(12,26,22,0.85) 22%, rgba(12,26,22,0.85) 78%, rgba(0,0,0,0) 100%)',
          }}
        >
          ·J·A·C·K·P·O·T·
        </div>

        <div
          className="w-[74%] max-w-[305px] h-[30px] rounded-md border-[1.5px] border-[#b7d6cc] p-[2px] shadow-[0_0_16px_rgba(45,212,191,0.38)]"
          style={{
            background:
              'linear-gradient(180deg, #0d3a34 0%, #072622 50%, #0e4a3d 100%)',
          }}
        >
          <div className="w-full h-full grid grid-cols-9 divide-x divide-[#4fd1c5]/40 rounded-[4px] overflow-hidden bg-gradient-to-b from-[#071f1b] via-[#0c3f34] to-[#061e1a]">
            {jackpotDigits.map((digit, i) => (
              <div
                key={i}
                className="flex items-center justify-center font-digital font-bold text-[15px] text-white drop-shadow-[0_0_4px_rgba(167,243,208,0.85)]"
              >
                {digit}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
