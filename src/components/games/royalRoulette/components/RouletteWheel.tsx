import { useEffect, useRef, useState } from 'react';
import { getPocketCenterAngle, RoundPhase } from '../types/roulette';
import { casinoAudio } from '../utils/sound';

interface RouletteWheelProps {
  phase: RoundPhase;
  winningNumber: number | null;
  spinId: number;
  onSpinComplete: () => void;
}

const SPIN_DURATION_MS = 5200;
const DROP_START_T = 0.56;
const LOCK_IN_T = 0.78;
const OUTER_TRACK_PCT = 42.0;
const POCKET_RADIUS_PCT = 27.2;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export function RouletteWheel({
  phase,
  winningNumber,
  spinId,
  onSpinComplete,
}: RouletteWheelProps) {
  const [rotorAngle, setRotorAngle] = useState(0);
  const [ballState, setBallState] = useState<{
    visible: boolean;
    angleDeg: number;
    radiusPct: number;
    settled: boolean;
  }>({
    visible: false,
    angleDeg: 0,
    radiusPct: OUTER_TRACK_PCT,
    settled: false,
  });

  const rotorAngleRef = useRef(0);
  const onSpinCompleteRef = useRef(onSpinComplete);
  onSpinCompleteRef.current = onSpinComplete;

  // Idle slow rotation during BETTING phase
  useEffect(() => {
    if (phase !== 'BETTING') return;

    setBallState((prev) => (prev.visible ? { ...prev, visible: false, settled: false } : prev));

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      rotorAngleRef.current = (rotorAngleRef.current + dt * 10) % 360;
      setRotorAngle(rotorAngleRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

  // Physics-driven spin & exact pocket landing during SPINNING phase
  useEffect(() => {
    if (phase !== 'SPINNING' || winningNumber === null) return;

    const startTime = performance.now();
    const startRotor = rotorAngleRef.current;
    // Rotate rotor ~2.2 to 2.8 full turns clockwise smoothly
    const rotorDelta = 760 + Math.random() * 240;

    // Exact angle of winning pocket relative to rotor
    const pocketOffset = getPocketCenterAngle(winningNumber);

    // Compute rotor angle at LOCK_IN_T so ball meets the exact winning pocket seamlessly
    const rotorAtLock = startRotor + rotorDelta * easeOutCubic(LOCK_IN_T);
    const pocketWorldAtLock = rotorAtLock + pocketOffset;

    // Ball orbits ~4 full revolutions COUNTER-CLOCKWISE before locking into pocket
    const ballTotalSweep = -(360 * 4 + (360 - ((pocketWorldAtLock % 360) + 360) % 360) + 90);
    const ballStartAngle = pocketWorldAtLock - ballTotalSweep;

    let lastTickStep = 0;
    let completed = false;
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SPIN_DURATION_MS);

      const currentRotor = startRotor + rotorDelta * easeOutCubic(t);
      rotorAngleRef.current = currentRotor;
      setRotorAngle(currentRotor);

      let ballAngle: number;
      let ballRadius: number;
      let settled = false;

      if (t < LOCK_IN_T) {
        const orbitProgress = t / LOCK_IN_T;
        const easedOrbit = easeOutQuart(orbitProgress);
        ballAngle = ballStartAngle + ballTotalSweep * easedOrbit;

        // Play subtle ticking as ball sweeps across frets
        const tickBucket = Math.floor(Math.abs(ballTotalSweep * easedOrbit) / 38);
        if (tickBucket > lastTickStep) {
          lastTickStep = tickBucket;
          casinoAudio.playBallTick(0.35 + (1 - orbitProgress) * 0.55);
        }

        if (t < DROP_START_T) {
          ballRadius = OUTER_TRACK_PCT;
        } else {
          const dropT = (t - DROP_START_T) / (LOCK_IN_T - DROP_START_T);
          const smoothDrop = dropT * dropT * (3 - 2 * dropT);
          // Slight bounce when dropping off the mahogany lip onto pockets
          const bounce = Math.sin(dropT * Math.PI * 3) * (1 - dropT) * 1.9;
          ballRadius =
            OUTER_TRACK_PCT - (OUTER_TRACK_PCT - POCKET_RADIUS_PCT) * smoothDrop + bounce;
        }
      } else {
        // Ball has settled inside the exact winning pocket and rotates with the rotor
        const settleT = Math.min(1, (t - LOCK_IN_T) / (1 - LOCK_IN_T));
        const microJitter =
          settleT < 0.35 ? Math.sin(settleT * Math.PI * 6) * (1 - settleT / 0.35) * 1.4 : 0;
        ballAngle = currentRotor + pocketOffset + microJitter;
        ballRadius = POCKET_RADIUS_PCT + Math.abs(microJitter) * 0.35;
        settled = true;
      }

      setBallState({
        visible: true,
        angleDeg: ballAngle,
        radiusPct: ballRadius,
        settled,
      });

      if (t < 1) {
        rafId = requestAnimationFrame(animate);
      } else if (!completed) {
        completed = true;
        rotorAngleRef.current = currentRotor % 360;
        onSpinCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [phase, winningNumber, spinId]);

  const ballRad = ((ballState.angleDeg - 90) * Math.PI) / 180;
  const ballLeftPct = 50 + ballState.radiusPct * Math.cos(ballRad);
  const ballTopPct = 50 + ballState.radiusPct * Math.sin(ballRad);

  return (
    <div className="relative w-[244px] h-[244px] sm:w-[272px] sm:h-[272px] mx-auto select-none">
      {/* Subtle outer shadow halo */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.78), 0 0 22px rgba(155, 89, 255, 0.28)',
        }}
      />

      {/* Layer 1: Stationary cropped outer mahogany bowl & brass deflectors */}
      <img
        src="/assets/games/royal-roulette/wheel_outer.png"
        alt="Roulette wheel outer bowl"
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />

      {/* Layer 2: Independently rotating cropped inner rotor (numbers + pockets + brass turret) */}
      <img
        src="/assets/games/royal-roulette/wheel_rotor.png"
        alt="Roulette wheel rotor"
        draggable={false}
        className="absolute top-1/2 left-1/2 object-contain pointer-events-none will-change-transform"
        style={{
          width: '73.03%',
          height: '73.03%',
          transform: `translate(-50%, -50%) rotate(${rotorAngle}deg)`,
        }}
      />

      {/* Layer 3: Physics-driven 3D ivory roulette ball */}
      {ballState.visible && (
        <div
          className="absolute pointer-events-none z-20 will-change-transform"
          style={{
            left: `${ballLeftPct}%`,
            top: `${ballTopPct}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {ballState.settled && phase === 'RESULT' && (
            <div
              className="absolute -inset-2 rounded-full animate-ping"
              style={{ background: 'rgba(255, 238, 110, 0.55)' }}
            />
          )}
          <div
            className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full relative"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, #ffffff 0%, #f4f4f6 42%, #c9ccd4 78%, #7c808c 100%)',
              boxShadow:
                '0 2px 5px rgba(0, 0, 0, 0.85), 0 0 8px rgba(255, 255, 255, 0.75)',
            }}
          />
        </div>
      )}
    </div>
  );
}
