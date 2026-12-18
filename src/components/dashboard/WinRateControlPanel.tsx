import { useEffect, useState } from 'react';
import { Check, Equal, Play, Save, ShieldAlert } from 'lucide-react';
import type {
  CommanderId,
  GameConfig,
  SimulationResult,
  WinDistributionMode,
} from '../../types/game';
import { COMMANDERS, COMMANDER_ORDER } from '../../types/game';
import { CommanderAvatar } from '../game/CommanderArtwork';

interface WinRateControlPanelProps {
  config: GameConfig;
  token: string;
  onConfigSaved: (nextConfig: GameConfig) => void;
}

export function WinRateControlPanel({
  config,
  token,
  onConfigSaved,
}: WinRateControlPanelProps) {
  const [draft, setDraft] = useState<GameConfig>(config);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simSlots, setSimSlots] = useState<1 | 2>(2);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const round1 = (n: number) => Math.round(n * 10) / 10;

  // Update master global win rate (0 -> 100) and scale the 3 commanders proportionally
  const handleGlobalChange = (nextGlobal: number) => {
    const clamped = round1(Math.min(100, Math.max(0, nextGlobal)));
    if (clamped <= 0) {
      setDraft((prev) => ({
        ...prev,
        globalWinRate: 0,
        commanderRates: { cao_cao: 0, liu_bei: 0, sun_quan: 0 },
      }));
      return;
    }

    setDraft((prev) => {
      const sum =
        prev.commanderRates.cao_cao +
        prev.commanderRates.liu_bei +
        prev.commanderRates.sun_quan;

      if (sum <= 0) {
        const third = round1(clamped / 3);
        const rem = round1(clamped - third * 2);
        return {
          ...prev,
          globalWinRate: clamped,
          commanderRates: { cao_cao: third, liu_bei: third, sun_quan: rem },
        };
      }

      const scale = clamped / sum;
      const r1 = round1(prev.commanderRates.cao_cao * scale);
      const r2 = round1(prev.commanderRates.liu_bei * scale);
      const r3 = Math.max(0, round1(clamped - r1 - r2));
      return {
        ...prev,
        globalWinRate: clamped,
        commanderRates: { cao_cao: r1, liu_bei: r2, sun_quan: r3 },
      };
    });
  };

  // Update a single commander slice; keep sum <= 100 and sync globalWinRate
  const handleCommanderChange = (id: CommanderId, rawVal: number) => {
    const val = round1(Math.min(100, Math.max(0, rawVal)));
    setDraft((prev) => {
      const others = COMMANDER_ORDER.filter((c) => c !== id);
      const otherSum = others.reduce((s, c) => s + prev.commanderRates[c], 0);
      const maxAllowed = round1(Math.max(0, 100 - otherSum));
      const finalVal = Math.min(val, maxAllowed);
      const nextRates = { ...prev.commanderRates, [id]: finalVal };
      const total = round1(nextRates.cao_cao + nextRates.liu_bei + nextRates.sun_quan);
      return {
        ...prev,
        globalWinRate: total,
        commanderRates: nextRates,
      };
    });
  };

  const handleEqualSplit = () => {
    const g = draft.globalWinRate;
    if (g <= 0) {
      setDraft((prev) => ({
        ...prev,
        commanderRates: { cao_cao: 0, liu_bei: 0, sun_quan: 0 },
      }));
      return;
    }
    const third = round1(g / 3);
    const rem = round1(g - third * 2);
    setDraft((prev) => ({
      ...prev,
      commanderRates: { cao_cao: third, liu_bei: third, sun_quan: rem },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ الإعدادات');
      onConfigSaved(data.config);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleRunSimulation = async () => {
    setSimulating(true);
    setError(null);
    try {
      // Save current draft first so simulation reflects exact numbers on screen
      const saveRes = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      if (!saveRes.ok) {
        const d = await saveRes.json();
        throw new Error(d.error || 'تعذر حفظ الإعدادات قبل المحاكاة');
      }
      const savedData = await saveRes.json();
      onConfigSaved(savedData.config);

      const simRes = await fetch('/api/admin/simulate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ iterations: 100, betSlots: simSlots }),
      });
      const simData = await simRes.json();
      if (!simRes.ok) throw new Error(simData.error || 'تعذر تشغيل المحاكاة');
      setSimResult(simData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطأ في المحاكاة');
    } finally {
      setSimulating(false);
    }
  };

  const houseLossRate = round1(Math.max(0, 100 - draft.globalWinRate));
  const avgSingleBetWin =
    draft.distributionMode === 'split_three'
      ? round1(draft.globalWinRate / 3)
      : draft.globalWinRate;
  const avgDoubleBetWin =
    draft.distributionMode === 'split_three'
      ? round1(Math.min(100, (draft.globalWinRate / 3) * 2))
      : draft.globalWinRate;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Primary Master Win-Rate Controller (0 to 100) */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-50">
              التحكم في نسبة الفوز والخسارة (0% – 100%)
            </h2>
            <p className="text-sm text-slate-400">
              مقسمة على القادة الثلاثة. عند ضبط النسبة على <strong className="text-slate-200">0%</strong> لا يربح أي لاعب إطلاقاً، وكلما زادت النسبة زادت فرص الربح.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {savedToast ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>{saving ? 'جارٍ الحفظ...' : savedToast ? 'تم التطبيق فوراً' : 'حفظ وتطبيق على اللعبة'}</span>
          </button>
        </div>

        {/* Big Numeric Readout + Master Slider */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-4 space-y-1">
            <div className="text-xs font-medium text-slate-400">إجمالي نسبة الفوز الموزعة على الثلاثة</div>
            <div className="flex items-baseline gap-3">
              <span
                className={`font-mono-num text-4xl font-extrabold ${
                  draft.globalWinRate === 0
                    ? 'text-red-400'
                    : draft.globalWinRate >= 70
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                }`}
              >
                {draft.globalWinRate}%
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                خسارة اللاعبين / حصة المنصة: <strong className="text-slate-200">{houseLossRate}%</strong>
              </span>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draft.globalWinRate}
              onChange={(e) => handleGlobalChange(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-amber-500"
              aria-label="نسبة الفوز الكلية من 0 إلى 100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { val: 0, label: '0% (لا أحد يكسب)' },
                  { val: 15, label: '15%' },
                  { val: 30, label: '30%' },
                  { val: 45, label: '45%' },
                  { val: 75, label: '75%' },
                  { val: 100, label: '100%' },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => handleGlobalChange(preset.val)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      draft.globalWinRate === preset.val
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleEqualSplit}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                <Equal className="h-3.5 w-3.5" />
                <span>تقسيم متساوي على الثلاثة</span>
              </button>
            </div>
          </div>
        </div>

        {/* 0% Zero-Win Explicit Alert */}
        {draft.globalWinRate === 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-red-500/35 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <strong>وضع 0% مُفعّل:</strong> لن يفوز أي لاعب في أي جولة. وبما أن اللعبة تقيد الرهان بحد أقصى{' '}
              <strong>رهانين فقط من أصل 3 قادة</strong>، يضمن الخادم دوماً فوز القائد غير المُراهن عليه.
            </div>
          </div>
        )}

        {/* Stacked Proportional Visual Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>التوزيع الفعلي لنسبة 100% بين القادة الثلاثة وحصة المنصة</span>
            <span className="font-mono-num">
              المجموع: {round1(draft.commanderRates.cao_cao + draft.commanderRates.liu_bei + draft.commanderRates.sun_quan)}% فوز + {houseLossRate}% خسارة
            </span>
          </div>
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="bg-red-600 transition-all duration-200"
              style={{ width: `${draft.commanderRates.cao_cao}%` }}
              title={`تساو تساو: ${draft.commanderRates.cao_cao}%`}
            />
            <div
              className="bg-emerald-600 transition-all duration-200"
              style={{ width: `${draft.commanderRates.liu_bei}%` }}
              title={`ليو بي: ${draft.commanderRates.liu_bei}%`}
            />
            <div
              className="bg-blue-600 transition-all duration-200"
              style={{ width: `${draft.commanderRates.sun_quan}%` }}
              title={`صان تشوان: ${draft.commanderRates.sun_quan}%`}
            />
            <div
              className="bg-slate-700/80 transition-all duration-200"
              style={{ width: `${houseLossRate}%` }}
              title={`حصة خسارة اللاعب: ${houseLossRate}%`}
            />
          </div>
        </div>

        {/* 3 Commanders Individual Split Sliders */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 pt-2">
          {COMMANDER_ORDER.map((cid) => {
            const meta = COMMANDERS[cid];
            const val = draft.commanderRates[cid];
            return (
              <div
                key={cid}
                className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CommanderAvatar id={cid} size={36} />
                    <div>
                      <div className="font-display text-sm font-bold text-slate-100">
                        {meta.nameAr}
                      </div>
                      <div className="text-xs text-slate-400">{meta.titleAr}</div>
                    </div>
                  </div>
                  <div className="font-mono-num text-lg font-bold text-slate-50">{val}%</div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={val}
                  onChange={(e) => handleCommanderChange(cid, Number(e.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-amber-500"
                  aria-label={`نسبة فوز ${meta.nameAr}`}
                />

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>تعديل دقيق</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={val}
                    onChange={(e) => handleCommanderChange(cid, Number(e.target.value))}
                    className="w-20 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-left font-mono-num text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Distribution Mode & Effective Probability Readout */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              آلية احتساب النسبة عند رهان اللاعب
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'split_three',
                    title: 'مقسمة على الثلاثة (افتراضي)',
                    desc: 'الرهان على قائد يأخذ حصته، والرهان على قائدين يجمع حصتيهما',
                  },
                  {
                    id: 'direct_global',
                    title: 'النسبة الكلية مباشرة',
                    desc: 'تُطبق النسبة الكلية (0-100%) مباشرة على رهانات اللاعب',
                  },
                ] as Array<{ id: WinDistributionMode; title: string; desc: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, distributionMode: m.id }))}
                  className={`rounded-lg border p-3 text-right transition-colors ${
                    draft.distributionMode === m.id
                      ? 'border-amber-500 bg-amber-500/10 text-slate-100'
                      : 'border-slate-800 bg-[#0B1120] text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed opacity-85">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 flex flex-col justify-center space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">فرصة ربح اللاعب الفعلية بهذه الإعدادات</div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-400">عند الرهان على قائد واحد</div>
                <div className="font-mono-num text-2xl font-bold text-amber-300">{avgSingleBetWin}%</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">عند الرهان على قائدين (الحد الأقصى)</div>
                <div className="font-mono-num text-2xl font-bold text-emerald-400">{avgDoubleBetWin}%</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Table Rules (2-Bet Max Rule + Multiplier + Timer) + Live 100-Round Simulator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-100">
            قواعد الطاولة وحدود الرهان
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">
                أقصى عدد رهانات في الجولة (من أصل 3)
              </label>
              <select
                value={draft.maxBetSlots}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, maxBetSlots: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value={2}>2 رهان فقط (موصى به)</option>
                <option value={1}>1 رهان فقط</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">مضاعف الربح (Multiplier)</label>
              <input
                type="number"
                step={0.1}
                min={1.1}
                max={10}
                value={draft.multiplier}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, multiplier: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">مدة مهلة الرهان (ثانية)</label>
              <input
                type="number"
                min={8}
                max={90}
                value={draft.roundDurationSec}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, roundDurationSec: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">الحد الأقصى للرهان الواحد</label>
              <input
                type="number"
                min={100}
                step={100}
                value={draft.maxBet}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, maxBet: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Live 100-Round Simulator */}
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-100">
                محاكي فوري لاختبار النسبة (100 جولة)
              </h3>
              <p className="text-xs text-slate-400">
                يختبر المحرك الحقيقي على الخادم للتأكد من تطابق نتائج الربح والخسارة.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={simSlots}
                onChange={(e) => setSimSlots(Number(e.target.value) === 1 ? 1 : 2)}
                className="rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 py-2 text-xs text-slate-200"
              >
                <option value={2}>بـ 2 رهان</option>
                <option value={1}>بـ 1 رهان</option>
              </select>
              <button
                type="button"
                onClick={() => void handleRunSimulation()}
                disabled={simulating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{simulating ? 'جارٍ الاختبار...' : 'تشغيل 100 جولة'}</span>
              </button>
            </div>
          </div>

          {simResult ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-xl border border-slate-800 bg-[#0B1120] p-4">
              <div>
                <div className="text-[11px] text-slate-400">جولات ربح اللاعب</div>
                <div className="font-mono-num text-lg font-bold text-emerald-400">
                  {simResult.playerWins} / {simResult.iterations}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">جولات الخسارة</div>
                <div className="font-mono-num text-lg font-bold text-red-400">
                  {simResult.playerLosses} / {simResult.iterations}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">نسبة الفوز الفعلية</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {simResult.empiricalWinRate}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">صافي ربح المنصة</div>
                <div
                  className={`font-mono-num text-lg font-bold ${
                    simResult.houseNet >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {simResult.houseNet >= 0 ? '+' : ''}
                  {simResult.houseNet.toLocaleString('en-US')}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0B1120]/60 p-6 text-center text-xs text-slate-400">
              اضغط &quot;تشغيل 100 جولة&quot; للتحقق الفوري من النتائج قبل فتح الطاولة للاعبين.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
