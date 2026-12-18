import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  KeyRound,
  LogOut,
  RefreshCw,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import type { AdminOverviewResponse, GameConfig } from '../../types/game';
import { COMMANDERS, COMMANDER_ORDER } from '../../types/game';
import { CommanderAvatar } from '../game/CommanderArtwork';
import { IntegrationPanel } from './IntegrationPanel';
import { SellerPanel } from './SellerPanel';
import { WinRateControlPanel } from './WinRateControlPanel';

type DashboardTab = 'winrate' | 'ledger' | 'sellers' | 'integration';

interface AdminDashboardProps {
  token: string | null;
  onAuthenticated: (token: string) => void;
  onLogout: () => void;
  onSelectPlayerToPlay: (playerId: string) => void;
  onDataChanged?: () => void;
  refreshSignal: number;
}

export function AdminDashboard({
  token,
  onAuthenticated,
  onLogout,
  onSelectPlayerToPlay,
  onDataChanged,
  refreshSignal,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<{
    loaded: boolean;
    configured: boolean;
    usesEnvPasscode: boolean;
  }>({ loaded: false, configured: false, usesEnvPasscode: false });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>('winrate');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [roundFilter, setRoundFilter] = useState<'all' | 'betting'>('all');

  const loadAuthStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/auth/status', { headers });
      const data = await res.json();
      setAuthStatus({
        loaded: true,
        configured: Boolean(data.configured),
        usesEnvPasscode: Boolean(data.usesEnvPasscode),
      });
      if (token && !data.authenticated) {
        onLogout();
      }
    } catch {
      setAuthStatus({ loaded: true, configured: false, usesEnvPasscode: false });
    }
  }, [token, onLogout]);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewResponse;
        setOverview(data);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    if (token) {
      void loadOverview();
    }
  }, [token, refreshSignal, loadOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!authStatus.configured && passcodeInput !== confirmInput) {
      setAuthError('كلمتا المرور غير متطابقتين');
      return;
    }
    setAuthBusy(true);
    try {
      const endpoint = authStatus.configured ? '/api/auth/login' : '/api/auth/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر التحقق من كلمة المرور');
      setPasscodeInput('');
      setConfirmInput('');
      onAuthenticated(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'خطأ في المصادقة');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetStats = async () => {
    if (!token) return;
    const res = await fetch('/api/admin/reset-stats', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) void loadOverview();
  };

  // --- Auth Gate (First-Run Passcode Claim OR Login) ---
  if (!token) {
    if (!authStatus.loaded) {
      return (
        <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-[#111827] text-sm text-slate-400">
          جارٍ التحقق من حالة الحماية...
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-md py-10">
        <form
          onSubmit={handleAuthSubmit}
          className="rounded-2xl border border-slate-800 bg-[#111827] p-7 space-y-5 shadow-xl"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-50">
                {authStatus.configured
                  ? 'تسجيل دخول لوحة التحكم'
                  : 'إعداد كلمة مرور المدير لأول مرة'}
              </h2>
              <p className="text-xs text-slate-400">
                {authStatus.configured
                  ? 'أدخل كلمة مرور المدير للتحكم بنسب الفوز، السيلر، وقاعدة البيانات.'
                  : 'اختر كلمة مرور لحماية لوحة التحكم (يتم تشفيرها على الخادم).'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-300">كلمة المرور</label>
              <input
                type="password"
                required
                minLength={4}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="4 أحرف على الأقل"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            {!authStatus.configured && (
              <div className="space-y-1">
                <label className="text-xs text-slate-300">تأكيد كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={authBusy}
            className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            {authBusy
              ? 'جارٍ المتابعة...'
              : authStatus.configured
                ? 'دخول لوحة التحكم'
                : 'حفظ كلمة المرور والدخول'}
          </button>
        </form>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-[#111827] text-sm text-slate-400">
        جارٍ تحميل بيانات لوحة التحكم...
      </div>
    );
  }

  const filteredRounds =
    roundFilter === 'betting'
      ? overview.rounds.filter((r) => r.totalBet > 0)
      : overview.rounds;

  const navItems: Array<{ id: DashboardTab; label: string; icon: typeof Sliders }> = [
    { id: 'winrate', label: 'نسب الفوز (0–100%)', icon: Sliders },
    { id: 'ledger', label: 'الإحصائيات والجولات', icon: BarChart3 },
    { id: 'sellers', label: 'السيلر واللاعبون', icon: Users },
    { id: 'integration', label: 'الدمج الخارجي والبيانات', icon: Database },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Sidebar Navigation */}
      <aside className="xl:col-span-3 space-y-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Snapshot Summary */}
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-3 text-xs">
          <div className="font-display text-sm font-bold text-slate-200">ملخص الضبط الحالي</div>
          <div className="flex items-center justify-between text-slate-400">
            <span>نسبة الفوز الكلية</span>
            <span className="font-mono-num font-bold text-amber-300">
              {overview.config.globalWinRate}%
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>حد الرهانات بالجولة</span>
            <span className="font-mono-num font-bold text-slate-100">
              {overview.config.maxBetSlots} من 3
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>صافي ربح المنصة</span>
            <span
              className={`font-mono-num font-bold ${
                overview.stats.houseNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {overview.stats.houseNetProfit >= 0 ? '+' : ''}
              {overview.stats.houseNetProfit.toLocaleString('en-US')}
            </span>
          </div>
          <div className="flex items-center gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loadingOverview}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-400 hover:border-red-500/50 hover:text-red-300"
              title="تسجيل خروج المدير"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="xl:col-span-9 space-y-6">
        {activeTab === 'winrate' && (
          <WinRateControlPanel
            config={overview.config}
            token={token}
            onConfigSaved={(nextConfig: GameConfig) => {
              setOverview((prev) => (prev ? { ...prev, config: nextConfig } : prev));
              onDataChanged?.();
            }}
          />
        )}

        {activeTab === 'ledger' && (
          <div className="space-y-6">
            {/* 4 Clean KPI Metrics */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-1">
                <div className="text-xs text-slate-400">إجمالي الجولات</div>
                <div className="font-mono-num text-2xl font-bold text-slate-50">
                  {overview.stats.totalRounds}
                </div>
                <div className="text-[11px] text-slate-500">
                  نسبة فوز اللاعبين الفعلية: {overview.stats.actualWinRate}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-1">
                <div className="text-xs text-slate-400">إجمالي الرهانات</div>
                <div className="font-mono-num text-2xl font-bold text-amber-300">
                  {overview.stats.totalWagered.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-slate-500">عملة مراهن بها</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-1">
                <div className="text-xs text-slate-400">إجمالي الأرباح المدفوعة</div>
                <div className="font-mono-num text-2xl font-bold text-slate-100">
                  {overview.stats.totalPayout.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-slate-500">
                  في {overview.stats.playerWinRounds} جولة رابحة
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-1">
                <div className="text-xs text-slate-400">صافي ربح المنصة</div>
                <div
                  className={`font-mono-num text-2xl font-bold ${
                    overview.stats.houseNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {overview.stats.houseNetProfit >= 0 ? '+' : ''}
                  {overview.stats.houseNetProfit.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-slate-500">الفرق بين الرهانات والأرباح</div>
              </div>
            </div>

            {/* Commander Win Breakdown */}
            <div className="grid grid-cols-3 gap-4">
              {COMMANDER_ORDER.map((cid) => (
                <div
                  key={cid}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#111827] px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <CommanderAvatar id={cid} size={34} />
                    <div>
                      <div className="text-sm font-bold text-slate-100">
                        {COMMANDERS[cid].nameAr}
                      </div>
                      <div className="text-xs text-slate-400">
                        حصته: {overview.config.commanderRates[cid]}%
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-lg font-bold text-amber-300">
                    {overview.stats.winnerCounts[cid]}
                  </div>
                </div>
              ))}
            </div>

            {/* Rounds Ledger Table */}
            <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-slate-100">سجل الجولات</h3>
                  <div className="flex items-center gap-1 rounded-lg bg-[#0B1120] p-1 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setRoundFilter('all')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        roundFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400'
                      }`}
                    >
                      الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoundFilter('betting')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        roundFilter === 'betting' ? 'bg-slate-800 text-white' : 'text-slate-400'
                      }`}
                    >
                      جولات برهانات
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResetStats()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>تصفير السجل</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-800 bg-[#0B1120] text-xs text-slate-400">
                    <tr>
                      <th className="px-5 py-3 font-medium">الجولة</th>
                      <th className="px-5 py-3 font-medium">القائد الفائز</th>
                      <th className="px-5 py-3 font-medium">اليد الفائزة</th>
                      <th className="px-5 py-3 font-medium">اللاعب</th>
                      <th className="px-5 py-3 font-medium">الرهان</th>
                      <th className="px-5 py-3 font-medium">الربح المدفوع</th>
                      <th className="px-5 py-3 font-medium">صافي المنصة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredRounds.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-400">
                          لا توجد جولات مطابقة للتصفية الحالية
                        </td>
                      </tr>
                    ) : (
                      filteredRounds.map((r) => (
                        <tr key={r.roundNumber} className="hover:bg-slate-900/50">
                          <td className="px-5 py-3 font-mono-num text-xs text-slate-300">
                            #{r.roundNumber}
                          </td>
                          <td className="px-5 py-3 font-semibold text-slate-100">
                            {COMMANDERS[r.winnerId].nameAr}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">
                            {r.hands[r.winnerId].categoryAr}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">{r.playerName}</td>
                          <td className="px-5 py-3 font-mono-num text-slate-200">
                            {r.totalBet.toLocaleString('en-US')}
                          </td>
                          <td className="px-5 py-3 font-mono-num text-amber-300">
                            {r.totalPayout.toLocaleString('en-US')}
                          </td>
                          <td
                            className={`px-5 py-3 font-mono-num font-bold ${
                              r.houseNet >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {r.houseNet >= 0 ? '+' : ''}
                            {r.houseNet.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'sellers' && (
          <SellerPanel
            token={token}
            sellers={overview.sellers}
            players={overview.players}
            transactions={overview.transactions}
            onRefresh={() => {
              void loadOverview();
              onDataChanged?.();
            }}
            onSelectPlayerToPlay={onSelectPlayerToPlay}
          />
        )}

        {activeTab === 'integration' && (
          <IntegrationPanel
            token={token}
            integration={overview.integration}
            serverInfo={overview.serverInfo}
            onUpdated={(next) =>
              setOverview((prev) => (prev ? { ...prev, integration: next } : prev))
            }
          />
        )}
      </div>
    </div>
  );
}
