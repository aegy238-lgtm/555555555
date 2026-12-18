import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, Copy, KeyRound, Plus, UserPlus } from 'lucide-react';
import type { PlayerRecord, SellerPublicRecord, SellerTransaction } from '../../types/game';

interface SellerPanelProps {
  token: string;
  sellers: SellerPublicRecord[];
  players: PlayerRecord[];
  transactions: SellerTransaction[];
  onRefresh: () => void;
  onSelectPlayerToPlay: (playerId: string) => void;
}

export function SellerPanel({
  token,
  sellers,
  players,
  transactions,
  onRefresh,
  onSelectPlayerToPlay,
}: SellerPanelProps) {
  const [sellerName, setSellerName] = useState('');
  const [sellerCode, setSellerCode] = useState('');
  const [sellerStock, setSellerStock] = useState(500000);
  const [sellerCommission, setSellerCommission] = useState(5);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [txSellerId, setTxSellerId] = useState(sellers[0]?.id ?? '');
  const [txPlayerId, setTxPlayerId] = useState(players[0]?.id ?? '');
  const [txType, setTxType] = useState<'credit' | 'debit'>('credit');
  const [txAmount, setTxAmount] = useState(10000);
  const [txNote, setTxNote] = useState('');

  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerId, setNewPlayerId] = useState('');
  const [newPlayerBalance, setNewPlayerBalance] = useState(15000);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: sellerName,
          code: sellerCode,
          coinStock: sellerStock,
          commissionRate: sellerCommission,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إنشاء السيلر');
      setCreatedKey(data.apiKey);
      setSellerName('');
      setSellerCode('');
      setFeedback({ type: 'ok', text: `تم إنشاء السيلر "${data.seller.name}" وتوليد مفتاح API بنجاح.` });
      onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'خطأ غير متوقع' });
    } finally {
      setBusy(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeSellerId = txSellerId || sellers[0]?.id;
    const activePlayerId = txPlayerId || players[0]?.id;
    if (!activeSellerId || !activePlayerId) return;

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/seller/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sellerId: activeSellerId,
          playerId: activePlayerId,
          type: txType,
          amount: txAmount,
          note: txNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشلت العملية');
      setTxNote('');
      setFeedback({
        type: 'ok',
        text:
          txType === 'credit'
            ? `تم شحن ${txAmount.toLocaleString('en-US')} عملة للاعب ${data.player.username} (الرصيد الجديد: ${data.player.balance.toLocaleString('en-US')})`
            : `تم سحب ${txAmount.toLocaleString('en-US')} عملة من اللاعب ${data.player.username}`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'تعذر تنفيذ التحويل' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddSellerStock = async (sellerId: string, addStock: number) => {
    try {
      const res = await fetch(`/api/admin/sellers/${sellerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ addStock }),
      });
      if (res.ok) onRefresh();
    } catch {
      // handled silently
    }
  };

  const handleToggleSellerStatus = async (seller: SellerPublicRecord) => {
    const nextStatus = seller.status === 'active' ? 'suspended' : 'active';
    const res = await fetch(`/api/admin/sellers/${seller.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) onRefresh();
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/players', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: newPlayerName,
          id: newPlayerId || undefined,
          balance: newPlayerBalance,
          sellerId: sellers[0]?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إضافة اللاعب');
      setNewPlayerName('');
      setNewPlayerId('');
      setFeedback({ type: 'ok', text: `تم إنشاء حساب اللاعب "${data.player.username}" (${data.player.id})` });
      onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'تعذر إنشاء اللاعب' });
    } finally {
      setBusy(false);
    }
  };

  const copyText = (txt: string) => {
    void navigator.clipboard?.writeText(txt);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const sellerApiSnippet = `curl -X POST "${origin}/api/seller/transfer" \\
  -H "Content-Type: application/json" \\
  -H "X-Seller-Key: YOUR_SELLER_API_KEY" \\
  -d '{"playerId":"player_1","type":"credit","amount":5000,"note":"شحن خارجي"}'`;

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
              : 'border-red-500/40 bg-red-950/35 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {createdKey && (
        <div className="rounded-xl border border-amber-500/50 bg-amber-950/30 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
              <KeyRound className="h-4 w-4" />
              <span>مفتاح API السيلر الجديد (يُعرض مرة واحدة فقط — احفظه الآن)</span>
            </div>
            <button
              type="button"
              onClick={() => copyText(createdKey)}
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey ? 'تم النسخ' : 'نسخ المفتاح'}</span>
            </button>
          </div>
          <div className="break-all rounded-lg bg-black/50 p-2.5 font-mono-num text-xs text-amber-300" dir="ltr">
            {createdKey}
          </div>
        </div>
      )}

      {/* Top Row: Quick Seller Coin Transfer + Create New Seller */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleTransfer}
          className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-bold text-slate-100">
              شحن وسحب عملات اللاعبين عبر السيلر
            </h3>
            <p className="text-xs text-slate-400">
              ينفذ العملية مباشرة على قاعدة البيانات ويحدّث رصيد اللاعب داخل اللعبة فوراً.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">السيلر (الوكيل)</label>
              <select
                value={txSellerId || sellers[0]?.id || ''}
                onChange={(e) => setTxSellerId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.coinStock.toLocaleString('en-US')})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">اللاعب</label>
              <select
                value={txPlayerId || players[0]?.id || ''}
                onChange={(e) => setTxPlayerId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.username} ({p.id}) · {p.balance.toLocaleString('en-US')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">نوع العملية</label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B1120] p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setTxType('credit')}
                  className={`rounded-md py-1.5 text-xs font-bold transition-colors ${
                    txType === 'credit'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  شحن (+)
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('debit')}
                  className={`rounded-md py-1.5 text-xs font-bold transition-colors ${
                    txType === 'debit'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  سحب (-)
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">المبلغ (عملات)</label>
              <input
                type="number"
                min={100}
                step={500}
                value={txAmount}
                onChange={(e) => setTxAmount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400">ملاحظة العملية (اختياري)</label>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="مثال: تحويل بنكي رقم 4412"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={busy || sellers.length === 0 || players.length === 0}
            className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            {txType === 'credit' ? 'تأكيد الشحن الفوري' : 'تأكيد سحب الرصيد'}
          </button>
        </form>

        {/* Create New Seller Form */}
        <form
          onSubmit={handleCreateSeller}
          className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-bold text-slate-100">
              إضافة سيلر / وكيل شحن جديد
            </h3>
            <p className="text-xs text-slate-400">
              يحصل كل سيلر على مفتاح API مستقل لربط تطبيقه أو لوحته الخارجية بشحن اللاعبين.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">اسم السيلر</label>
              <input
                type="text"
                required
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="مثال: وكيل الخليج"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">كود السيلر</label>
              <input
                type="text"
                value={sellerCode}
                onChange={(e) => setSellerCode(e.target.value)}
                placeholder="GULF-02"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">مخزون العملات الافتتاحي</label>
              <input
                type="number"
                min={0}
                step={10000}
                value={sellerStock}
                onChange={(e) => setSellerStock(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">نسبة العمولة (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={sellerCommission}
                onChange={(e) => setSellerCommission(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm font-bold text-slate-100 hover:bg-slate-700 disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>إنشاء سيلر وتوليد API Key</span>
          </button>
        </form>
      </div>

      {/* Sellers Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="border-b border-slate-800 px-6 py-4">
          <h3 className="font-display text-base font-bold text-slate-100">
            قائمة السيلرز والوكلاء ({sellers.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-800 bg-[#0B1120] text-xs text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">السيلر</th>
                <th className="px-5 py-3 font-medium">الكود · مفتاح API</th>
                <th className="px-5 py-3 font-medium">المخزون المتاح</th>
                <th className="px-5 py-3 font-medium">إجمالي الشحن</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                <th className="px-5 py-3 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {sellers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-900/50">
                  <td className="px-5 py-3 font-semibold text-slate-100">{s.name}</td>
                  <td className="px-5 py-3 font-mono-num text-xs text-slate-400">
                    {s.code} · {s.apiKeyPrefix}
                  </td>
                  <td className="px-5 py-3 font-mono-num font-bold text-amber-300">
                    {s.coinStock.toLocaleString('en-US')}
                  </td>
                  <td className="px-5 py-3 font-mono-num text-slate-300">
                    {s.totalCharged.toLocaleString('en-US')}
                  </td>
                  <td className="px-5 py-3 text-xs">
                    <span className={s.status === 'active' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                      {s.status === 'active' ? 'نشط' : 'موقوف'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAddSellerStock(s.id, 100000)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                      >
                        +100K مخزون
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleSellerStatus(s)}
                        className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 whitespace-nowrap"
                      >
                        {s.status === 'active' ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Players Table + Quick Add Player */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <h3 className="font-display text-base font-bold text-slate-100">
            اللاعبون المسجلون ({players.length})
          </h3>
          <form onSubmit={handleCreatePlayer} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="اسم لاعب جديد"
              className="rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={newPlayerId}
              onChange={(e) => setNewPlayerId(e.target.value)}
              placeholder="معرف اختياري (ID)"
              className="w-32 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 font-mono-num text-xs text-slate-100"
            />
            <input
              type="number"
              min={0}
              value={newPlayerBalance}
              onChange={(e) => setNewPlayerBalance(Number(e.target.value))}
              className="w-24 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 font-mono-num text-xs text-slate-100"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>إضافة لاعب</span>
            </button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-800 bg-[#0B1120] text-xs text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">اللاعب</th>
                <th className="px-5 py-3 font-medium">المعرف (ID)</th>
                <th className="px-5 py-3 font-medium">الرصيد الحالي</th>
                <th className="px-5 py-3 font-medium">إجمالي الرهانات</th>
                <th className="px-5 py-3 font-medium">إجمالي الأرباح</th>
                <th className="px-5 py-3 font-medium">اختبار</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {players.map((p) => (
                <tr key={p.id} className="hover:bg-slate-900/50">
                  <td className="px-5 py-3 font-semibold text-slate-100">{p.username}</td>
                  <td className="px-5 py-3 font-mono-num text-xs text-slate-400">{p.id}</td>
                  <td className="px-5 py-3 font-mono-num font-bold text-amber-300">
                    {p.balance.toLocaleString('en-US')}
                  </td>
                  <td className="px-5 py-3 font-mono-num text-slate-300">
                    {p.totalWagered.toLocaleString('en-US')}
                  </td>
                  <td className="px-5 py-3 font-mono-num text-emerald-400">
                    {p.totalWon.toLocaleString('en-US')}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectPlayerToPlay(p.id)}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-300 underline-offset-4 hover:underline whitespace-nowrap"
                    >
                      اللعب بهذا الحساب
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seller Transactions + REST API Integration Snippet */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
          <div className="border-b border-slate-800 px-6 py-4">
            <h3 className="font-display text-base font-bold text-slate-100">
              أحدث معاملات السيلر ({transactions.length})
            </h3>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
            {transactions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">لا توجد معاملات بعد</div>
            ) : (
              transactions.slice(0, 20).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    {tx.type === 'credit' ? (
                      <ArrowUpRight className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <ArrowDownLeft className="h-4 w-4 text-red-400 shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-200">
                        {tx.playerName} · <span className="text-slate-400 font-normal">{tx.sellerName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{tx.note}</div>
                    </div>
                  </div>
                  <div className="text-left">
                    <div
                      className={`font-mono-num font-bold ${
                        tx.type === 'credit' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {tx.amount.toLocaleString('en-US')}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      بعد: {tx.balanceAfter.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-100">
              ربط السيلر خارجياً عبر REST API
            </h3>
            <button
              type="button"
              onClick={() => copyText(sellerApiSnippet)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>نسخ الأمر</span>
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            يمكن لأي سيرفر سيلر خارجي شحن أو سحب رصيد اللاعبين تلقائياً بإرسال مفتاح السيلر في الترويسة{' '}
            <code className="font-mono-num text-amber-300">X-Seller-Key</code>:
          </p>
          <pre
            dir="ltr"
            className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 font-mono-num text-xs text-slate-200 leading-relaxed"
          >
            {sellerApiSnippet}
          </pre>
        </section>
      </div>
    </div>
  );
}
