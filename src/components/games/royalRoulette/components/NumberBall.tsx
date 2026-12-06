import { getNumberColor } from '../types/roulette';

interface NumberBallProps {
  num: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function NumberBall({ num, size = 'md', className = '' }: NumberBallProps) {
  const color = getNumberColor(num);

  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-[13px]'
      : size === 'lg'
        ? 'w-10 h-10 text-base'
        : 'w-8 h-8 text-[14px]';

  const sphereGradient =
    color === 'red'
      ? 'radial-gradient(circle at 35% 28%, #ff6b72 0%, #e0182a 38%, #8f0815 80%, #5a040c 100%)'
      : color === 'green'
        ? 'radial-gradient(circle at 35% 28%, #54f08e 0%, #169c49 40%, #095b29 82%, #053818 100%)'
        : 'radial-gradient(circle at 35% 28%, #6d707a 0%, #2c2e35 42%, #121318 82%, #050507 100%)';

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${sizeClass} ${className}`}
      style={{
        background:
          'linear-gradient(145deg, #f3f5f8 0%, #8c929c 36%, #2c2f36 68%, #bfc5ce 100%)',
        padding: '2px',
        boxShadow: '0 2px 5px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,255,255,0.6)',
      }}
      aria-label={`Number ${num} (${color})`}
    >
      <div
        className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden"
        style={{ background: sphereGradient }}
      >
        <div
          className="absolute top-[2px] left-1/2 -translate-x-1/2 w-[62%] h-[34%] rounded-full pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <span
          className="relative z-10 font-bold text-white leading-none tabular-nums"
          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
        >
          {num}
        </span>
      </div>
    </div>
  );
}
