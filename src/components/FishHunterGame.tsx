import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { BettingGameConfig } from '../types';
import { sound } from '../utils/audio';

export const FISH_SPRITE_PATHS: Record<FishSpeciesId, string> = {
  butterfly_fish: '/assets/fish-hunter/fish_butterfly_fish.png',
  yellow_croaker: '/assets/fish-hunter/fish_yellow_croaker.png',
  black_fish: '/assets/fish-hunter/fish_black_fish.png',
  green_fish: '/assets/fish-hunter/fish_green_fish.png',
  swordfish: '/assets/fish-hunter/fish_swordfish.png',
  shark: '/assets/fish-hunter/fish_shark.png',
  golden_jellyfish: '/assets/fish-hunter/fish_golden_jellyfish.png',
  golden_turtle: '/assets/fish-hunter/fish_golden_turtle.png',
  manta_ray: '/assets/fish-hunter/fish_manta_ray.png',
  golden_whale: '/assets/fish-hunter/fish_golden_whale.png',
  guppy: '/assets/fish-hunter/fish_guppy.png',
  swordfish_king: '/assets/fish-hunter/fish_swordfish_king.png',
  harrier_king: '/assets/fish-hunter/fish_harrier_king.png',
  agate: '/assets/fish-hunter/fish_agate.png',
  thunder_jellyfish: '/assets/fish-hunter/fish_thunder_jellyfish.png',
  devils_turtle: '/assets/fish-hunter/fish_devils_turtle.png',
};

const CANNON_SPRITE_PATHS: Record<1 | 2 | 3, string> = {
  1: '/assets/fish-hunter/cannon_t1.png',
  2: '/assets/fish-hunter/cannon_t2.png',
  3: '/assets/fish-hunter/cannon_t3.png',
};

export type FishSpeciesId =
  | 'butterfly_fish'
  | 'yellow_croaker'
  | 'black_fish'
  | 'green_fish'
  | 'swordfish'
  | 'shark'
  | 'golden_jellyfish'
  | 'golden_turtle'
  | 'manta_ray'
  | 'golden_whale'
  | 'guppy'
  | 'swordfish_king'
  | 'harrier_king'
  | 'agate'
  | 'thunder_jellyfish'
  | 'devils_turtle';

export interface FishSpeciesDef {
  id: FishSpeciesId;
  name: string;
  odds: number;
  baseRateRange: string;
  radius: number;
  speed: number;
  isBoss?: boolean;
  isSpecial?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const FISH_SPECIES: FishSpeciesDef[] = [
  {
    id: 'butterfly_fish',
    name: 'butterfly fish',
    odds: 2,
    baseRateRange: '48%~50%',
    radius: 20,
    speed: 1.5,
    primaryColor: '#fde047',
    secondaryColor: '#0284c7',
    accentColor: '#fef9c3',
  },
  {
    id: 'yellow_croaker',
    name: 'Yellow croaker',
    odds: 3,
    baseRateRange: '32%~33%',
    radius: 22,
    speed: 1.75,
    primaryColor: '#fb923c',
    secondaryColor: '#facc15',
    accentColor: '#fff7ed',
  },
  {
    id: 'black_fish',
    name: 'black fish',
    odds: 4,
    baseRateRange: '24%~25%',
    radius: 23,
    speed: 1.45,
    primaryColor: '#312e81',
    secondaryColor: '#6366f1',
    accentColor: '#c7d2fe',
  },
  {
    id: 'green_fish',
    name: 'green fish',
    odds: 5,
    baseRateRange: '19%~20%',
    radius: 24,
    speed: 1.55,
    primaryColor: '#22c55e',
    secondaryColor: '#15803d',
    accentColor: '#bef264',
  },
  {
    id: 'swordfish',
    name: 'swordfish',
    odds: 6,
    baseRateRange: '16%~17%',
    radius: 30,
    speed: 2.1,
    primaryColor: '#ef4444',
    secondaryColor: '#fecdd3',
    accentColor: '#991b1b',
  },
  {
    id: 'shark',
    name: 'shark',
    odds: 7,
    baseRateRange: '13%~14%',
    radius: 40,
    speed: 1.55,
    primaryColor: '#0284c7',
    secondaryColor: '#e0f2fe',
    accentColor: '#075985',
  },
  {
    id: 'golden_jellyfish',
    name: 'golden jellyfish',
    odds: 8,
    baseRateRange: '12%~13%',
    radius: 28,
    speed: 1.05,
    primaryColor: '#facc15',
    secondaryColor: '#f59e0b',
    accentColor: '#fef08a',
  },
  {
    id: 'golden_turtle',
    name: 'golden turtle',
    odds: 9,
    baseRateRange: '10%~11%',
    radius: 34,
    speed: 1.15,
    primaryColor: '#eab308',
    secondaryColor: '#ca8a04',
    accentColor: '#fef08a',
  },
  {
    id: 'manta_ray',
    name: 'manta ray',
    odds: 10,
    baseRateRange: '9%~10%',
    radius: 36,
    speed: 1.35,
    primaryColor: '#f59e0b',
    secondaryColor: '#fef08a',
    accentColor: '#78350f',
  },
  {
    id: 'golden_whale',
    name: 'golden whale',
    odds: 12,
    baseRateRange: '8%~9%',
    radius: 42,
    speed: 1.1,
    primaryColor: '#facc15',
    secondaryColor: '#fbbf24',
    accentColor: '#fffbeb',
  },
  {
    id: 'guppy',
    name: 'Guppy',
    odds: 13,
    baseRateRange: '7%~8%',
    radius: 24,
    speed: 1.8,
    primaryColor: '#38bdf8',
    secondaryColor: '#f43f5e',
    accentColor: '#fde047',
  },
  {
    id: 'swordfish_king',
    name: 'Swordfish King',
    odds: 15,
    baseRateRange: '6%~7%',
    radius: 38,
    speed: 1.75,
    primaryColor: '#38bdf8',
    secondaryColor: '#facc15',
    accentColor: '#e0f2fe',
  },
  {
    id: 'harrier_king',
    name: 'Harrier King',
    odds: 20,
    baseRateRange: '4%~5%',
    radius: 44,
    speed: 1.4,
    primaryColor: '#fbbf24',
    secondaryColor: '#fde047',
    accentColor: '#92400e',
  },
  {
    id: 'agate',
    name: 'Agate',
    odds: 30,
    baseRateRange: '3%~4%',
    radius: 52,
    speed: 1.15,
    isSpecial: true,
    primaryColor: '#e11d48',
    secondaryColor: '#f472b6',
    accentColor: '#ffe4e6',
  },
  {
    id: 'thunder_jellyfish',
    name: 'Thunder Jellyfish',
    odds: 40,
    baseRateRange: '2%~3%',
    radius: 44,
    speed: 1.0,
    isBoss: true,
    primaryColor: '#22d3ee',
    secondaryColor: '#a855f7',
    accentColor: '#ecfeff',
  },
  {
    id: 'devils_turtle',
    name: "Devil's Turtle",
    odds: 80,
    baseRateRange: '1%~2%',
    radius: 58,
    speed: 0.9,
    isBoss: true,
    primaryColor: '#f59e0b',
    secondaryColor: '#dc2626',
    accentColor: '#fef08a',
  },
];

const BET_STEPS = [20, 50, 100, 500, 1000, 5000, 10000, 20000, 50000] as const;

interface ActiveFish {
  uid: string;
  species: FishSpeciesDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  wobblePhase: number;
  hitFlash: number;
  hpFactor: number;
}

interface Bullet {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  bet: number;
  tier: 1 | 2 | 3;
  targetUid?: string;
}

interface CaptureNet {
  id: string;
  x: number;
  y: number;
  age: number;
  maxAge: number;
  tier: 1 | 2 | 3;
  won: boolean;
}

interface FloatingCoin {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  age: number;
  maxAge: number;
  amount: number;
}

interface FloatingPopup {
  id: string;
  x: number;
  y: number;
  text: string;
  subText?: string;
  age: number;
  maxAge: number;
  isBig: boolean;
}

interface SeaGem {
  x: number;
  y: number;
  r: number;
  phase: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
}

interface GameRecordEntry {
  id: string;
  spent: number;
  reward: number;
  net: number;
  time: string;
}

function formatCompactCoins(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 10_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return val.toLocaleString('en-US');
}

function getCannonTier(bet: number): 1 | 2 | 3 {
  if (bet >= 10000) return 3;
  if (bet >= 1000) return 2;
  return 1;
}

const SPECIES_SPRITE_ADJUST: Partial<
  Record<FishSpeciesId, { rotOffset: number; heightMult: number; isUpright?: boolean }>
> = {
  butterfly_fish: { rotOffset: 0, heightMult: 2.35 },
  yellow_croaker: { rotOffset: 0, heightMult: 2.15 },
  black_fish: { rotOffset: 0, heightMult: 2.05 },
  green_fish: { rotOffset: 0, heightMult: 2.35 },
  swordfish: { rotOffset: 0, heightMult: 1.95 },
  shark: { rotOffset: 0, heightMult: 2.05 },
  golden_jellyfish: { rotOffset: Math.PI / 2, heightMult: 2.55, isUpright: true },
  golden_turtle: { rotOffset: 0, heightMult: 2.55 },
  manta_ray: { rotOffset: 0.72, heightMult: 2.55 },
  golden_whale: { rotOffset: 0.62, heightMult: 2.45 },
  guppy: { rotOffset: 0, heightMult: 2.3 },
  swordfish_king: { rotOffset: 0, heightMult: 2.15 },
  harrier_king: { rotOffset: -0.66, heightMult: 2.45 },
  agate: { rotOffset: 0, heightMult: 2.5 },
  thunder_jellyfish: { rotOffset: Math.PI / 2, heightMult: 2.55, isUpright: true },
  devils_turtle: { rotOffset: -0.45, heightMult: 2.65 },
};

// Draw each fish using ultra-HD sprite with crisp orientation & smoothing
function drawFishOnCanvas(
  ctx: CanvasRenderingContext2D,
  fish: ActiveFish,
  timeSec: number,
  sprite?: HTMLImageElement
) {
  const { species, x, y, angle, wobblePhase, hitFlash } = fish;
  const swim = Math.sin(timeSec * 6.5 + wobblePhase);
  const r = species.radius;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Drop shadow on seabed
  ctx.save();
  ctx.translate(4, 14);
  ctx.fillStyle = 'rgba(2, 12, 32, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (hitFlash > 0) {
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 18;
  }

  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const cfg = SPECIES_SPRITE_ADJUST[species.id] ?? { rotOffset: 0, heightMult: 2.2 };
    const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
    const drawHeight = r * cfg.heightMult;
    const drawWidth = drawHeight * aspect;
    const isMovingLeft = Math.cos(angle) < 0;
    const wobbleAngle = swim * 0.055;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.rotate(wobbleAngle);

    if (cfg.isUpright) {
      // Bell dome is top (-Y); rotate +90deg so dome leads forward along +X
      ctx.rotate(cfg.rotOffset);
    } else {
      // Horizontal/angled sprites face left (-X); flip X to face +X, flip Y when swimming left
      ctx.scale(-1, isMovingLeft ? -1 : 1);
      if (cfg.rotOffset !== 0) {
        ctx.rotate(cfg.rotOffset);
      }
    }

