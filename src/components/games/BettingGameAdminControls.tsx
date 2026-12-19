import React, { useState } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import { BettingGameConfig } from '../../types';

interface BettingGameAdminControlsProps {
  game: BettingGameConfig;
  onUpdate: (updates: Partial<BettingGameConfig>) => void;
  onNotice?: (msg: string) => void;
}

const WORLD_CUP_TEAMS = [
  { id: 'es' as const, nameAr: 'إسبانيا', flag: '/assets/games/world-cup/flag_circle_es.png', def: 4 },
  { id: 'br' as const, nameAr: 'البرازيل', flag: '/assets/games/world-cup/flag_circle_br.png', def: 4 },
  { id: 'pt' as const, nameAr: 'البرتغال', flag: '/assets/games/world-cup/flag_circle_pt.png', def: 6 },
  { id: 'ma' as const, nameAr: 'المغرب', flag: '/assets/games/world-cup/flag_circle_ma.png', def: 6 },
  { id: 'fr' as const, nameAr: 'فرنسا', flag: '/assets/games/world-cup/flag_circle_fr.png', def: 10 },
  { id: 'ar' as const, nameAr: 'الأرجنتين', flag: '/assets/games/world-cup/flag_circle_ar.png', def: 10 },
  { id: 'de' as const, nameAr: 'ألمانيا', flag: '/assets/games/world-cup/flag_circle_de.png', def: 20 },
  { id: 'sa' as const, nameAr: 'السعودية', flag: '/assets/games/world-cup/flag_circle_sa.png', def: 20 },
];

