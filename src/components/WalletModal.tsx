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
} from 'lucide-react';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    users,
    agents,
    transactions,
    agentRechargeUser,
    convertDiamondsToCoins,
    requestWithdrawal,
    setCurrentView,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'recharge' | 'exchange' | 'withdraw' | 'history'>('recharge');
  const [copiedId, setCopiedId] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // User-assigned Recharge Agency state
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

  // Exchange state
  const [exchangeAmount, setExchangeAmount] = useState<number>(1000);

  // Withdrawal state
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
      showToast(
        'success',
        `تم تحويل ${exchangeAmount.toLocaleString()} ألماسة إلى ${Math.round(exchangeAmount * 2.1).toLocaleString()} كوينز فوراً`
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200 font-tajawal">
      <div className="w-full max-w-md sm:max-w-2xl bg-[#110d1b] border-t-2 sm:border-2 border-amber-400/50 rounded-t-[32px] sm:rounded-3xl shadow-[0_0_50px_rgba(245,158,11,0.25)] overflow-hidden flex flex-col max-h-[94vh] text-white">

        {/* Top Luxury Header */}
        <div className="p-4 bg-gradient-to-r from-[#1f1535] via-[#2a1b4e] to-[#1f1535] border-b border-white/10 flex items-center justify-between">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-stone-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <h2 className="text-base font-black text-amber-300 flex items-center justify-end gap-1.5">
                <span>المحفظة الملكية</span>
                <Wallet className="w-4 h-4 text-amber-400" />
              </h2>
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-stone-300">
                <button
                  onClick={handleCopyUserCode}
                  className="flex items-center gap-1 px-2 py-0.2 rounded-full bg-black/40 border border-white/10 text-amber-200 font-mono"
                >
                  {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>ID:{currentUser.userCode}</span>
                </button>
                <span>{currentUser.displayName}</span>
              </div>
            </div>
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400"
            />
          </div>
        </div>

        {/* Toast Notification Banner */}
        {statusBanner && (
          <div
            className={`mx-4 mt-3 px-4 py-2.5 rounded-2xl text-xs font-black text-right flex items-center justify-between border animate-in zoom-in-95 ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400 text-rose-200'
            }`}
          >
            <button onClick={() => setStatusBanner(null)} className="text-white/60 hover:text-white">
              ✕
            </button>
            <span>{statusBanner.text}</span>
          </div>
        )}

        {/* Dual 3D Balance Cards: Gold Coins + Purple Diamonds */}
        <div className="p-3.5 grid grid-cols-2 gap-3 bg-[#161024] border-b border-white/10">
          {/* Gold Coins Card */}
          <div
            onClick={() => setActiveTab('recharge')}
            className={`relative overflow-hidden rounded-2xl p-3 bg-gradient-to-br from-amber-500/30 via-yellow-600/20 to-amber-950/60 border-2 cursor-pointer transition-all ${
              activeTab === 'recharge' ? 'border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)]' : 'border-amber-400/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">🪙</span>
              <span className="text-xs font-black text-amber-200">قيمة الكوينزات</span>
            </div>
            <div className="text-xl sm:text-2xl font-mono font-black text-white text-right mt-1">
              {currentUser.coins.toLocaleString()}
            </div>
            <div className="mt-1.5 flex items-center justify-end">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 font-black text-[10px]">
                {activeAgency ? 'وكالة شحن مفعلة ⭐' : 'الرصيد المتاح'}
              </span>
            </div>
          </div>

          {/* Purple Diamonds Card */}
          <div
            onClick={() => setActiveTab('exchange')}
            className={`relative overflow-hidden rounded-2xl p-3 bg-gradient-to-br from-fuchsia-500/30 via-purple-600/20 to-indigo-950/60 border-2 cursor-pointer transition-all ${
              activeTab === 'exchange' || activeTab === 'withdraw'
                ? 'border-fuchsia-400 shadow-[0_0_20px_rgba(217,70,239,0.3)]'
                : 'border-fuchsia-400/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">💎</span>
              <span className="text-xs font-black text-fuchsia-200">الماس (الأرباح)</span>
            </div>
            <div className="text-xl sm:text-2xl font-mono font-black text-white text-right mt-1">
              {currentUser.diamonds.toLocaleString()}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
              <span className="text-fuchsia-300 font-mono font-bold">
                ≈ ${(currentUser.diamonds / 200).toFixed(1)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-400 text-slate-950 font-black">
                تحويل / سحب
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-1.5 px-3 py-2 bg-[#0d0914] border-b border-white/10 overflow-x-auto no-scrollbar">
          {[
            { id: 'history', label: 'السجل 📋' },
            { id: 'withdraw', label: 'سحب نقدي 💵' },
            { id: 'exchange', label: 'استبدال الماس 🔄' },
            { id: 'recharge', label: activeAgency ? 'وكالة الشحن ⭐' : 'الكوينزات 🪙' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-md'
                  : 'bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">

          {/* =============================================================== */}
          {/* TAB 1: COINS VALUE & ASSIGNED RECHARGE AGENCY                   */}
          {/* =============================================================== */}
          {activeTab === 'recharge' && (
            <div className="space-y-4">
              {/* Coin Value Summary + User ID Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-[#1a132b] to-[#120d1f] border border-amber-400/35 text-right space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    onClick={handleCopyUserCode}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-xs font-mono font-bold"
                  >
                    {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>ID: {currentUser.userCode}</span>
                  </button>
                  <div className="text-xs font-black text-amber-200">رصيد الكوينزات الحالي في حسابك</div>
                </div>
                <div className="text-3xl font-mono font-black text-amber-300">
                  {currentUser.coins.toLocaleString()} <span className="text-xl">🪙</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  يتم شحن الكوينزات مباشرة لحسابك عن طريق وكالات الشحن المعتمدة عبر رقم الـ ID الخاص بك.
                </p>
              </div>

              {/* Assigned Recharge Agency Terminal (Only appears if Admin opened an agency on this account ID) */}
              {activeAgency ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-950/60 via-[#101c28] to-[#0c141d] border-2 border-teal-400/50 space-y-4 text-right shadow-lg">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setCurrentView('agent_portal');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-200 text-[11px] font-black transition-colors"
                    >
                      بوابة الوكالة الكاملة
                    </button>
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="text-sm font-black text-teal-200 flex items-center justify-end gap-1.5">
                          <span>{activeAgency.name}</span>
                          <Store className="w-4 h-4 text-teal-400" />
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {activeAgency.agentCode} · عمولة {activeAgency.commissionRate}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {myAgencies.length > 1 && (
                    <select
                      value={activeAgency.id}
                      onChange={(e) => setSelectedAgencyId(e.target.value)}
                      className="w-full bg-black/50 border border-teal-400/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      {myAgencies.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.balanceCoins.toLocaleString()} كوينز)
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">رصيد وكالة الشحن المتاح</div>
                      <div className="text-lg font-mono font-black text-teal-300 mt-0.5">
                        {activeAgency.balanceCoins.toLocaleString()} 🪙
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">إجمالي ما تم شحنه</div>
                      <div className="text-lg font-mono font-black text-amber-300 mt-0.5">
                        {activeAgency.totalRechargedCoins.toLocaleString()} 🪙
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleAgencyRecharge} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        رقم ID المستخدم المستلم للشحن:
                      </label>
                      <input
                        type="text"
                        required
                        value={targetUserCode}
                        onChange={(e) => setTargetUserCode(e.target.value)}
                        placeholder="أدخل ID المستخدم داخل التطبيق..."
                        className="w-full bg-black/50 border border-teal-400/40 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white text-right focus:outline-none focus:border-teal-300"
                      />
                      {matchedTargetUser ? (
                        <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-emerald-300 font-bold">
                            الرصيد الحالي: {matchedTargetUser.coins.toLocaleString()} 🪙
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <div className="text-xs font-black text-white flex items-center justify-end gap-1">
                                <span>{matchedTargetUser.displayName}</span>
                                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                              </div>
                              <div className="text-[10px] font-mono text-amber-300">
                                ID: {matchedTargetUser.userCode}
                              </div>
                            </div>
                            <img
                              src={matchedTargetUser.avatar}
                              alt={matchedTargetUser.displayName}
                              className="w-9 h-9 rounded-full object-cover ring-2 ring-emerald-400/60"
                            />
                          </div>
                        </div>
                      ) : targetUserCode.trim().length > 0 ? (
                        <div className="mt-1 text-[11px] text-rose-400 font-bold">
                          لا يوجد مستخدم مسجل بهذا الـ ID
                        </div>
                      ) : null}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        كمية الكوينز المراد شحنها:
                      </label>
                      <div className="grid grid-cols-4 gap-1.5 mb-2">
                        {[10000, 50000, 100000, 500000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setAgencyChargeAmount(amt)}
                            className={`py-1.5 rounded-xl text-[11px] font-mono font-black border transition-all ${
                              agencyChargeAmount === amt
                                ? 'bg-teal-400 text-slate-950 border-teal-300'
                                : 'bg-white/5 text-slate-200 border-white/10'
                            }`}
                          >
                            {amt >= 1000 ? `${amt / 1000}K` : amt}
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={activeAgency.balanceCoins}
                        value={agencyChargeAmount}
                        onChange={(e) => setAgencyChargeAmount(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-black/50 border border-teal-400/40 rounded-xl px-3.5 py-2.5 text-sm font-mono font-black text-amber-300 text-right focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!matchedTargetUser || agencyChargeAmount <= 0 || activeAgency.balanceCoins < agencyChargeAmount}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-500 disabled:opacity-40 text-slate-950 font-black text-sm shadow-lg flex items-center justify-center gap-2 active:scale-95 transition-transform"
                    >
                      <Send className="w-4 h-4" />
                      <span>شحن {agencyChargeAmount.toLocaleString()} كوينز للمستخدم الآن</span>
                    </button>
                  </form>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-center space-y-2">
                  <div className="text-2xl">🏦</div>
                  <div className="text-xs font-bold text-slate-200">
                    لا توجد وكالة شحن مفعّلة على حسابك حالياً
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    يمكن لإدارة التطبيق فتح وكالة شحن مرتبطة برقم الـ ID الخاص بك ({currentUser.userCode})، وعند تفعيلها ستظهر لك لوحة الشحن هنا مباشرة.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: EXCHANGE DIAMONDS TO COINS                               */}
          {/* =============================================================== */}
          {activeTab === 'exchange' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-fuchsia-500/15 border border-fuchsia-400/40 text-xs text-fuchsia-200 flex items-center justify-end gap-2 text-right">
                <span>
                  استبدل الألماس المكتسب من الهدايا بكوينزات ذهبية فوراً مع مكافأة إضافية +10% مجاناً!
                </span>
                <Sparkles className="w-5 h-5 text-fuchsia-400 shrink-0" />
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[500, 1000, 5000, 25000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExchangeAmount(preset)}
                    className={`py-2 rounded-xl font-mono font-black text-xs border transition-all ${
                      exchangeAmount === preset
                        ? 'bg-fuchsia-500 text-white border-white shadow'
                        : 'bg-white/5 text-fuchsia-200 border-white/10'
                    }`}
                  >
                    💎 {preset.toLocaleString()}
                  </button>
                ))}
              </div>

              <form onSubmit={handleExchange} className="space-y-3 text-right">
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    كمية الألماس المراد تحويلها (المتاح: {currentUser.diamonds.toLocaleString()} 💎):
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={exchangeAmount}
                    onChange={(e) => setExchangeAmount(Number(e.target.value))}
                    className="w-full bg-black/50 border border-fuchsia-400/50 rounded-2xl px-4 py-2.5 text-white font-mono text-base text-right focus:outline-none"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-stone-300">
                    <span className="font-mono">{(exchangeAmount * 2).toLocaleString()} 🪙</span>
                    <span>القيمة الأساسية (1 ألماس = 2 كوينز):</span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-400 font-bold">
                    <span className="font-mono">+{Math.round(exchangeAmount * 0.1).toLocaleString()} 🪙</span>
                    <span>بونص المحفظة الملكية (+10%):</span>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm font-black text-amber-300">
                    <span className="font-mono text-base">
                      {Math.round(exchangeAmount * 2.1).toLocaleString()} 🪙
                    </span>
                    <span>الإجمالي المضاف لرصيد الكوينز:</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-600 text-white font-black text-sm shadow-lg active:scale-95 transition-transform"
                >
                  تحويل الألماس إلى كوينزات فوراً 🔄
                </button>
              </form>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: WITHDRAW PROFITS                                         */}
          {/* =============================================================== */}
          {activeTab === 'withdraw' && (
            <div className="space-y-4 text-right">
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center justify-end gap-2">
                <span>
                  سحب أرباح المضيفين والوكالات نقداً عبر التحويل البنكي أو المحافظ المعتمدة.
                </span>
                <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
              </div>

              <form onSubmit={handleWithdrawal} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    كمية الألماس المراد سحبها نقداً:
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                    className="w-full bg-black/50 border border-emerald-400/50 rounded-2xl px-4 py-2.5 text-white font-mono text-base text-right focus:outline-none"
                  />
                  <div className="text-xs font-mono font-black text-emerald-400 mt-1">
                    المبلغ المستحق بالدولار: ${(withdrawAmount / 200).toFixed(2)} USD
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1">
                    بيانات الاستلام:
                  </label>
                  <textarea
                    rows={2}
                    value={bankInfo}
                    onChange={(e) => setBankInfo(e.target.value)}
                    placeholder="اكتب تفاصيل الحساب أو المحفظة والاسم بالكامل..."
                    className="w-full bg-black/50 border border-white/15 rounded-2xl p-3 text-xs text-white text-right focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm shadow-lg active:scale-95 transition-transform"
                >
                  تأكيد وإرسال طلب السحب النقدي 💵
                </button>
              </form>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: TRANSACTIONS HISTORY                                     */}
          {/* =============================================================== */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              {transactions.length === 0 ? (
                <div className="text-center py-8 text-stone-400 text-xs">
                  لا توجد عمليات مسجلة بعد
                </div>
              ) : (
                transactions.slice(0, 35).map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="text-right min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        {tx.type === 'lucky_win' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-bold">
                            حظ
                          </span>
                        )}
                        <span className="truncate">{tx.details}</span>
                      </div>
                      <div className="text-[10px] text-stone-400 font-mono mt-0.5">{tx.timestamp}</div>
                    </div>

                    <div className="text-left shrink-0">
                      {tx.coinsDelta !== 0 && (
                        <div
                          className={`font-mono tabular-nums font-black ${
                            tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {tx.coinsDelta > 0 ? `+${tx.coinsDelta.toLocaleString()}` : tx.coinsDelta.toLocaleString()} 🪙
                        </div>
                      )}
                      {tx.diamondsDelta !== 0 && (
                        <div
                          className={`font-mono tabular-nums font-black ${
                            tx.diamondsDelta > 0 ? 'text-fuchsia-400' : 'text-purple-400'
                          }`}
                        >
                          {tx.diamondsDelta > 0 ? `+${tx.diamondsDelta.toLocaleString()}` : tx.diamondsDelta.toLocaleString()} 💎
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
