import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  Sparkles,
  Shield,
  Copy,
  Check,
  Wallet,
  Send,
  UserCheck,
  Store,
  RefreshCw,
  Coins,
} from 'lucide-react';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INSTANT_RECHARGE_PACKS = [
  { id: 'p1', coins: 7000, bonus: 350, price: '$0.99', tag: '' },
  { id: 'p2', coins: 35000, bonus: 2500, price: '$4.99', tag: 'شائع' },
  { id: 'p3', coins: 70000, bonus: 6000, price: '$9.99', tag: '' },
  { id: 'p4', coins: 210000, bonus: 22000, price: '$29.99', tag: 'قيمة +' },
  { id: 'p5', coins: 350000, bonus: 45000, price: '$49.99', tag: '' },
  { id: 'p6', coins: 700000, bonus: 120000, price: '$99.99', tag: 'VIP 👑' },
];

export const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    users,
    agents,
    transactions,
    rechargeCoins,
    agentRechargeUser,
    convertDiamondsToCoins,
    requestWithdrawal,
    setCurrentView,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'recharge' | 'exchange' | 'withdraw' | 'history'>('recharge');
  const [copiedId, setCopiedId] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const myAgencies = React.useMemo(
    () =>
      agents.filter(
        (a) =>
          a.status === 'active' &&
          ((a.ownerUserId && a.ownerUserId === currentUser.id) ||
            (a.ownerUserCode && a.ownerUserCode === currentUser.userCode))
      ),
    [agents, currentUser.id, currentUser.userCode]
  );

  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('');
  const [targetUserCode, setTargetUserCode] = useState('');
  const [agencyChargeAmount, setAgencyChargeAmount] = useState<number>(10000);
  const [exchangeAmount, setExchangeAmount] = useState<number>(1000);
  const [withdrawAmount, setWithdrawAmount] = useState<number>(50000);
  const [bankInfo, setBankInfo] = useState('');

  if (!isOpen) return null;

  const activeAgency =
    myAgencies.find((a) => a.id === selectedAgencyId) || myAgencies[0] || null;
  const matchedTargetUser = targetUserCode.trim()
    ? users.find((u) => u.userCode.trim() === targetUserCode.trim() || u.id === targetUserCode.trim())
    : undefined;

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => {
      setStatusBanner(null);
    }, 4500);
  };

  const handleCopyUserCode = () => {
    navigator.clipboard?.writeText(currentUser.userCode);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleRefreshBalance = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 650);
  };

  const handleDirectRecharge = (coins: number, bonus: number, price: string) => {
    const total = coins + bonus;
    rechargeCoins(total, `باقة الشحن الفوري ${price}`);
    showToast(
      'success',
      `تم شحن +${total.toLocaleString()} عملة ذهبية وحفظها مباشرة في حسابك على الخادم ✓`
    );
  };

  const handleAgencyRecharge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAgency) return;
    if (!matchedTargetUser) {
      showToast('error', 'لم يتم العثور على مستخدم بهذا الـ ID داخل التطبيق');
      return;
    }
    if (!Number.isFinite(agencyChargeAmount) || agencyChargeAmount <= 0) {
      showToast('error', 'يرجى إدخال كمية كوينز صحيحة');
      return;
    }
    const res = agentRechargeUser(activeAgency.id, matchedTargetUser.userCode, agencyChargeAmount);
    if (res.success) {
      showToast('success', res.message);
      setTargetUserCode('');
    } else {
      showToast('error', res.message);
    }
  };

  const handleExchange = (e: React.FormEvent) => {
    e.preventDefault();
    if (exchangeAmount <= 0 || currentUser.diamonds < exchangeAmount) {
      showToast('error', 'رصيد الألماس غير كافٍ لإتمام التحويل');
      return;
    }
    const ok = convertDiamondsToCoins(exchangeAmount);
    if (ok) {
      const convertedCoins = Math.round(exchangeAmount);
      showToast(
        'success',
        `تم استبدال ${exchangeAmount.toLocaleString()} ألماسة إلى ${convertedCoins.toLocaleString()} كوينز (1:1) فوراً`
      );
    }
  };

  const handleWithdrawal = (e: React.FormEvent) => {
    e.preventDefault();
    if (withdrawAmount <= 0 || !bankInfo.trim()) {
      showToast('error', 'يرجى إدخال بيانات الحساب البنكي أو رقم المحفظة الإلكترونية');
      return;
    }
    if (currentUser.diamonds < withdrawAmount) {
      showToast('error', 'رصيد الألماس أقل من المبلغ المطلوب سحبه');
      return;
    }
    const ok = requestWithdrawal(withdrawAmount, bankInfo);
    if (ok) {
      showToast(
        'success',
        `💵 تم إرسال طلب سحب $${Math.round(withdrawAmount / 200).toLocaleString()} USD بنجاح!`
      );
      setBankInfo('');
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md font-tajawal"
    >
      <div className="w-full max-w-[430px] h-[100dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-[#111214] md:border md:border-white/10 md:rounded-[28px] shadow-2xl overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] text-white">
        {/* Top HAWA Wallet Bar */}
        <div className="px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 bg-[#16171b] border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#2DD4BF]/50"
            />
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#2DD4BF]" />
                <span>الشحن والمحفظة</span>
              </h2>
              <button
                type="button"
                onClick={handleCopyUserCode}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 hover:text-[#2DD4BF]"
              >
                <span>ID: {currentUser.userCode}</span>
                {copiedId ? (
                  <Check className="w-3 h-3 text-[#2DD4BF]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 pt-2.5 bg-[#16171b] border-b border-white/[0.06] overflow-x-auto no-scrollbar">
          {[
            { id: 'recharge' as const, label: 'عملات ذهبية' },
            { id: 'exchange' as const, label: 'استبدال الماس' },
            { id: 'withdraw' as const, label: 'سحب نقدي' },
            { id: 'history' as const, label: 'الفواتير' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex-1 pb-2.5 text-xs font-extrabold whitespace-nowrap transition ${
                  active ? 'text-[#2DD4BF]' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-[#2DD4BF]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Toast Banner */}
        {statusBanner && (
          <div
            className={`mx-4 mt-3 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between border ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-white/60 hover:text-white mr-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tab Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Metallic Dual Balance Hero Card */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#2d2312] via-[#1c1710] to-[#141518] border border-amber-400/35 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-200/90">رصيد العملات</span>
                <button
                  type="button"
                  onClick={handleRefreshBalance}
                  className="text-amber-300/80 hover:text-amber-200"
                  title="تحديث"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-amber-300 mt-1.5 flex items-center gap-1.5">
                <Coins className="w-5 h-5 shrink-0" />
                <span className="truncate">{currentUser.coins.toLocaleString()}</span>
              </div>
            </div>

            <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#261430] via-[#1a1324] to-[#141518] border border-fuchsia-400/30">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-fuchsia-200/90">الماس (الأرباح)</span>
                <span className="text-[10px] font-mono text-fuchsia-300">
                  ≈ ${(currentUser.diamonds / 200).toFixed(1)}
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-white mt-1.5 truncate">
                💎 {currentUser.diamonds.toLocaleString()}
              </div>
            </div>
          </div>

          {activeTab === 'recharge' && (
            <div className="space-y-4">
              {/* Instant Coin Recharge Packages */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-zinc-200">باقات الشحن الفوري</h3>
                  <span className="text-[10.5px] text-[#2DD4BF] font-bold">
                    حفظ تلقائي على الخادم ✓
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {INSTANT_RECHARGE_PACKS.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => handleDirectRecharge(pack.coins, pack.bonus, pack.price)}
                      className="relative rounded-2xl bg-[#191a1e] hover:bg-[#212329] border border-white/[0.08] hover:border-amber-400/50 p-3 text-center flex flex-col items-center gap-1 transition active:scale-[0.97]"
                    >
                      {pack.tag && (
                        <span className="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-black text-[9px] font-black shadow">
                          {pack.tag}
                        </span>
                      )}
                      <div className="text-base font-mono font-black text-amber-300 flex items-center gap-1 mt-0.5">
                        <span>🪙</span>
                        <span>{pack.coins.toLocaleString()}</span>
                      </div>
                      <div className="text-[10px] font-bold text-[#2DD4BF]">
                        +{pack.bonus.toLocaleString()} مجاناً
                      </div>
                      <div className="mt-1.5 w-full py-1 rounded-full bg-white/[0.07] text-xs font-mono font-black text-white">
                        {pack.price}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Assigned Recharge Agency Terminal */}
              {activeAgency && (
                <div className="p-4 rounded-2xl bg-[#161f22] border border-[#2DD4BF]/35 space-y-4 text-right">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-[#2DD4BF]" />
                      <div>
                        <div className="text-sm font-black text-white">{activeAgency.name}</div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {activeAgency.agentCode} · عمولة {activeAgency.commissionRate}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setCurrentView('agent_portal');
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#2DD4BF]/15 border border-[#2DD4BF]/35 text-[#2DD4BF] text-[11px] font-black"
                    >
                      بوابة الوكالة
                    </button>
                  </div>

                  {myAgencies.length > 1 && (
                    <select
                      value={activeAgency.id}
                      onChange={(e) => setSelectedAgencyId(e.target.value)}
                      className="w-full bg-[#111214] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {myAgencies.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.balanceCoins.toLocaleString()} كوينز)
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-black/35 border border-white/8">
                      <div className="text-[10px] text-zinc-400">رصيد الوكالة</div>
                      <div className="text-base font-mono font-black text-[#2DD4BF] mt-0.5">
                        {activeAgency.balanceCoins.toLocaleString()} 🪙
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/35 border border-white/8">
                      <div className="text-[10px] text-zinc-400">إجمالي المشحون</div>
                      <div className="text-base font-mono font-black text-amber-300 mt-0.5">
                        {activeAgency.totalRechargedCoins.toLocaleString()} 🪙
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleAgencyRecharge} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-zinc-200 mb-1">
                        رقم ID المستخدم المستلم:
                      </label>
                      <input
                        type="text"
                        required
                        value={targetUserCode}
                        onChange={(e) => setTargetUserCode(e.target.value)}
                        placeholder="أدخل ID المستخدم..."
                        className="w-full bg-[#111214] border border-white/12 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#2DD4BF]"
                      />
                      {matchedTargetUser ? (
                        <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <img
                              src={matchedTargetUser.avatar}
                              alt={matchedTargetUser.displayName}
                              className="w-8 h-8 rounded-full object-cover"
                            />
                            <div>
                              <div className="text-xs font-black text-white flex items-center gap-1">
                                <span>{matchedTargetUser.displayName}</span>
                                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                              </div>
                              <div className="text-[10px] font-mono text-amber-300">
                                ID: {matchedTargetUser.userCode}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-emerald-300 font-bold">
                            {matchedTargetUser.coins.toLocaleString()} 🪙
                          </span>
                        </div>
                      ) : targetUserCode.trim().length > 0 ? (
                        <div className="mt-1 text-[11px] text-rose-400 font-bold">
                          لا يوجد مستخدم مسجل بهذا الـ ID
                        </div>
                      ) : null}
                    </div>

                    <div>
                      <div className="grid grid-cols-4 gap-1.5 mb-2">
                        {[10000, 50000, 100000, 500000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setAgencyChargeAmount(amt)}
                            className={`py-1.5 rounded-xl text-[11px] font-mono font-black border ${
                              agencyChargeAmount === amt
                                ? 'bg-[#2DD4BF] text-[#071512] border-[#2DD4BF]'
                                : 'bg-white/5 text-zinc-300 border-white/10'
                            }`}
                          >
                            {amt / 1000}K
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={activeAgency.balanceCoins}
                        value={agencyChargeAmount}
                        onChange={(e) => setAgencyChargeAmount(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#111214] border border-white/12 rounded-xl px-3.5 py-2.5 text-sm font-mono font-black text-amber-300 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={
                        !matchedTargetUser ||
                        agencyChargeAmount <= 0 ||
                        activeAgency.balanceCoins < agencyChargeAmount
                      }
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#2DD4BF] to-emerald-400 disabled:opacity-40 text-[#071512] font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition"
                    >
                      <Send className="w-4 h-4" />
                      <span>شحن {agencyChargeAmount.toLocaleString()} كوينز الآن</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {activeTab === 'exchange' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-fuchsia-500/12 border border-fuchsia-400/30 text-xs text-fuchsia-200 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-fuchsia-400 shrink-0" />
                <span>
                  استبدل الألماس المكتسب من الهدايا بعملات ذهبية فوراً بنسبة 1:1 مع حفظ فوري على الخادم.
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[500, 1000, 5000, 25000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExchangeAmount(preset)}
                    className={`py-2 rounded-xl font-mono font-black text-xs border transition-all ${
                      exchangeAmount === preset
                        ? 'bg-fuchsia-500 text-white border-fuchsia-300 shadow'
                        : 'bg-[#191a1e] text-fuchsia-200 border-white/10'
                    }`}
                  >
                    💎 {preset.toLocaleString()}
                  </button>
                ))}
              </div>

              <form onSubmit={handleExchange} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    كمية الألماس للتحويل (المتاح: {currentUser.diamonds.toLocaleString()} 💎):
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={exchangeAmount}
                    onChange={(e) => setExchangeAmount(Number(e.target.value))}
                    className="w-full bg-[#191a1e] border border-fuchsia-400/40 rounded-2xl px-4 py-2.5 text-white font-mono text-base focus:outline-none"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-[#191a1e] border border-white/[0.06] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>سعر الاستبدال المعتمد:</span>
                    <span className="font-mono text-white">1 ألماس = 1 عملة</span>
                  </div>
                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-sm font-black text-amber-300">
                    <span>المضاف لرصيدك:</span>
                    <span className="font-mono text-base">
                      {Math.max(0, Math.round(exchangeAmount)).toLocaleString()} 🪙
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white font-black text-sm shadow-lg active:scale-95 transition"
                >
                  تحويل الألماس إلى عملات فوراً
                </button>
              </form>
            </div>
          )}

          {activeTab === 'withdraw' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-400/30 text-xs text-emerald-200 flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>سحب أرباح المضيفين والوكالات نقداً عبر التحويل البنكي أو المحافظ المعتمدة.</span>
              </div>

              <form onSubmit={handleWithdrawal} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    كمية الألماس للسحب النقدي:
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                    className="w-full bg-[#191a1e] border border-emerald-400/40 rounded-2xl px-4 py-2.5 text-white font-mono text-base focus:outline-none"
                  />
                  <div className="text-xs font-mono font-black text-emerald-400 mt-1">
                    المبلغ المستحق بالدولار: ${(withdrawAmount / 200).toFixed(2)} USD
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    بيانات الاستلام:
                  </label>
                  <textarea
                    rows={2}
                    value={bankInfo}
                    onChange={(e) => setBankInfo(e.target.value)}
                    placeholder="اكتب تفاصيل الحساب أو المحفظة والاسم بالكامل..."
                    className="w-full bg-[#191a1e] border border-white/10 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-[#2DD4BF]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#2DD4BF] to-emerald-500 text-[#071512] font-black text-sm shadow-lg active:scale-95 transition"
                >
                  تأكيد وإرسال طلب السحب النقدي
                </button>
              </form>
            </div>
          )}

          {activeTab === 'history' && (() => {
            const myTransactions = transactions.filter((tx) => tx.userId === currentUser.id);
            return (
              <div className="space-y-2.5">
                {myTransactions.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500 text-xs">
                    لا توجد عمليات مسجلة بعد
                  </div>
                ) : (
                  myTransactions.slice(0, 35).map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-[#191a1e] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          {tx.type === 'lucky_win' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-bold">
                              حظ
                            </span>
                          )}
                          <span className="truncate">{tx.details}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 font-mono mt-0.5">
                          {tx.timestamp}
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        {tx.coinsDelta !== 0 && (
                          <div
                            className={`font-mono font-black ${
                              tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tx.coinsDelta > 0
                              ? `+${tx.coinsDelta.toLocaleString()}`
                              : tx.coinsDelta.toLocaleString()}{' '}
                            🪙
                          </div>
                        )}
                        {tx.diamondsDelta !== 0 && (
                          <div className="font-mono font-black text-fuchsia-400">
                            {tx.diamondsDelta > 0
                              ? `+${tx.diamondsDelta.toLocaleString()}`
                              : tx.diamondsDelta.toLocaleString()}{' '}
                            💎
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