export const BettingGameAdminControls: React.FC<BettingGameAdminControlsProps> = ({
  game,
  onUpdate,
  onNotice,
}) => {
  const [expanded, setExpanded] = useState(false);

  // =========================================================================
  // 1. Fruit Jackpot Arcade Control Panel
  // =========================================================================
  if (game.engine === 'fruit_jackpot_arcade') {
    const cfg = {
      maxFruitSelections: game.fruitJackpotConfig?.maxFruitSelections ?? 6,
      bonusChance: game.fruitJackpotConfig?.bonusChance ?? 15,
      roundDuration: game.fruitJackpotConfig?.roundDuration ?? 15,
      jackpotBasePool: game.fruitJackpotConfig?.jackpotBasePool ?? 2893571,
    };

    const patch = (next: Partial<typeof cfg>) => {
      onUpdate({ fruitJackpotConfig: { ...cfg, ...next } });
    };

    return (
      <div className="rounded-2xl bg-gradient-to-b from-fuchsia-950/45 to-slate-950/90 border border-fuchsia-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-fuchsia-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/35 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-fuchsia-300" />
            </div>
            <div>
              <div className="text-xs font-black text-fuchsia-300">لوحة تحكم جاكبوت الفواكه</div>
              <div className="text-[10px] text-slate-400">
                مدة الجولة، الحد الأقصى لاختيار الفواكه، نسبة البونص، ورصيد الجاكبوت
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-fuchsia-300 px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/25">
            {expanded ? 'إخفاء' : 'فتح التحكم'}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 pt-2 border-t border-fuchsia-400/15 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">الحد الأقصى للفواكه بالرهان:</span>
                  <span className="font-mono font-black text-fuchsia-300 tabular-nums">
                    {cfg.maxFruitSelections} فواكه
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={cfg.maxFruitSelections}
                  onChange={(e) => patch({ maxFruitSelections: Number(e.target.value) })}
                  className="w-full accent-fuchsia-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">نسبة ظهور بونص الحظ:</span>
                  <span className="font-mono font-black text-amber-300 tabular-nums">
                    {cfg.bonusChance}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={cfg.bonusChance}
                  onChange={(e) => patch({ bonusChance: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">مدة العد التنازلي للجولة:</span>
                  <span className="font-mono font-black text-cyan-300 tabular-nums">
                    {cfg.roundDuration} ثانية
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={35}
                  step={1}
                  value={cfg.roundDuration}
                  onChange={(e) => patch({ roundDuration: Number(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <label className="block font-bold text-slate-200">رصيد وعاء الجاكبوت الأساسي:</label>
                <input
                  type="number"
                  min={10000}
                  step={50000}
                  value={cfg.jackpotBasePool}
                  onChange={(e) =>
                    patch({ jackpotBasePool: Math.max(10000, Math.round(Number(e.target.value) || 0)) })
                  }
                  className="w-full min-h-[36px] bg-slate-900 border border-white/12 rounded-lg px-2.5 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-fuchsia-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-fuchsia-200/80">
                تُحفظ الإعدادات تلقائياً في Supabase وتنطبق مباشرة على جميع اللاعبين.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    winRatePercent: 35,
                    fruitJackpotConfig: {
                      maxFruitSelections: 6,
                      bonusChance: 15,
                      roundDuration: 15,
                      jackpotBasePool: 2893571,
                    },
                  });
                  onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة جاكبوت الفواكه.');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. World Cup Arena Control Panel
  // =========================================================================
  if (game.engine === 'world_cup_arena') {
    const cfg = {
      roundDuration: game.worldCupConfig?.roundDuration ?? 20,
      jackpotChance: game.worldCupConfig?.jackpotChance ?? 9,
      jackpotBasePool: game.worldCupConfig?.jackpotBasePool ?? 13526242,
      multipliers: {
        es: game.worldCupConfig?.multipliers?.es ?? 4,
        br: game.worldCupConfig?.multipliers?.br ?? 4,
        pt: game.worldCupConfig?.multipliers?.pt ?? 6,
        ma: game.worldCupConfig?.multipliers?.ma ?? 6,
        fr: game.worldCupConfig?.multipliers?.fr ?? 10,
        ar: game.worldCupConfig?.multipliers?.ar ?? 10,
        de: game.worldCupConfig?.multipliers?.de ?? 20,
        sa: game.worldCupConfig?.multipliers?.sa ?? 20,
      },
    };

    const patch = (next: Partial<typeof cfg>) => {
      onUpdate({ worldCupConfig: { ...cfg, ...next } });
    };

    return (
      <div className="rounded-2xl bg-gradient-to-b from-emerald-950/50 to-slate-950/90 border border-emerald-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-emerald-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-emerald-300" />
            </div>
            <div>
              <div className="text-xs font-black text-emerald-300">لوحة تحكم بطولة كأس العالم</div>
              <div className="text-[10px] text-slate-400">
                مدة الجولة، جائزة الجاكبوت، ومضاعفات المنتخبات الـ 8
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-emerald-300 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/25">
            {expanded ? 'إخفاء' : 'فتح التحكم'}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 pt-2 border-t border-emerald-400/15 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">مدة الرهان:</span>
                  <span className="font-mono font-black text-emerald-300 tabular-nums">
                    {cfg.roundDuration}ث
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={35}
                  step={1}
                  value={cfg.roundDuration}
                  onChange={(e) => patch({ roundDuration: Number(e.target.value) })}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">فرصة الجاكبوت:</span>
                  <span className="font-mono font-black text-amber-300 tabular-nums">
                    {cfg.jackpotChance}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={cfg.jackpotChance}
                  onChange={(e) => patch({ jackpotChance: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <label className="block font-bold text-slate-200">وعاء الجاكبوت:</label>
                <input
                  type="number"
                  min={10000}
                  step={100000}
                  value={cfg.jackpotBasePool}
                  onChange={(e) =>
                    patch({ jackpotBasePool: Math.max(10000, Math.round(Number(e.target.value) || 0)) })
                  }
                  className="w-full min-h-[34px] bg-slate-900 border border-white/12 rounded-lg px-2 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">مضاعفات أرباح المنتخبات (×):</span>
                <span className="text-[10px] text-slate-400">تعديل فوري</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WORLD_CUP_TEAMS.map((team) => (
                  <div
                    key={team.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/90 border border-white/10"
                  >
                    <img
                      src={team.flag}
                      alt={team.nameAr}
                      className="w-7 h-7 rounded-full object-cover shrink-0 border border-amber-400/40"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-slate-300 truncate">
                        {team.nameAr}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-[10px] text-amber-400 font-bold">×</span>
                        <input
                          type="number"
                          min={2}
                          max={100}
                          value={cfg.multipliers[team.id]}
                          onChange={(e) =>
                            patch({
                              multipliers: {
                                ...cfg.multipliers,
                                [team.id]: Math.max(2, Math.min(100, Math.round(Number(e.target.value) || 2))),
                              },
                            })
                          }
                          className="w-full h-6 bg-slate-950 border border-white/12 rounded px-1.5 text-amber-300 font-mono font-bold text-[11px] tabular-nums focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-emerald-200/80">
                تُحفظ الإعدادات تلقائياً في Supabase وتنطبق مباشرة على جميع اللاعبين.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    winRatePercent: 35,
                    worldCupConfig: {
                      roundDuration: 20,
                      jackpotChance: 9,
                      jackpotBasePool: 13526242,
                      multipliers: { es: 4, br: 4, pt: 6, ma: 6, fr: 10, ar: 10, de: 20, sa: 20 },
                    },
                  });
                  onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة بطولة كأس العالم.');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 3. Lucky Fruit Wheel 77 HD Control Panel
  // =========================================================================
  if (game.engine === 'lucky_fruit_wheel_77') {
    const cfg = {
      bettingDurationSec: game.lucky77Config?.bettingDurationSec ?? 15,
      lucky77BonusChance: game.lucky77Config?.lucky77BonusChance ?? 15,
      multipliers: {
        watermelon: game.lucky77Config?.multipliers?.watermelon ?? 2,
        seven: game.lucky77Config?.multipliers?.seven ?? 8,
        plum: game.lucky77Config?.multipliers?.plum ?? 2,
      },
    };

    const patch = (next: Partial<typeof cfg>) => {
      onUpdate({ lucky77Config: { ...cfg, ...next } });
    };

    return (
      <div className="rounded-2xl bg-gradient-to-b from-purple-950/50 to-slate-950/90 border border-purple-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-purple-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-purple-300" />
            </div>
            <div>
              <div className="text-xs font-black text-purple-300">لوحة تحكم عجلة الحظ 77 الملكية</div>
              <div className="text-[10px] text-slate-400">
                مدة الرهان، فرصة 77، ومضاعفات البطيخ و77 والبرقوق
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-purple-300 px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-400/25">
            {expanded ? 'إخفاء' : 'فتح التحكم'}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 pt-2 border-t border-purple-400/15 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">مدة الرهان:</span>
                  <span className="font-mono font-black text-purple-300 tabular-nums">
                    {cfg.bettingDurationSec} ثانية
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={30}
                  step={1}
                  value={cfg.bettingDurationSec}
                  onChange={(e) => patch({ bettingDurationSec: Number(e.target.value) })}
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">فرصة سقوط Lucky 77:</span>
                  <span className="font-mono font-black text-amber-300 tabular-nums">
                    {cfg.lucky77BonusChance}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={cfg.lucky77BonusChance}
                  onChange={(e) => patch({ lucky77BonusChance: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'watermelon' as const, label: 'البطيخ', icon: '/assets/games/lucky-77/icon_watermelon.png', max: 50 },
                { key: 'seven' as const, label: 'Lucky 77', icon: '/assets/games/lucky-77/icon_77.png', max: 100 },
                { key: 'plum' as const, label: 'البرقوق', icon: '/assets/games/lucky-77/icon_plum.png', max: 50 },
              ].map((sym) => (
                <div
                  key={sym.key}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950/80 border border-white/10"
                >
                  <img src={sym.icon} alt={sym.label} className="w-8 h-8 object-contain shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-slate-300 truncate">{sym.label}</div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="text-[10px] text-amber-400 font-bold">×</span>
                      <input
                        type="number"
                        min={2}
                        max={sym.max}
                        value={cfg.multipliers[sym.key]}
                        onChange={(e) =>
                          patch({
                            multipliers: {
                              ...cfg.multipliers,
                              [sym.key]: Math.max(2, Math.min(sym.max, Math.round(Number(e.target.value) || 2))),
                            },
                          })
                        }
                        className="w-full h-6 bg-slate-900 border border-white/12 rounded px-1.5 text-amber-300 font-mono font-bold text-[11px] tabular-nums focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-purple-200/80">
                تُحفظ الإعدادات تلقائياً في Supabase وتنطبق مباشرة على جميع اللاعبين.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    winRatePercent: 35,
                    lucky77Config: {
                      bettingDurationSec: 15,
                      lucky77BonusChance: 15,
                      multipliers: { watermelon: 2, seven: 8, plum: 2 },
                    },
                  });
                  onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة عجلة الحظ 77 الملكية.');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. Royal Roulette Control Panel
  // =========================================================================
  if (game.engine === 'royal_roulette') {
    const cfg = {
      bettingDurationSec: game.rouletteConfig?.bettingDurationSec ?? 15,
      zeroMultiplier: game.rouletteConfig?.zeroMultiplier ?? 36,
      dozenMultiplier: game.rouletteConfig?.dozenMultiplier ?? 3,
      evenMoneyMultiplier: game.rouletteConfig?.evenMoneyMultiplier ?? 2,
    };

    const patch = (next: Partial<typeof cfg>) => {
      onUpdate({ rouletteConfig: { ...cfg, ...next } });
    };

    return (
      <div className="rounded-2xl bg-gradient-to-b from-amber-950/45 to-slate-950/90 border border-amber-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-amber-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <div>
              <div className="text-xs font-black text-amber-300">لوحة تحكم الروليت الملكي</div>
              <div className="text-[10px] text-slate-400">
                مدة الرهان ومضاعفات الصفر (0) والدزينات والأحمر/الأسود
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-amber-300 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/25">
            {expanded ? 'إخفاء' : 'فتح التحكم'}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 pt-2 border-t border-amber-400/15 space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">مدة جولة الرهان:</span>
                <span className="font-mono font-black text-amber-300 tabular-nums">
                  {cfg.bettingDurationSec} ثانية
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={35}
                step={1}
                value={cfg.bettingDurationSec}
                onChange={(e) => patch({ bettingDurationSec: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-emerald-300">مضاعف الصفر (0)</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-amber-400 font-bold">×</span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={cfg.zeroMultiplier}
                    onChange={(e) =>
                      patch({ zeroMultiplier: Math.max(5, Math.min(100, Math.round(Number(e.target.value) || 36))) })
                    }
                    className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-sky-300">مضاعف الدزينات (1st/2nd/3rd)</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-amber-400 font-bold">×</span>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={cfg.dozenMultiplier}
                    onChange={(e) =>
                      patch({ dozenMultiplier: Math.max(2, Math.min(20, Math.round(Number(e.target.value) || 3))) })
                    }
                    className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-rose-300">مضاعف الأحمر/الأسود/زوجي/فردي</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-amber-400 font-bold">×</span>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={cfg.evenMoneyMultiplier}
                    onChange={(e) =>
                      patch({
                        evenMoneyMultiplier: Math.max(2, Math.min(10, Math.round(Number(e.target.value) || 2))),
                      })
                    }
                    className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-amber-200/80">
                تُحفظ الإعدادات تلقائياً في Supabase وتنطبق مباشرة على جميع اللاعبين.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    winRatePercent: 35,
                    rouletteConfig: {
                      bettingDurationSec: 15,
                      zeroMultiplier: 36,
                      dozenMultiplier: 3,
                      evenMoneyMultiplier: 2,
                    },
                  });
                  onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة الروليت الملكي.');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 5. Dynasty Clash Control Panel (صراع الممالك)
  // =========================================================================
  if (game.engine === 'dynasty_clash') {
    const dc: Partial<NonNullable<typeof game.dynastyConfig>> = game.dynastyConfig || {};
    const cfg = {
      roundDurationSec: dc.roundDurationSec ?? 20,
      maxBetSlots: (dc.maxBetSlots === 1 ? 1 : 2) as 1 | 2,
      multiplier: dc.multiplier ?? 2.9,
      minBet: dc.minBet ?? 100,
      maxBet: dc.maxBet ?? 500000,
      distributionMode: (dc.distributionMode === 'split_three' ? 'split_three' : 'direct_global') as
        | 'direct_global'
        | 'split_three',
      commanderRates: {
        cao_cao: dc.commanderRates?.cao_cao ?? 12,
        liu_bei: dc.commanderRates?.liu_bei ?? 12,
        sun_quan: dc.commanderRates?.sun_quan ?? 11,
      },
    };

    const patch = (next: Partial<typeof cfg>) => {
      onUpdate({
        dynastyConfig: {
          ...cfg,
          ...next,
          commanderRates: {
            ...cfg.commanderRates,
            ...(next.commanderRates || {}),
          },
        },
      });
    };

    const commandersMeta = [
      {
        id: 'cao_cao' as const,
        name: 'تساو تساو (مملكة وي)',
        img: '/assets/games/dynasty-clash/commander_cao_cao_1797602665313.jpg',
        accent: 'text-sky-300 accent-sky-400',
      },
      {
        id: 'liu_bei' as const,
        name: 'ليو باي (مملكة شو)',
        img: '/assets/games/dynasty-clash/commander_liu_bei_1797602667323.jpg',
        accent: 'text-emerald-300 accent-emerald-400',
      },
      {
        id: 'sun_quan' as const,
        name: 'سون تشوان (مملكة وو)',
        img: '/assets/games/dynasty-clash/commander_sun_quan_1797602668606.jpg',
        accent: 'text-rose-300 accent-rose-400',
      },
    ];

    return (
      <div className="rounded-2xl bg-gradient-to-b from-rose-950/45 to-slate-950/90 border border-rose-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5 text-rose-300" />
            </div>
            <div>
              <div className="text-xs font-black text-rose-300">لوحة تحكم صراع الممالك</div>
              <div className="text-[10px] text-slate-400">
                مدة الجولة، المضاعف، حدود الرهان، وتوزيع نسبة الفوز لكل قائد
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-rose-300 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30">
            {expanded ? 'إغلاق ▲' : 'تخصيص ▼'}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 pt-2 border-t border-rose-400/15 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-300">مدة الجولة</span>
                  <span className="font-mono font-black text-rose-300 tabular-nums">
                    {cfg.roundDurationSec} ث
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={45}
                  step={1}
                  value={cfg.roundDurationSec}
                  onChange={(e) => patch({ roundDurationSec: Number(e.target.value) })}
                  className="w-full accent-rose-400 cursor-pointer"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-amber-300">مضاعف الفوز</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-amber-400 font-bold">×</span>
                  <input
                    type="number"
                    min={1.5}
                    max={20}
                    step={0.1}
                    value={cfg.multiplier}
                    onChange={(e) =>
                      patch({
                        multiplier: Math.max(1.5, Math.min(20, Number(e.target.value) || 2.9)),
                      })
                    }
                    className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-amber-300 font-mono font-bold tabular-nums focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-sky-300">الحد الأقصى للرهانات</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {([1, 2] as const).map((slots) => (
                    <button
                      key={slots}
                      type="button"
                      onClick={() => patch({ maxBetSlots: slots })}
                      className={`h-8 rounded-lg font-bold text-xs border transition-colors ${
                        cfg.maxBetSlots === slots
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-white/10 text-slate-400'
                      }`}
                    >
                      {slots === 1 ? 'قائد واحد' : 'قائدان'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-slate-300">الحد الأدنى للرهان</label>
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  value={cfg.minBet}
                  onChange={(e) =>
                    patch({ minBet: Math.max(10, Math.min(1000000, Number(e.target.value) || 100)) })
                  }
                  className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-white font-mono font-bold tabular-nums focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                <label className="block text-[10px] font-bold text-slate-300">الحد الأقصى للرهان</label>
                <input
                  type="number"
                  min={100}
                  max={50000000}
                  value={cfg.maxBet}
                  onChange={(e) =>
                    patch({ maxBet: Math.max(100, Math.min(50000000, Number(e.target.value) || 500000)) })
                  }
                  className="w-full h-8 bg-slate-900 border border-white/12 rounded-lg px-2 text-white font-mono font-bold tabular-nums focus:outline-none focus:border-rose-400"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-200">أسلوب حساب نسبة الربح:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => patch({ distributionMode: 'direct_global' })}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      cfg.distributionMode === 'direct_global'
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-slate-900 border-white/10 text-slate-400'
                    }`}
                  >
                    النسبة العامة مباشرة
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ distributionMode: 'split_three' })}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      cfg.distributionMode === 'split_three'
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-white/10 text-slate-400'
                    }`}
                  >
                    نسب مخصصة لكل قائد
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {commandersMeta.map((cmd) => (
                  <div key={cmd.id} className="p-2 rounded-xl bg-slate-900/90 border border-white/8 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <img
                        src={cmd.img}
                        alt={cmd.name}
                        className="w-6 h-6 rounded-full object-cover object-top border border-amber-400/50"
                      />
                      <span className="text-[10px] font-bold text-slate-200 truncate">{cmd.name}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">احتمال الفوز:</span>
                      <span className={`font-mono font-bold tabular-nums ${cmd.accent.split(' ')[0]}`}>
                        {cfg.commanderRates[cmd.id]}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={cfg.commanderRates[cmd.id]}
                      onChange={(e) =>
                        patch({
                          distributionMode: 'split_three',
                          commanderRates: {
                            ...cfg.commanderRates,
                            [cmd.id]: Number(e.target.value),
                          },
                        })
                      }
                      className={`w-full cursor-pointer ${cmd.accent.split(' ')[1]}`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-rose-200/80">
                تُحفظ الإعدادات تلقائياً في Supabase وتنطبق مباشرة على جميع اللاعبين.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    winRatePercent: 35,
                    dynastyConfig: {
                      roundDurationSec: 20,
                      maxBetSlots: 2,
                      multiplier: 2.9,
                      minBet: 100,
                      maxBet: 500000,
                      distributionMode: 'direct_global',
                      commanderRates: { cao_cao: 12, liu_bei: 12, sun_quan: 11 },
                    },
                  });
                  onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة صراع الممالك.');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};