    ctx.drawImage(sprite, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    if (hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.55, hitFlash * 0.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(sprite, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  switch (species.id) {
    case 'golden_jellyfish':
    case 'thunder_jellyfish': {
      const isThunder = species.id === 'thunder_jellyfish';
      const pulse = 1 + Math.sin(timeSec * 5 + wobblePhase) * 0.08;
      ctx.scale(pulse, 2 - pulse);
      // Flowing tentacles
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = isThunder
          ? i % 2 === 0
            ? '#67e8f9'
            : '#c084fc'
          : i % 2 === 0
          ? '#fde047'
          : '#f59e0b';
        ctx.lineWidth = isThunder ? 3 : 2.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, i * (r * 0.22));
        ctx.quadraticCurveTo(
          -r * 0.75,
          i * (r * 0.28) + swim * 6,
          -r * 1.4,
          i * (r * 0.22) - swim * 5
        );
        ctx.stroke();
      }
      // Glowing bell dome
      const bellGrad = ctx.createRadialGradient(r * 0.2, 0, r * 0.1, 0, 0, r * 0.9);
      bellGrad.addColorStop(0, '#ffffff');
      bellGrad.addColorStop(0.35, species.primaryColor);
      bellGrad.addColorStop(1, species.secondaryColor);
      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.quadraticCurveTo(-r * 0.2, 0, 0, -r * 0.78);
      ctx.fill();
      ctx.strokeStyle = isThunder ? '#ecfeff' : '#fef9c3';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (isThunder) {
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -r * 0.4);
        ctx.lineTo(-r * 0.95, -r * 0.15);
        ctx.lineTo(-r * 0.7, 0.1);
        ctx.lineTo(-r * 1.1, r * 0.35);
        ctx.stroke();
      }
      break;
    }

    case 'golden_turtle':
    case 'devils_turtle': {
      const isDevil = species.id === 'devils_turtle';
      const flap = swim * 0.28;
      // 4 swimming flippers
      ctx.fillStyle = isDevil ? '#f59e0b' : '#ca8a04';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      const flippers = [
        { fx: r * 0.35, fy: -r * 0.72, rot: -0.45 + flap, sx: 0.48, sy: 0.24 },
        { fx: r * 0.35, fy: r * 0.72, rot: 0.45 - flap, sx: 0.48, sy: 0.24 },
        { fx: -r * 0.55, fy: -r * 0.52, rot: -2.4 - flap * 0.5, sx: 0.36, sy: 0.2 },
        { fx: -r * 0.55, fy: r * 0.52, rot: 2.4 + flap * 0.5, sx: 0.36, sy: 0.2 },
      ];
      flippers.forEach((f) => {
        ctx.save();
        ctx.translate(f.fx, f.fy);
        ctx.rotate(f.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * f.sx, r * f.sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // Head
      ctx.fillStyle = isDevil ? '#fbbf24' : '#facc15';
      ctx.beginPath();
      ctx.ellipse(r * 0.85, 0, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eyes
      ctx.fillStyle = isDevil ? '#dc2626' : '#0f172a';
      ctx.beginPath();
      ctx.arc(r * 0.96, -r * 0.1, 2.5, 0, Math.PI * 2);
      ctx.arc(r * 0.96, r * 0.1, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Ornate Golden Shell
      const shellGrad = ctx.createRadialGradient(0, -r * 0.15, r * 0.15, 0, 0, r * 0.88);
      shellGrad.addColorStop(0, '#fef9c3');
      shellGrad.addColorStop(0.5, species.primaryColor);
      shellGrad.addColorStop(1, isDevil ? '#991b1b' : '#92400e');
      ctx.fillStyle = shellGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDevil ? '#fef08a' : '#78350f';
      ctx.lineWidth = isDevil ? 2.8 : 2;
      ctx.stroke();

      // Hex pattern on shell
      ctx.strokeStyle = isDevil ? 'rgba(254, 240, 138, 0.75)' : 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * r * 0.34;
        const hy = Math.sin(a) * r * 0.28;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      if (isDevil) {
        // Boss crown/spikes
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'manta_ray': {
      // Long whip tail
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, 0);
      ctx.quadraticCurveTo(-r * 1.1, swim * 8, -r * 1.65, -swim * 6);
      ctx.stroke();

      // Broad diamond wings
      const rayGrad = ctx.createLinearGradient(-r, 0, r, 0);
      rayGrad.addColorStop(0, '#ca8a04');
      rayGrad.addColorStop(0.5, '#fde047');
      rayGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(r * 0.85, 0);
      ctx.quadraticCurveTo(r * 0.15, -r * 1.05 + swim * 4, -r * 0.55, -r * 0.25);
      ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 0.55, r * 0.25);
      ctx.quadraticCurveTo(r * 0.15, r * 1.05 - swim * 4, r * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Spots
      ctx.fillStyle = 'rgba(120, 53, 15, 0.45)';
      ctx.beginPath();
      ctx.arc(0, -r * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(0, r * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(-r * 0.2, -r * 0.2, 2.5, 0, Math.PI * 2);
      ctx.arc(-r * 0.2, r * 0.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'agate': {
      // Giant Crimson-Pink Squid (matches video!)
      for (let i = -3; i <= 3; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#f43f5e' : '#fbcfe8';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, i * (r * 0.14));
        ctx.quadraticCurveTo(
          -r * 1.05,
          i * (r * 0.22) + swim * 8,
          -r * 1.55,
          i * (r * 0.16) - swim * 7
        );
        ctx.stroke();
      }
      // Side mantle fins
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 0.25);
      ctx.lineTo(r * 0.95, -r * 0.72);
      ctx.lineTo(r * 1.1, 0);
      ctx.lineTo(r * 0.95, r * 0.72);
      ctx.lineTo(r * 0.3, r * 0.25);
      ctx.closePath();
      ctx.fill();

      // Torpedo mantle body
      const squidGrad = ctx.createLinearGradient(-r * 0.6, 0, r, 0);
      squidGrad.addColorStop(0, '#be123c');
      squidGrad.addColorStop(0.6, '#f43f5e');
      squidGrad.addColorStop(1, '#fda4af');
      ctx.fillStyle = squidGrad;
      ctx.beginPath();
      ctx.ellipse(r * 0.2, 0, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.2, 4.2, 0, Math.PI * 2);
      ctx.arc(-r * 0.32, r * 0.2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.2, 2, 0, Math.PI * 2);
      ctx.arc(-r * 0.32, r * 0.2, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shark':
    case 'harrier_king': {
      const isGoldenHammer = species.id === 'harrier_king';
      // Tail fin
      ctx.fillStyle = species.accentColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, 0);
      ctx.lineTo(-r * 1.25, -r * 0.55 + swim * 7);
      ctx.lineTo(-r * 0.95, 0);
      ctx.lineTo(-r * 1.25, r * 0.55 + swim * 7);
      ctx.closePath();
      ctx.fill();

      // Pectoral fins
      ctx.fillStyle = species.primaryColor;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.25);
      ctx.lineTo(-r * 0.25, -r * 0.88);
      ctx.lineTo(-r * 0.25, -r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.1, r * 0.25);
      ctx.lineTo(-r * 0.25, r * 0.88);
      ctx.lineTo(-r * 0.25, r * 0.22);
      ctx.closePath();
      ctx.fill();

      // Streamlined Shark Body
      const sharkGrad = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
      sharkGrad.addColorStop(0, species.primaryColor);
      sharkGrad.addColorStop(0.65, species.primaryColor);
      sharkGrad.addColorStop(1, species.secondaryColor);
      ctx.fillStyle = sharkGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isGoldenHammer) {
        // Hammerhead T-bar
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(r * 0.68, -r * 0.55, r * 0.28, r * 1.1, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Dorsal fin highlight
      ctx.fillStyle = isGoldenHammer ? '#fef08a' : '#0369a1';
      ctx.beginPath();
      ctx.ellipse(-r * 0.05, 0, r * 0.28, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.56, -r * 0.18, 3.2, 0, Math.PI * 2);
      ctx.arc(r * 0.56, r * 0.18, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(r * 0.58, -r * 0.18, 1.8, 0, Math.PI * 2);
      ctx.arc(r * 0.58, r * 0.18, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'swordfish':
    case 'swordfish_king': {
      const isKing = species.id === 'swordfish_king';
      // Tail
      ctx.fillStyle = species.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(-r * 1.1, -r * 0.42 + swim * 6);
      ctx.lineTo(-r * 0.85, 0);
      ctx.lineTo(-r * 1.1, r * 0.42 + swim * 6);
      ctx.closePath();
      ctx.fill();

      // Long pointed sword bill
      ctx.fillStyle = isKing ? '#fef08a' : '#fee2e2';
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.1);
      ctx.lineTo(r * 1.45, 0);
      ctx.lineTo(r * 0.55, r * 0.1);
      ctx.closePath();
      ctx.fill();

      // Body
      const bodyGrad = ctx.createLinearGradient(-r * 0.6, 0, r * 0.7, 0);
      bodyGrad.addColorStop(0, species.accentColor);
      bodyGrad.addColorStop(0.5, species.primaryColor);
      bodyGrad.addColorStop(1, species.secondaryColor);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.75, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stripes
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      for (let s = -2; s <= 1; s++) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.2, -r * 0.2);
        ctx.lineTo(s * r * 0.2 - 3, r * 0.2);
        ctx.stroke();
      }
      if (isKing) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(r * 0.3, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    default: {
      // Butterfly fish, Yellow croaker, Black fish, Green fish, Golden whale, Guppy
      const isWhale = species.id === 'golden_whale';
      const isButterfly = species.id === 'butterfly_fish';

      // Tail fin
      ctx.fillStyle = species.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, 0);
      ctx.lineTo(-r * 1.12, -r * 0.45 + swim * 5);
      ctx.lineTo(-r * 0.88, 0);
      ctx.lineTo(-r * 1.12, r * 0.45 + swim * 5);
      ctx.closePath();
      ctx.fill();

      // Side fins
      ctx.fillStyle = species.accentColor;
      ctx.beginPath();
      ctx.moveTo(r * 0.08, -r * 0.35);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.82, -r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.08, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.1, r * 0.82, -r * 0.35, r * 0.35);
      ctx.closePath();
      ctx.fill();

      // Body
      const grad = ctx.createRadialGradient(r * 0.2, -r * 0.1, r * 0.1, 0, 0, r * 0.9);
      grad.addColorStop(0, species.accentColor);
      grad.addColorStop(0.5, species.primaryColor);
      grad.addColorStop(1, species.secondaryColor);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (isWhale ? 0.92 : 0.78), r * (isButterfly ? 0.62 : 0.46), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (isButterfly) {
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r * 0.15, -r * 0.48);
        ctx.lineTo(r * 0.15, r * 0.48);
        ctx.stroke();
      }

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.48, -r * 0.14, 3.2, 0, Math.PI * 2);
      ctx.arc(r * 0.48, r * 0.14, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(r * 0.51, -r * 0.14, 1.7, 0, Math.PI * 2);
      ctx.arc(r * 0.51, r * 0.14, 1.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

// Video-cropped fish thumbnail (with inline vector SVG fallback)
const FishSpeciesThumbnail: React.FC<{ species: FishSpeciesDef; className?: string }> = ({
  species,
  className = 'w-11 h-9',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const spriteSrc = FISH_SPRITE_PATHS[species.id];
  if (spriteSrc && !imgFailed) {
    return (
      <img
        src={spriteSrc}
        alt={species.name}
        onError={() => setImgFailed(true)}
        className={`${className} object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]`}
        draggable={false}
      />
    );
  }
  const id = species.id;
  if (id === 'golden_jellyfish' || id === 'thunder_jellyfish') {
    const isThunder = id === 'thunder_jellyfish';
    return (
      <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`jf-${id}`} cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor={species.primaryColor} />
            <stop offset="100%" stopColor={species.secondaryColor} />
          </radialGradient>
        </defs>
        <path
          d="M14 26 C14 10, 50 10, 50 26 C42 29, 22 29, 14 26 Z"
          fill={`url(#jf-${id})`}
          stroke={isThunder ? '#cffafe' : '#fef08a'}
          strokeWidth="1.8"
        />
        <path d="M20 27 Q16 39 22 48" fill="none" stroke={species.primaryColor} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M32 28 Q35 40 30 50" fill="none" stroke={species.secondaryColor} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M44 27 Q48 38 42 48" fill="none" stroke={species.primaryColor} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'golden_turtle' || id === 'devils_turtle') {
    const isDevil = id === 'devils_turtle';
    return (
      <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
        <ellipse cx="18" cy="18" rx="9" ry="5" transform="rotate(-30 18 18)" fill={species.secondaryColor} />
        <ellipse cx="46" cy="18" rx="9" ry="5" transform="rotate(30 46 18)" fill={species.secondaryColor} />
        <ellipse cx="18" cy="40" rx="8" ry="4.5" transform="rotate(30 18 40)" fill={species.secondaryColor} />
        <ellipse cx="46" cy="40" rx="8" ry="4.5" transform="rotate(-30 46 40)" fill={species.secondaryColor} />
        <circle cx="32" cy="11" r="6" fill={species.primaryColor} />
        <ellipse
          cx="32"
          cy="30"
          rx="15"
          ry="17"
          fill={species.primaryColor}
          stroke={isDevil ? '#ef4444' : '#78350f'}
          strokeWidth="2.2"
        />
        <polygon points="32,19 39,25 39,35 32,41 25,35 25,25" fill="none" stroke="#fef08a" strokeWidth="1.4" />
      </svg>
    );
  }
  if (id === 'agate') {
    return (
      <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
        <path d="M12 36 Q6 44 10 50 M22 36 Q18 45 22 52 M42 36 Q46 45 42 52 M52 36 Q58 44 54 50" stroke="#fb7185" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <polygon points="32,4 49,20 32,26 15,20" fill="#fb7185" />
        <ellipse cx="32" cy="24" rx="13" ry="16" fill="#e11d48" stroke="#ffe4e6" strokeWidth="1.6" />
        <circle cx="27" cy="31" r="2.6" fill="#fef08a" />
        <circle cx="37" cy="31" r="2.6" fill="#fef08a" />
      </svg>
    );
  }
  if (id === 'manta_ray') {
    return (
      <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
        <path d="M32 40 Q35 48 30 54" stroke="#ca8a04" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M32 8 L58 28 L32 42 L6 28 Z" fill={species.primaryColor} stroke="#fef08a" strokeWidth="1.8" />
        <circle cx="25" cy="26" r="2" fill="#78350f" opacity="0.6" />
        <circle cx="39" cy="26" r="2" fill="#78350f" opacity="0.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
      <polygon points="10,28 2,18 5,28 2,38" fill={species.secondaryColor} />
      <polygon points="28,16 36,7 38,18" fill={species.accentColor} />
      <ellipse cx="34" cy="28" rx="20" ry="12" fill={species.primaryColor} stroke={species.accentColor} strokeWidth="1.5" />
      {(id === 'swordfish' || id === 'swordfish_king') && (
        <polygon points="52,25 63,28 52,31" fill="#fef9c3" />
      )}
      {id === 'harrier_king' && (
        <rect x="49" y="16" width="6" height="24" rx="3" fill="#fde047" stroke="#92400e" strokeWidth="1" />
      )}
      <circle cx="44" cy="25" r="2.6" fill="#ffffff" />
      <circle cx="45" cy="25" r="1.4" fill="#0f172a" />
    </svg>
  );
};

export const FishHunterGame: React.FC<{
  gameConfig: BettingGameConfig;
  onOpenWallet?: () => void;
  onExit?: () => void;
  onWinAnnouncement?: (gameName: string, gameIcon: string, winCoins: number, mult: number) => void;
}> = ({ gameConfig, onOpenWallet, onExit, onWinAnnouncement }) => {
  const { currentUser, applyGameRoundResult } = useApp();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [betIndex, setBetIndex] = useState<number>(0); // starts at 20 just like video
  const [betQuickOpen, setBetQuickOpen] = useState<boolean>(false);
  const currentBet = BET_STEPS[betIndex];
  const cannonTier = getCannonTier(currentBet);

  const [menuOpen, setMenuOpen] = useState<boolean>(true);
  const [aimActive, setAimActive] = useState<boolean>(false);
  const [fastActive, setFastActive] = useState<boolean>(false);
  const [autoActive, setAutoActive] = useState<boolean>(false);
  const [showHereHint, setShowHereHint] = useState<boolean>(true);
  const [pingMs, setPingMs] = useState<number>(81);

  const TANK_ORDER = ['ocean', 'emerald', 'abyss'] as const;
  type TankThemeId = (typeof TANK_ORDER)[number];
  const TANK_LABELS: Record<TankThemeId, { ar: string; en: string; badgeClass: string }> = {
    ocean: {
      ar: 'حوض الشعاب البركانية',
      en: 'Volcanic Reef',
      badgeClass: 'from-sky-500/90 to-blue-800/90 border-cyan-300/70',
    },
    emerald: {
      ar: 'حوض بحيرة الزمرد الغارقة',
      en: 'Emerald Lagoon',
      badgeClass: 'from-emerald-500/90 to-teal-900/90 border-teal-300/70',
    },
    abyss: {
      ar: 'حوض الأعماق الملكي',
      en: 'Abyssal Palace',
      badgeClass: 'from-violet-500/90 to-indigo-950/90 border-fuchsia-300/70',
    },
  };

  const [tableTheme, setTableTheme] = useState<TankThemeId>('ocean');
  const [tankBanner, setTankBanner] = useState<TankThemeId | null>(null);
  const tankWaveProgressRef = useRef<number>(0);

  // Settings modal state (matches video Setting modal v7.9.3)
  const [musicEnabled, setMusicEnabled] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(true);

  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'insufficient'
    | 'exit_confirm'
    | 'setting'
    | 'how_to_play'
    | 'rules_cards'
    | 'record'
    | 'rewards'
  >('none');

  // Incoming boss / special fish banners
  const [incomingBanner, setIncomingBanner] = useState<{
    species: FishSpeciesDef;
    text: string;
  } | null>(null);
  const [bossWarningActive, setBossWarningActive] = useState<boolean>(false);

  // Lucky Cat Daily Rewards state
  const [todayReward, setTodayReward] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('auravoice_fish_today_reward_v1') || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [yesterdayReward, setYesterdayReward] = useState<number>(0);
  const [yesterdayClaimed, setYesterdayClaimed] = useState<boolean>(true);

  // 30-second interval spending/reward Game Record
  const [records, setRecords] = useState<GameRecordEntry[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_fish_records_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_fish_today_reward_v1', String(todayReward));
    } catch {
      // ignore
    }
  }, [todayReward]);

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_fish_records_v1', JSON.stringify(records.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [records]);

  // Live mutable simulation state in refs for smooth 60fps canvas animation
  const fishesRef = useRef<ActiveFish[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const netsRef = useRef<CaptureNet[]>([]);
  const flyingCoinsRef = useRef<FloatingCoin[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const gemsRef = useRef<SeaGem[]>([]);
  const bubblesRef = useRef<Bubble[]>([]);
  const cannonAngleRef = useRef<number>(-Math.PI / 2);
  const recoilRef = useRef<number>(0);
  const lastShotAtRef = useRef<number>(0);
  const lockedFishUidRef = useRef<string | null>(null);
  const pendingBucketRef = useRef<{ spent: number; reward: number }>({ spent: 0, reward: 0 });
  const spritesRef = useRef<Record<string, HTMLImageElement>>({});

  // Preload extracted fish & cannon sprites from video
  useEffect(() => {
    const entries: Array<[string, string]> = [
      ...Object.entries(FISH_SPRITE_PATHS),
      ['cannon_1', CANNON_SPRITE_PATHS[1]],
      ['cannon_2', CANNON_SPRITE_PATHS[2]],
      ['cannon_3', CANNON_SPRITE_PATHS[3]],
    ];
    entries.forEach(([key, src]) => {
      if (spritesRef.current[key]) return;
      const img = new Image();
      img.src = src;
      spritesRef.current[key] = img;
    });
  }, []);

  // Latest React props/state refs for canvas loop
  const coinsRef = useRef(currentUser.coins);
  coinsRef.current = currentUser.coins;
  const betRef = useRef(currentBet);
  betRef.current = currentBet;
  const tierRef = useRef(cannonTier);
  tierRef.current = cannonTier;
  const winRateRef = useRef(gameConfig.winRatePercent);
  winRateRef.current = gameConfig.winRatePercent;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const vibrationEnabledRef = useRef(vibrationEnabled);
  vibrationEnabledRef.current = vibrationEnabled;
  const aimActiveRef = useRef(aimActive);
  aimActiveRef.current = aimActive;
  const fastActiveRef = useRef(fastActive);
  fastActiveRef.current = fastActive;
  const autoActiveRef = useRef(autoActive);
  autoActiveRef.current = autoActive;
  const tableThemeRef = useRef(tableTheme);
  tableThemeRef.current = tableTheme;

  const applyResultRef = useRef(applyGameRoundResult);
  applyResultRef.current = applyGameRoundResult;
  const onWinRef = useRef(onWinAnnouncement);
  onWinRef.current = onWinAnnouncement;

  // Hide "You are here" helper arrow after 5s or first interaction
  useEffect(() => {
    const t = setTimeout(() => setShowHereHint(false), 5000);
    return () => clearTimeout(t);
  }, []);

  // Gentle live latency indicator (76ms - 105ms matching video)
  useEffect(() => {
    const t = setInterval(() => {
      setPingMs(76 + Math.floor(Math.random() * 28));
    }, 3000);
    return () => clearInterval(t);
  }, []);

  // Flush 30-second spending & reward record bucket
  useEffect(() => {
    const t = setInterval(() => {
      const b = pendingBucketRef.current;
      if (b.spent > 0 || b.reward > 0) {
        const entry: GameRecordEntry = {
          id: `rec_${Date.now()}`,
          spent: b.spent,
          reward: b.reward,
          net: b.reward - b.spent,
          time: new Date().toLocaleTimeString('en-US', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        pendingBucketRef.current = { spent: 0, reward: 0 };
        setRecords((prev) => [entry, ...prev].slice(0, 30));
      }
    }, 30000);
    return () => clearInterval(t);
  }, []);

  // Spawn a fish from left or right edge
  const spawnFish = (width: number, height: number, forcedSpecies?: FishSpeciesDef): ActiveFish => {
    let species = forcedSpecies;
    if (!species) {
      const r = Math.random();
      if (r < 0.24) species = FISH_SPECIES[0]; // butterfly
      else if (r < 0.42) species = FISH_SPECIES[1]; // yellow croaker
      else if (r < 0.55) species = FISH_SPECIES[2]; // black
      else if (r < 0.67) species = FISH_SPECIES[3]; // green
      else if (r < 0.77) species = FISH_SPECIES[4]; // swordfish
      else if (r < 0.84) species = FISH_SPECIES[5]; // shark
      else if (r < 0.89) species = FISH_SPECIES[6]; // golden jellyfish
      else if (r < 0.93) species = FISH_SPECIES[7]; // golden turtle
      else if (r < 0.96) species = FISH_SPECIES[8]; // manta ray
      else if (r < 0.98) species = FISH_SPECIES[9]; // golden whale
      else if (r < 0.992) species = FISH_SPECIES[10]; // guppy
      else if (r < 0.997) species = FISH_SPECIES[11]; // swordfish king
      else species = FISH_SPECIES[12]; // harrier king
    }

    const fromLeft = Math.random() < 0.5;
    const pad = species.radius + 30;
    const x = fromLeft ? -pad : width + pad;
    const y = 78 + Math.random() * Math.max(80, height - 235);
    const targetY = 78 + Math.random() * Math.max(80, height - 235);
    const dx = fromLeft ? width + pad * 2 : -(width + pad * 2);
    const dy = targetY - y;
    const angle = Math.atan2(dy, dx);
    // Gentle relaxed swim speed so players can aim smoothly
    const spd = species.speed * (0.46 + Math.random() * 0.16);

    return {
      uid: `fish_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      species,
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      angle,
      wobblePhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      hpFactor: 1,
    };
  };

  // Auto-cycle between the 3 aquarium tanks every 2 minutes (120,000ms)
  useEffect(() => {
    const switchTimer = setInterval(() => {
      setTableTheme((prev) => {
        const nextIdx = (TANK_ORDER.indexOf(prev) + 1) % TANK_ORDER.length;
        const next = TANK_ORDER[nextIdx];
        tankWaveProgressRef.current = 1;
        setTankBanner(next);
        setTimeout(() => setTankBanner(null), 3200);
        return next;
      });
    }, 120000);
    return () => clearInterval(switchTimer);
  }, [tableTheme]);

  // Fire cannon shot at target coordinates
  const fireShotAt = (tx: number, ty: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const now = performance.now();
    const cooldown = fastActiveRef.current ? 125 : 270;
    if (now - lastShotAtRef.current < cooldown) return;

    const bet = betRef.current;
    if (coinsRef.current < bet) {
      setAutoActive(false);
      setActiveModal('insufficient');
      return;
    }

    lastShotAtRef.current = now;
    setShowHereHint(false);

    const w = canvas.clientWidth || 390;
    const h = canvas.clientHeight || 420;
    const cx = w / 2;
    const cy = h - 94;

    const angle = Math.atan2(Math.min(ty, cy - 24) - cy, tx - cx);
    cannonAngleRef.current = angle;
    recoilRef.current = 1;

    // Deduct shot cost immediately from player coins & record bucket
    coinsRef.current = Math.max(0, coinsRef.current - bet);
    pendingBucketRef.current.spent += bet;
    applyResultRef.current({
      betCoins: bet,
      winCoins: 0,
      gameName: gameConfig.nameAr || 'صائد الأسماك الملكي',
    });

    if (soundEnabledRef.current) {
      sound.playMicClick(true);
    }

    const speed = fastActiveRef.current ? 14 : 10.5;
    bulletsRef.current.push({
      id: `b_${now}_${Math.random().toString(36).slice(2, 6)}`,
      x: cx + Math.cos(angle) * 52,
      y: cy + Math.sin(angle) * 52,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      bet,
      tier: tierRef.current,
      targetUid: aimActiveRef.current ? lockedFishUidRef.current || undefined : undefined,
    });
  };

  // Main Canvas Animation Loop + Fish / Boss Spawner
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(360, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Seed initial seabed gems & bubbles
      if (gemsRef.current.length === 0) {
        const w = rect.width || 380;
        const h = rect.height || 420;
        gemsRef.current = [
          { x: w * 0.28, y: h * 0.43, r: 12, phase: 0.4 },
          { x: w * 0.38, y: h * 0.47, r: 14, phase: 1.5 },
          { x: w * 0.56, y: h * 0.42, r: 11, phase: 2.3 },
          { x: w * 0.67, y: h * 0.52, r: 13, phase: 3.1 },
        ];
        bubblesRef.current = Array.from({ length: 18 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 2 + Math.random() * 4,
          speed: 0.35 + Math.random() * 0.55,
        }));
      }

      // Seed initial school of fish so arena starts lively like video
      if (fishesRef.current.length === 0) {
        const w = rect.width || 380;
        const h = rect.height || 420;
        const starterSpecies = [
          FISH_SPECIES[0],
          FISH_SPECIES[0],
          FISH_SPECIES[1],
          FISH_SPECIES[3],
          FISH_SPECIES[4],
          FISH_SPECIES[5],
          FISH_SPECIES[7],
          FISH_SPECIES[8],
        ];
        fishesRef.current = starterSpecies.map((sp, i) => {
          const f = spawnFish(w, h, sp);
          f.x = w * (0.15 + ((i * 0.11) % 0.72));
          return f;
        });
      }
    };

    resize();
    window.addEventListener('resize', resize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    resizeObs?.observe(container);

    // Boss wave cycle every ~22 seconds (Agate -> Thunder Jellyfish -> Devil's Turtle)
    let bossStep = 0;
    const bossInterval = setInterval(() => {
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 420;
      const cycle = [FISH_SPECIES[13], FISH_SPECIES[14], FISH_SPECIES[15]]; // Agate, Thunder Jellyfish, Devil's Turtle
      const boss = cycle[bossStep % cycle.length];
      bossStep++;

      setIncomingBanner({
        species: boss,
        text: `${boss.name} is comming!`,
      });
      if (boss.isBoss) {
        setBossWarningActive(true);
        setTimeout(() => setBossWarningActive(false), 3800);
      }
      setTimeout(() => setIncomingBanner(null), 4000);

      fishesRef.current.push(spawnFish(w, h, boss));
    }, 22000);

    let rafId = 0;
    const render = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const w = container.clientWidth || 380;
      const h = container.clientHeight || 420;
      const timeSec = now / 1000;

      const theme = tableThemeRef.current;

      // 1. Distinct Ocean Backdrop Gradient per Aquarium Tank (3 Pro Tanks)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (theme === 'ocean') {
        bgGrad.addColorStop(0, '#053b7a');
        bgGrad.addColorStop(0.45, '#0b5ea8');
        bgGrad.addColorStop(1, '#06214f');
      } else if (theme === 'emerald') {
        bgGrad.addColorStop(0, '#044a52');
        bgGrad.addColorStop(0.45, '#0b7870');
        bgGrad.addColorStop(1, '#042536');
      } else {
        bgGrad.addColorStop(0, '#180d4d');
        bgGrad.addColorStop(0.48, '#2b1870');
        bgGrad.addColorStop(1, '#070926');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Sunbeams / Aurora Light Rays from Ocean Surface
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const rayX = w * (0.1 + i * 0.27) + Math.sin(timeSec * 0.45 + i) * 16;
        const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 48, h * 0.85);
        rayGrad.addColorStop(
          0,
          theme === 'emerald'
            ? 'rgba(153, 246, 228, 0.18)'
            : theme === 'abyss'
            ? 'rgba(216, 180, 254, 0.18)'
            : 'rgba(125, 211, 252, 0.16)'
        );
        rayGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(rayX - 20, 0);
        ctx.lineTo(rayX + 28, 0);
        ctx.lineTo(rayX + 98, h * 0.85);
        ctx.lineTo(rayX - 36, h * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle Ocean Caustic Water Mesh at Top & Midwater
      ctx.save();
      ctx.strokeStyle =
        theme === 'emerald'
          ? 'rgba(94, 234, 212, 0.08)'
          : theme === 'abyss'
          ? 'rgba(192, 132, 252, 0.08)'
          : 'rgba(125, 211, 252, 0.08)';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 3; row++) {
        ctx.beginPath();
        const baseY = 38 + row * 46;
        for (let px = 0; px <= w; px += 24) {
          const py = baseY + Math.sin(px * 0.025 + timeSec * 1.1 + row) * 7;
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Unique Seabed Architecture & Centerpiece per Tank
      const reefCx = w * 0.5;
      const reefCy = h * 0.52;

      if (theme === 'ocean') {
        // Tank 1: Volcanic Coral Reef Crack + Coral Silhouettes
        ctx.save();
        const lavaGlow = ctx.createRadialGradient(reefCx, reefCy, 8, reefCx, reefCy, w * 0.34);
        lavaGlow.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
        lavaGlow.addColorStop(0.45, 'rgba(234, 88, 12, 0.25)');
        lavaGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = lavaGlow;
        ctx.beginPath();
        ctx.ellipse(reefCx, reefCy, w * 0.36, h * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(254, 215, 170, 0.42)';
        ctx.lineWidth = 2;
        const cracks = [
          [0, 0, -48, -24, -84, -8],
          [0, 0, 52, -26, 92, -12],
          [0, 0, -40, 28, -76, 44],
          [0, 0, 44, 24, 86, 40],
          [-28, -12, -16, -42, 12, -48],
          [28, 14, 16, 42, -14, 48],
        ];
        cracks.forEach((pts) => {
          ctx.beginPath();
          ctx.moveTo(reefCx + pts[0], reefCy + pts[1]);
          ctx.lineTo(reefCx + pts[2], reefCy + pts[3]);
          ctx.lineTo(reefCx + pts[4], reefCy + pts[5]);
          ctx.stroke();
        });
        ctx.restore();
      } else if (theme === 'emerald') {
        // Tank 2: Emerald Sunken Lagoon Temple Columns, Kelp & Golden Treasure Glow
        ctx.save();
        const lagoonGlow = ctx.createRadialGradient(reefCx, reefCy, 10, reefCx, reefCy, w * 0.38);
        lagoonGlow.addColorStop(0, 'rgba(45, 212, 191, 0.36)');
        lagoonGlow.addColorStop(0.5, 'rgba(250, 204, 21, 0.14)');
        lagoonGlow.addColorStop(1, 'rgba(13, 148, 136, 0)');
        ctx.fillStyle = lagoonGlow;
        ctx.beginPath();
        ctx.ellipse(reefCx, reefCy, w * 0.38, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sunken marble temple pillars & carved ring
        ctx.strokeStyle = 'rgba(153, 246, 228, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(reefCx, reefCy, 86, 46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(reefCx, reefCy, 54, 28, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Swaying emerald kelp fronds on bottom-left & bottom-right seabed
        [0.09, 0.14, 0.85, 0.91].forEach((xr, idx) => {
          const kx = w * xr;
          const sway = Math.sin(timeSec * 1.4 + idx) * 10;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.34)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(kx, h - 10);
          ctx.quadraticCurveTo(kx + sway, h - 75, kx - sway * 0.6, h - 135);
          ctx.stroke();
        });
        ctx.restore();
      } else {
        // Tank 3: Royal Abyssal Amethyst Palace & Mystic Runic Magic Circle
        ctx.save();
        const abyssGlow = ctx.createRadialGradient(reefCx, reefCy, 10, reefCx, reefCy, w * 0.38);
        abyssGlow.addColorStop(0, 'rgba(192, 132, 252, 0.42)');
        abyssGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
        abyssGlow.addColorStop(1, 'rgba(30, 27, 75, 0)');
        ctx.fillStyle = abyssGlow;
        ctx.beginPath();
        ctx.ellipse(reefCx, reefCy, w * 0.4, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Slowly rotating mystic amethyst floor seal
        ctx.save();
        ctx.translate(reefCx, reefCy);
        ctx.scale(1, 0.56);
        ctx.rotate(timeSec * 0.18);
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.34)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 62, Math.sin(a) * 62);
          ctx.lineTo(Math.cos(a + Math.PI / 3) * 92, Math.sin(a + Math.PI / 3) * 92);
          ctx.stroke();
        }
        ctx.restore();

        // Glowing abyss crystal spires on flanks
        [
          { cx: w * 0.12, cy: h * 0.72, s: 1 },
          { cx: w * 0.88, cy: h * 0.7, s: -1 },
        ].forEach((c) => {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(c.cx - 14 * c.s, c.cy + 26);
          ctx.lineTo(c.cx, c.cy - 28);
          ctx.lineTo(c.cx + 16 * c.s, c.cy + 22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
      }

      // Floating Seabed Gems (Emerald / Aquamarine / Amethyst matching active tank)
      const gemFill =
        theme === 'emerald' ? '#2dd4bf' : theme === 'abyss' ? '#c084fc' : '#22c55e';
      const gemStroke =
        theme === 'emerald' ? '#ccfbf1' : theme === 'abyss' ? '#f5d0fe' : '#bbf7d0';
      gemsRef.current.forEach((g) => {
        const bob = Math.sin(timeSec * 1.8 + g.phase) * 3;
        ctx.save();
        ctx.translate(g.x, g.y + bob);
        ctx.fillStyle = gemFill;
        ctx.strokeStyle = gemStroke;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -g.r);
        ctx.lineTo(g.r * 0.85, -g.r * 0.25);
        ctx.lineTo(g.r * 0.55, g.r * 0.85);
        ctx.lineTo(-g.r * 0.55, g.r * 0.85);
        ctx.lineTo(-g.r * 0.85, -g.r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.moveTo(0, -g.r * 0.75);
        ctx.lineTo(g.r * 0.4, -g.r * 0.1);
        ctx.lineTo(0, g.r * 0.35);
        ctx.lineTo(-g.r * 0.4, -g.r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Bubbles
      ctx.fillStyle =
        theme === 'abyss'
          ? 'rgba(245, 208, 254, 0.34)'
          : theme === 'emerald'
          ? 'rgba(204, 251, 241, 0.34)'
          : 'rgba(224, 242, 254, 0.32)';
      bubblesRef.current.forEach((b) => {
        b.y -= b.speed;
        if (b.y < -10) {
          b.y = h + 10;
          b.x = Math.random() * w;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Smooth Tank-Switch Ocean Current Wave Sweep
      if (tankWaveProgressRef.current > 0) {
        tankWaveProgressRef.current = Math.max(0, tankWaveProgressRef.current - 0.015);
        const p = 1 - tankWaveProgressRef.current;
        const waveX = w * (1.25 - p * 1.55);
        const waveGrad = ctx.createLinearGradient(waveX - 70, 0, waveX + 70, 0);
        waveGrad.addColorStop(0, 'rgba(255,255,255,0)');
        waveGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.26)');
        waveGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = waveGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Maintain healthy fish population
      if (fishesRef.current.length < 13) {
        fishesRef.current.push(spawnFish(w, h));
      }

      // Auto-AIM target lock onto highest value visible fish
      if (aimActiveRef.current) {
        let currentTarget = fishesRef.current.find(
          (f) =>
            f.uid === lockedFishUidRef.current &&
            f.x > 20 &&
            f.x < w - 20 &&
            f.y > 40 &&
            f.y < h - 145
        );
        if (!currentTarget) {
          const visible = fishesRef.current.filter(
            (f) => f.x > 24 && f.x < w - 24 && f.y > 48 && f.y < h - 145
          );
          visible.sort((a, b) => b.species.odds - a.species.odds);
          currentTarget = visible[0];
          lockedFishUidRef.current = currentTarget ? currentTarget.uid : null;
        }
        if (currentTarget) {
          cannonAngleRef.current = Math.atan2(
            currentTarget.y - (h - 94),
            currentTarget.x - w / 2
          );
        }
      }

      // Auto-Fire Loop
      if (autoActiveRef.current) {
        const cx = w / 2;
        const cy = h - 94;
        const aimDist = 140;
        const tx = cx + Math.cos(cannonAngleRef.current) * aimDist;
        const ty = cy + Math.sin(cannonAngleRef.current) * aimDist;
        fireShotAt(tx, ty);
      }

      // 2. Move & Draw Fishes
      fishesRef.current = fishesRef.current.filter((fish) => {
        fish.x += fish.vx;
        fish.y += fish.vy + Math.sin(timeSec * 1.8 + fish.wobblePhase) * 0.16;
        if (fish.hitFlash > 0) fish.hitFlash -= 0.08;
        drawFishOnCanvas(ctx, fish, timeSec, spritesRef.current[fish.species.id]);

        // Draw target crosshair ring on locked fish when AIM is active
        if (aimActiveRef.current && lockedFishUidRef.current === fish.uid) {
          ctx.save();
          ctx.translate(fish.x, fish.y);
          ctx.rotate(timeSec * 2.2);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, fish.species.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-fish.species.radius - 13, 0);
          ctx.lineTo(-fish.species.radius - 3, 0);
          ctx.moveTo(fish.species.radius + 3, 0);
          ctx.lineTo(fish.species.radius + 13, 0);
          ctx.moveTo(0, -fish.species.radius - 13);
          ctx.lineTo(0, -fish.species.radius - 3);
          ctx.moveTo(0, fish.species.radius + 3);
          ctx.lineTo(0, fish.species.radius + 13);
          ctx.stroke();
          ctx.restore();
        }

        const margin = fish.species.radius + 70;
        return fish.x >= -margin && fish.x <= w + margin && fish.y >= -margin && fish.y <= h + margin;
      });

      // 3. Move Bullets & Resolve Collisions + Capture Nets
      const survivingBullets: Bullet[] = [];
      for (const b of bulletsRef.current) {
        if (b.targetUid) {
          const tf = fishesRef.current.find((f) => f.uid === b.targetUid);
          if (tf) {
            const dx = tf.x - b.x;
            const dy = tf.y - b.y;
            const dist = Math.hypot(dx, dy) || 1;
            const spd = Math.hypot(b.vx, b.vy);
            b.vx = (dx / dist) * spd;
            b.vy = (dy / dist) * spd;
            b.angle = Math.atan2(b.vy, b.vx);
          }
        }
        b.x += b.vx;
        b.y += b.vy;

        // Bounce off left/right/top walls like classic Fish Hunter arcade
        if (b.x < 8 || b.x > w - 8) {
          b.vx = -b.vx;
          b.angle = Math.atan2(b.vy, b.vx);
        }
        if (b.y < 8) {
          b.vy = -b.vy;
          b.angle = Math.atan2(b.vy, b.vx);
        }

        // Check collision with fish
        const hitIndex = fishesRef.current.findIndex((f) => {
          const dist = Math.hypot(f.x - b.x, f.y - b.y);
          return dist <= f.species.radius + 12;
        });

        if (hitIndex !== -1) {
          const hitFish = fishesRef.current[hitIndex];
          hitFish.hitFlash = 1;

          // Admin Win-Rate Slider (0% - 100%) scaled fairly by fish odds
          // At admin 15% (default in video) -> 2x ~48%, 3x ~32%, 80x ~1.2%
          const adminFactor = Math.max(0, Math.min(100, winRateRef.current)) / 15;
          const rawChance = (0.96 / hitFish.species.odds) * adminFactor;
          const catchChance = winRateRef.current >= 100 ? 1 : Math.min(0.95, Math.max(0, rawChance));
          const caught = Math.random() < catchChance;

          netsRef.current.push({
            id: `net_${now}_${Math.random()}`,
            x: b.x,
            y: b.y,
            age: 0,
            maxAge: 0.42,
            tier: b.tier,
            won: caught,
          });

          if (caught) {
            const winCoins = b.bet * hitFish.species.odds;
            fishesRef.current.splice(hitIndex, 1);

            coinsRef.current += winCoins;
            pendingBucketRef.current.reward += winCoins;
            setTodayReward((prev) => prev + Math.max(1, Math.round(winCoins * 0.01)));

            applyResultRef.current({
              betCoins: 0,
              winCoins,
              gameName: gameConfig.nameAr || 'صائد الأسماك الملكي',
            });

            if (soundEnabledRef.current) {
              sound.playWinChime();
            }
            if (vibrationEnabledRef.current && typeof navigator !== 'undefined' && navigator.vibrate) {
              navigator.vibrate(hitFish.species.odds >= 15 ? 90 : 35);
            }
            if (hitFish.species.odds >= 12) {
              onWinRef.current?.(
                gameConfig.nameAr || 'صائد الأسماك الملكي',
                '🐠',
                winCoins,
                hitFish.species.odds
              );
            }

            // Spawn flying gold coins toward bottom-left player balance pill
            const coinBurstCount = Math.min(8, Math.max(3, Math.ceil(hitFish.species.odds / 5)));
            for (let c = 0; c < coinBurstCount; c++) {
              flyingCoinsRef.current.push({
                id: `fc_${now}_${c}_${Math.random()}`,
                x: hitFish.x + (Math.random() - 0.5) * 26,
                y: hitFish.y + (Math.random() - 0.5) * 26,
                tx: 64,
                ty: h - 22,
                age: -c * 0.04,
                maxAge: 0.65,
                amount: winCoins,
              });
            }

            popupsRef.current.push({
              id: `pop_${now}_${Math.random()}`,
              x: hitFish.x,
              y: hitFish.y - 12,
              text: `+${formatCompactCoins(winCoins)}`,
              subText: `${hitFish.species.name} x${hitFish.species.odds}`,
              age: 0,
              maxAge: 1.15,
              isBig: hitFish.species.odds >= 15,
            });
          }
          continue; // bullet consumed
        }

        if (b.y > h + 20) continue;

        // Draw glowing plasma projectile matching cannon tier
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        const bulletColor =
          b.tier === 3 ? '#facc15' : b.tier === 2 ? '#38bdf8' : '#e879f9';
        ctx.shadowColor = bulletColor;
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = bulletColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();

        survivingBullets.push(b);
      }
      bulletsRef.current = survivingBullets;

      // 4. Draw Expanding Capture Nets
      netsRef.current = netsRef.current.filter((net) => {
        net.age += 0.016;
        const p = net.age / net.maxAge;
        if (p >= 1) return false;
        const radius = (18 + net.tier * 6) * (0.55 + p * 0.75);
        ctx.save();
        ctx.translate(net.x, net.y);
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = net.won
          ? '#facc15'
          : net.tier === 3
          ? '#fb923c'
          : net.tier === 2
          ? '#38bdf8'
          : '#c084fc';
        ctx.lineWidth = net.won ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // 5. Flying Coins to Player HUD
      flyingCoinsRef.current = flyingCoinsRef.current.filter((fc) => {
        fc.age += 0.016;
        if (fc.age < 0) return true;
        const p = fc.age / fc.maxAge;
        if (p >= 1) return false;
        const ease = p * p;
        const cx = fc.x + (fc.tx - fc.x) * ease;
        const cy = fc.y + (fc.ty - fc.y) * ease - Math.sin(p * Math.PI) * 35;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.5);
        ctx.restore();
        return true;
      });

      // 6. Floating +Coins Win Popups
      popupsRef.current = popupsRef.current.filter((pop) => {
        pop.age += 0.016;
        const p = pop.age / pop.maxAge;
        if (p >= 1) return false;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - p) * 1.4);
        ctx.textAlign = 'center';
        ctx.font = pop.isBig ? '900 18px sans-serif' : '900 14px sans-serif';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3.5;
        const py = pop.y - p * 34;
        ctx.strokeText(pop.text, pop.x, py);
        ctx.fillStyle = pop.isBig ? '#fef08a' : '#facc15';
        ctx.fillText(pop.text, pop.x, py);
        if (pop.subText) {
          ctx.font = '700 10px sans-serif';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(pop.subText, pop.x, py + 14);
        }
        ctx.restore();
        return true;
      });

      // 7. Bottom Center Full Upgradeable Cannon Turret (100% visible above bet console)
      if (recoilRef.current > 0) {
        recoilRef.current = Math.max(0, recoilRef.current - 0.12);
      }
      const cannonX = w / 2;
      const cannonY = h - 94;
      const tier = tierRef.current;

      // Ambient glowing turret pad ring right below cannon pedestal
      ctx.save();
      ctx.translate(cannonX, cannonY);
      const padGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, tier === 3 ? 56 : 46);
      padGlow.addColorStop(
        0,
        tier === 3
          ? 'rgba(250, 204, 21, 0.35)'
          : tier === 2
          ? 'rgba(56, 189, 248, 0.35)'
          : 'rgba(192, 132, 252, 0.35)'
      );
      padGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = padGlow;
      ctx.beginPath();
      ctx.arc(0, 0, tier === 3 ? 56 : 46, 0, Math.PI * 2);
      ctx.fill();

      const cannonSprite = spritesRef.current[`cannon_${tier}`];
      if (cannonSprite && cannonSprite.complete && cannonSprite.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.rotate(cannonAngleRef.current + Math.PI / 2);
        ctx.translate(0, recoilRef.current * 5);
        const drawW = tier === 3 ? 98 : 74;
        const drawH =
          drawW * (cannonSprite.naturalHeight / Math.max(1, cannonSprite.naturalWidth));
        // Anchor pivot right inside the glowing energy core (~69% down from barrel tip)
        const pivotY = drawH * 0.69;
        ctx.drawImage(cannonSprite, -drawW / 2, -pivotY, drawW, drawH);
        ctx.restore();
      } else {
        // Base pedestal
        ctx.fillStyle = tier === 3 ? '#78350f' : tier === 2 ? '#1e3a8a' : '#312e81';
        ctx.strokeStyle = tier === 3 ? '#fde047' : tier === 2 ? '#38bdf8' : '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 4, 28, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rotating twin barrel
        ctx.rotate(cannonAngleRef.current + Math.PI / 2);
        ctx.translate(0, recoilRef.current * 5);

        if (tier === 3) {
          // Golden Dragon Royal Cannon (10K - 50K)
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.6;
          // Wings
          ctx.beginPath();
          ctx.moveTo(-10, -4);
          ctx.lineTo(-26, -16);
          ctx.lineTo(-18, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(10, -4);
          ctx.lineTo(26, -16);
          ctx.lineTo(18, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Twin fiery barrels
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(-10, -36, 8, 28);
          ctx.strokeRect(-10, -36, 8, 28);
          ctx.fillRect(2, -36, 8, 28);
          ctx.strokeRect(2, -36, 8, 28);

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, -10, 9, 0, Math.PI * 2);
          ctx.fill();
        } else if (tier === 2) {
          // Cyan Plasma Cannon (1000 - 5000)
          ctx.fillStyle = '#0284c7';
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.6;
          ctx.fillRect(-11, -34, 9, 26);
          ctx.strokeRect(-11, -34, 9, 26);
          ctx.fillRect(2, -34, 9, 26);
          ctx.strokeRect(2, -34, 9, 26);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(0, -8, 9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Purple/Silver Classic Cannon (20 - 500)
          ctx.fillStyle = '#7e22ce';
          ctx.strokeStyle = '#e9d5ff';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-9, -32, 7, 24);
          ctx.strokeRect(-9, -32, 7, 24);
          ctx.fillRect(2, -32, 7, 24);
          ctx.strokeRect(2, -32, 7, 24);
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(0, -7, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(bossInterval);
      window.removeEventListener('resize', resize);
      resizeObs?.disconnect();
    };
  }, [gameConfig.nameAr]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeModal !== 'none') return;
    if (betQuickOpen) {
      setBetQuickOpen(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // If AIM is active and user taps directly on a fish, lock onto that fish!
    if (aimActive) {
      const clickedFish = fishesRef.current.find(
        (f) => Math.hypot(f.x - x, f.y - y) <= f.species.radius + 18
      );
      if (clickedFish) {
        lockedFishUidRef.current = clickedFish.uid;
      }
    }
    fireShotAt(x, y);
  };

  const handleStepBet = (dir: -1 | 1) => {
    setShowHereHint(false);
    if (soundEnabled) sound.playMicClick(true);
    setBetIndex((prev) => {
      const next = prev + dir;
      if (next < 0) return BET_STEPS.length - 1;
      if (next >= BET_STEPS.length) return 0;
      return next;
    });
  };

  const handleExitConfirmed = () => {
    setActiveModal('none');
    if (onExit) {
      onExit();
    }
  };

  const handleClaimRewards = () => {
    if (todayReward > 0) {
      applyGameRoundResult({
        betCoins: 0,
        winCoins: todayReward,
        gameName: `${gameConfig.nameAr || 'صائد الأسماك'} (مكافأة القطة)`,
      });
      if (soundEnabled) sound.playWinChime();
      setYesterdayReward(todayReward);
      setTodayReward(0);
      setYesterdayClaimed(true);
    }
  };

  // Compute displayed winning rate range based on admin's winRatePercent slider (baseline = 15% in video)
  const displayedWinningRate = useMemo(() => {
    const pct = Math.max(0, Math.min(100, gameConfig.winRatePercent));
    const scale = pct / 15;
    return (odds: number) => {
      if (pct >= 100) return '100%';
      if (pct <= 0) return '0%';
      const low = Math.min(99, Math.max(1, Math.round((86 / odds) * scale)));
      const high = Math.min(99, Math.max(low, Math.round((96 / odds) * scale)));
      return `${low}%~${high}%`;
    };
  }, [gameConfig.winRatePercent]);

  const content = (
    <div
      ref={containerRef}
      dir="ltr"
      className="fixed inset-0 z-[90] w-screen h-dvh overflow-hidden select-none bg-[#072c64] font-sans text-white"
    >
      {/* Interactive 60fps Ocean Arena Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="w-full h-full block cursor-crosshair touch-none"
      />

      {/* TOP-LEFT SLIDE-OUT MENU BAR (Cropped original icons from video) */}
      <div className="absolute top-3 left-3 z-30 flex items-start gap-1.5">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="w-8 h-11 rounded-xl bg-gradient-to-b from-[#1e5cb3] to-[#0d2e69] border border-[#60a5fa]/70 shadow-lg flex items-center justify-center text-white font-black text-base active:scale-95 transition-transform"
          title="Menu"
        >
          {menuOpen ? '‹' : '›'}
        </button>

        {menuOpen && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-gradient-to-b from-[#153e85]/95 to-[#0b2354]/95 border border-[#60a5fa]/65 shadow-xl backdrop-blur-sm">
            {/* 1. EXIT */}
            <button
              type="button"
              onClick={() => setActiveModal('exit_confirm')}
              className="flex flex-col items-center justify-center w-10 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span className="text-[8px] font-bold text-slate-100 leading-tight mt-0.5">EXIT</span>
            </button>

            {/* 2. Setting */}
            <button
              type="button"
              onClick={() => setActiveModal('setting')}
              className="flex flex-col items-center justify-center w-10 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="currentColor">
                <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.26.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
              </svg>
              <span className="text-[8px] font-bold text-slate-100 leading-tight mt-0.5">Setting</span>
            </button>

            {/* 3. Rules (How to play table) */}
            <button
              type="button"
              onClick={() => setActiveModal('how_to_play')}
              className="flex flex-col items-center justify-center w-10 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="currentColor">
                <path d="M21 12c-2.6-3.7-6.3-5.2-9.5-5.2-2.6 0-5.1 1-7 2.8L2 7.5v9l2.5-2.1c1.9 1.8 4.4 2.8 7 2.8 3.2 0 6.9-1.5 9.5-5.2zm-4.5-.6a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0z" />
              </svg>
              <span className="text-[8px] font-bold text-slate-100 leading-tight mt-0.5">Rules</span>
            </button>

            {/* 4. Change table (cycles through 3 pro aquarium tanks) */}
            <button
              type="button"
              onClick={() => {
                setTableTheme((prev) => {
                  const next = TANK_ORDER[(TANK_ORDER.indexOf(prev) + 1) % TANK_ORDER.length];
                  tankWaveProgressRef.current = 1;
                  setTankBanner(next);
                  setTimeout(() => setTankBanner(null), 3000);
                  return next;
                });
              }}
              className="flex flex-col items-center justify-center w-11 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 3l4 4-4 4" />
                <path d="M3 7h18" />
                <path d="M7 21l-4-4 4-4" />
                <path d="M21 17H3" />
              </svg>
              <span className="text-[7.5px] font-bold text-slate-100 leading-[1.05] text-center">
                Chang<br />e table
              </span>
            </button>

            {/* 5. Record */}
            <button
              type="button"
              onClick={() => setActiveModal('record')}
              className="flex flex-col items-center justify-center w-10 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="currentColor">
                <path d="M6 2a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7.5L11.5 2H6zm5 1.5L15.5 8H11V3.5zM7 11h7v1.6H7V11zm0 3.5h7v1.6H7v-1.6z" />
                <path d="M19 6v14a2 2 0 0 1-2 2H8v-1.5h9a.5.5 0 0 0 .5-.5V6H19z" opacity="0.7" />
              </svg>
              <span className="text-[8px] font-bold text-slate-100 leading-tight mt-0.5">Record</span>
            </button>

            {/* 6. Rule (Fish Cards Grid) */}
            <button
              type="button"
              onClick={() => setActiveModal('rules_cards')}
              className="flex flex-col items-center justify-center w-9 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow" fill="currentColor">
                <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm.9 15h-1.8v-1.8h1.8V17zm1.5-5.7-.8.8c-.6.6-.9 1.1-.9 2.1h-1.7v-.4c0-.9.3-1.7.9-2.3l1-.9c.3-.3.5-.7.5-1.2 0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6H8.6c0-1.9 1.5-3.3 3.4-3.3s3.4 1.4 3.4 3.2c0 .9-.3 1.7-1 2.2z" />
              </svg>
              <span className="text-[8px] font-bold text-slate-100 leading-tight mt-0.5">Rule</span>
            </button>
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Ping Indicator + Lucky Cat Rewards + Treasure Chest Store */}
      <div className="absolute top-3 right-3 z-30 flex flex-col items-end gap-2">
        <div className="flex items-center gap-3">
          {/* Wi-Fi Ping */}
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 border border-emerald-400/30">
            <svg viewBox="0 0 24 20" className="w-4 h-3.5" aria-hidden="true">
              <path d="M2 7 C8 1, 16 1, 22 7" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M6 11 C10 7, 14 7, 18 11" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="12" cy="16" r="2" fill="#22c55e" />
            </svg>
            <span className="text-[10px] font-bold text-emerald-400 font-mono leading-none">{pingMs}ms</span>
          </div>

          {/* Lucky Cat (Rewards) */}
          <button
            type="button"
            onClick={() => setActiveModal('rewards')}
            className="flex flex-col items-center active:scale-95 transition-transform"
          >
            <div className="relative w-11 h-11 flex items-center justify-center">
              <img
                src="/assets/fish-hunter/icon_rewards.png"
                alt="Rewards"
                className="w-11 h-11 object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]"
                draggable={false}
              />
              {todayReward > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-rose-500 border border-white animate-pulse" />
              )}
            </div>
            <span
              className="-mt-1.5 text-[10px] font-black text-white drop-shadow-[0_1px_3px_#c026d3]"
              style={{ WebkitTextStroke: '0.4px #a21caf' }}
            >
              Rewards
            </span>
          </button>
        </div>

        {/* Treasure Chest (Store) */}
        <button
          type="button"
          onClick={() => {
            if (onOpenWallet) onOpenWallet();
          }}
          className="flex flex-col items-center active:scale-95 transition-transform"
        >
          <img
            src="/assets/fish-hunter/icon_store.png"
            alt="Store"
            className="w-11 h-11 object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]"
            draggable={false}
          />
          <span
            className="-mt-1.5 text-[10px] font-black text-white drop-shadow-[0_1px_3px_#c026d3]"
            style={{ WebkitTextStroke: '0.4px #a21caf' }}
          >
            Store
          </span>
        </button>
      </div>

      {/* INCOMING SPECIAL FISH BANNER ("Agate is comming!" / "Devil's Turtle is comming!") */}
      {incomingBanner && (
        <div className="absolute top-16 left-3 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#dc2626]/95 via-[#991b1b]/90 to-[#1e3a8a]/85 border border-amber-300/70 shadow-xl animate-pulse pointer-events-none">
          <div className="w-7 h-7 rounded-full bg-black/35 border border-amber-300/60 flex items-center justify-center overflow-hidden shrink-0">
            <FishSpeciesThumbnail species={incomingBanner.species} className="w-6 h-6" />
          </div>
          <span className="text-xs font-black text-white drop-shadow">{incomingBanner.text}</span>
        </div>
      )}

      {/* AQUARIUM TANK SWITCH BANNER (Every 2 mins or via Change table) */}
      {tankBanner && (
        <div
          className={`absolute top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r ${TANK_LABELS[tankBanner].badgeClass} border shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md pointer-events-none animate-in fade-in duration-300`}
        >
          <span className="text-sm">🌊</span>
          <div className="text-center leading-tight">
            <div className="text-xs font-black text-white">{TANK_LABELS[tankBanner].ar}</div>
            <div className="text-[9px] font-bold text-white/80 tracking-wider">
              {TANK_LABELS[tankBanner].en}
            </div>
          </div>
        </div>
      )}

      {/* FULL-WIDTH BOSS COMING! 40X-80X WARNING BANNER */}
      {bossWarningActive && (
        <div className="absolute inset-x-0 top-[36%] z-20 py-2.5 bg-gradient-to-r from-transparent via-black/75 to-transparent border-y border-amber-400/60 flex items-center justify-center gap-4 pointer-events-none">
          <span className="text-2xl text-amber-400 animate-bounce">⚠️</span>
          <div className="text-center">
            <div className="text-xl sm:text-2xl font-black tracking-wider text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              BOSS COMING!
            </div>
            <div className="text-base sm:text-lg font-black text-yellow-200 tracking-widest">
              40X-80X
            </div>
          </div>
          <span className="text-2xl text-amber-400 animate-bounce">⚠️</span>
        </div>
      )}

      {/* "You are here" GOLDEN BOUNCING ARROW positioned above the full cannon */}
      {showHereHint && (
        <div className="absolute bottom-[174px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none animate-bounce">
          <span className="px-2.5 py-0.5 rounded-full bg-black/75 text-[11px] font-black text-amber-300 border border-amber-400/60 shadow-lg">
            You are here
          </span>
          <svg viewBox="0 0 24 24" className="w-6 h-6 text-amber-400 drop-shadow" fill="currentColor">
            <path d="M12 20 L4 10 H9 V3 H15 V10 H20 Z" />
          </svg>
        </div>
      )}

      {/* Quick Bet Step Picker Popover */}
      {betQuickOpen && (
        <div
          className="absolute bottom-[68px] left-1/2 -translate-x-1/2 z-40 px-2.5 py-2 rounded-2xl bg-[#07193f]/95 border border-cyan-300/60 shadow-[0_12px_32px_rgba(0,0,0,0.85)] backdrop-blur-md grid grid-cols-3 gap-1.5 min-w-[230px]"
          onClick={(e) => e.stopPropagation()}
        >
          {BET_STEPS.map((step, idx) => {
            const selected = idx === betIndex;
            const stepTier = getCannonTier(step);
            return (
              <button
                key={step}
                type="button"
                onClick={() => {
                  setBetIndex(idx);
                  setBetQuickOpen(false);
                  setShowHereHint(false);
                  if (soundEnabled) sound.playMicClick(true);
                }}
                className={`px-2 py-1.5 rounded-xl font-mono font-black text-[11px] border transition-all active:scale-95 ${
                  selected
                    ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 border-yellow-100 shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                    : stepTier === 3
                    ? 'bg-amber-950/60 text-amber-200 border-amber-400/40 hover:bg-amber-900/70'
                    : stepTier === 2
                    ? 'bg-sky-950/60 text-cyan-200 border-cyan-400/40 hover:bg-sky-900/70'
                    : 'bg-indigo-950/60 text-purple-200 border-purple-400/40 hover:bg-indigo-900/70'
                }`}
              >
                {step.toLocaleString('en-US')}
              </button>
            );
          })}
        </div>
      )}

      {/* BOTTOM HUD BAR: Left Player Pill | Center Pro Bet Console | Right AIM Fast Auto */}
      <div className="absolute bottom-2.5 inset-x-2.5 z-30 flex items-end justify-between gap-1.5 pointer-events-none">
        {/* Player Avatar & Balance */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-[#0f2554]/90 to-[#071535]/95 border border-cyan-300/40 shadow-lg backdrop-blur-sm min-w-[96px] max-w-[126px]">
          <img
            src={currentUser.avatar}
            alt={currentUser.displayName}
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover border border-amber-400 shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <div className="text-[9.5px] font-bold text-white truncate">
              {currentUser.displayName}
            </div>
            <div className="flex items-center gap-1 text-[10px] font-black text-amber-300 font-mono tabular-nums mt-0.5">
              <span>🪙</span>
              <span className="truncate">{formatCompactCoins(currentUser.coins)}</span>
            </div>
          </div>
        </div>

        {/* Center Luxury Arcade Cannon Bet Console (- | price + tier | +) */}
        <div className="pointer-events-auto flex flex-col items-center">
          <div
            className={`flex items-center gap-1 p-1 rounded-xl bg-gradient-to-b from-[#133475] via-[#0b2152] to-[#061333] border-2 shadow-[0_6px_22px_rgba(0,0,0,0.8),inset_0_1px_1px_rgba(255,255,255,0.25)] ${
              cannonTier === 3
                ? 'border-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                : cannonTier === 2
                ? 'border-cyan-300/80 shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                : 'border-purple-300/75 shadow-[0_0_14px_rgba(192,132,252,0.28)]'
            }`}
          >
            <button
              type="button"
              onClick={() => handleStepBet(-1)}
              className="w-8 h-7 rounded-lg bg-gradient-to-b from-[#f8fafc] via-[#cbd5e1] to-[#64748b] border border-white/80 text-slate-950 font-black text-lg leading-none flex items-center justify-center active:scale-90 transition-transform shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_4px_rgba(0,0,0,0.5)]"
              title="Decrease Bet"
            >
              −
            </button>

            <button
              type="button"
              onClick={() => setBetQuickOpen((v) => !v)}
              className="min-w-[66px] h-7 px-2 rounded-lg bg-[#030c24]/90 border border-cyan-400/35 flex items-center justify-center gap-1.5 shadow-inner hover:border-amber-300/60 transition-colors"
              title="اختر قيمة الضربة"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  cannonTier === 3
                    ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
                    : cannonTier === 2
                    ? 'bg-cyan-400 shadow-[0_0_6px_#38bdf8]'
                    : 'bg-purple-400 shadow-[0_0_6px_#c084fc]'
                }`}
              />
              <span className="font-mono font-black text-xs text-white tracking-wide tabular-nums">
                {currentBet.toLocaleString('en-US')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleStepBet(1)}
              className="w-8 h-7 rounded-lg bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] border border-yellow-100 text-slate-950 font-black text-lg leading-none flex items-center justify-center active:scale-90 transition-transform shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_4px_rgba(0,0,0,0.5)]"
              title="Increase Bet"
            >
              +
            </button>
          </div>
        </div>

        {/* Right 3 Crisp High-DPI Vector Action Orbs: AIM | Fast | Auto */}
        <div className="pointer-events-auto flex items-end gap-1.5">
          {/* AIM */}
          <button
            type="button"
            onClick={() => {
              setAimActive((v) => !v);
              lockedFishUidRef.current = null;
            }}
            className="flex flex-col items-center active:scale-95 transition-transform"
          >
            <svg
              viewBox="0 0 64 64"
              className={`w-11 h-11 rounded-full transition-all ${
                aimActive
                  ? 'drop-shadow-[0_0_12px_rgba(250,204,21,0.95)] scale-105'
                  : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]'
              }`}
            >
              <defs>
                <linearGradient id="orb-aim-rim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b5998" />
                  <stop offset="100%" stopColor="#132248" />
                </linearGradient>
                <radialGradient id="orb-aim-bg" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#85630a" />
                  <stop offset="100%" stopColor="#423003" />
                </radialGradient>
              </defs>
              <circle cx="32" cy="32" r="30" fill="url(#orb-aim-rim)" stroke={aimActive ? '#fef08a' : '#64748b'} strokeWidth="2" />
              <circle cx="32" cy="32" r="22.5" fill="url(#orb-aim-bg)" stroke="#facc15" strokeWidth="2.5" />
              <circle cx="32" cy="27" r="10.5" fill="none" stroke="#fef08a" strokeWidth="2.2" />
              <circle cx="32" cy="27" r="5" fill="none" stroke="#fef08a" strokeWidth="1.8" />
              <line x1="32" y1="13" x2="32" y2="39" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="18" y1="27" x2="46" y2="27" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="19" y="34" width="26" height="11" rx="2.5" fill="#facc15" />
              <text x="32" y="42.5" textAnchor="middle" fill="#422006" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
                AIM
              </text>
            </svg>
            <span className="text-[10px] font-bold text-slate-100 leading-none mt-1">AIM</span>
          </button>

          {/* Fast */}
          <button
            type="button"
            onClick={() => setFastActive((v) => !v)}
            className="flex flex-col items-center active:scale-95 transition-transform"
          >
            <svg
              viewBox="0 0 64 64"
              className={`w-11 h-11 rounded-full transition-all ${
                fastActive
                  ? 'drop-shadow-[0_0_12px_rgba(56,189,248,0.95)] scale-105'
                  : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]'
              }`}
            >
              <defs>
                <linearGradient id="orb-fast-rim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b5998" />
                  <stop offset="100%" stopColor="#132248" />
                </linearGradient>
                <radialGradient id="orb-fast-bg" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#082f49" />
                </radialGradient>
              </defs>
              <circle cx="32" cy="32" r="30" fill="url(#orb-fast-rim)" stroke={fastActive ? '#7dd3fc' : '#64748b'} strokeWidth="2" />
              <circle cx="32" cy="32" r="22.5" fill="url(#orb-fast-bg)" stroke="#38bdf8" strokeWidth="2.5" />
              {/* Twin diagonal torpedoes */}
              <g transform="translate(22 24) rotate(-38)">
                <ellipse cx="0" cy="0" rx="6.5" ry="3.2" fill="#67e8f9" />
                <polygon points="-7,-3 -10,-5 -8,0 -10,5 -7,3" fill="#22d3ee" />
              </g>
              <g transform="translate(36 35) rotate(-38)">
                <ellipse cx="0" cy="0" rx="10" ry="5" fill="#67e8f9" stroke="#ecfeff" strokeWidth="1" />
                <polygon points="-10,-4.5 -14,-7 -11,0 -14,7 -10,4.5" fill="#22d3ee" />
                <circle cx="3" cy="0" r="1.8" fill="#0369a1" />
              </g>
            </svg>
            <span className="text-[10px] font-bold text-slate-100 leading-none mt-1">Fast</span>
          </button>

          {/* Auto */}
          <button
            type="button"
            onClick={() => setAutoActive((v) => !v)}
            className="flex flex-col items-center active:scale-95 transition-transform"
          >
            <svg
              viewBox="0 0 64 64"
              className={`w-11 h-11 rounded-full transition-all ${
                autoActive
                  ? 'drop-shadow-[0_0_12px_rgba(52,211,153,0.95)] scale-105'
                  : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]'
              }`}
            >
              <defs>
                <linearGradient id="orb-auto-rim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b5998" />
                  <stop offset="100%" stopColor="#132248" />
                </linearGradient>
                <radialGradient id="orb-auto-bg" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#16a34a" />
                  <stop offset="100%" stopColor="#052e16" />
                </radialGradient>
              </defs>
              <circle cx="32" cy="32" r="30" fill="url(#orb-auto-rim)" stroke={autoActive ? '#6ee7b7' : '#64748b'} strokeWidth="2" />
              <circle cx="32" cy="32" r="22.5" fill="url(#orb-auto-bg)" stroke="#4ade80" strokeWidth="2.5" />
              {/* Glowing armored fist punching upward-left */}
              <g transform="translate(32 33) rotate(-25)">
                <path
                  d="M-8 6 L-10 -4 C-10 -8 -6 -10 -2 -9 L6 -9 C10 -9 12 -5 11 0 L9 8 C8 11 4 12 0 12 L-4 12 C-7 12 -8 9 -8 6 Z"
                  fill="#86efac"
                  stroke="#14532d"
                  strokeWidth="1.5"
                />
                <circle cx="2" cy="1" r="2.6" fill="#166534" />
                <path d="M-12 -10 L-7 -6 M-4 -14 L-2 -9 M5 -13 L4 -9 M12 -9 L8 -6" stroke="#bef264" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            </svg>
            <span className="text-[10px] font-bold text-slate-100 leading-none mt-1">Auto</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: TIPS (Insufficient Balance OR Exit Confirm) — Exact Video */}
      {/* =================================================================== */}
      {(activeModal === 'insufficient' || activeModal === 'exit_confirm') && (
        <div
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="w-full max-w-[315px] rounded-2xl bg-gradient-to-b from-[#2559b5] to-[#123378] border-2 border-[#60a5fa] shadow-2xl overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="py-2.5 text-center font-black text-base border-b border-white/15 bg-[#1b499c]">
              Tips
            </div>
            <div className="px-5 py-6 text-center text-sm font-medium text-slate-100 leading-relaxed">
              {activeModal === 'insufficient'
                ? 'The current balance is insufficient. Do you want to make a purchase?'
                : 'You almost killed a big fish. Are you sure you want to leave now?'}
            </div>
            <div className="px-5 pb-5 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 h-10 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border border-cyan-200/70 font-black text-sm text-white shadow-md active:scale-95 transition-transform"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeModal === 'insufficient') {
                    setActiveModal('none');
                    onOpenWallet?.();
                  } else {
                    handleExitConfirmed();
                  }
                }}
                className="flex-1 h-10 rounded-xl bg-gradient-to-b from-[#fde047] to-[#eab308] border border-yellow-200 font-black text-sm text-slate-950 shadow-md active:scale-95 transition-transform"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: SETTING (Music / Sound / Vibration + v7.9.3)               */}
      {/* =================================================================== */}
      {activeModal === 'setting' && (
        <div
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-[300px] rounded-2xl bg-gradient-to-b from-[#2559b5] to-[#123378] border-2 border-[#60a5fa] shadow-2xl p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-700 border-2 border-white text-white font-black text-sm flex items-center justify-center shadow"
            >
              ✕
            </button>
            <div className="text-center font-black text-base pb-3 border-b border-white/15">
              Setting
            </div>

            <div className="py-4 space-y-3.5 text-sm font-bold">
              {[
                { label: 'Music', val: musicEnabled, set: setMusicEnabled },
                { label: 'Sound', val: soundEnabled, set: setSoundEnabled },
                { label: 'Vibration', val: vibrationEnabled, set: setVibrationEnabled },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between px-2">
                  <span>{row.label}</span>
                  <div className="flex items-center rounded-full bg-[#0a2150] border border-cyan-300/40 p-0.5 text-[11px] font-black">
                    <button
                      type="button"
                      onClick={() => row.set(false)}
                      className={`px-3 py-1 rounded-full transition-colors ${
                        !row.val ? 'bg-slate-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      OFF
                    </button>
                    <button
                      type="button"
                      onClick={() => row.set(true)}
                      className={`px-3 py-1 rounded-full transition-colors ${
                        row.val ? 'bg-gradient-to-b from-cyan-300 to-sky-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      ON
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-right text-[10px] font-mono text-cyan-200/80">7.9.3</div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: HOW TO PLAY (Exact 16-row Odds & Winning Rate Table)       */}
      {/* =================================================================== */}
      {activeModal === 'how_to_play' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-[375px] max-h-[86%] flex flex-col rounded-2xl bg-gradient-to-b from-[#2559b5] to-[#123378] border-2 border-[#60a5fa] shadow-2xl p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-700 border-2 border-white text-white font-black text-sm flex items-center justify-center shadow"
            >
              ✕
            </button>
            <h3 className="text-center font-black text-base mb-1.5">How to play</h3>
            <p className="text-[11px] text-cyan-100 mb-2">
              The hit probability for each type of fish is as follows:
            </p>

            <div className="overflow-y-auto flex-1 rounded-xl border border-cyan-300/35 bg-[#0a2150]/85">
              <table className="w-full text-center text-[11px] border-collapse">
                <thead className="sticky top-0 bg-[#153e85] text-cyan-100 font-bold">
                  <tr>
                    <th className="py-1.5 px-2 border-b border-cyan-300/30">Type</th>
                    <th className="py-1.5 px-2 border-b border-cyan-300/30">Odds</th>
                    <th className="py-1.5 px-2 border-b border-cyan-300/30">
                      Winning rate ({gameConfig.winRatePercent}%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-300/15">
                  {FISH_SPECIES.map((sp) => (
                    <tr key={sp.id} className="hover:bg-white/5">
                      <td className="py-1 px-2 font-semibold">{sp.name}</td>
                      <td className="py-1 px-2 font-mono text-amber-300 font-bold">{sp.odds}x</td>
                      <td className="py-1 px-2 font-mono text-cyan-100">
                        {gameConfig.winRatePercent === 15
                          ? sp.baseRateRange
                          : displayedWinningRate(sp.odds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[10px] text-cyan-100/85 mt-2 leading-snug">
              Note: The actual probability in the game may fluctuate due to various factors. The
              more rounds played, the closer it will approximate this formula.
            </p>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: RULES (16 Fish Cards Grid with Custom Artwork & Odds)      */}
      {/* =================================================================== */}
      {activeModal === 'rules_cards' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-[385px] max-h-[86%] flex flex-col rounded-2xl bg-gradient-to-b from-[#2559b5] to-[#123378] border-2 border-[#60a5fa] shadow-2xl p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-700 border-2 border-white text-white font-black text-sm flex items-center justify-center shadow"
            >
              ✕
            </button>
            <h3 className="text-center font-black text-base mb-3">Rules</h3>

            <div className="overflow-y-auto grid grid-cols-5 gap-1.5 pr-0.5">
              {FISH_SPECIES.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-xl bg-[#0e2d6b] border border-cyan-300/35 overflow-hidden flex flex-col items-center justify-between text-center"
                >
                  <div className="w-full py-0.5 px-1 bg-[#174292] text-[8.5px] font-bold text-cyan-100 truncate">
                    {sp.name}
                  </div>
                  <div className="py-1.5 flex items-center justify-center">
                    <FishSpeciesThumbnail species={sp} className="w-10 h-8" />
                  </div>
                  <div className="w-full py-0.5 bg-[#09204d] text-[10px] font-black text-amber-300 font-mono">
                    X{sp.odds}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 5: GAME RECORD (30s Spending & Rewards Log)                   */}
      {/* =================================================================== */}
      {activeModal === 'record' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-[375px] max-h-[82%] flex flex-col rounded-2xl bg-gradient-to-b from-[#2559b5] to-[#123378] border-2 border-[#60a5fa] shadow-2xl p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-700 border-2 border-white text-white font-black text-sm flex items-center justify-center shadow"
            >
              ✕
            </button>
            <h3 className="text-center font-black text-base mb-1.5">Game Record</h3>
            <p className="text-[11px] text-cyan-100 mb-3 leading-snug">
              Dear players, in this page you can view your recent game record. Each record contains
              your 30 seconds of spending and rewards
            </p>

            <div className="rounded-xl bg-[#0a2150]/85 border border-cyan-300/30 overflow-hidden flex-1 overflow-y-auto min-h-[150px]">
              <table className="w-full text-center text-[10.5px]">
                <thead className="bg-[#153e85] text-cyan-100 font-bold">
                  <tr>
                    <th className="py-2 px-2">Game Record</th>
                    <th className="py-2 px-2">REWARD CHANGES</th>
                    <th className="py-2 px-2">RECORD TIME</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-300/15">
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-10 text-cyan-200/70">
                        No 30s records yet — start firing at fish!
                      </td>
                    </tr>
                  ) : (
                    records.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-1.5 px-2 font-mono text-slate-200">
                          -{rec.spent.toLocaleString('en-US')}
                        </td>
                        <td
                          className={`py-1.5 px-2 font-mono font-bold ${
                            rec.reward > 0 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          +{rec.reward.toLocaleString('en-US')}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-cyan-200">{rec.time}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 6: LUCKY CAT REWARDS (Extracted Original Lucky Cat Artwork)   */}
      {/* =================================================================== */}
      {activeModal === 'rewards' && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-[380px] aspect-[411/367] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-slate-900/90 border border-white/50 text-white font-black text-sm flex items-center justify-center z-20 shadow-lg"
            >
              ✕
            </button>

            <img
              src="/assets/fish-hunter/lucky_cat_hero.png"
              alt="Lucky Cat Rewards"
              className="w-full h-full object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.85)]"
              draggable={false}
            />

            {/* Live Today's reward value overlay aligned over the brown pill */}
            <div
              className="absolute flex items-center justify-center gap-1 rounded-full bg-[#4c2808] px-3 text-amber-200 font-mono font-black text-sm shadow-inner"
              style={{ top: '52.8%', height: '8.2%', left: '34%', width: '32%' }}
            >
              <span>🪙</span>
              <span>{todayReward.toLocaleString('en-US')}</span>
            </div>

            {/* Live Yesterday's reward value + Claim button overlay aligned over green pill */}
            <div
              className="absolute flex items-center justify-between gap-2 rounded-full bg-[#092e14] px-2.5 text-amber-200 font-mono font-black text-xs"
              style={{ top: '71.2%', height: '11.2%', left: '24%', width: '52%' }}
            >
              <div className="flex items-center gap-1 pl-1">
                <span>🪙</span>
                <span>{yesterdayReward.toLocaleString('en-US')}</span>
              </div>
              <button
                type="button"
                onClick={handleClaimRewards}
                disabled={todayReward <= 0 && yesterdayClaimed}
                className={`px-3 py-1 rounded-full font-black text-[11px] border shadow transition-transform active:scale-95 ${
                  todayReward > 0
                    ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white border-emerald-200 animate-pulse'
                    : 'bg-slate-300 text-slate-800 border-slate-100'
                }`}
              >
                {todayReward > 0 ? 'CLAIM' : 'RECEIVED'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

