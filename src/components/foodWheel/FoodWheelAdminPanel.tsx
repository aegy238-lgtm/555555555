import React, { useState } from 'react';
import { Sliders, RotateCcw } from 'lucide-react';
import { BettingGameConfig } from '../../types';
import {
  ALL_PLAYABLE_FOODS,
  DEFAULT_FOOD_WHEEL_SETTINGS,
  FOOD_ITEMS,
  PlayableFoodId,
  resolveFoodWheelSettings,
} from './foodWheelTypes';

interface FoodWheelAdminPanelProps {
  game: BettingGameConfig;
  onUpdate: (updates: Partial<BettingGameConfig>) => void;
  onNotice?: (msg: string) => void;
}

const CHIP_PRESETS: { label: string; chips: [number, number, number, number] }[] = [
  { label: 'الأصلي (2K - 100K)', chips: [2000, 10000, 50000, 100000] },
  { label: 'متوسط (500 - 50K)', chips: [500, 2000, 10000, 50000] },
  { label: 'خفيف (100 - 10K)', chips: [100, 500, 2000, 10000] },
];

export const FoodWheelAdminPanel: React.FC<FoodWheelAdminPanelProps> = ({
  game,
  onUpdate,
  onNotice,
}) => {
  const [expanded, setExpanded] = useState(true);
  const resolved = resolveFoodWheelSettings(game.foodWheelConfig);

  const updateFoodConfig = (
    patch: Partial<NonNullable<BettingGameConfig['foodWheelConfig']>>
  ) => {
    onUpdate({
      foodWheelConfig: {
        bettingDurationSec: resolved.bettingDurationSec,
        chips: resolved.chips,
        specialEnabled: resolved.specialEnabled,
        pizzaWeight: resolved.pizzaWeight,
        saladWeight: resolved.saladWeight,
        multipliers: resolved.multipliers,
        ...patch,
      },
    });
  };

  const handleChipChange = (idx: number, raw: string) => {
    const num = Math.max(10, Math.round(Number(raw) || 0));
    const nextChips = [...resolved.chips] as [number, number, number, number];
    nextChips[idx] = num;
    updateFoodConfig({ chips: nextChips });
  };

  const handleMultiplierChange = (foodId: PlayableFoodId, raw: string) => {
    const num = Math.max(2, Math.min(200, Math.round(Number(raw) || 2)));
    updateFoodConfig({
      multipliers: {
        ...resolved.multipliers,
        [foodId]: num,
      },
    });
  };

  const handleResetDefaults = () => {
    onUpdate({
      winRatePercent: 35,
      foodWheelConfig: {
        bettingDurationSec: DEFAULT_FOOD_WHEEL_SETTINGS.bettingDurationSec,
        chips: [...DEFAULT_FOOD_WHEEL_SETTINGS.chips] as [number, number, number, number],
        specialEnabled: DEFAULT_FOOD_WHEEL_SETTINGS.specialEnabled,
        pizzaWeight: DEFAULT_FOOD_WHEEL_SETTINGS.pizzaWeight,
        saladWeight: DEFAULT_FOOD_WHEEL_SETTINGS.saladWeight,
        multipliers: { ...DEFAULT_FOOD_WHEEL_SETTINGS.multipliers },
      },
    });
    onNotice?.('تمت استعادة الإعدادات الافتراضية للعبة عجلة الأطعمة الذهبية.');
  };

  return (
    <div className="rounded-2xl bg-gradient-to-b from-emerald-950/45 to-slate-950/90 border border-emerald-400/25 overflow-hidden">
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
            <div className="text-xs font-black text-emerald-300">
              لوحة تحكم عجلة الأطعمة الذهبية
            </div>
            <div className="text-[10px] text-slate-400">
              مدة الجولة، فئات الرهان، مضاعفات الأطعمة، وجوائز البيتزا والسلطة
            </div>
          </div>
        </div>
        <span className="text-[11px] font-bold text-emerald-300 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/25">
          {expanded ? 'إخفاء' : 'فتح التحكم'}
        </span>
      </button>

      {expanded && (
        <div className="p-3.5 pt-2 border-t border-emerald-400/15 space-y-4 text-xs">
          {/* 1. Round Countdown Duration & Special Lottery Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">مدة جولة الرهان:</span>
                <span className="font-mono font-black text-emerald-300 tabular-nums">
                  {resolved.bettingDurationSec} ثانية
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={60}
                step={1}
                value={resolved.bettingDurationSec}
                onChange={(e) =>
                  updateFoodConfig({ bettingDurationSec: Number(e.target.value) })
                }
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {[10, 15, 20, 30].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => updateFoodConfig({ bettingDurationSec: sec })}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono border transition-colors cursor-pointer ${
                      resolved.bettingDurationSec === sec
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <img
                    src={FOOD_ITEMS.pizza.icon}
                    alt="بيتزا"
                    className="w-5 h-5 object-contain"
                  />
                  <img
                    src={FOOD_ITEMS.salad.icon}
                    alt="سلطة"
                    className="w-5 h-5 object-contain"
                  />
                  <span className="font-bold text-slate-200">جوائز البيتزا والسلطة</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateFoodConfig({ specialEnabled: !resolved.specialEnabled })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    resolved.specialEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                      : 'bg-white/8 text-slate-400 border-white/10'
                  }`}
                >
                  {resolved.specialEnabled ? 'مفعّلة' : 'معطّلة'}
                </button>
              </div>

              {resolved.specialEnabled && (
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>وزن البيتزا</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {resolved.pizzaWeight.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={resolved.pizzaWeight}
                      onChange={(e) =>
                        updateFoodConfig({ pizzaWeight: Number(e.target.value) })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>وزن السلطة</span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {resolved.saladWeight.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={resolved.saladWeight}
                      onChange={(e) =>
                        updateFoodConfig({ saladWeight: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Betting Chip Denominations */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">فئات فيشات الرهان (4 قيم):</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {CHIP_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateFoodConfig({ chips: preset.chips })}
                    className="px-2 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-[10px] font-bold transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {resolved.chips.map((chipVal, idx) => (
                <div key={idx} className="space-y-1">
                  <label className="block text-[10px] text-slate-400">فيشة #{idx + 1}</label>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={chipVal}
                    onChange={(e) => handleChipChange(idx, e.target.value)}
                    className="w-full min-h-[36px] bg-slate-900 border border-white/12 rounded-lg px-2.5 text-amber-300 font-mono font-bold text-xs tabular-nums focus:outline-none focus:border-emerald-400"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Multipliers for All 8 Food Items */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-white/8 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">مضاعفات أرباح الأطعمة (×):</span>
              <span className="text-[10px] text-slate-400">تحديث فوري على عجلة اللاعبين</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALL_PLAYABLE_FOODS.map((foodId) => {
                const item = FOOD_ITEMS[foodId];
                return (
                  <div
                    key={foodId}
                    className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/90 border border-white/10"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#fffef2] border border-[#29b63c] p-1 flex items-center justify-center shrink-0">
                      <img
                        src={item.icon}
                        alt={item.nameAr}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-slate-300 truncate">
                        {item.nameAr}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-[10px] text-amber-400 font-bold">×</span>
                        <input
                          type="number"
                          min={2}
                          max={200}
                          value={resolved.multipliers[foodId]}
                          onChange={(e) => handleMultiplierChange(foodId, e.target.value)}
                          className="w-full h-6 bg-slate-950 border border-white/12 rounded px-1.5 text-amber-300 font-mono font-bold text-[11px] tabular-nums focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer: Reset Defaults */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[10px] text-emerald-300/80">
              جميع التعديلات تُحفظ تلقائياً في السيرفر وFirebase وتُطبق فوراً عند كل اللاعبين.
            </span>
            <button
              type="button"
              onClick={handleResetDefaults}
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
};
