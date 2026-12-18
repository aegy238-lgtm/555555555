import { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  Save,
} from 'lucide-react';
import type { DatabaseMode, ExternalIntegrationConfig } from '../../types/game';

interface IntegrationPanelProps {
  token: string;
  integration: ExternalIntegrationConfig;
  serverInfo: { databaseEngine: string; totalStoredRecords: number };
  onUpdated: (next: ExternalIntegrationConfig) => void;
}

export function IntegrationPanel({
  token,
  integration,
  serverInfo,
  onUpdated,
}: IntegrationPanelProps) {
  const [embedEnabled, setEmbedEnabled] = useState(integration.embedEnabled);
  const [allowedOriginsText, setAllowedOriginsText] = useState(
    integration.allowedOrigins.join(', ')
  );
  const [databaseMode, setDatabaseMode] = useState<DatabaseMode>(integration.databaseMode);
  const [externalDbUrl, setExternalDbUrl] = useState(integration.externalDbUrl);
  const [externalServerUrl, setExternalServerUrl] = useState(integration.externalServerUrl);
  const [webhookSecret, setWebhookSecret] = useState('');
  const [syncOnEveryRound, setSyncOnEveryRound] = useState(integration.syncOnEveryRound);

  // Embed Builder fields
  const [embedPlayerId, setEmbedPlayerId] = useState('player_1');
  const [embedUsername, setEmbedUsername] = useState('العقرب');
  const [embedTarget, setEmbedTarget] = useState<'game' | 'dashboard'>('game');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setEmbedEnabled(integration.embedEnabled);
    setAllowedOriginsText(integration.allowedOrigins.join(', '));
    setDatabaseMode(integration.databaseMode);
    setExternalDbUrl(integration.externalDbUrl);
    setExternalServerUrl(integration.externalServerUrl);
    setSyncOnEveryRound(integration.syncOnEveryRound);
  }, [integration]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const builtUrl =
    embedTarget === 'game'
      ? `${origin}/?view=game&embed=1&playerId=${encodeURIComponent(embedPlayerId)}&username=${encodeURIComponent(embedUsername)}`
      : `${origin}/?view=dashboard`;

  const iframeCode = `<iframe
  src="${builtUrl}"
  title="صراع الممالك"
  width="100%"
  height="720"
  style="border:0;border-radius:16px;overflow:hidden;"
  allow="autoplay"
></iframe>`;

  const postMessageSdk = `<script>
  // استقبال نتائج كل جولة ورصيد اللاعب المحدث من اللعبة المدمجة
  window.addEventListener("message", function (event) {
    if (!event.data || typeof event.data !== "object") return;
    if (event.data.type === "DYNASTY_ROUND_RESULT") {
      console.log("انتهت الجولة:", event.data.roundNumber, "الربح:", event.data.totalPayout, "الرصيد:", event.data.balance);
    }
  });
</script>`;

  const handleCopy = (id: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSaveIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTestMessage(null);
    try {
      const origins = allowedOriginsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/integration', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          embedEnabled,
          allowedOrigins: origins,
          databaseMode,
          externalDbUrl,
          externalServerUrl,
          webhookSecret: webhookSecret || undefined,
          syncOnEveryRound,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ إعدادات الربط');
      onUpdated(data.integration);
      setWebhookSecret('');
      setTestMessage({ ok: true, text: 'تم حفظ إعدادات قاعدة البيانات والربط الخارجي بنجاح.' });
    } catch (err) {
      setTestMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    const target =
      databaseMode === 'external_rest' ? externalDbUrl.trim() : externalServerUrl.trim();
    if (!target) {
      setTestMessage({ ok: false, text: 'يرجى إدخال رابط السيرفر أو قاعدة البيانات أولاً.' });
      return;
    }
    setTesting(true);
    setTestMessage(null);
    try {
      const res = await fetch('/api/admin/test-external-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر الاتصال بالخادم الخارجي');
      setTestMessage({
        ok: true,
        text: `${data.message} · زمن الاستجابة: ${data.latencyMs}ms`,
      });
    } catch (err) {
      setTestMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'فشل اختبار الاتصال',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExportDb = async () => {
    const res = await fetch('/api/admin/export-db', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynasty-clash-db-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {testMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            testMessage.ok
              ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
              : 'border-red-500/40 bg-red-950/35 text-red-200'
          }`}
        >
          {testMessage.text}
        </div>
      )}

      {/* Section 1: External Link & Iframe Embed Builder */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-100">
              دمج اللعبة والداشبورد على أي رابط خارجي
            </h2>
            <p className="text-xs text-slate-400">
              أنشئ رابطاً مباشراً أو كود تضمين (iframe) لدمج اللعبة أو لوحة التحكم داخل تطبيقات الدردشة الصوتية أو أي موقع خارجي.
            </p>
          </div>
          <a
            href={builtUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>معاينة الرابط</span>
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs text-slate-400">نوع الواجهة المدمجة</label>
            <select
              value={embedTarget}
              onChange={(e) => setEmbedTarget(e.target.value === 'dashboard' ? 'dashboard' : 'game')}
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
            >
              <option value="game">طاولة اللعبة فقط (للتضمين داخل موقع/تطبيق)</option>
              <option value="dashboard">لوحة التحكم (الداشبورد)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">معرف اللاعب الخارجي (playerId)</label>
            <input
              type="text"
              value={embedPlayerId}
              onChange={(e) => setEmbedPlayerId(e.target.value)}
              disabled={embedTarget === 'dashboard'}
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-sm text-slate-100 disabled:opacity-45"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">اسم اللاعب الخارجي (username)</label>
            <input
              type="text"
              value={embedUsername}
              onChange={(e) => setEmbedUsername(e.target.value)}
              disabled={embedTarget === 'dashboard'}
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 disabled:opacity-45"
            />
          </div>
        </div>

        {/* Copyable Direct Link */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-amber-400" />
              <span>الرابط المباشر الجاهز</span>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('url', builtUrl)}
              className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300"
            >
              {copiedKey === 'url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'url' ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
          </div>
          <div
            dir="ltr"
            className="break-all rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 font-mono-num text-xs text-amber-200"
          >
            {builtUrl}
          </div>
        </div>

        {/* Iframe + postMessage Bridge */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-amber-400" />
                <span>كود HTML للتضمين (&lt;iframe&gt;)</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('iframe', iframeCode)}
                className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300"
              >
                {copiedKey === 'iframe' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'iframe' ? 'تم النسخ' : 'نسخ الكود'}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0B1120] p-3 font-mono-num text-[11px] text-slate-200 leading-relaxed"
            >
              {iframeCode}
            </pre>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>جسر الأحداث الفوري (postMessage JS SDK)</span>
              <button
                type="button"
                onClick={() => handleCopy('sdk', postMessageSdk)}
                className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300"
              >
                {copiedKey === 'sdk' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'sdk' ? 'تم النسخ' : 'نسخ الكود'}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0B1120] p-3 font-mono-num text-[11px] text-slate-200 leading-relaxed"
            >
              {postMessageSdk}
            </pre>
          </div>
        </div>
      </section>

      {/* Section 2: Database & External Server Bridge */}
      <form
        onSubmit={handleSaveIntegration}
        className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-100">
              ربط قاعدة البيانات والسيرفر الخارجي
            </h2>
            <p className="text-xs text-slate-400">
              المحرك الحالي: <strong className="text-slate-200">{serverInfo.databaseEngine}</strong> ·
              إجمالي السجلات المحفوظة:{' '}
              <strong className="font-mono-num text-amber-300">{serverInfo.totalStoredRecords}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleExportDb()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير نسخة قاعدة البيانات (JSON)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">وضع قاعدة البيانات والمزامنة</label>
            <select
              value={databaseMode}
              onChange={(e) => setDatabaseMode(e.target.value as DatabaseMode)}
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-slate-100"
            >
              <option value="builtin">قاعدة بيانات الخادم المدمجة (تخزين دائم)</option>
              <option value="external_rest">ربط قاعدة بيانات خارجية (REST API Endpoint)</option>
              <option value="webhook_sync">المدمجة + إرسال نتائج كل جولة إلى سيرفر خارجي (Webhook)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">النطاقات المسموح لها بالتضمين (مفصولة بفاصلة)</label>
            <input
              type="text"
              dir="ltr"
              value={allowedOriginsText}
              onChange={(e) => setAllowedOriginsText(e.target.value)}
              placeholder="*, https://my-chat-app.com"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">
              رابط قاعدة البيانات الخارجية (External DB REST URL)
            </label>
            <input
              type="url"
              dir="ltr"
              value={externalDbUrl}
              onChange={(e) => setExternalDbUrl(e.target.value)}
              placeholder="https://api.example.com/v1/dynasty-db"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">
              رابط سيرفر المزامنة الخارجي (Webhook / Server URL)
            </label>
            <input
              type="url"
              dir="ltr"
              value={externalServerUrl}
              onChange={(e) => setExternalServerUrl(e.target.value)}
              placeholder="https://server.example.com/webhooks/dynasty"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">
              مفتاح التوقيع السري (HMAC-SHA256 Secret){' '}
              {integration.hasWebhookSecret && (
                <span className="text-emerald-400">· محفوظ على الخادم</span>
              )}
            </label>
            <input
              type="password"
              dir="ltr"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={
                integration.hasWebhookSecret
                  ? 'اتركه فارغاً للإبقاء على المفتاح الحالي'
                  : 'أدخل مفتاح التوقيع السري للمزامنة'
              }
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>

          <div className="flex flex-col justify-center gap-2.5 pt-2">
            <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={embedEnabled}
                onChange={(e) => setEmbedEnabled(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              <span>تفعيل التضمين الخارجي عبر الروابط و iframe</span>
            </label>
            <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={syncOnEveryRound}
                onChange={(e) => setSyncOnEveryRound(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              <span>إرسال نتائج كل جولة تلقائياً إلى السيرفر الخارجي</span>
            </label>
          </div>
        </div>

        {integration.lastSyncStatus && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Database className="h-3.5 w-3.5 text-amber-400" />
            <span>آخر حالة مزامنة: {integration.lastSyncStatus}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات الربط'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleTestConnection()}
            disabled={testing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'جارٍ الاختبار...' : 'اختبار الاتصال الخارجي'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
