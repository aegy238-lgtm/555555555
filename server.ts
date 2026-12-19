import "dotenv/config";
import http from "http";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import os from "os";
import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import { Readable } from "stream";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import agoraTokenPkg from "agora-token";
import { createClient } from "@supabase/supabase-js";

const { RtcRole, RtcTokenBuilder } = agoraTokenPkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_AGORA_APP_ID = "d5c272d82b094c2f86ccc75df0819dfe";
const DEFAULT_OWNER_ADMIN_EMAIL = "yeygxffnu@gmail.com";
const ADMIN_ALLOWLIST_EMAILS = new Set(
  [
    DEFAULT_OWNER_ADMIN_EMAIL,
    "aegy238@gmail.com",
    "hhsiggidfhkgogfc@gmail.com",
    "dbehswvxdsbsn@gmail.com",
    (process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
    (process.env.VITE_ADMIN_EMAIL || "").trim().toLowerCase(),
  ].filter(Boolean)
);

// =============================================================================
// PERSISTENT SERVER DATA STORAGE (Bundled Version Snapshot + Writable Data Dir)
// =============================================================================
const BUNDLED_CATALOG_FILE = path.join(__dirname, "src", "data", "serverCatalogSnapshot.json");
const TMP_RUNTIME_DATA_DIR = path.join(os.tmpdir(), "fokashat-runtime-data");
const WORKSPACE_DATA_DIR = path.join(__dirname, "data");

function resolveWritableDataDir(): string {
  const envDir = (process.env.FOKASHAT_DATA_DIR || "").trim();
  if (envDir) return envDir;
  try {
    if (!fs.existsSync(WORKSPACE_DATA_DIR)) {
      fs.mkdirSync(WORKSPACE_DATA_DIR, { recursive: true, mode: 0o755 });
    }
    fs.accessSync(WORKSPACE_DATA_DIR, fs.constants.W_OK);
    return WORKSPACE_DATA_DIR;
  } catch {
    return TMP_RUNTIME_DATA_DIR;
  }
}

const SERVER_DATA_DIR = resolveWritableDataDir();
const ADMIN_AUTH_FILE = path.join(SERVER_DATA_DIR, "admin-auth.json");
const CATALOG_FILE = path.join(SERVER_DATA_DIR, "catalog.json");
const DASHBOARD_STATE_FILE = path.join(SERVER_DATA_DIR, "dashboard-state.json");
const AVATARS_DIR = path.join(SERVER_DATA_DIR, "avatars");
const MOMENTS_IMAGES_DIR = path.join(SERVER_DATA_DIR, "moments_images");

function ensureServerDataDir(): void {
  try {
    if (!fs.existsSync(SERVER_DATA_DIR)) {
      fs.mkdirSync(SERVER_DATA_DIR, { recursive: true, mode: 0o755 });
    }
    if (!fs.existsSync(AVATARS_DIR)) {
      fs.mkdirSync(AVATARS_DIR, { recursive: true, mode: 0o755 });
    }
    if (!fs.existsSync(MOMENTS_IMAGES_DIR)) {
      fs.mkdirSync(MOMENTS_IMAGES_DIR, { recursive: true, mode: 0o755 });
    }
  } catch (err) {
    console.warn("Could not ensure server data directory:", err);
  }
}

function writeJsonAtomic(filePath: string, data: unknown, mode = 0o600): void {
  ensureServerDataDir();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: "utf8", mode });
  fs.renameSync(tmpPath, filePath);
}

// =============================================================================
// SERVER-SIDE ADMIN EMAIL + PASSWORD AUTH (scrypt + HMAC-SHA256 Bearer Tokens)
// =============================================================================
const ADMIN_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;

interface ClaimedAdminCredential {
  email: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  claimedAt: number;
}

interface PersistedAdminAuthFile {
  sessionSecret?: string;
  claimedAdminCredential?: ClaimedAdminCredential | null;
}

function loadPersistedAdminAuth(): PersistedAdminAuthFile {
  const candidates = [ADMIN_AUTH_FILE, path.join(TMP_RUNTIME_DATA_DIR, "admin-auth.json")];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, "utf8");
        const parsed = JSON.parse(raw) as PersistedAdminAuthFile;
        if (parsed && typeof parsed === "object") {
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Could not read persisted admin auth file:", err);
    }
  }
  return {};
}

const persistedAdminAuth = loadPersistedAdminAuth();

const ADMIN_SESSION_SECRET =
  (process.env.ADMIN_SESSION_SECRET || "").trim() ||
  (typeof persistedAdminAuth.sessionSecret === "string" &&
  persistedAdminAuth.sessionSecret.length >= 32
    ? persistedAdminAuth.sessionSecret
    : crypto.randomBytes(32).toString("hex"));

// Persisted scrypt-hashed admin credential (survives server restarts; overridden by process.env.ADMIN_PASSWORD)
// Starts unclaimed (null) until configured via ADMIN_EMAIL/ADMIN_PASSWORD env vars or first-run claim.
let claimedAdminCredential: ClaimedAdminCredential | null = (() => {
  if (
    persistedAdminAuth.claimedAdminCredential &&
    typeof persistedAdminAuth.claimedAdminCredential.email === "string" &&
    typeof persistedAdminAuth.claimedAdminCredential.saltHex === "string" &&
    typeof persistedAdminAuth.claimedAdminCredential.hashHex === "string"
  ) {
    return persistedAdminAuth.claimedAdminCredential;
  }
  return null;
})();

function savePersistedAdminAuth(): void {
  try {
    writeJsonAtomic(
      ADMIN_AUTH_FILE,
      {
        sessionSecret: ADMIN_SESSION_SECRET,
        claimedAdminCredential,
      },
      0o600
    );
  } catch (err) {
    console.warn("Could not persist admin auth file:", err);
  }
}

// Persist stable session secret on startup so active sessions survive restarts
if (!persistedAdminAuth.sessionSecret) {
  savePersistedAdminAuth();
}

// Sliding-window rate limit per IP for FAILED admin auth attempts only
const adminAuthFailures = new Map<string, number[]>();
const ADMIN_AUTH_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_AUTH_MAX_FAILURES = 20;

function isAdminAuthRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const prev = (adminAuthFailures.get(ipKey) || []).filter(
    (ts) => now - ts < ADMIN_AUTH_WINDOW_MS
  );
  adminAuthFailures.set(ipKey, prev);
  return prev.length >= ADMIN_AUTH_MAX_FAILURES;
}

function recordAdminAuthFailure(ipKey: string): void {
  const now = Date.now();
  const prev = (adminAuthFailures.get(ipKey) || []).filter(
    (ts) => now - ts < ADMIN_AUTH_WINDOW_MS
  );
  prev.push(now);
  adminAuthFailures.set(ipKey, prev);
}

function clearAdminAuthFailures(ipKey: string): void {
  adminAuthFailures.delete(ipKey);
}

function getEnvAdminConfig(): { email: string; password: string } | null {
  const envPass = (process.env.ADMIN_PASSWORD || "").trim();
  if (!envPass) return null;
  const envEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    DEFAULT_OWNER_ADMIN_EMAIL
  )
    .trim()
    .toLowerCase();
  return { email: envEmail, password: envPass };
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString("hex");
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signAdminSessionToken(payload: {
  email: string;
  displayName: string;
  exp: number;
}): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", ADMIN_SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  return `adm1.${encoded}.${sig}`;
}

const ADMIN_SESSION_COOKIE_NAME = "fokashat_adm_sess";

function isHttpsRequest(req: express.Request): boolean {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === "https";
}

function readCookieValue(req: express.Request, name: string): string {
  const raw = req.headers.cookie;
  if (!raw || typeof raw !== "string") return "";
  const parts = raw.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

function setAdminSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const maxAgeSec = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push("Secure", "SameSite=None", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearAdminSessionCookie(req: express.Request, res: express.Response): void {
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (isHttpsRequest(req)) {
    attrs.push("Secure", "SameSite=None", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function isSameOriginMutationRequest(req: express.Request): boolean {
  if (req.headers["x-requested-with"] === "XMLHttpRequest") return true;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const origin = String(req.headers.origin || "").trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

// =============================================================================
// AUTHORITATIVE MULTI-USER CATALOG & DASHBOARD COMMAND ENGINE
// =============================================================================
interface ServerCatalogState {
  version: number;
  updatedAt: string;
  gifts: Record<string, unknown>[];
  storeItems: Record<string, unknown>[];
  roomBackgrounds: Record<string, unknown>[];
  roomEmotes: Record<string, unknown>[];
  deletedGiftIds: string[];
  deletedStoreIds: string[];
  deletedBackgroundIds: string[];
  deletedEmoteIds: string[];
}

interface ServerDashboardCommand {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  issuedBy: string;
  createdAt: number;
}

interface ServerDashboardState {
  version: number;
  updatedAt: string;
  luckyConfig: Record<string, unknown> | null;
  agoraConfig: Record<string, unknown> | null;
  userOverrides: Record<string, Record<string, unknown>>;
  userInventories: Record<
    string,
    {
      ownedStoreItems?: Record<string, { itemId: string; purchasedAt: string; expiresAt: string }>;
      bagGifts?: Record<string, number>;
      dailyCheckInDays?: number;
      lastCheckInDate?: string;
      updatedAt?: string;
    }
  >;
  socialPosts: Array<{
    id: string;
    authorId: string;
    authorName: string;
    authorAvatar: string;
    authorVipLevel: number;
    authorCountryFlag?: string;
    content: string;
    imageUrl?: string;
    likes: string[];
    comments: Array<{
      id: string;
      userId: string;
      userName: string;
      text: string;
      createdAt: string;
    }>;
    createdAt: string;
  }>;
  deletedUserIds: string[];
  adminUserIds: string[];
  bettingGames: Record<string, unknown>[];
  rocketLevels: Record<string, unknown>[];
  vipTiers: Record<string, unknown>[];
  heroBanners: Record<string, unknown>[];
  cpConfig: { designatedGiftId: string; updatedAt?: string } | null;
  cpBonds: Record<string, unknown>[];
  closedRoomIds: string[];
  customRooms: Record<string, unknown>[];
  roomModOverrides: Record<string, { moderators: string[]; bannedUserIds?: string[]; updatedAt: string }>;
  roomLockOverrides: Record<string, { isLocked: boolean; updatedAt: string }>;
  agents: Record<string, unknown>[];
  agencyStatusOverrides: Record<string, { status: string; updatedAt: string }>;
  adminTransactions: Record<string, unknown>[];
  recentCommands: ServerDashboardCommand[];
  lastFullResetAt?: number;
  lastCharismaResetAt?: number;
  lastMessagesResetAt?: number;
  lastBalancesResetAt?: number;
}

const LEGACY_MOCK_GIFT_IDS = new Set([
  "g_lollipop",
  "g_rose",
  "g_heart_ring",
  "g_crown",
  "g_luxury_car",
  "g_private_jet",
  "g_royal_castle",
  "g_dragon_aura",
  "g_coffee",
  "g_heart",
  "g_perfume",
  "g_ring",
  "g_sports_car",
  "g_yacht",
  "g_castle",
  "g_dragon",
  "g_falcon",
  "g_jet",
  "g_lucky_box",
  "g_lucky_clover",
  "g_lucky_star",
]);

const LEGACY_MOCK_STORE_IDS = new Set([
  "f_gold",
  "f_royal",
  "f_cyber",
  "f_dragon",
  "f_diamond",
  "f_neon",
  "f_phoenix",
  "e_lambo",
  "e_pegasus",
  "e_throne",
  "e_sports_car",
  "e_dragon",
  "e_falcon",
  "e_yacht",
  "e_royal_carriage",
  "e_jet",
  "b_king",
  "b_legend",
  "b_vip_diamond",
  "bu_gold",
  "bu_neon",
]);

function sanitizeCatalogMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  let trimmed = raw.trim();
  if (!trimmed || trimmed.length > 15 * 1024 * 1024) return undefined;
  if (trimmed.startsWith("//")) {
    trimmed = `https:${trimmed}`;
  } else if (/^https:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed.slice(8)}`;
  } else if (/^http:\/\//i.test(trimmed)) {
    trimmed = `http://${trimmed.slice(7)}`;
  }
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("data:video/") ||
    trimmed.startsWith("data:audio/") ||
    trimmed.startsWith("data:application/octet-stream") ||
    trimmed.startsWith("data:application/x-svga") ||
    trimmed.startsWith("data:application/svga") ||
    trimmed.startsWith("data:application/zip")
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeCatalogGift(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const g = raw as Record<string, unknown>;
  const id = sanitizeShortString(g.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!id || id === "gift_starter_default" || LEGACY_MOCK_GIFT_IDS.has(id) || g.isStarterDefault) {
    return null;
  }
  const nameAr = sanitizeShortString(g.nameAr || g.name, 100);
  if (!nameAr) return null;
  const allowedCats = new Set(["classic", "luxury", "romantic", "magic", "vip", "lucky", "cp", "celebrity"]);
  const catRaw = sanitizeShortString(g.category, 24);
  const category = allowedCats.has(catRaw) ? catRaw : "classic";
  const allowedAnim = new Set([
    "float",
    "particle",
    "svga",
    "explosion",
    "luxury_banner",
    "fullscreen_dragon",
    "lollipop_matrix",
  ]);
  const animRaw = sanitizeShortString(g.animationType, 32);
  const animationType = allowedAnim.has(animRaw) ? animRaw : "luxury_banner";
  const allowedSound = new Set([
    "chime",
    "fanfare",
    "roar",
    "sparkle",
    "magic",
    "laser",
    "applause",
    "slot",
    "dice",
  ]);
  const sndRaw = sanitizeShortString(g.soundEffect, 24);
  const soundEffect = allowedSound.has(sndRaw) ? sndRaw : "chime";

  const out: Record<string, unknown> = {
    id,
    name: sanitizeShortString(g.name || nameAr, 100) || nameAr,
    nameAr,
    category,
    coinPrice: Number.isFinite(Number(g.coinPrice))
      ? Math.max(0, Math.min(9007199254740991, Math.floor(Number(g.coinPrice))))
      : 0,
    diamondReward: Number.isFinite(Number(g.diamondReward))
      ? Math.max(0, Math.min(9007199254740991, Math.floor(Number(g.diamondReward))))
      : 0,
    icon: sanitizeShortString(g.icon, 24) || "🎁",
    accentColor: sanitizeShortString(g.accentColor, 32) || "#f59e0b",
    animationType,
    soundEffect,
    descriptionAr: sanitizeShortString(g.descriptionAr, 240) || "هدية حصرية من الإدارة",
    isLucky: Boolean(g.isLucky || category === "lucky"),
    updatedAt: typeof g.updatedAt === "string" && g.updatedAt ? g.updatedAt : new Date().toISOString(),
  };

  const imageUrl = sanitizeCatalogMediaUrl(g.imageUrl);
  const videoUrl = sanitizeCatalogMediaUrl(g.videoUrl);
  const soundUrl = sanitizeCatalogMediaUrl(g.soundUrl);
  if (imageUrl) out.imageUrl = imageUrl;
  if (videoUrl) out.videoUrl = videoUrl;
  if (soundUrl) out.soundUrl = soundUrl;
  if (
    typeof g.effectDurationSec === "number" &&
    Number.isFinite(g.effectDurationSec) &&
    g.effectDurationSec >= 1 &&
    g.effectDurationSec <= 120
  ) {
    out.effectDurationSec = Math.round(g.effectDurationSec * 10) / 10;
  }
  return out;
}

function sanitizeCatalogStoreItem(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  const id = sanitizeShortString(item.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!id || LEGACY_MOCK_STORE_IDS.has(id)) return null;
  const nameAr = sanitizeShortString(item.nameAr || item.nameEn || item.name, 100);
  if (!nameAr) return null;
  const allowedTypes = new Set(["frame", "entrance", "badge", "bubble", "profile_card"]);
  const typeRaw = sanitizeShortString(item.type, 24);
  if (!allowedTypes.has(typeRaw)) return null;

  const resolvedEn = sanitizeShortString(item.nameEn || item.name || nameAr, 100) || nameAr;
  const out: Record<string, unknown> = {
    id,
    type: typeRaw,
    name: resolvedEn,
    nameEn: resolvedEn,
    nameAr,
    priceCoins: Math.max(0, Math.min(1000000000, Math.round(Number(item.priceCoins) || 0))),
    durationDays: Math.max(1, Math.min(3650, Math.round(Number(item.durationDays) || 30))),
    icon: sanitizeShortString(item.icon, 24) || "✨",
    accentColor: sanitizeShortString(item.accentColor, 32) || "#f59e0b",
    descriptionAr: sanitizeShortString(item.descriptionAr, 240) || "عنصر حصري من المتجر",
    updatedAt:
      typeof item.updatedAt === "string" && item.updatedAt
        ? item.updatedAt
        : new Date().toISOString(),
  };
  if (typeof item.previewGradient === "string" && item.previewGradient.trim()) {
    out.previewGradient = sanitizeShortString(item.previewGradient, 120);
  }
  const previewUrl = sanitizeCatalogMediaUrl(item.previewUrl);
  const videoUrl = sanitizeCatalogMediaUrl(item.videoUrl);
  if (previewUrl) out.previewUrl = previewUrl;
  if (videoUrl) out.videoUrl = videoUrl;
  if (
    typeof item.effectDurationSec === "number" &&
    Number.isFinite(item.effectDurationSec) &&
    item.effectDurationSec >= 1 &&
    item.effectDurationSec <= 120
  ) {
    out.effectDurationSec = Math.round(item.effectDurationSec * 10) / 10;
  }
  return out;
}

function sanitizeCatalogBackground(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const bg = raw as Record<string, unknown>;
  const id = sanitizeShortString(bg.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
  const imageUrl = sanitizeCatalogMediaUrl(bg.imageUrl);
  if (!id || !imageUrl) return null;
  return {
    id,
    nameAr: sanitizeShortString(bg.nameAr, 100) || "خلفية غرفة مخصصة",
    imageUrl,
    createdAt: sanitizeShortString(bg.createdAt, 32) || new Date().toISOString().slice(0, 10),
    updatedAt:
      typeof bg.updatedAt === "string" && bg.updatedAt ? bg.updatedAt : new Date().toISOString(),
  };
}

function sanitizeCatalogEmote(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const em = raw as Record<string, unknown>;
  const id = sanitizeShortString(em.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
  const url = sanitizeCatalogMediaUrl(em.url ?? em.imageUrl);
  if (!id || !url) return null;
  return {
    id,
    nameAr: sanitizeShortString(em.nameAr ?? em.name, 80) || "إيموشن متحرك",
    url,
    category: sanitizeShortString(em.category, 32) || "متحرك",
    createdAt: sanitizeShortString(em.createdAt, 32) || new Date().toISOString().slice(0, 10),
    updatedAt:
      typeof em.updatedAt === "string" && em.updatedAt ? em.updatedAt : new Date().toISOString(),
  };
}

function parseCatalogFileContent(rawContent: string): Partial<ServerCatalogState> | null {
  try {
    const parsed = JSON.parse(rawContent) as Partial<ServerCatalogState>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function loadServerCatalog(): ServerCatalogState {
  const candidates = [
    CATALOG_FILE,
    path.join(TMP_RUNTIME_DATA_DIR, "catalog.json"),
    BUNDLED_CATALOG_FILE,
  ];

  let primaryParsed: Partial<ServerCatalogState> | null = null;
  let snapshotParsed: Partial<ServerCatalogState> | null = null;

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const parsed = parseCatalogFileContent(fs.readFileSync(filePath, "utf8"));
    if (!parsed) continue;
    if (filePath === BUNDLED_CATALOG_FILE) {
      snapshotParsed = parsed;
    } else if (!primaryParsed) {
      primaryParsed = parsed;
    }
  }

  const base = primaryParsed || snapshotParsed || {};
  const deletedGiftIds = Array.isArray(base.deletedGiftIds)
    ? base.deletedGiftIds.map((id) => String(id)).slice(0, 500)
    : [];
  const deletedStoreIds = Array.isArray(base.deletedStoreIds)
    ? base.deletedStoreIds.map((id) => String(id)).slice(0, 500)
    : [];
  const deletedBackgroundIds = Array.isArray(base.deletedBackgroundIds)
    ? base.deletedBackgroundIds.map((id) => String(id)).slice(0, 500)
    : [];
  const deletedEmoteIds = Array.isArray(base.deletedEmoteIds)
    ? base.deletedEmoteIds.map((id) => String(id)).slice(0, 500)
    : [];

  const deletedGiftSet = new Set(deletedGiftIds);
  const deletedStoreSet = new Set(deletedStoreIds);
  const deletedBgSet = new Set(deletedBackgroundIds);
  const deletedEmoteSet = new Set(deletedEmoteIds);

  const mergeLists = (
    firstRaw: unknown[] | undefined,
    secondRaw: unknown[] | undefined,
    sanitizer: (x: unknown) => Record<string, unknown> | null,
    deletedSet: Set<string>
  ): Record<string, unknown>[] => {
    const out: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    for (const list of [firstRaw || [], secondRaw || []]) {
      for (const item of list) {
        const clean = sanitizer(item);
        if (!clean) continue;
        const id = String(clean.id);
        if (deletedSet.has(id) || seen.has(id)) continue;
        seen.add(id);
        out.push(clean);
      }
    }
    return out;
  };

  const gifts = mergeLists(
    Array.isArray(primaryParsed?.gifts) ? primaryParsed.gifts : [],
    Array.isArray(snapshotParsed?.gifts) ? snapshotParsed.gifts : [],
    sanitizeCatalogGift,
    deletedGiftSet
  );
  const storeItems = mergeLists(
    Array.isArray(primaryParsed?.storeItems) ? primaryParsed.storeItems : [],
    Array.isArray(snapshotParsed?.storeItems) ? snapshotParsed.storeItems : [],
    sanitizeCatalogStoreItem,
    deletedStoreSet
  );
  const roomBackgrounds = mergeLists(
    Array.isArray(primaryParsed?.roomBackgrounds) ? primaryParsed.roomBackgrounds : [],
    Array.isArray(snapshotParsed?.roomBackgrounds) ? snapshotParsed.roomBackgrounds : [],
    sanitizeCatalogBackground,
    deletedBgSet
  );
  const roomEmotes = mergeLists(
    Array.isArray(primaryParsed?.roomEmotes) ? primaryParsed.roomEmotes : [],
    Array.isArray(snapshotParsed?.roomEmotes) ? snapshotParsed.roomEmotes : [],
    sanitizeCatalogEmote,
    deletedEmoteSet
  );

  return {
    version: typeof base.version === "number" ? base.version : 1,
    updatedAt: typeof base.updatedAt === "string" ? base.updatedAt : new Date().toISOString(),
    gifts,
    storeItems,
    roomBackgrounds,
    roomEmotes,
    deletedGiftIds,
    deletedStoreIds,
    deletedBackgroundIds,
    deletedEmoteIds,
  };
}

function loadServerDashboardState(): ServerDashboardState {
  const candidates = [
    DASHBOARD_STATE_FILE,
    path.join(TMP_RUNTIME_DATA_DIR, "dashboard-state.json"),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<ServerDashboardState>;
        if (parsed && typeof parsed === "object") {
          return {
            version: typeof parsed.version === "number" ? parsed.version : 1,
            updatedAt:
              typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
            luckyConfig:
              parsed.luckyConfig && typeof parsed.luckyConfig === "object"
                ? parsed.luckyConfig
                : null,
            agoraConfig:
              parsed.agoraConfig && typeof parsed.agoraConfig === "object"
                ? parsed.agoraConfig
                : null,
            userOverrides:
              parsed.userOverrides && typeof parsed.userOverrides === "object"
                ? parsed.userOverrides
                : {},
            userInventories:
              parsed.userInventories && typeof parsed.userInventories === "object"
                ? parsed.userInventories
                : {},
            socialPosts: Array.isArray(parsed.socialPosts)
              ? parsed.socialPosts.slice(0, 100)
              : [],
            deletedUserIds: Array.isArray(parsed.deletedUserIds)
              ? parsed.deletedUserIds.map(String).slice(-500)
              : [],
            adminUserIds: Array.isArray(parsed.adminUserIds)
              ? Array.from(
                  new Set(
                    parsed.adminUserIds
                      .filter((id): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id))
                  )
                ).slice(0, 100)
              : [],
            bettingGames: Array.isArray(parsed.bettingGames)
              ? parsed.bettingGames.slice(-30)
              : [],
            rocketLevels: Array.isArray(parsed.rocketLevels)
              ? parsed.rocketLevels.slice(0, 10)
              : [],
            vipTiers: Array.isArray(parsed.vipTiers)
              ? parsed.vipTiers.slice(0, 20)
              : [],
            heroBanners: Array.isArray(parsed.heroBanners)
              ? parsed.heroBanners.slice(0, 30)
              : [],
            cpConfig:
              parsed.cpConfig && typeof parsed.cpConfig === "object"
                ? {
                    designatedGiftId:
                      typeof parsed.cpConfig.designatedGiftId === "string"
                        ? parsed.cpConfig.designatedGiftId
                        : "gift_cp_exclusive_svga",
                    updatedAt:
                      typeof parsed.cpConfig.updatedAt === "string"
                        ? parsed.cpConfig.updatedAt
                        : undefined,
                  }
                : null,
            cpBonds: Array.isArray(parsed.cpBonds) ? parsed.cpBonds.slice(0, 100) : [],
            closedRoomIds: Array.isArray(parsed.closedRoomIds)
              ? parsed.closedRoomIds.map(String).slice(-300)
              : [],
            customRooms: Array.isArray(parsed.customRooms) ? parsed.customRooms.slice(-200) : [],
            roomModOverrides:
              parsed.roomModOverrides && typeof parsed.roomModOverrides === "object"
                ? parsed.roomModOverrides
                : {},
            roomLockOverrides:
              parsed.roomLockOverrides && typeof parsed.roomLockOverrides === "object"
                ? parsed.roomLockOverrides
                : {},
            agents: Array.isArray(parsed.agents) ? parsed.agents.slice(-200) : [],
            agencyStatusOverrides:
              parsed.agencyStatusOverrides && typeof parsed.agencyStatusOverrides === "object"
                ? parsed.agencyStatusOverrides
                : {},
            adminTransactions: Array.isArray(parsed.adminTransactions)
              ? parsed.adminTransactions.slice(0, 100)
              : [],
            recentCommands: Array.isArray(parsed.recentCommands)
              ? parsed.recentCommands.slice(0, 100)
              : [],
            lastFullResetAt:
              typeof parsed.lastFullResetAt === "number" ? parsed.lastFullResetAt : 0,
            lastCharismaResetAt:
              typeof parsed.lastCharismaResetAt === "number" ? parsed.lastCharismaResetAt : 0,
            lastMessagesResetAt:
              typeof parsed.lastMessagesResetAt === "number" ? parsed.lastMessagesResetAt : 0,
            lastBalancesResetAt:
              typeof parsed.lastBalancesResetAt === "number" ? parsed.lastBalancesResetAt : 0,
          };
        }
      }
    } catch (err) {
      console.warn("Could not read server dashboard state file:", err);
    }
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    luckyConfig: null,
    agoraConfig: null,
    userOverrides: {},
    userInventories: {},
    socialPosts: [],
    deletedUserIds: [],
    adminUserIds: [],
    bettingGames: [],
    rocketLevels: [],
    vipTiers: [],
    heroBanners: [],
    cpConfig: null,
    cpBonds: [],
    closedRoomIds: [],
    customRooms: [],
    roomModOverrides: {},
    roomLockOverrides: {},
    agents: [],
    agencyStatusOverrides: {},
    adminTransactions: [],
    recentCommands: [],
    lastFullResetAt: 0,
    lastCharismaResetAt: 0,
    lastMessagesResetAt: 0,
    lastBalancesResetAt: 0,
  };
}

let serverCatalog: ServerCatalogState = loadServerCatalog();
let serverDashboardState: ServerDashboardState = loadServerDashboardState();
const catalogSseClients = new Set<express.Response>();
let broadcastWsEventToAll: ((payload: unknown) => void) | null = null;

function broadcastSseEvent(eventName: string, payload: unknown): void {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  catalogSseClients.forEach((clientRes) => {
    try {
      clientRes.write(frame);
    } catch {
      catalogSseClients.delete(clientRes);
    }
  });
}

function persistAndBroadcastCatalog(): void {
  serverCatalog = {
    ...serverCatalog,
    version: serverCatalog.version + 1,
    updatedAt: new Date().toISOString(),
  };
  try {
    writeJsonAtomic(CATALOG_FILE, serverCatalog, 0o644);
  } catch (err) {
    console.warn("Could not persist server catalog:", err);
  }
  broadcastSseEvent("catalog:update", serverCatalog);
  broadcastWsEventToAll?.({
    type: "server:catalog_update",
    catalog: serverCatalog,
  });
  scheduleSupabaseCatalogMirror();
}

function persistDashboardState(command?: ServerDashboardCommand): void {
  serverDashboardState = {
    ...serverDashboardState,
    version: serverDashboardState.version + 1,
    updatedAt: new Date().toISOString(),
    recentCommands: command
      ? [command, ...serverDashboardState.recentCommands].slice(0, 100)
      : serverDashboardState.recentCommands,
  };
  try {
    writeJsonAtomic(DASHBOARD_STATE_FILE, serverDashboardState, 0o644);
  } catch (err) {
    console.warn("Could not persist server dashboard state:", err);
  }
  if (command) {
    broadcastSseEvent("dashboard:command", command);
  }
  broadcastSseEvent("server:state", serverDashboardState);
  broadcastWsEventToAll?.({
    type: "server:dashboard_command",
    command: command || null,
    state: serverDashboardState,
  });
  scheduleSupabaseDashboardMirror();
}

function verifyAdminSessionToken(
  token: string
): { ok: true; email: string; displayName: string; exp: number } | { ok: false } {
  if (!token || !token.startsWith("adm1.")) return { ok: false };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false };
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return { ok: false };

  const expectedSig = crypto
    .createHmac("sha256", ADMIN_SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  if (!constantTimeStringEqual(sig, expectedSig)) return { ok: false };

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      email?: unknown;
      displayName?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.email !== "string" ||
      typeof parsed.displayName !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return { ok: false };
    }
    return {
      ok: true,
      email: parsed.email,
      displayName: parsed.displayName,
      exp: parsed.exp,
    };
  } catch {
    return { ok: false };
  }
}

function isValidHex32(val: string): boolean {
  return /^[a-f0-9]{32}$/i.test(val.trim());
}

// Server-only in-memory state for optional Agora Cloud mode (never written to disk or exposed in GETs)
let runtimeAgoraAppId = isValidHex32(process.env.VITE_AGORA_APP_ID || "")
  ? (process.env.VITE_AGORA_APP_ID || "").trim()
  : DEFAULT_AGORA_APP_ID;
let runtimeAgoraCertificate = isValidHex32(process.env.AGORA_APP_CERTIFICATE || "")
  ? (process.env.AGORA_APP_CERTIFICATE || "").trim()
  : "";

const SUPABASE_PROJECT_ID =
  (process.env.SUPABASE_PROJECT_ID || process.env.VITE_SUPABASE_PROJECT_ID || "rujxqwdeedpktdtqkapn").trim();
const SUPABASE_URL =
  (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || `https://${SUPABASE_PROJECT_ID}.supabase.co`).trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const hasSupabaseServiceRole = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const SUPABASE_SERVER_KEY =
  (SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
const SUPABASE_MEDIA_BUCKET = "app-media";
const supabaseServerClient =
  SUPABASE_URL && SUPABASE_SERVER_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVER_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

async function uploadBufferToSupabaseStorage(
  buffer: Buffer,
  contentType: string,
  objectPath: string
): Promise<string | null> {
  if (!supabaseServerClient || !hasSupabaseServiceRole || buffer.length === 0) return null;
  try {
    const safePath = objectPath.replace(/[^a-zA-Z0-9._/-]/g, "_").replace(/\.{2,}/g, ".");
    const { error } = await supabaseServerClient.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(safePath, buffer, {
        contentType,
        cacheControl: "31536000",
        upsert: true,
      });
    if (error) return null;
    const { data } = supabaseServerClient.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(safePath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

let catalogMirrorTimer: NodeJS.Timeout | null = null;
function scheduleSupabaseCatalogMirror(): void {
  if (!supabaseServerClient || !hasSupabaseServiceRole) return;
  if (catalogMirrorTimer) clearTimeout(catalogMirrorTimer);
  catalogMirrorTimer = setTimeout(() => {
    catalogMirrorTimer = null;
    void (async () => {
      try {
        const nowIso = new Date().toISOString();
        const upsertItems = async (table: string, list: Array<Record<string, unknown>>) => {
          const rows = list
            .filter((item) => item && typeof item.id === "string" && item.id.trim().length > 0)
            .map((item) => ({
              id: String(item.id).trim().slice(0, 128),
              data: item,
              updated_at: nowIso,
            }));
          if (rows.length > 0) {
            await supabaseServerClient.from(table).upsert(rows, { onConflict: "id" });
          }
        };
        await Promise.all([
          upsertItems("gifts", serverCatalog.gifts),
          upsertItems("store_items", serverCatalog.storeItems),
          upsertItems("room_backgrounds", serverCatalog.roomBackgrounds),
          upsertItems("room_emotes", serverCatalog.roomEmotes),
          supabaseServerClient.from("server_state").upsert(
            { id: "catalog_meta", data: serverCatalog, updated_at: nowIso },
            { onConflict: "id" }
          ),
        ]);
      } catch (err) {
        console.warn("[Supabase] Catalog mirror skipped:", err);
      }
    })();
  }, 500);
}

let dashboardMirrorTimer: NodeJS.Timeout | null = null;
function scheduleSupabaseDashboardMirror(): void {
  if (!supabaseServerClient || !hasSupabaseServiceRole) return;
  if (dashboardMirrorTimer) clearTimeout(dashboardMirrorTimer);
  dashboardMirrorTimer = setTimeout(() => {
    dashboardMirrorTimer = null;
    void (async () => {
      try {
        const nowIso = new Date().toISOString();
        const tasks: PromiseLike<unknown>[] = [
          supabaseServerClient.from("server_state").upsert(
            { id: "dashboard_state", data: serverDashboardState, updated_at: nowIso },
            { onConflict: "id" }
          ),
        ];
        if (serverDashboardState.cpConfig) {
          tasks.push(
            supabaseServerClient.from("app_settings").upsert(
              { id: "cpConfig", data: serverDashboardState.cpConfig, updated_at: nowIso },
              { onConflict: "id" }
            )
          );
        }
        if (Array.isArray(serverDashboardState.cpBonds) && serverDashboardState.cpBonds.length > 0) {
          const bondRows = serverDashboardState.cpBonds
            .filter((b) => b && typeof b.id === "string" && b.id.trim().length > 0)
            .slice(0, 100)
            .map((b) => ({
              id: String(b.id).slice(0, 128),
              points: Math.max(0, Math.round(Number(b.points) || 0)),
              data: b,
              updated_at: nowIso,
            }));
          if (bondRows.length > 0) {
            tasks.push(supabaseServerClient.from("cp_bonds").upsert(bondRows, { onConflict: "id" }));
          }
        }
        if (Array.isArray(serverDashboardState.socialPosts) && serverDashboardState.socialPosts.length > 0) {
          const postRows = serverDashboardState.socialPosts
            .filter((p) => p && typeof p.id === "string" && p.id.trim().length > 0)
            .slice(0, 80)
            .map((p) => ({
              id: String(p.id).slice(0, 128),
              author_id: String(p.authorId || "").slice(0, 128),
              created_at_ms: Date.parse(String(p.createdAt || "")) || Date.now(),
              data: p,
              updated_at: nowIso,
            }));
          if (postRows.length > 0) {
            tasks.push(supabaseServerClient.from("social_posts").upsert(postRows, { onConflict: "id" }));
          }
        }
        await Promise.all(tasks);
      } catch (err) {
        console.warn("[Supabase] Dashboard state mirror skipped:", err);
      }
    })();
  }, 800);
}

async function hydrateFromSupabaseOnBoot(): Promise<void> {
  if (!supabaseServerClient || !hasSupabaseServiceRole) return;
  try {
    const [catalogRes, dashRes] = await Promise.all([
      supabaseServerClient.from("server_state").select("data").eq("id", "catalog_meta").maybeSingle(),
      supabaseServerClient.from("server_state").select("data").eq("id", "dashboard_state").maybeSingle(),
    ]);
    if (catalogRes.data?.data && typeof catalogRes.data.data === "object") {
      const remoteCatalog = catalogRes.data.data as Partial<ServerCatalogState>;
      if ((Number(remoteCatalog.version) || 0) >= serverCatalog.version) {
        serverCatalog = {
          ...serverCatalog,
          ...remoteCatalog,
          gifts: Array.isArray(remoteCatalog.gifts) ? remoteCatalog.gifts : serverCatalog.gifts,
          storeItems: Array.isArray(remoteCatalog.storeItems) ? remoteCatalog.storeItems : serverCatalog.storeItems,
          roomBackgrounds: Array.isArray(remoteCatalog.roomBackgrounds) ? remoteCatalog.roomBackgrounds : serverCatalog.roomBackgrounds,
          roomEmotes: Array.isArray(remoteCatalog.roomEmotes) ? remoteCatalog.roomEmotes : serverCatalog.roomEmotes,
        };
      }
    }
    if (dashRes.data?.data && typeof dashRes.data.data === "object") {
      const remoteDash = dashRes.data.data as Partial<ServerDashboardState>;
      if ((Number(remoteDash.version) || 0) >= serverDashboardState.version) {
        serverDashboardState = {
          ...serverDashboardState,
          ...remoteDash,
          socialPosts: Array.isArray(remoteDash.socialPosts) ? remoteDash.socialPosts : serverDashboardState.socialPosts,
          cpBonds: Array.isArray(remoteDash.cpBonds) ? remoteDash.cpBonds : serverDashboardState.cpBonds,
        };
      }
    }
  } catch (err) {
    console.warn("[Supabase] Startup hydration skipped:", err);
  }
}

const SERVER_ADMIN_EMAIL_ALLOWLIST = new Set(
  [
    DEFAULT_OWNER_ADMIN_EMAIL,
    "aegy238@gmail.com",
    "hhsiggidfhkgogfc@gmail.com",
    "dbehswvxdsbsn@gmail.com",
    (process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
    (process.env.VITE_ADMIN_EMAIL || "").trim().toLowerCase(),
  ].filter(Boolean)
);
const supabaseTokenCache = new Map<string, { email: string; uid: string; expMs: number }>();

function isSupabasePrincipalAuthorized(cleanEmail: string, cleanUid: string): boolean {
  if (cleanUid && serverDashboardState.deletedUserIds.includes(cleanUid)) {
    return false;
  }
  const activeClaimedEmail = (claimedAdminCredential?.email || "").trim().toLowerCase();
  const envEmail = (getEnvAdminConfig()?.email || "").trim().toLowerCase();
  const allowedByEmail =
    Boolean(cleanEmail) &&
    (SERVER_ADMIN_EMAIL_ALLOWLIST.has(cleanEmail) ||
      (Boolean(activeClaimedEmail) && cleanEmail === activeClaimedEmail) ||
      (Boolean(envEmail) && cleanEmail === envEmail));
  const allowedByPromotedUid =
    Boolean(cleanUid) && serverDashboardState.adminUserIds.includes(cleanUid);
  return allowedByEmail || allowedByPromotedUid;
}

async function verifySupabaseAdminAccessToken(
  accessToken: string
): Promise<{ ok: boolean; email?: string; uid?: string }> {
  if (!supabaseServerClient || !accessToken || accessToken.length < 40 || accessToken.length > 8192) {
    return { ok: false };
  }
  const now = Date.now();
  const cached = supabaseTokenCache.get(accessToken);
  if (cached && cached.expMs > now) {
    if (!isSupabasePrincipalAuthorized(cached.email, cached.uid)) {
      supabaseTokenCache.delete(accessToken);
      return { ok: false };
    }
    return { ok: true, email: cached.email || cached.uid, uid: cached.uid };
  }
  try {
    const { data, error } = await supabaseServerClient.auth.getUser(accessToken);
    if (error || !data?.user) return { ok: false };
    const cleanEmail = (data.user.email || "").trim().toLowerCase();
    const cleanUid = (data.user.id || "").trim();
    if (!cleanEmail && !cleanUid) return { ok: false };

    if (!isSupabasePrincipalAuthorized(cleanEmail, cleanUid)) {
      return { ok: false };
    }

    if (supabaseTokenCache.size > 100) {
      supabaseTokenCache.clear();
    }
    supabaseTokenCache.set(accessToken, {
      email: cleanEmail,
      uid: cleanUid,
      expMs: now + 5 * 60 * 1000,
    });
    return { ok: true, email: cleanEmail || cleanUid, uid: cleanUid };
  } catch {
    return { ok: false };
  }
}

async function verifyAdminAuthToken(
  authHeader: string | undefined,
  req?: express.Request
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const bearerToken = (authHeader || "").replace(/^Bearer\s+/i, "").trim();

  if (bearerToken) {
    if (bearerToken.startsWith("adm1.")) {
      const sessionCheck = verifyAdminSessionToken(bearerToken);
      if (sessionCheck.ok) {
        return { ok: true, email: sessionCheck.email };
      }
      return { ok: false, error: "جلسة المدير منتهية أو غير صالحة." };
    }

    // Also accept Supabase Auth access tokens for verified admin emails (rujxqwdeedpktdtqkapn)
    const sbCheck = await verifySupabaseAdminAccessToken(bearerToken);
    if (sbCheck.ok) {
      return { ok: true, email: sbCheck.email };
    }
  }

  // Fallback to HttpOnly server session cookie with CSRF guard on mutating requests
  if (req) {
    const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE_NAME);
    if (cookieToken && cookieToken.startsWith("adm1.")) {
      const isMutation = !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
      if (isMutation && !isSameOriginMutationRequest(req)) {
        return { ok: false, error: "طلب غير مصرح به (تحقق من المصدر)." };
      }
      const sessionCheck = verifyAdminSessionToken(cookieToken);
      if (sessionCheck.ok) {
        return { ok: true, email: sessionCheck.email };
      }
    }
  }

  return { ok: false, error: "مطلوب مصادقة حساب المدير." };
}

// =============================================================================
// SELF-HOSTED REAL-TIME VOICE SERVER (WebSocket Signaling + Room State)
// =============================================================================
interface VoicePeerSession {
  peerId: string;
  userId: string;
  displayName: string;
  roomId: string;
  onSeat: boolean;
  muted: boolean;
  ws: WebSocket;
  isAlive: boolean;
  joinedAt: number;
}

interface PublicVoicePeer {
  peerId: string;
  userId: string;
  displayName: string;
  onSeat: boolean;
  muted: boolean;
}

function getIceServers() {
  const envServers = process.env.VOICE_ICE_SERVERS?.trim();
  if (envServers) {
    try {
      const parsed = JSON.parse(envServers);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // Fallback to default STUN servers
    }
  }
  return [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ];
}

function sanitizeRoomKey(raw: unknown): string {
  const clean = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 64);
  return clean;
}

function sanitizeShortString(raw: unknown, maxLen: number): string {
  return String(raw || "").trim().slice(0, maxLen);
}

function sanitizeOptionalMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("data:video/") ||
    trimmed.startsWith("data:audio/") ||
    trimmed.startsWith("data:application/octet-stream") ||
    trimmed.startsWith("data:application/x-svga") ||
    trimmed.startsWith("data:application/svga") ||
    trimmed.startsWith("data:application/zip")
  ) {
    return trimmed.length <= 200000 ? trimmed : undefined;
  }
  const bounded = trimmed.slice(0, 2048);
  if (
    bounded.startsWith("https://") ||
    bounded.startsWith("http://") ||
    bounded.startsWith("/")
  ) {
    return bounded;
  }
  return undefined;
}

function sanitizeRoomLiveEvent(
  rawEvent: unknown,
  session: VoicePeerSession
): Record<string, unknown> | null {
  if (!rawEvent || typeof rawEvent !== "object" || Array.isArray(rawEvent)) return null;
  const ev = rawEvent as Record<string, unknown>;
  const kind = sanitizeShortString(ev.kind, 32);
  const allowedKinds = new Set([
    "gift_throw",
    "lucky_bag",
    "rocket_explosion",
    "seat_emoji",
    "chat_message",
  ]);
  if (!allowedKinds.has(kind)) return null;

  const id =
    sanitizeShortString(ev.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_") ||
    `evt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const createdAt =
    typeof ev.createdAt === "number" && Number.isFinite(ev.createdAt)
      ? ev.createdAt
      : Date.now();

  const base: Record<string, unknown> = {
    id,
    kind,
    roomId: session.roomId,
    senderId: sanitizeShortString(ev.senderId, 64) || session.userId,
    senderName: sanitizeShortString(ev.senderName, 80) || session.displayName,
    senderAvatar: sanitizeOptionalMediaUrl(ev.senderAvatar) || "",
    senderVipLevel: Math.max(0, Math.min(30, Math.round(Number(ev.senderVipLevel) || 0))),
    senderLevel: Math.max(0, Math.min(500, Math.round(Number(ev.senderLevel) || 1))),
    createdAt,
  };

  if (kind === "gift_throw") {
    const rawTargets = Array.isArray(ev.targetSeats) ? ev.targetSeats : [];
    const targetSeats = rawTargets
      .map((n) => Math.round(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 0 && n < 24)
      .slice(0, 24);
    const rawGift =
      ev.gift && typeof ev.gift === "object" && !Array.isArray(ev.gift)
        ? (ev.gift as Record<string, unknown>)
        : {};
    return {
      ...base,
      targetSeats,
      targetNames: sanitizeShortString(ev.targetNames, 120),
      count: Math.max(1, Math.min(99999, Math.round(Number(ev.count) || 1))),
      comboHits: Math.max(1, Math.min(99999, Math.round(Number(ev.comboHits) || 1))),
      isLucky: Boolean(ev.isLucky),
      luckyMultiplier:
        typeof ev.luckyMultiplier === "number" && Number.isFinite(ev.luckyMultiplier)
          ? Math.max(0, Math.min(10000, Math.round(ev.luckyMultiplier)))
          : undefined,
      luckyWinCoins:
        typeof ev.luckyWinCoins === "number" && Number.isFinite(ev.luckyWinCoins)
          ? Math.max(0, Math.round(ev.luckyWinCoins))
          : undefined,
      gift: {
        id: sanitizeShortString(rawGift.id, 96) || "gift",
        name: sanitizeShortString(rawGift.name, 80) || "Gift",
        nameAr: sanitizeShortString(rawGift.nameAr, 80) || "هدية",
        category: sanitizeShortString(rawGift.category, 32) || "classic",
        coinPrice: Math.max(0, Math.round(Number(rawGift.coinPrice) || 0)),
        diamondReward: Math.max(0, Math.round(Number(rawGift.diamondReward) || 0)),
        icon: sanitizeShortString(rawGift.icon, 24) || "🎁",
        imageUrl: sanitizeOptionalMediaUrl(rawGift.imageUrl),
        videoUrl: sanitizeOptionalMediaUrl(rawGift.videoUrl),
        soundUrl: sanitizeOptionalMediaUrl(rawGift.soundUrl),
        effectDurationSec:
          typeof rawGift.effectDurationSec === "number" && Number.isFinite(rawGift.effectDurationSec)
            ? Math.max(1, Math.min(120, rawGift.effectDurationSec))
            : undefined,
        accentColor: sanitizeShortString(rawGift.accentColor, 32) || "#f59e0b",
        animationType: sanitizeShortString(rawGift.animationType, 32) || "particle",
        soundEffect: sanitizeShortString(rawGift.soundEffect, 32) || "chime",
        isLucky: Boolean(rawGift.isLucky),
      },
    };
  }

  if (kind === "lucky_bag") {
    const rawRewards = Array.isArray(ev.rewardGifts) ? ev.rewardGifts.slice(0, 10) : [];
    const rewardGifts = rawRewards
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const rec = item as Record<string, unknown>;
        return {
          giftId: sanitizeShortString(rec.giftId, 96),
          nameAr: sanitizeShortString(rec.nameAr, 80),
          icon: sanitizeShortString(rec.icon, 24) || "🎁",
          count: Math.max(1, Math.min(9999, Math.round(Number(rec.count) || 1))),
        };
      });
    return {
      ...base,
      tierName: sanitizeShortString(ev.tierName, 80) || "كيس الحظ",
      totalCoinsPool: Math.max(0, Math.round(Number(ev.totalCoinsPool) || 0)),
      rewardGifts,
    };
  }

  if (kind === "rocket_explosion") {
    return {
      ...base,
      rocketLevel: Math.max(1, Math.min(5, Math.round(Number(ev.rocketLevel) || 1))),
      rocketNameAr: sanitizeShortString(ev.rocketNameAr, 80) || "صاروخ الغرفة",
      rocketIcon: sanitizeShortString(ev.rocketIcon, 24) || "🚀",
      rewardCoins: Math.max(0, Math.round(Number(ev.rewardCoins) || 0)),
    };
  }

  if (kind === "seat_emoji") {
    return {
      ...base,
      seatIndex: Math.max(0, Math.min(23, Math.round(Number(ev.seatIndex) || 0))),
      emoji: sanitizeShortString(ev.emoji, 16) || "✨",
    };
  }

  if (kind === "chat_message") {
    const text = sanitizeShortString(ev.text, 500);
    if (!text) return null;
    return {
      ...base,
      text,
      isSystem: Boolean(ev.isSystem),
      timestamp: sanitizeShortString(ev.timestamp, 32),
    };
  }

  return null;
}

function toPublicPeer(peer: VoicePeerSession): PublicVoicePeer {
  return {
    peerId: peer.peerId,
    userId: peer.userId,
    displayName: peer.displayName,
    onSeat: peer.onSeat,
    muted: peer.muted,
  };
}

function safeWsSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore closed socket send errors
  }
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const catalogJsonParser = express.json({ limit: "25mb" });
  const avatarJsonParser = express.json({ limit: "1mb" });
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/admin/catalog") || req.path === "/api/admin/commands") {
      catalogJsonParser(req, res, next);
      return;
    }
    if (req.path === "/api/user/avatar" || req.path === "/api/moments/image" || req.path === "/api/user/sync" || req.path === "/api/moments") {
      avatarJsonParser(req, res, next);
      return;
    }
    express.json({ limit: "256kb" })(req, res, next);
  });
  const server = http.createServer(app);
  const PORT = 3000;
  const startedAt = Date.now();

  // Authoritative voice rooms registry
  const voiceRooms = new Map<string, Map<string, VoicePeerSession>>();
  const socketToSession = new Map<WebSocket, VoicePeerSession>();

  const broadcastToRoom = (
    roomId: string,
    payload: unknown,
    excludePeerId?: string
  ) => {
    const room = voiceRooms.get(roomId);
    if (!room) return;
    room.forEach((peer) => {
      if (excludePeerId && peer.peerId === excludePeerId) return;
      safeWsSend(peer.ws, payload);
    });
  };

  broadcastWsEventToAll = (payload: unknown) => {
    socketToSession.forEach((_sess, ws) => {
      safeWsSend(ws, payload);
    });
  };

  const removePeerSession = (session: VoicePeerSession | undefined) => {
    if (!session) return;
    socketToSession.delete(session.ws);
    const room = voiceRooms.get(session.roomId);
    if (!room) return;
    const existing = room.get(session.peerId);
    if (existing !== session) return;

    room.delete(session.peerId);
    if (room.size === 0) {
      voiceRooms.delete(session.roomId);
    } else {
      broadcastToRoom(session.roomId, {
        type: "voice:peer_left",
        roomId: session.roomId,
        peerId: session.peerId,
        userId: session.userId,
      });
    }
  };

  const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });

  server.on("upgrade", (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
      if (reqUrl.pathname === "/ws/voice") {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      }
      // Leave all non-/ws/voice upgrades untouched
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (ws: WebSocket) => {
    let session: VoicePeerSession | undefined;
    let audioFramesInWindow = 0;
    let audioWindowStart = Date.now();

    ws.on("pong", () => {
      if (session) session.isAlive = true;
    });

    ws.on("message", (raw) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === "string" ? raw : raw.toString("utf8");
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || "");

      if (type === "voice:ping") {
        if (session) session.isAlive = true;
        safeWsSend(ws, { type: "voice:pong", ts: Date.now() });
        return;
      }

      if (type === "voice:join") {
        const roomId = sanitizeRoomKey(msg.roomId);
        const userId = sanitizeShortString(msg.userId, 64);
        const displayName = sanitizeShortString(msg.displayName, 64) || userId;
        const onSeat = Boolean(msg.onSeat);
        const muted = Boolean(msg.muted);

        if (!roomId || !userId) {
          safeWsSend(ws, {
            type: "voice:error",
            message: "بيانات الغرفة أو المستخدم غير صالحة.",
          });
          return;
        }

        // Remove any previous session for this socket
        if (session) {
          removePeerSession(session);
        }

        let room = voiceRooms.get(roomId);
        if (!room) {
          room = new Map<string, VoicePeerSession>();
          voiceRooms.set(roomId, room);
        }

        // Replace stale connection from same userId in the same room to prevent ghost duplicates
        const stalePeers: VoicePeerSession[] = [];
        room.forEach((p) => {
          if (p.userId === userId) stalePeers.push(p);
        });
        stalePeers.forEach((p) => {
          removePeerSession(p);
          try {
            p.ws.close(1000, "replaced_by_new_session");
          } catch {
            // ignore
          }
        });

        // Re-ensure room exists if stale cleanup emptied it
        room = voiceRooms.get(roomId);
        if (!room) {
          room = new Map<string, VoicePeerSession>();
          voiceRooms.set(roomId, room);
        }

        const peerId = `${userId}__${crypto.randomBytes(4).toString("hex")}`;
        session = {
          peerId,
          userId,
          displayName,
          roomId,
          onSeat,
          muted,
          ws,
          isAlive: true,
          joinedAt: Date.now(),
        };

        room.set(peerId, session);
        socketToSession.set(ws, session);

        const existingPeers: PublicVoicePeer[] = [];
        room.forEach((p) => {
          if (p.peerId !== peerId) existingPeers.push(toPublicPeer(p));
        });

        safeWsSend(ws, {
          type: "voice:room_state",
          roomId,
          selfPeerId: peerId,
          peers: existingPeers,
          iceServers: getIceServers(),
        });

        broadcastToRoom(
          roomId,
          {
            type: "voice:peer_joined",
            roomId,
            peer: toPublicPeer(session),
          },
          peerId
        );
        return;
      }

      if (!session) return;

      if (type === "voice:leave") {
        removePeerSession(session);
        session = undefined;
        return;
      }

      if (type === "voice:mic_state") {
        session.onSeat = Boolean(msg.onSeat);
        session.muted = Boolean(msg.muted);
        broadcastToRoom(
          session.roomId,
          {
            type: "voice:peer_updated",
            roomId: session.roomId,
            peer: toPublicPeer(session),
          },
          session.peerId
        );
        return;
      }

      if (type === "voice:speaking") {
        const level = Math.max(0, Math.min(100, Math.round(Number(msg.level) || 0)));
        broadcastToRoom(
          session.roomId,
          {
            type: "voice:speaking",
            roomId: session.roomId,
            userId: session.userId,
            peerId: session.peerId,
            level,
          },
          session.peerId
        );
        return;
      }

      // Server-Relayed Live Voice Frame (Automatic NAT/Firewall Fallback when WebRTC ICE cannot traverse)
      if (type === "voice:audio_frame") {
        if (!session.onSeat || session.muted) return;
        const now = Date.now();
        if (now - audioWindowStart >= 1000) {
          audioWindowStart = now;
          audioFramesInWindow = 0;
        }
        audioFramesInWindow += 1;
        if (audioFramesInWindow > 35) return; // Rate limit guard

        const pcmB64 = typeof msg.data === "string" ? msg.data : "";
        if (!pcmB64 || pcmB64.length > 24000) return;
        const sampleRate = Math.max(8000, Math.min(48000, Math.round(Number(msg.sampleRate) || 16000)));
        const seq = Math.max(0, Math.round(Number(msg.seq) || 0));
        const level = Math.max(0, Math.min(100, Math.round(Number(msg.level) || 0)));
        const targetPeerIds = Array.isArray(msg.targetPeerIds)
          ? (msg.targetPeerIds as unknown[])
              .map((id) => sanitizeShortString(id, 96))
              .filter(Boolean)
              .slice(0, 64)
          : null;

        const room = voiceRooms.get(session.roomId);
        if (!room) return;

        const relayPayload = {
          type: "voice:audio_frame",
          roomId: session.roomId,
          fromPeerId: session.peerId,
          fromUserId: session.userId,
          sampleRate,
          seq,
          level,
          data: pcmB64,
        };

        if (targetPeerIds && targetPeerIds.length > 0) {
          targetPeerIds.forEach((targetId) => {
            if (targetId === session!.peerId) return;
            const target = room.get(targetId);
            if (target) safeWsSend(target.ws, relayPayload);
          });
        } else {
          broadcastToRoom(session.roomId, relayPayload, session.peerId);
        }
        return;
      }

      // Request server-relay voice mode from a specific peer (e.g. if P2P ICE failed)
      if (type === "voice:relay_request") {
        const targetPeerId = sanitizeShortString(msg.targetPeerId, 96);
        const enabled = Boolean(msg.enabled);
        const room = voiceRooms.get(session.roomId);
        if (!room) return;
        if (targetPeerId) {
          const target = room.get(targetPeerId);
          if (target) {
            safeWsSend(target.ws, {
              type: "voice:relay_request",
              roomId: session.roomId,
              fromPeerId: session.peerId,
              enabled,
            });
          }
        } else {
          broadcastToRoom(
            session.roomId,
            {
              type: "voice:relay_request",
              roomId: session.roomId,
              fromPeerId: session.peerId,
              enabled,
            },
            session.peerId
          );
        }
        return;
      }

      // Real-Time Room Live Events (Gifts, Lucky Bags, Rocket, Seat Emojis, Chat)
      if (type === "room:event") {
        const cleanEvent = sanitizeRoomLiveEvent(msg.event, session);
        if (!cleanEvent) return;
        broadcastToRoom(
          session.roomId,
          {
            type: "room:event",
            roomId: session.roomId,
            event: cleanEvent,
          },
          session.peerId
        );
        return;
      }

      if (type === "voice:offer" || type === "voice:answer" || type === "voice:ice") {
        const targetPeerId = sanitizeShortString(msg.targetPeerId, 96);
        if (!targetPeerId) return;
        const room = voiceRooms.get(session.roomId);
        const targetPeer = room?.get(targetPeerId);
        if (!targetPeer) return;

        safeWsSend(targetPeer.ws, {
          type,
          roomId: session.roomId,
          fromPeerId: session.peerId,
          fromUserId: session.userId,
          sdp: msg.sdp,
          candidate: msg.candidate,
        });
      }
    });

    ws.on("close", () => {
      removePeerSession(session);
      session = undefined;
    });

    ws.on("error", () => {
      removePeerSession(session);
      session = undefined;
    });
  });

  const heartbeatInterval = setInterval(() => {
    socketToSession.forEach((sess) => {
      if (!sess.isAlive) {
        try {
          sess.ws.terminate();
        } catch {
          // ignore
        }
        removePeerSession(sess);
        return;
      }
      sess.isAlive = false;
      try {
        sess.ws.ping();
      } catch {
        removePeerSession(sess);
      }
    });
  }, 25000);

  server.on("close", () => {
    clearInterval(heartbeatInterval);
  });

  // REST API routes
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      mode: "express_ws",
      catalogVersion: serverCatalog.version,
      dashboardVersion: serverDashboardState.version,
      catalogCounts: {
        gifts: serverCatalog.gifts.length,
        storeItems: serverCatalog.storeItems.length,
        roomBackgrounds: serverCatalog.roomBackgrounds.length,
      },
      liveCatalogSubscribers: catalogSseClients.size,
      activeVoiceRooms: voiceRooms.size,
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    });
  });

  // Admin Email + Password Auth Routes (Clean single-admin claim + scrypt verification + Bearer & HttpOnly Cookie)
  app.get("/api/admin/auth/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const envCfg = getEnvAdminConfig();
    if (envCfg) {
      res.json({
        configured: true,
        source: "env",
        emailHint: "",
      });
      return;
    }
    if (claimedAdminCredential) {
      res.json({
        configured: true,
        source: "claimed",
        emailHint: "",
      });
      return;
    }
    res.json({
      configured: false,
      source: "unclaimed",
      emailHint: (
        process.env.ADMIN_EMAIL ||
        process.env.VITE_ADMIN_EMAIL ||
        DEFAULT_OWNER_ADMIN_EMAIL
      )
        .trim()
        .toLowerCase(),
    });
  });

  app.post("/api/admin/auth/claim", (req, res) => {
    const ipKey = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
      .split(",")[0]
      .trim();
    if (isAdminAuthRateLimited(`claim:${ipKey}`)) {
      res.status(429).json({ error: "محاولات كثيرة جداً، يرجى الانتظار قليلاً ثم المحاولة." });
      return;
    }

    if (getEnvAdminConfig() || claimedAdminCredential) {
      res.status(409).json({
        error: "حساب المدير مُعدّ بالفعل. يرجى تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.",
      });
      return;
    }

    const body = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
    };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const displayName =
      typeof body.displayName === "string" && body.displayName.trim()
        ? body.displayName.trim().slice(0, 60)
        : "مدير التطبيق";

    if (!isValidEmailFormat(email)) {
      recordAdminAuthFailure(`claim:${ipKey}`);
      res.status(400).json({ error: "يرجى إدخال صيغة بريد إلكتروني صحيحة لحساب المدير." });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: "كلمة المرور يجب أن تكون بين 6 و 128 حرفاً." });
      return;
    }

    const saltHex = crypto.randomBytes(16).toString("hex");
    const hashHex = hashPasswordScrypt(password, saltHex);

    claimedAdminCredential = {
      email,
      displayName,
      saltHex,
      hashHex,
      claimedAt: Date.now(),
    };
    savePersistedAdminAuth();
    clearAdminAuthFailures(`claim:${ipKey}`);

    const exp = Date.now() + ADMIN_SESSION_TTL_MS;
    const token = signAdminSessionToken({ email, displayName, exp });
    setAdminSessionCookie(req, res, token);
    res.setHeader("Cache-Control", "no-store");
    res.status(201).json({
      ok: true,
      token,
      email,
      displayName,
      expiresAt: exp,
    });
  });

  app.post("/api/admin/auth/login", (req, res) => {
    const ipKey = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
      .split(",")[0]
      .trim();
    if (isAdminAuthRateLimited(`login:${ipKey}`)) {
      res.status(429).json({ error: "محاولات دخول خاطئة كثيرة، يرجى الانتظار قليلاً ثم المحاولة." });
      return;
    }

    const body = (req.body || {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmailFormat(email) || !password || password.length > 128) {
      res.status(400).json({ error: "يرجى إدخال البريد الإلكتروني وكلمة المرور بشكل صحيح." });
      return;
    }

    const envCfg = getEnvAdminConfig();
    if (envCfg) {
      const emailOk = constantTimeStringEqual(email, envCfg.email);
      const passOk = constantTimeStringEqual(password, envCfg.password);
      if (!emailOk || !passOk) {
        if (emailOk) recordAdminAuthFailure(`login:${ipKey}`);
        res.status(emailOk ? 401 : 404).json({
          error: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        });
        return;
      }
      clearAdminAuthFailures(`login:${ipKey}`);
      const displayName = "مدير التطبيق";
      const exp = Date.now() + ADMIN_SESSION_TTL_MS;
      const token = signAdminSessionToken({ email: envCfg.email, displayName, exp });
      setAdminSessionCookie(req, res, token);
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, token, email: envCfg.email, displayName, expiresAt: exp });
      return;
    }

    // First-run seamless claim strictly for allowlisted owner email (persisted to data/admin-auth.json)
    if (!claimedAdminCredential) {
      if (!ADMIN_ALLOWLIST_EMAILS.has(email)) {
        res.status(404).json({ error: "الحساب غير مسجل كمدير." });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل." });
        return;
      }
      const saltHex = crypto.randomBytes(16).toString("hex");
      const hashHex = hashPasswordScrypt(password, saltHex);
      claimedAdminCredential = {
        email,
        displayName: "مدير التطبيق",
        saltHex,
        hashHex,
        claimedAt: Date.now(),
      };
      savePersistedAdminAuth();
      clearAdminAuthFailures(`login:${ipKey}`);
      const exp = Date.now() + ADMIN_SESSION_TTL_MS;
      const token = signAdminSessionToken({
        email: claimedAdminCredential.email,
        displayName: claimedAdminCredential.displayName,
        exp,
      });
      setAdminSessionCookie(req, res, token);
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ok: true,
        token,
        email: claimedAdminCredential.email,
        displayName: claimedAdminCredential.displayName,
        expiresAt: exp,
      });
      return;
    }

    const emailOk = constantTimeStringEqual(email, claimedAdminCredential.email);
    if (!emailOk) {
      // Non-admin email: return 404 so normal users continue cleanly
      res.status(404).json({ error: "الحساب غير مسجل كمدير." });
      return;
    }

    const derivedHash = hashPasswordScrypt(password, claimedAdminCredential.saltHex);
    const passOk = constantTimeStringEqual(derivedHash, claimedAdminCredential.hashHex);

    if (!passOk) {
      recordAdminAuthFailure(`login:${ipKey}`);
      res.status(401).json({ error: "كلمة مرور حساب المدير غير صحيحة." });
      return;
    }

    clearAdminAuthFailures(`login:${ipKey}`);
    const exp = Date.now() + ADMIN_SESSION_TTL_MS;
    const token = signAdminSessionToken({
      email: claimedAdminCredential.email,
      displayName: claimedAdminCredential.displayName,
      exp,
    });
    setAdminSessionCookie(req, res, token);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      token,
      email: claimedAdminCredential.email,
      displayName: claimedAdminCredential.displayName,
      expiresAt: exp,
    });
  });

  // Exchange a verified Supabase Auth access token (Google or Email) for a persistent server admin session
  app.post("/api/admin/auth/supabase-exchange", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const accessToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (!accessToken) {
      res.status(401).json({ error: "مطلوب توكن مصادقة Supabase." });
      return;
    }
    const sbCheck = await verifySupabaseAdminAccessToken(accessToken);
    if (!sbCheck.ok || !sbCheck.email) {
      res.status(403).json({ error: "هذا الحساب غير مخوّل كمدير على السيرفر." });
      return;
    }
    const displayName = claimedAdminCredential?.displayName || "مدير التطبيق";
    const exp = Date.now() + ADMIN_SESSION_TTL_MS;
    const token = signAdminSessionToken({ email: sbCheck.email, displayName, exp });
    setAdminSessionCookie(req, res, token);
    res.json({
      ok: true,
      token,
      email: sbCheck.email,
      displayName,
      expiresAt: exp,
    });
  });

  app.post("/api/admin/auth/logout", (req, res) => {
    clearAdminSessionCookie(req, res);
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true });
  });

  app.post("/api/admin/auth/update", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    if (getEnvAdminConfig()) {
      res.status(400).json({
        error: "حساب المدير مضبوط عبر متغيرات البيئة (ADMIN_EMAIL/ADMIN_PASSWORD).",
      });
      return;
    }

    const body = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
    };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const displayName =
      typeof body.displayName === "string" && body.displayName.trim()
        ? body.displayName.trim().slice(0, 60)
        : claimedAdminCredential?.displayName || "مدير التطبيق";

    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح." });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: "كلمة المرور يجب أن تكون بين 6 و 128 حرفاً." });
      return;
    }

    const saltHex = crypto.randomBytes(16).toString("hex");
    const hashHex = hashPasswordScrypt(password, saltHex);
    claimedAdminCredential = {
      email,
      displayName,
      saltHex,
      hashHex,
      claimedAt: Date.now(),
    };
    savePersistedAdminAuth();

    const exp = Date.now() + ADMIN_SESSION_TTL_MS;
    const token = signAdminSessionToken({ email, displayName, exp });
    setAdminSessionCookie(req, res, token);
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, token, email, displayName, expiresAt: exp });
  });

  app.get("/api/admin/auth/me", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const bearerToken = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
    const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE_NAME);
    const activeToken = bearerToken || cookieToken;
    const check = verifyAdminSessionToken(activeToken);
    if (!check.ok) {
      res.status(401).json({ error: "جلسة المدير غير صالحة أو منتهية." });
      return;
    }
    res.json({
      ok: true,
      token: activeToken,
      email: check.email,
      displayName: check.displayName,
      expiresAt: check.exp,
    });
  });

  // ===========================================================================
  // PUBLIC + REAL-TIME SSE CATALOG & COMMAND SYNC ROUTES (All Users Receive Instantly)
  // ===========================================================================
  app.get("/api/catalog", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.json({ ok: true, mode: "express_ws", ...serverCatalog });
  });

  app.get("/api/server/state", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.json({
      ok: true,
      mode: "express_ws",
      catalog: serverCatalog,
      dashboardState: serverDashboardState,
    });
  });

  const handleSyncStream = (req: express.Request, res: express.Response) => {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    catalogSseClients.add(res);
    res.write(`event: catalog:init\ndata: ${JSON.stringify(serverCatalog)}\n\n`);
    res.write(`event: server:state\ndata: ${JSON.stringify(serverDashboardState)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
        catalogSseClients.delete(res);
      }
    }, 20000);

    req.on("close", () => {
      clearInterval(keepAlive);
      catalogSseClients.delete(res);
    });
  };

  app.get("/api/catalog/stream", handleSyncStream);
  app.get("/api/sync/stream", handleSyncStream);

  // Admin-Protected Catalog Mutation Endpoints (Persist + Broadcast to All Users)
  app.post("/api/admin/catalog/gifts", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const clean = sanitizeCatalogGift(req.body);
    if (!clean) {
      res.status(400).json({ error: "بيانات الهدية غير صالحة." });
      return;
    }
    const giftId = String(clean.id);
    serverCatalog.deletedGiftIds = serverCatalog.deletedGiftIds.filter((id) => id !== giftId);
    serverCatalog.gifts = [clean, ...serverCatalog.gifts.filter((g) => String(g.id) !== giftId)];
    persistAndBroadcastCatalog();
    res.status(201).json({ ok: true, gift: clean, version: serverCatalog.version });
  });

  app.put("/api/admin/catalog/gifts/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const giftId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    const existing = serverCatalog.gifts.find((g) => String(g.id) === giftId) || { id: giftId };
    const merged = sanitizeCatalogGift({
      ...existing,
      ...(req.body || {}),
      id: giftId,
      updatedAt: new Date().toISOString(),
    });
    if (!merged) {
      res.status(400).json({ error: "تحديث الهدية غير صالح." });
      return;
    }
    serverCatalog.deletedGiftIds = serverCatalog.deletedGiftIds.filter((id) => id !== giftId);
    const exists = serverCatalog.gifts.some((g) => String(g.id) === giftId);
    serverCatalog.gifts = exists
      ? serverCatalog.gifts.map((g) => (String(g.id) === giftId ? merged : g))
      : [merged, ...serverCatalog.gifts];
    persistAndBroadcastCatalog();
    res.json({ ok: true, gift: merged, version: serverCatalog.version });
  });

  app.delete("/api/admin/catalog/gifts/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const giftId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    serverCatalog.gifts = serverCatalog.gifts.filter((g) => String(g.id) !== giftId);
    if (giftId && !serverCatalog.deletedGiftIds.includes(giftId)) {
      serverCatalog.deletedGiftIds = [giftId, ...serverCatalog.deletedGiftIds].slice(0, 500);
    }
    persistAndBroadcastCatalog();
    res.json({ ok: true, deletedId: giftId, version: serverCatalog.version });
  });

  app.post("/api/admin/catalog/store-items", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const clean = sanitizeCatalogStoreItem(req.body);
    if (!clean) {
      res.status(400).json({ error: "بيانات عنصر المتجر غير صالحة." });
      return;
    }
    const itemId = String(clean.id);
    serverCatalog.deletedStoreIds = serverCatalog.deletedStoreIds.filter((id) => id !== itemId);
    serverCatalog.storeItems = [
      clean,
      ...serverCatalog.storeItems.filter((i) => String(i.id) !== itemId),
    ];
    persistAndBroadcastCatalog();
    res.status(201).json({ ok: true, item: clean, version: serverCatalog.version });
  });

  app.put("/api/admin/catalog/store-items/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const itemId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    const existing = serverCatalog.storeItems.find((i) => String(i.id) === itemId) || { id: itemId };
    const merged = sanitizeCatalogStoreItem({
      ...existing,
      ...(req.body || {}),
      id: itemId,
      updatedAt: new Date().toISOString(),
    });
    if (!merged) {
      res.status(400).json({ error: "تحديث عنصر المتجر غير صالح." });
      return;
    }
    serverCatalog.deletedStoreIds = serverCatalog.deletedStoreIds.filter((id) => id !== itemId);
    const exists = serverCatalog.storeItems.some((i) => String(i.id) === itemId);
    serverCatalog.storeItems = exists
      ? serverCatalog.storeItems.map((i) => (String(i.id) === itemId ? merged : i))
      : [merged, ...serverCatalog.storeItems];
    persistAndBroadcastCatalog();
    res.json({ ok: true, item: merged, version: serverCatalog.version });
  });

  app.delete("/api/admin/catalog/store-items/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const itemId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    serverCatalog.storeItems = serverCatalog.storeItems.filter((i) => String(i.id) !== itemId);
    if (itemId && !serverCatalog.deletedStoreIds.includes(itemId)) {
      serverCatalog.deletedStoreIds = [itemId, ...serverCatalog.deletedStoreIds].slice(0, 500);
    }
    persistAndBroadcastCatalog();
    res.json({ ok: true, deletedId: itemId, version: serverCatalog.version });
  });

  app.post("/api/admin/catalog/backgrounds", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const clean = sanitizeCatalogBackground(req.body);
    if (!clean) {
      res.status(400).json({ error: "بيانات الخلفية غير صالحة." });
      return;
    }
    const bgId = String(clean.id);
    serverCatalog.deletedBackgroundIds = serverCatalog.deletedBackgroundIds.filter(
      (id) => id !== bgId
    );
    serverCatalog.roomBackgrounds = [
      clean,
      ...serverCatalog.roomBackgrounds.filter((b) => String(b.id) !== bgId),
    ];
    persistAndBroadcastCatalog();
    res.status(201).json({ ok: true, background: clean, version: serverCatalog.version });
  });

  app.delete("/api/admin/catalog/backgrounds/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const bgId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    serverCatalog.roomBackgrounds = serverCatalog.roomBackgrounds.filter(
      (b) => String(b.id) !== bgId
    );
    if (bgId && !serverCatalog.deletedBackgroundIds.includes(bgId)) {
      serverCatalog.deletedBackgroundIds = [bgId, ...serverCatalog.deletedBackgroundIds].slice(
        0,
        500
      );
    }
    persistAndBroadcastCatalog();
    res.json({ ok: true, deletedId: bgId, version: serverCatalog.version });
  });

  app.post("/api/admin/catalog/emotes", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const clean = sanitizeCatalogEmote(req.body);
    if (!clean) {
      res.status(400).json({ error: "رابط أو بيانات الإيموشن غير صالحة." });
      return;
    }
    const emoteId = String(clean.id);
    serverCatalog.deletedEmoteIds = serverCatalog.deletedEmoteIds.filter((id) => id !== emoteId);
    serverCatalog.roomEmotes = [
      clean,
      ...serverCatalog.roomEmotes.filter((e) => String(e.id) !== emoteId),
    ];
    persistAndBroadcastCatalog();
    res.status(201).json({ ok: true, emote: clean, version: serverCatalog.version });
  });

  app.delete("/api/admin/catalog/emotes/:id", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const emoteId = sanitizeShortString(req.params.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_");
    serverCatalog.roomEmotes = serverCatalog.roomEmotes.filter((e) => String(e.id) !== emoteId);
    if (emoteId && !serverCatalog.deletedEmoteIds.includes(emoteId)) {
      serverCatalog.deletedEmoteIds = [emoteId, ...serverCatalog.deletedEmoteIds].slice(0, 500);
    }
    persistAndBroadcastCatalog();
    res.json({ ok: true, deletedId: emoteId, version: serverCatalog.version });
  });

  app.post("/api/admin/catalog/sync", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }
    const body = (req.body || {}) as {
      gifts?: unknown[];
      storeItems?: unknown[];
      roomBackgrounds?: unknown[];
      roomEmotes?: unknown[];
    };
    let changed = false;

    if (Array.isArray(body.gifts)) {
      const deletedSet = new Set(serverCatalog.deletedGiftIds);
      const existingIds = new Set(serverCatalog.gifts.map((g) => String(g.id)));
      for (const raw of body.gifts) {
        const clean = sanitizeCatalogGift(raw);
        if (clean) {
          const cid = String(clean.id);
          if (!deletedSet.has(cid) && !existingIds.has(cid)) {
            serverCatalog.gifts.push(clean);
            existingIds.add(cid);
            changed = true;
          }
        }
      }
    }
    if (Array.isArray(body.storeItems)) {
      const deletedSet = new Set(serverCatalog.deletedStoreIds);
      const existingIds = new Set(serverCatalog.storeItems.map((i) => String(i.id)));
      for (const raw of body.storeItems) {
        const clean = sanitizeCatalogStoreItem(raw);
        if (clean) {
          const cid = String(clean.id);
          if (!deletedSet.has(cid) && !existingIds.has(cid)) {
            serverCatalog.storeItems.push(clean);
            existingIds.add(cid);
            changed = true;
          }
        }
      }
    }
    if (Array.isArray(body.roomBackgrounds)) {
      const deletedSet = new Set(serverCatalog.deletedBackgroundIds);
      const existingIds = new Set(serverCatalog.roomBackgrounds.map((b) => String(b.id)));
      for (const raw of body.roomBackgrounds) {
        const clean = sanitizeCatalogBackground(raw);
        if (clean) {
          const cid = String(clean.id);
          if (!deletedSet.has(cid) && !existingIds.has(cid)) {
            serverCatalog.roomBackgrounds.push(clean);
            existingIds.add(cid);
            changed = true;
          }
        }
      }
    }
    if (Array.isArray(body.roomEmotes)) {
      const deletedSet = new Set(serverCatalog.deletedEmoteIds);
      const existingById = new Map<string, number>();
      serverCatalog.roomEmotes.forEach((e, idx) => existingById.set(String(e.id), idx));
      let validCount = 0;
      const incomingToPrepend: Record<string, unknown>[] = [];
      for (const raw of body.roomEmotes) {
        const clean = sanitizeCatalogEmote(raw);
        if (!clean) continue;
        validCount += 1;
        const cid = String(clean.id);
        if (deletedSet.has(cid)) continue;
        const existingIdx = existingById.get(cid);
        if (existingIdx !== undefined) {
          const prev = serverCatalog.roomEmotes[existingIdx];
          if (
            prev.url !== clean.url ||
            prev.nameAr !== clean.nameAr ||
            prev.category !== clean.category
          ) {
            serverCatalog.roomEmotes[existingIdx] = clean;
            changed = true;
          }
        } else {
          incomingToPrepend.push(clean);
          existingById.set(cid, -1);
          changed = true;
        }
      }
      if (incomingToPrepend.length > 0) {
        serverCatalog.roomEmotes = [...incomingToPrepend, ...serverCatalog.roomEmotes];
      }
      if (body.roomEmotes.length > 0 && validCount === 0) {
        res.status(400).json({
          error: "رابط الإيموشن غير صالح — يجب أن يبدأ بـ https:// أو http:// أو / أو ملف مرفوع.",
        });
        return;
      }
    }

    if (changed) {
      persistAndBroadcastCatalog();
    }
    res.json({ ok: true, changed, ...serverCatalog });
  });

  // Authoritative Admin Dashboard Command Dispatch (Updates State + Broadcasts Instantly to ALL Users)
  app.post("/api/admin/commands", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }

    const body = (req.body || {}) as {
      id?: unknown;
      type?: unknown;
      payload?: unknown;
    };
    const cmdType = sanitizeShortString(body.type, 48);
    if (!cmdType) {
      res.status(400).json({ error: "نوع الأمر الإداري مطلوب." });
      return;
    }
    const payload =
      body.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};
    const cmdId =
      sanitizeShortString(body.id, 96).replace(/[^a-zA-Z0-9_-]/g, "_") ||
      `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const nowIso = new Date().toISOString();

    if (cmdType === "ADD_BALANCE") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        const prev = serverDashboardState.userOverrides[userId] || {};
        serverDashboardState.userOverrides[userId] = {
          ...prev,
          ...(typeof payload.coins === "number" ? { coins: Math.max(0, payload.coins) } : {}),
          ...(typeof payload.diamonds === "number"
            ? { diamonds: Math.max(0, payload.diamonds) }
            : {}),
          updatedAt: nowIso,
        };
      }
      if (payload.tx && typeof payload.tx === "object" && !Array.isArray(payload.tx)) {
        serverDashboardState.adminTransactions = [
          payload.tx as Record<string, unknown>,
          ...serverDashboardState.adminTransactions,
        ].slice(0, 100);
      }
    } else if (cmdType === "TOGGLE_BAN") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        const prev = serverDashboardState.userOverrides[userId] || {};
        serverDashboardState.userOverrides[userId] = {
          ...prev,
          isBanned: Boolean(payload.isBanned),
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "TOGGLE_MUTE") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        const prev = serverDashboardState.userOverrides[userId] || {};
        serverDashboardState.userOverrides[userId] = {
          ...prev,
          isMuted: Boolean(payload.isMuted),
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "SET_VIP_LEVEL") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        const prev = serverDashboardState.userOverrides[userId] || {};
        serverDashboardState.userOverrides[userId] = {
          ...prev,
          vipLevel: Math.max(0, Math.min(20, Math.round(Number(payload.vipLevel) || 0))),
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "CLOSE_ROOM") {
      const roomId = sanitizeShortString(payload.roomId, 128);
      if (roomId) {
        if (!serverDashboardState.closedRoomIds.includes(roomId)) {
          serverDashboardState.closedRoomIds = [roomId, ...serverDashboardState.closedRoomIds].slice(
            0,
            300
          );
        }
        serverDashboardState.customRooms = serverDashboardState.customRooms.filter(
          (r) => String(r.id) !== roomId
        );
      }
    } else if (cmdType === "CREATE_ROOM") {
      const room =
        payload.room && typeof payload.room === "object" && !Array.isArray(payload.room)
          ? (payload.room as Record<string, unknown>)
          : null;
      if (room && typeof room.id === "string") {
        const rid = room.id;
        serverDashboardState.closedRoomIds = serverDashboardState.closedRoomIds.filter(
          (id) => id !== rid
        );
        serverDashboardState.customRooms = [
          room,
          ...serverDashboardState.customRooms.filter((r) => String(r.id) !== rid),
        ].slice(0, 200);
      }
    } else if (cmdType === "TOGGLE_ROOM_MODERATOR") {
      const roomId = sanitizeShortString(payload.roomId, 128);
      if (roomId) {
        const moderators = Array.isArray(payload.moderators)
          ? payload.moderators.map((id) => String(id)).slice(0, 100)
          : [];
        const bannedUserIds = Array.isArray(payload.bannedUserIds)
          ? payload.bannedUserIds.map((id) => String(id)).slice(0, 200)
          : undefined;
        serverDashboardState.roomModOverrides[roomId] = {
          moderators,
          ...(bannedUserIds ? { bannedUserIds } : {}),
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "UPDATE_LUCKY_CONFIG") {
      if (
        payload.luckyConfig &&
        typeof payload.luckyConfig === "object" &&
        !Array.isArray(payload.luckyConfig)
      ) {
        serverDashboardState.luckyConfig = payload.luckyConfig as Record<string, unknown>;
      }
    } else if (cmdType === "UPDATE_AGORA_CONFIG") {
      if (
        payload.agoraConfig &&
        typeof payload.agoraConfig === "object" &&
        !Array.isArray(payload.agoraConfig)
      ) {
        serverDashboardState.agoraConfig = payload.agoraConfig as Record<string, unknown>;
      }
    } else if (cmdType === "CREATE_AGENT" || cmdType === "TOPUP_AGENT") {
      const agent =
        payload.agent && typeof payload.agent === "object" && !Array.isArray(payload.agent)
          ? (payload.agent as Record<string, unknown>)
          : null;
      if (agent && typeof agent.id === "string") {
        const aid = agent.id;
        serverDashboardState.agents = [
          agent,
          ...serverDashboardState.agents.filter((a) => String(a.id) !== aid),
        ].slice(0, 200);
      }
    } else if (cmdType === "UPDATE_AGENCY_STATUS") {
      const agencyId = sanitizeShortString(payload.agencyId, 128);
      const status = sanitizeShortString(payload.status, 32);
      if (agencyId && status) {
        serverDashboardState.agencyStatusOverrides[agencyId] = { status, updatedAt: nowIso };
      }
    } else if (cmdType === "PURGE_MOCK_CATALOGS") {
      const legacyGifts = Array.isArray(payload.legacyGiftIds)
        ? payload.legacyGiftIds.map(String)
        : [];
      const legacyStore = Array.isArray(payload.legacyStoreIds)
        ? payload.legacyStoreIds.map(String)
        : [];
      const legacyGiftSet = new Set([...LEGACY_MOCK_GIFT_IDS, ...legacyGifts]);
      const legacyStoreSet = new Set([...LEGACY_MOCK_STORE_IDS, ...legacyStore]);
      serverCatalog.gifts = serverCatalog.gifts.filter((g) => !legacyGiftSet.has(String(g.id)));
      serverCatalog.storeItems = serverCatalog.storeItems.filter(
        (i) => !legacyStoreSet.has(String(i.id))
      );
      serverCatalog.deletedGiftIds = Array.from(
        new Set([...serverCatalog.deletedGiftIds, ...legacyGiftSet])
      ).slice(0, 500);
      serverCatalog.deletedStoreIds = Array.from(
        new Set([...serverCatalog.deletedStoreIds, ...legacyStoreSet])
      ).slice(0, 500);
      persistAndBroadcastCatalog();
    } else if (cmdType === "ZERO_USER_ACCOUNT") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        const prev = serverDashboardState.userOverrides[userId] || {};
        serverDashboardState.userOverrides[userId] = {
          ...prev,
          coins: 0,
          diamonds: 0,
          vipLevel: 0,
          level: 1,
          activeFrameId: "",
          activeEntranceId: "",
          activeBadgeId: "",
          activeBadgeIds: [],
          activeBubbleId: "",
          activeProfileCardId: "",
          zeroedAt: nowIso,
          updatedAt: nowIso,
        };
        serverDashboardState.userInventories[userId] = {
          ownedStoreItems: {},
          bagGifts: {},
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "RESET_ALL_APP_DATA") {
      const nowMs = Date.now();
      serverDashboardState.lastFullResetAt = nowMs;
      serverDashboardState.lastCharismaResetAt = nowMs;
      serverDashboardState.lastMessagesResetAt = nowMs;
      serverDashboardState.lastBalancesResetAt = nowMs;
      Object.keys(serverDashboardState.userOverrides).forEach((uid) => {
        serverDashboardState.userOverrides[uid] = {
          ...serverDashboardState.userOverrides[uid],
          coins: 0,
          diamonds: 0,
          vipLevel: 0,
          level: 1,
          followersCount: 0,
          followingCount: 0,
          friendsCount: 0,
          likesCount: 0,
          visitorsCount: 0,
          activeFrameId: "",
          activeEntranceId: "",
          activeBadgeId: "",
          activeBadgeIds: [],
          activeBubbleId: "",
          activeProfileCardId: "",
          zeroedAt: nowIso,
          updatedAt: nowIso,
        };
      });
      serverDashboardState.userInventories = {};
      serverDashboardState.socialPosts = [];
      serverDashboardState.adminTransactions = [];
      serverDashboardState.cpBonds = [];
      serverDashboardState.customRooms = serverDashboardState.customRooms.map((r) => ({
        ...r,
        totalDiamondsEarned: 0,
        giftsLeaderboard: [],
        seats: Array.isArray(r.seats)
          ? (r.seats as Record<string, unknown>[]).map((s) => ({
              ...s,
              heartPoints: 0,
              vipLevel: 0,
              level: 1,
              activeFrameId: "",
            }))
          : r.seats,
      }));
    } else if (cmdType === "RESET_MONTHLY_CHARISMA") {
      serverDashboardState.lastCharismaResetAt = Date.now();
      Object.keys(serverDashboardState.userOverrides).forEach((uid) => {
        serverDashboardState.userOverrides[uid] = {
          ...serverDashboardState.userOverrides[uid],
          diamonds: 0,
          likesCount: 0,
          visitorsCount: 0,
          updatedAt: nowIso,
        };
      });
      serverDashboardState.customRooms = serverDashboardState.customRooms.map((r) => ({
        ...r,
        totalDiamondsEarned: 0,
        giftsLeaderboard: [],
        seats: Array.isArray(r.seats)
          ? (r.seats as Record<string, unknown>[]).map((s) => ({
              ...s,
              heartPoints: 0,
            }))
          : r.seats,
      }));
    } else if (cmdType === "CLEAR_ALL_MESSAGES") {
      serverDashboardState.lastMessagesResetAt = Date.now();
    } else if (cmdType === "RESET_ALL_BALANCES") {
      serverDashboardState.lastBalancesResetAt = Date.now();
      Object.keys(serverDashboardState.userOverrides).forEach((uid) => {
        serverDashboardState.userOverrides[uid] = {
          ...serverDashboardState.userOverrides[uid],
          coins: 0,
          diamonds: 0,
          updatedAt: nowIso,
        };
      });
      Object.keys(serverDashboardState.userInventories).forEach((uid) => {
        serverDashboardState.userInventories[uid] = {
          ...serverDashboardState.userInventories[uid],
          bagGifts: {},
          updatedAt: nowIso,
        };
      });
      serverDashboardState.adminTransactions = [];
    } else if (cmdType === "DELETE_USER_ACCOUNT") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        if (!serverDashboardState.deletedUserIds.includes(userId)) {
          serverDashboardState.deletedUserIds = [
            userId,
            ...serverDashboardState.deletedUserIds,
          ].slice(-500);
        }
        delete serverDashboardState.userOverrides[userId];
        delete serverDashboardState.userInventories[userId];
        serverDashboardState.adminUserIds = serverDashboardState.adminUserIds.filter(
          (id) => id !== userId
        );
        serverDashboardState.customRooms = serverDashboardState.customRooms.filter(
          (r) => String(r.ownerId) !== userId
        );
      }
    } else if (cmdType === "GRANT_FULL_ADMIN") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (
        userId &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(userId) &&
        !serverDashboardState.deletedUserIds.includes(userId)
      ) {
        if (!serverDashboardState.adminUserIds.includes(userId)) {
          serverDashboardState.adminUserIds = [
            userId,
            ...serverDashboardState.adminUserIds,
          ].slice(0, 100);
        }
      }
    } else if (cmdType === "REVOKE_FULL_ADMIN") {
      const userId = sanitizeShortString(payload.userId, 128);
      if (userId) {
        serverDashboardState.adminUserIds = serverDashboardState.adminUserIds.filter(
          (id) => id !== userId
        );
      }
    } else if (cmdType === "UPDATE_BETTING_GAMES") {
      if (Array.isArray(payload.games)) {
        serverDashboardState.bettingGames = (payload.games as Record<string, unknown>[]).slice(0, 30);
      }
    } else if (cmdType === "UPDATE_ROCKET_CONFIG") {
      if (Array.isArray(payload.levels)) {
        serverDashboardState.rocketLevels = (payload.levels as Record<string, unknown>[]).slice(0, 10);
      }
    } else if (cmdType === "UPDATE_VIP_TIERS") {
      if (Array.isArray(payload.tiers)) {
        serverDashboardState.vipTiers = (payload.tiers as Record<string, unknown>[]).slice(0, 20);
      }
    } else if (cmdType === "UPDATE_HERO_BANNERS") {
      if (Array.isArray(payload.banners)) {
        serverDashboardState.heroBanners = (payload.banners as Record<string, unknown>[]).slice(0, 30);
      }
    } else if (cmdType === "SET_CP_CONFIG") {
      const designatedGiftId = sanitizeShortString(payload.designatedGiftId, 128);
      if (designatedGiftId) {
        serverDashboardState.cpConfig = {
          designatedGiftId,
          updatedAt: nowIso,
        };
      }
    } else if (cmdType === "REMOVE_CP_BOND") {
      const bondId = sanitizeShortString(payload.bondId, 160);
      if (bondId) {
        serverDashboardState.cpBonds = serverDashboardState.cpBonds.filter(
          (b) => String(b.id) !== bondId
        );
      }
    }

    const command: ServerDashboardCommand = {
      id: cmdId,
      type: cmdType,
      payload,
      issuedBy: authCheck.email || "admin",
      createdAt: Date.now(),
    };
    persistDashboardState(command);
    res.json({ ok: true, command, version: serverDashboardState.version });
  });

  // Live CP Center Relationship Sync Endpoint (accessible by users on gift throw or CP Center bind)
  app.post("/api/cp/bond", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const action = sanitizeShortString(body.action, 24) || "upsert";
    const nowIso = new Date().toISOString();
    const cmdId = `cp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    if (action === "remove") {
      const bondId = sanitizeShortString(body.bondId, 160);
      const userId = sanitizeShortString(body.userId, 128);
      if (bondId) {
        serverDashboardState.cpBonds = serverDashboardState.cpBonds.filter(
          (b) => String(b.id) !== bondId
        );
      } else if (userId) {
        serverDashboardState.cpBonds = serverDashboardState.cpBonds.filter(
          (b) => String(b.user1Id) !== userId && String(b.user2Id) !== userId
        );
      }
      persistDashboardState({
        id: cmdId,
        type: "SYNC_CP_BONDS",
        payload: { cpBonds: serverDashboardState.cpBonds },
        issuedBy: userId || "system",
        createdAt: Date.now(),
      });
      res.json({ ok: true, cpBonds: serverDashboardState.cpBonds, version: serverDashboardState.version });
      return;
    }

    const user1Id = sanitizeShortString(body.user1Id, 128);
    const user2Id = sanitizeShortString(body.user2Id, 128);
    const user1Name = sanitizeShortString(body.user1Name, 80);
    const user2Name = sanitizeShortString(body.user2Name, 80);
    if (!user1Id || !user2Id || !user1Name || !user2Name || user1Id === user2Id) {
      res.status(400).json({ ok: false, error: "بيانات طرفي السي بي غير مكتملة." });
      return;
    }

    const user1Avatar = sanitizeShortString(body.user1Avatar, 512);
    const user2Avatar = sanitizeShortString(body.user2Avatar, 512);
    const giftId = sanitizeShortString(body.giftId, 128) || "gift_cp_exclusive_svga";
    const giftName = sanitizeShortString(body.giftName, 80) || "هدية السي بي";
    const giftIcon = sanitizeShortString(body.giftIcon, 16) || "💑";
    const giftImageUrl = sanitizeShortString(body.giftImageUrl, 512);
    const roomTitle = sanitizeShortString(body.roomTitle, 80);
    const addPointsRaw = Number(body.addPoints);
    const addPoints = Number.isFinite(addPointsRaw) && addPointsRaw > 0 ? Math.min(1000000000, Math.round(addPointsRaw)) : 0;

    const existingIdx = serverDashboardState.cpBonds.findIndex((b) => {
      const b1 = String(b.user1Id || "");
      const b2 = String(b.user2Id || "");
      return (b1 === user1Id && b2 === user2Id) || (b1 === user2Id && b2 === user1Id);
    });

    if (existingIdx >= 0) {
      const existing = serverDashboardState.cpBonds[existingIdx];
      const nextPoints = Math.max(0, Number(existing.points || 0)) + addPoints;
      const nextLevel = Math.max(1, Math.min(99, Math.floor(Math.sqrt(nextPoints / 1000)) + 1));
      serverDashboardState.cpBonds[existingIdx] = {
        ...existing,
        user1Name: String(existing.user1Id) === user1Id ? user1Name : user2Name,
        user1Avatar:
          String(existing.user1Id) === user1Id
            ? user1Avatar || String(existing.user1Avatar || "")
            : user2Avatar || String(existing.user1Avatar || ""),
        user2Name: String(existing.user2Id) === user2Id ? user2Name : user1Name,
        user2Avatar:
          String(existing.user2Id) === user2Id
            ? user2Avatar || String(existing.user2Avatar || "")
            : user1Avatar || String(existing.user2Avatar || ""),
        giftId,
        giftName,
        giftIcon,
        ...(giftImageUrl ? { giftImageUrl } : {}),
        ...(roomTitle ? { roomTitle } : {}),
        points: nextPoints,
        level: nextLevel,
        updatedAt: nowIso,
      };
    } else {
      const initialPoints = Math.max(1, addPoints);
      const nextLevel = Math.max(1, Math.min(99, Math.floor(Math.sqrt(initialPoints / 1000)) + 1));
      serverDashboardState.cpBonds.unshift({
        id: `cp_${[user1Id, user2Id].sort().join("_")}`.slice(0, 140),
        user1Id,
        user1Name,
        user1Avatar,
        user2Id,
        user2Name,
        user2Avatar,
        giftId,
        giftName,
        giftIcon,
        ...(giftImageUrl ? { giftImageUrl } : {}),
        ...(roomTitle ? { roomTitle } : {}),
        points: initialPoints,
        level: nextLevel,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    serverDashboardState.cpBonds = serverDashboardState.cpBonds
      .sort((a, b) => Number(b.points || 0) - Number(a.points || 0))
      .slice(0, 100);

    persistDashboardState({
      id: cmdId,
      type: "SYNC_CP_BONDS",
      payload: { cpBonds: serverDashboardState.cpBonds },
      issuedBy: user1Id,
      createdAt: Date.now(),
    });
    res.json({ ok: true, cpBonds: serverDashboardState.cpBonds, version: serverDashboardState.version });
  });

  // Room Owner / Admin Lifecycle Endpoint (Create, Lock on Owner Leave, Unlock, Owner Logout, Delete Outside)
  app.post("/api/rooms/lifecycle", async (req, res) => {
    const body = (req.body || {}) as {
      action?: unknown;
      roomId?: unknown;
      roomIds?: unknown;
      ownerId?: unknown;
      room?: unknown;
    };
    const action = sanitizeShortString(body.action, 24);
    const roomId = sanitizeRoomKey(body.roomId);
    const ownerId = sanitizeShortString(body.ownerId, 128);
    const nowIso = new Date().toISOString();
    const cmdId = `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    if (action === "owner_logout") {
      if (!ownerId) {
        res.status(400).json({ ok: false, error: "معرف المستخدم غير موجود." });
        return;
      }
      const extraRoomIds = Array.isArray(body.roomIds)
        ? body.roomIds.map((id) => sanitizeRoomKey(id)).filter(Boolean)
        : [];
      const affectedIds = new Set<string>(extraRoomIds);
      serverDashboardState.customRooms = serverDashboardState.customRooms.map((r) => {
        if (String(r.ownerId || "") !== ownerId) return r;
        const rid = String(r.id || "");
        if (rid) affectedIds.add(rid);
        const seats = Array.isArray(r.seats)
          ? (r.seats as Array<Record<string, unknown>>).map((s) =>
              String(s?.userId || "") === ownerId
                ? {
                    ...s,
                    userId: null,
                    userName: undefined,
                    userAvatar: undefined,
                    vipLevel: undefined,
                    level: undefined,
                    activeFrameId: undefined,
                    heartPoints: 0,
                    isSpeaking: false,
                    audioLevel: 0,
                  }
                : s
            )
          : r.seats;
        return {
          ...r,
          isLocked: true,
          onlineViewersCount: Math.max(0, Number(r.onlineViewersCount || 1) - 1),
          seats,
        };
      });
      affectedIds.forEach((rid) => {
        serverDashboardState.roomLockOverrides[rid] = {
          isLocked: true,
          updatedAt: nowIso,
        };
      });
      const affectedArr = Array.from(affectedIds);
      const command: ServerDashboardCommand = {
        id: cmdId,
        type: "OWNER_ROOMS_CLOSED",
        payload: { ownerId, roomIds: affectedArr },
        issuedBy: ownerId,
        createdAt: Date.now(),
      };
      persistDashboardState(command);
      res.json({ ok: true, closedRoomIds: affectedArr, version: serverDashboardState.version });
      return;
    }

    if (!roomId || !["create", "lock", "unlock", "delete"].includes(action)) {
      res.status(400).json({ ok: false, error: "طلب غير صالح." });
      return;
    }

    const existingCustom = serverDashboardState.customRooms.find((r) => String(r.id) === roomId);
    let isAdminCaller = false;
    if (req.headers.authorization) {
      const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
      isAdminCaller = authCheck.ok;
    }

    if (
      existingCustom &&
      typeof existingCustom.ownerId === "string" &&
      existingCustom.ownerId &&
      ownerId &&
      existingCustom.ownerId !== ownerId &&
      !isAdminCaller
    ) {
      res.status(403).json({ ok: false, error: "غير مصرح بتعديل هذه الغرفة." });
      return;
    }

    if (action === "create") {
      const room =
        body.room && typeof body.room === "object" && !Array.isArray(body.room)
          ? (body.room as Record<string, unknown>)
          : null;
      if (!room || String(room.id || "") !== roomId) {
        res.status(400).json({ ok: false, error: "بيانات الغرفة غير مكتملة." });
        return;
      }
      serverDashboardState.closedRoomIds = serverDashboardState.closedRoomIds.filter(
        (id) => id !== roomId
      );
      delete serverDashboardState.roomLockOverrides[roomId];
      serverDashboardState.customRooms = [
        { ...room, isLocked: Boolean(room.isLocked) },
        ...serverDashboardState.customRooms.filter((r) => String(r.id) !== roomId),
      ].slice(0, 200);
      const command: ServerDashboardCommand = {
        id: cmdId,
        type: "CREATE_ROOM",
        payload: { room: { ...room, isLocked: Boolean(room.isLocked) } },
        issuedBy: ownerId || "owner",
        createdAt: Date.now(),
      };
      persistDashboardState(command);
      res.json({ ok: true, version: serverDashboardState.version });
      return;
    }

    if (action === "lock" || action === "unlock") {
      const nextLocked = action === "lock";
      serverDashboardState.roomLockOverrides[roomId] = {
        isLocked: nextLocked,
        updatedAt: nowIso,
      };
      serverDashboardState.customRooms = serverDashboardState.customRooms.map((r) => {
        if (String(r.id) !== roomId) return r;
        const seats =
          nextLocked && ownerId && Array.isArray(r.seats)
            ? (r.seats as Array<Record<string, unknown>>).map((s) =>
                String(s?.userId || "") === ownerId
                  ? {
                      ...s,
                      userId: null,
                      userName: undefined,
                      userAvatar: undefined,
                      vipLevel: undefined,
                      level: undefined,
                      activeFrameId: undefined,
                      heartPoints: 0,
                      isSpeaking: false,
                      audioLevel: 0,
                    }
                  : s
              )
            : r.seats;
        return {
          ...r,
          isLocked: nextLocked,
          seats,
        };
      });
      const command: ServerDashboardCommand = {
        id: cmdId,
        type: "ROOM_LOCK_STATE",
        payload: { roomId, isLocked: nextLocked, ownerId },
        issuedBy: ownerId || "owner",
        createdAt: Date.now(),
      };
      persistDashboardState(command);
      res.json({ ok: true, isLocked: nextLocked, version: serverDashboardState.version });
      return;
    }

    if (action === "delete") {
      if (!serverDashboardState.closedRoomIds.includes(roomId)) {
        serverDashboardState.closedRoomIds = [roomId, ...serverDashboardState.closedRoomIds].slice(
          0,
          300
        );
      }
      serverDashboardState.customRooms = serverDashboardState.customRooms.filter(
        (r) => String(r.id) !== roomId
      );
      delete serverDashboardState.roomLockOverrides[roomId];
      delete serverDashboardState.roomModOverrides[roomId];
      const command: ServerDashboardCommand = {
        id: cmdId,
        type: "CLOSE_ROOM",
        payload: { roomId },
        issuedBy: ownerId || "owner",
        createdAt: Date.now(),
      };
      persistDashboardState(command);
      res.json({ ok: true, deleted: true, version: serverDashboardState.version });
      return;
    }
  });

  // Authoritative Recharge Agency Execution Endpoint (for ID-assigned Recharge Agency Owners & Admin)
  app.post("/api/agency/recharge", async (req, res) => {
    const body = (req.body || {}) as {
      agentId?: unknown;
      callerUserId?: unknown;
      callerUserCode?: unknown;
      targetUserId?: unknown;
      targetUserCode?: unknown;
      targetDisplayName?: unknown;
      targetCurrentCoins?: unknown;
      coinAmount?: unknown;
      updatedAgent?: unknown;
      txUser?: unknown;
      txAgent?: unknown;
    };

    const agentId = sanitizeShortString(body.agentId, 128);
    const callerUserId = sanitizeShortString(body.callerUserId, 128);
    const callerUserCode = sanitizeShortString(body.callerUserCode, 32);
    const targetUserId = sanitizeShortString(body.targetUserId, 128);
    const coinAmount = Math.round(Number(body.coinAmount) || 0);

    if (!agentId || !targetUserId || coinAmount <= 0) {
      res.status(400).json({ error: "بيانات عملية الشحن غير مكتملة." });
      return;
    }

    const existingAgent = serverDashboardState.agents.find((a) => String(a.id) === agentId);
    const candidateAgent =
      existingAgent ||
      (body.updatedAgent && typeof body.updatedAgent === "object"
        ? (body.updatedAgent as Record<string, unknown>)
        : null);

    if (!candidateAgent) {
      res.status(404).json({ error: "وكالة الشحن غير مسجلة على الخادم." });
      return;
    }

    const adminAuth = req.headers.authorization
      ? await verifyAdminAuthToken(req.headers.authorization, req)
      : { ok: false };
    const ownerId = sanitizeShortString(candidateAgent.ownerUserId, 128);
    const ownerCode = sanitizeShortString(candidateAgent.ownerUserCode, 32);
    const isAssignedOwner =
      (ownerId && callerUserId && ownerId === callerUserId) ||
      (ownerCode && callerUserCode && ownerCode === callerUserCode);

    if (!adminAuth.ok && !isAssignedOwner) {
      res.status(403).json({ error: "غير مصرح لك باستخدام هذه الوكالة." });
      return;
    }

    if (String(candidateAgent.status || "active") !== "active") {
      res.status(403).json({ error: "وكالة الشحن متوقفة حالياً." });
      return;
    }

    const currentBalance = Number(candidateAgent.balanceCoins || 0);
    if (existingAgent && currentBalance < coinAmount) {
      res.status(400).json({ error: "رصيد وكالة الشحن لا يكفي." });
      return;
    }

    const commissionRate = Number(candidateAgent.commissionRate || 5);
    const commissionEarned = Math.round(coinAmount * (commissionRate / 100));
    const nowIso = new Date().toISOString();

    const updatedAgentRecord: Record<string, unknown> = existingAgent
      ? {
          ...existingAgent,
          balanceCoins: Math.max(0, currentBalance - coinAmount),
          totalRechargedCoins: Number(existingAgent.totalRechargedCoins || 0) + coinAmount,
          totalOperations: Number(existingAgent.totalOperations || 0) + 1,
          commissionEarnedCoins: Number(existingAgent.commissionEarnedCoins || 0) + commissionEarned,
          updatedAt: nowIso,
        }
      : {
          ...(candidateAgent as Record<string, unknown>),
          updatedAt: nowIso,
        };

    serverDashboardState.agents = [
      updatedAgentRecord,
      ...serverDashboardState.agents.filter((a) => String(a.id) !== agentId),
    ].slice(0, 200);

    const prevOverride = serverDashboardState.userOverrides[targetUserId] || {};
    const baseCoins =
      typeof prevOverride.coins === "number"
        ? prevOverride.coins
        : Math.max(0, Number(body.targetCurrentCoins) || 0);
    const nextTargetCoins = baseCoins + coinAmount;

    serverDashboardState.userOverrides[targetUserId] = {
      ...prevOverride,
      coins: nextTargetCoins,
      updatedAt: nowIso,
    };

    const incomingTxs = [body.txUser, body.txAgent].filter(
      (tx): tx is Record<string, unknown> =>
        Boolean(tx && typeof tx === "object" && !Array.isArray(tx))
    );
    if (incomingTxs.length > 0) {
      serverDashboardState.adminTransactions = [
        ...incomingTxs,
        ...serverDashboardState.adminTransactions,
      ].slice(0, 100);
    }

    const cmdId = `cmd_ag_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const command: ServerDashboardCommand = {
      id: cmdId,
      type: "AGENT_RECHARGE_USER",
      payload: {
        agent: updatedAgentRecord,
        targetUserId,
        targetUserCode: sanitizeShortString(body.targetUserCode, 32),
        targetCoins: nextTargetCoins,
        coinAmount,
        txUser: body.txUser || null,
        txAgent: body.txAgent || null,
      },
      issuedBy: callerUserCode || callerUserId || "agency",
      createdAt: Date.now(),
    };
    persistDashboardState(command);
    res.json({ ok: true, agent: updatedAgentRecord, targetCoins: nextTargetCoins });
  });

  // Authoritative Server-Side User State & Inventory Persistence (Coins, Cosmetics, Backpack, Daily Check-In)
  app.post("/api/user/sync", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUserId = sanitizeShortString(body.userId, 128);
    if (!rawUserId || !/^[a-zA-Z0-9_.:@-]{1,128}$/.test(rawUserId)) {
      res.status(400).json({ error: "معرف المستخدم غير صالح." });
      return;
    }
    if (serverDashboardState.deletedUserIds.includes(rawUserId)) {
      res.status(403).json({ error: "هذا الحساب محذوف." });
      return;
    }

    const nowIso = new Date().toISOString();
    const profilePatch =
      body.profilePatch && typeof body.profilePatch === "object" && !Array.isArray(body.profilePatch)
        ? (body.profilePatch as Record<string, unknown>)
        : null;

    if (profilePatch) {
      const prev = serverDashboardState.userOverrides[rawUserId] || {};
      const next: Record<string, unknown> = { ...prev, id: rawUserId, updatedAt: nowIso };
      if (typeof profilePatch.coins === "number" && Number.isFinite(profilePatch.coins)) {
        next.coins = Math.max(0, Math.min(100_000_000_000, Math.floor(profilePatch.coins)));
      }
      if (typeof profilePatch.diamonds === "number" && Number.isFinite(profilePatch.diamonds)) {
        next.diamonds = Math.max(0, Math.min(100_000_000_000, Math.floor(profilePatch.diamonds)));
      }
      if (typeof profilePatch.level === "number" && Number.isFinite(profilePatch.level)) {
        next.level = Math.max(1, Math.min(200, Math.floor(profilePatch.level)));
      }
      if (typeof profilePatch.vipLevel === "number" && Number.isFinite(profilePatch.vipLevel)) {
        next.vipLevel = Math.max(0, Math.min(15, Math.floor(profilePatch.vipLevel)));
      }
      if (typeof profilePatch.displayName === "string" && profilePatch.displayName.trim()) {
        next.displayName = sanitizeShortString(profilePatch.displayName, 80);
      }
      if (typeof profilePatch.userCode === "string" && profilePatch.userCode.trim()) {
        next.userCode = sanitizeShortString(profilePatch.userCode, 32);
      }
      if (typeof profilePatch.username === "string" && profilePatch.username.trim()) {
        next.username = sanitizeShortString(profilePatch.username, 80);
      }
      if (typeof profilePatch.avatar === "string") {
        const cleanAvatar = profilePatch.avatar.trim();
        if (!cleanAvatar) {
          next.avatar = "";
        } else if (cleanAvatar.startsWith("data:image/")) {
          if (cleanAvatar.length <= 200_000) {
            next.avatar = cleanAvatar;
          }
        } else {
          next.avatar = cleanAvatar.slice(0, 4096);
        }
      }
      if (typeof profilePatch.bio === "string") {
        next.bio = sanitizeShortString(profilePatch.bio, 400);
      }
      if (typeof profilePatch.country === "string") {
        next.country = sanitizeShortString(profilePatch.country, 64);
      }
      if (typeof profilePatch.countryFlag === "string") {
        next.countryFlag = sanitizeShortString(profilePatch.countryFlag, 16);
      }
      if (typeof profilePatch.age === "number" && Number.isFinite(profilePatch.age)) {
        next.age = Math.max(13, Math.min(99, Math.floor(profilePatch.age)));
      }
      if (profilePatch.gender === "male" || profilePatch.gender === "female") {
        next.gender = profilePatch.gender;
      }
      if (typeof profilePatch.activeFrameId === "string") {
        next.activeFrameId = sanitizeShortString(profilePatch.activeFrameId, 128);
      }
      if (typeof profilePatch.activeEntranceId === "string") {
        next.activeEntranceId = sanitizeShortString(profilePatch.activeEntranceId, 128);
      }
      if (typeof profilePatch.activeBadgeId === "string") {
        next.activeBadgeId = sanitizeShortString(profilePatch.activeBadgeId, 128);
      }
      if (Array.isArray(profilePatch.activeBadgeIds)) {
        next.activeBadgeIds = Array.from(
          new Set(
            profilePatch.activeBadgeIds
              .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
              .map((x) => sanitizeShortString(x, 128))
          )
        ).slice(0, 20);
      }
      if (typeof profilePatch.activeBubbleId === "string") {
        next.activeBubbleId = sanitizeShortString(profilePatch.activeBubbleId, 128);
      }
      if (typeof profilePatch.activeProfileCardId === "string") {
        next.activeProfileCardId = sanitizeShortString(profilePatch.activeProfileCardId, 128);
      }
      serverDashboardState.userOverrides[rawUserId] = next;
    }

    const prevInv = serverDashboardState.userInventories[rawUserId] || {};
    let invChanged = false;
    const nextInv = { ...prevInv, updatedAt: nowIso };

    if (body.ownedStoreItems && typeof body.ownedStoreItems === "object" && !Array.isArray(body.ownedStoreItems)) {
      const mergedOwned: Record<string, { itemId: string; purchasedAt: string; expiresAt: string }> = {
        ...(prevInv.ownedStoreItems || {}),
      };
      for (const [k, rawRec] of Object.entries(body.ownedStoreItems as Record<string, unknown>)) {
        if (!rawRec || typeof rawRec !== "object") continue;
        const rec = rawRec as Record<string, unknown>;
        const itemId = sanitizeShortString(rec.itemId || k, 128);
        const purchasedAt = sanitizeShortString(rec.purchasedAt || nowIso, 64);
        const expiresAt = sanitizeShortString(rec.expiresAt || "", 64);
        if (itemId && expiresAt) {
          mergedOwned[itemId] = { itemId, purchasedAt, expiresAt };
        }
      }
      nextInv.ownedStoreItems = mergedOwned;
      invChanged = true;
    }

    if (body.bagGifts && typeof body.bagGifts === "object" && !Array.isArray(body.bagGifts)) {
      const cleanBag: Record<string, number> = {};
      for (const [gid, qty] of Object.entries(body.bagGifts as Record<string, unknown>)) {
        const cleanId = sanitizeShortString(gid, 128);
        const n = Number(qty);
        if (cleanId && Number.isFinite(n) && n > 0) {
          cleanBag[cleanId] = Math.min(999999, Math.floor(n));
        }
      }
      nextInv.bagGifts = cleanBag;
      invChanged = true;
    }

    if (typeof body.dailyCheckInDays === "number" && Number.isFinite(body.dailyCheckInDays)) {
      nextInv.dailyCheckInDays = Math.max(0, Math.min(3650, Math.floor(body.dailyCheckInDays)));
      invChanged = true;
    }
    if (typeof body.lastCheckInDate === "string" && body.lastCheckInDate.trim()) {
      nextInv.lastCheckInDate = sanitizeShortString(body.lastCheckInDate, 32);
      invChanged = true;
    }

    if (invChanged) {
      serverDashboardState.userInventories[rawUserId] = nextInv;
    }

    persistDashboardState();
    res.json({
      ok: true,
      version: serverDashboardState.version,
      override: serverDashboardState.userOverrides[rawUserId] || null,
      inventory: serverDashboardState.userInventories[rawUserId] || null,
    });
  });

  // Upload, Validate & Persist Compressed User Avatar on Server Disk
  app.post("/api/user/avatar", async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUserId = sanitizeShortString(body.userId, 128) || "guest_avatar_user";
    if (!/^[a-zA-Z0-9_.:@-]{1,128}$/.test(rawUserId)) {
      res.status(400).json({ error: "معرف المستخدم غير صالح." });
      return;
    }
    if (serverDashboardState.deletedUserIds.includes(rawUserId)) {
      res.status(403).json({ error: "هذا الحساب محذوف." });
      return;
    }

    const imageDataUrl =
      typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim().replace(/\s+/g, "") : "";
    const match = imageDataUrl.match(
      /^data:image\/(webp|jpeg|jpg|png|gif)(?:;charset=[^;]+)?;base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) {
      res.status(400).json({ error: "صيغة الصورة غير صالحة أو غير مدعومة." });
      return;
    }

    const rawMimeSub = match[1].toLowerCase();
    const ext = rawMimeSub === "jpeg" ? "jpg" : rawMimeSub;
    let imgBuffer: Buffer;
    try {
      imgBuffer = Buffer.from(match[2], "base64");
    } catch {
      res.status(400).json({ error: "تعذر فك تشفير بيانات الصورة." });
      return;
    }

    if (imgBuffer.length === 0 || imgBuffer.length > 512 * 1024) {
      res.status(413).json({
        error: "حجم الصورة بعد الضغط ما زال أكبر من الحد المسموح (512KB).",
      });
      return;
    }

    try {
      // Compact avatars (<= 3950 chars) are stored directly inline so they never 404 across restarts/instances and sync to Supabase
      if (imageDataUrl.length <= 3950) {
        const prev = serverDashboardState.userOverrides[rawUserId] || {};
        serverDashboardState.userOverrides[rawUserId] = {
          ...prev,
          id: rawUserId,
          avatar: imageDataUrl,
          updatedAt: new Date().toISOString(),
        };
        persistDashboardState();

        res.json({
          ok: true,
          avatarUrl: imageDataUrl,
          sizeBytes: imgBuffer.length,
          version: serverDashboardState.version,
        });
        return;
      }

      ensureServerDataDir();
      const safeUserKey = rawUserId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "user";
      const hash8 = crypto.createHash("sha256").update(imgBuffer).digest("hex").slice(0, 8);
      const filename = `avatar_${safeUserKey}_${Date.now()}_${hash8}.${ext}`;

      const writeToDir = (dir: string): boolean => {
        try {
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
          }
          try {
            const existingFiles = fs.readdirSync(dir);
            const prefix = `avatar_${safeUserKey}_`;
            for (const f of existingFiles) {
              if (f.startsWith(prefix) && f !== filename) {
                try {
                  fs.unlinkSync(path.join(dir, f));
                } catch {
                  // ignore cleanup errors
                }
              }
            }
          } catch {
            // ignore directory scan errors
          }

          const targetPath = path.join(dir, filename);
          const tmpPath = `${targetPath}.${process.pid}.tmp`;
          fs.writeFileSync(tmpPath, imgBuffer, { mode: 0o644 });
          fs.renameSync(tmpPath, targetPath);
          return true;
        } catch {
          return false;
        }
      };

      const saved =
        writeToDir(AVATARS_DIR) ||
        writeToDir(path.join(TMP_RUNTIME_DATA_DIR, "avatars"));
      if (!saved) {
        throw new Error("Could not write avatar to any writable directory");
      }

      const storageAvatarUrl = await uploadBufferToSupabaseStorage(
        imgBuffer,
        `image/${ext === "jpg" ? "jpeg" : ext}`,
        `avatars/${filename}`
      );
      const avatarUrl = storageAvatarUrl || `/api/avatars/${filename}`;
      const prev = serverDashboardState.userOverrides[rawUserId] || {};
      serverDashboardState.userOverrides[rawUserId] = {
        ...prev,
        id: rawUserId,
        avatar: avatarUrl,
        updatedAt: new Date().toISOString(),
      };
      persistDashboardState();

      res.json({
        ok: true,
        avatarUrl,
        sizeBytes: imgBuffer.length,
        version: serverDashboardState.version,
        storedInSupabase: Boolean(storageAvatarUrl),
      });
    } catch (err) {
      console.error("Failed to save user avatar:", err);
      res.status(500).json({ error: "حدث خطأ أثناء حفظ الصورة على السيرفر." });
    }
  });

  app.get("/api/avatars/:filename", (req, res) => {
    const filename = String(req.params.filename || "").trim();
    if (!/^avatar_[a-zA-Z0-9_-]+_[0-9]+_[a-f0-9]+\.(webp|jpg|png|gif)$/.test(filename)) {
      res.status(400).end();
      return;
    }

    const candidates = [
      path.join(AVATARS_DIR, filename),
      path.join(TMP_RUNTIME_DATA_DIR, "avatars", filename),
    ];
    const existing = candidates.find((p) => fs.existsSync(p));
    if (!existing) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType =
      ext === ".webp"
        ? "image/webp"
        : ext === ".png"
        ? "image/png"
        : ext === ".gif"
        ? "image/gif"
        : "image/jpeg";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    try {
      const fileBuf = fs.readFileSync(existing);
      res.send(fileBuf);
    } catch {
      res.sendFile(existing);
    }
  });

  // Upload & Serve Compressed Moment Post Photos on Server Disk
  app.post("/api/moments/image", async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUserId = sanitizeShortString(body.authorId || body.userId, 128) || "guest";
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";
    const match = imageDataUrl.match(
      /^data:image\/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) {
      res.status(400).json({ error: "صيغة صورة المنشور غير صالحة أو غير مدعومة." });
      return;
    }

    const rawMimeSub = match[1].toLowerCase();
    const ext = rawMimeSub === "jpeg" ? "jpg" : rawMimeSub;
    let imgBuffer: Buffer;
    try {
      imgBuffer = Buffer.from(match[2], "base64");
    } catch {
      res.status(400).json({ error: "تعذر فك تشفير بيانات الصورة." });
      return;
    }

    if (imgBuffer.length === 0 || imgBuffer.length > 420 * 1024) {
      res.status(413).json({
        error: "حجم الصورة بعد الضغط أكبر من الحد المسموح (420KB).",
      });
      return;
    }

    try {
      ensureServerDataDir();
      const safeUserKey = rawUserId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "user";
      const hash8 = crypto.createHash("sha256").update(imgBuffer).digest("hex").slice(0, 8);
      const filename = `moment_${safeUserKey}_${Date.now()}_${hash8}.${ext}`;

      const writeMomentToDir = (dir: string): boolean => {
        try {
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
          }
          const targetPath = path.join(dir, filename);
          const tmpPath = `${targetPath}.${process.pid}.tmp`;
          fs.writeFileSync(tmpPath, imgBuffer, { mode: 0o644 });
          fs.renameSync(tmpPath, targetPath);
          return true;
        } catch {
          return false;
        }
      };

      const saved =
        writeMomentToDir(MOMENTS_IMAGES_DIR) ||
        writeMomentToDir(path.join(TMP_RUNTIME_DATA_DIR, "moments_images"));
      if (!saved) {
        throw new Error("Could not write moment image to any writable directory");
      }

      const storageMomentUrl = await uploadBufferToSupabaseStorage(
        imgBuffer,
        `image/${ext === "jpg" ? "jpeg" : ext}`,
        `moments/${filename}`
      );

      res.json({
        ok: true,
        imageUrl: storageMomentUrl || `/api/moments/images/${filename}`,
        sizeBytes: imgBuffer.length,
        storedInSupabase: Boolean(storageMomentUrl),
      });
    } catch (err) {
      console.error("Failed to save moment image:", err);
      res.status(500).json({ error: "حدث خطأ أثناء حفظ صورة الملاحظة على السيرفر." });
    }
  });

  app.get("/api/moments/images/:filename", (req, res) => {
    const filename = String(req.params.filename || "").trim();
    if (!/^moment_[a-zA-Z0-9_-]+_[0-9]+_[a-f0-9]+\.(webp|jpg|png|gif)$/.test(filename)) {
      res.status(400).end();
      return;
    }

    const candidates = [
      path.join(MOMENTS_IMAGES_DIR, filename),
      path.join(TMP_RUNTIME_DATA_DIR, "moments_images", filename),
    ];
    const existing = candidates.find((p) => fs.existsSync(p));
    if (!existing) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType =
      ext === ".webp"
        ? "image/webp"
        : ext === ".png"
        ? "image/png"
        : ext === ".gif"
        ? "image/gif"
        : "image/jpeg";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.sendFile(existing);
  });

  // Social Moments Posts API (Real Server-Persisted Feed + Live SSE Broadcast to All Users)
  app.post("/api/moments", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const authorId = sanitizeShortString(body.authorId, 128);
    const authorName = sanitizeShortString(body.authorName, 80);
    const content = sanitizeShortString(body.content, 800);
    const topic = sanitizeShortString(body.topic, 40);
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim().slice(0, 350000) : "";
    if (!authorId || !authorName || (!content && !imageUrl)) {
      res.status(400).json({ error: "يرجى كتابة نص أو إرفاق صورة للمنشور." });
      return;
    }
    const post = {
      id: `post_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      authorId,
      authorName,
      authorAvatar: typeof body.authorAvatar === "string" ? body.authorAvatar.trim().slice(0, 4096) : "",
      authorVipLevel: Math.max(0, Math.min(15, Number(body.authorVipLevel) || 0)),
      authorLevel: Math.max(1, Math.min(120, Number(body.authorLevel) || 1)),
      authorCountryFlag: sanitizeShortString(body.authorCountryFlag || "🇸🇦", 16),
      ...(topic ? { topic } : {}),
      content,
      imageUrl: imageUrl || undefined,
      likes: [] as string[],
      comments: [] as Array<{ id: string; userId: string; userName: string; text: string; createdAt: string }>,
      createdAt: new Date().toISOString(),
    };
    serverDashboardState.socialPosts = [post, ...serverDashboardState.socialPosts].slice(0, 100);
    persistDashboardState({
      id: `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      type: "SYNC_SOCIAL_POSTS",
      payload: { socialPosts: serverDashboardState.socialPosts },
      issuedBy: authorId,
      createdAt: Date.now(),
    });
    res.json({ ok: true, post, version: serverDashboardState.version });
  });

  app.post("/api/moments/:id/like", (req, res) => {
    const postId = sanitizeShortString(req.params.id, 128);
    const userId = sanitizeShortString((req.body || {}).userId, 128);
    if (!postId || !userId) {
      res.status(400).json({ error: "بيانات الإعجاب غير مكتملة." });
      return;
    }
    const post = serverDashboardState.socialPosts.find((p) => p.id === postId);
    if (!post) {
      res.status(404).json({ error: "المنشور غير موجود." });
      return;
    }
    if (post.likes.includes(userId)) {
      post.likes = post.likes.filter((id) => id !== userId);
    } else {
      post.likes = [...post.likes, userId].slice(0, 5000);
    }
    persistDashboardState({
      id: `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      type: "SYNC_SOCIAL_POSTS",
      payload: { socialPosts: serverDashboardState.socialPosts },
      issuedBy: userId,
      createdAt: Date.now(),
    });
    res.json({ ok: true, post, version: serverDashboardState.version });
  });

  app.post("/api/moments/:id/comment", (req, res) => {
    const postId = sanitizeShortString(req.params.id, 128);
    const body = (req.body || {}) as Record<string, unknown>;
    const userId = sanitizeShortString(body.userId, 128);
    const userName = sanitizeShortString(body.userName, 80);
    const text = sanitizeShortString(body.text, 400);
    if (!postId || !userId || !text) {
      res.status(400).json({ error: "يرجى كتابة تعليق صالح." });
      return;
    }
    const post = serverDashboardState.socialPosts.find((p) => p.id === postId);
    if (!post) {
      res.status(404).json({ error: "المنشور غير موجود." });
      return;
    }
    post.comments = [
      ...post.comments,
      {
        id: `c_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
        userId,
        userName: userName || "مستخدم",
        text,
        createdAt: new Date().toISOString(),
      },
    ].slice(-80);
    persistDashboardState({
      id: `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      type: "SYNC_SOCIAL_POSTS",
      payload: { socialPosts: serverDashboardState.socialPosts },
      issuedBy: userId,
      createdAt: Date.now(),
    });
    res.json({ ok: true, post, version: serverDashboardState.version });
  });

  app.get("/api/ip", (req, res) => {
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    res.json({ ip });
  });

  // SSRF-Safe CORS Media Proxy for VAP / MP4 / WebM / APNG gift rendering in WebGL
  const isPrivateOrReservedIp = (ip: string): boolean => {
    if (net.isIPv4(ip)) {
      const parts = ip.split(".").map(Number);
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
      if (a >= 224) return true;
      return false;
    }
    if (net.isIPv6(ip)) {
      const lower = ip.toLowerCase();
      if (
        lower === "::1" ||
        lower === "::" ||
        lower.startsWith("fc") ||
        lower.startsWith("fd") ||
        lower.startsWith("fe80:") ||
        lower.startsWith("::ffff:127.") ||
        lower.startsWith("::ffff:10.") ||
        lower.startsWith("::ffff:192.168.") ||
        lower.startsWith("::ffff:169.254.")
      ) {
        return true;
      }
      return false;
    }
    return true;
  };

  app.get("/api/media-proxy", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: "رابط الوسائط غير صالح." });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "صيغة الرابط غير صالحة." });
      return;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      res.status(400).json({ error: "يُسمح فقط بروابط HTTP/HTTPS." });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "metadata.google.internal"
    ) {
      res.status(403).json({ error: "النطاق غير مسموح به." });
      return;
    }

    try {
      const resolved = await dns.lookup(host, { all: true });
      if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
        res.status(403).json({ error: "عنوان الخادم غير مسموح به." });
        return;
      }
    } catch {
      res.status(400).json({ error: "تعذر الوصول إلى النطاق." });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const upstreamHeaders: Record<string, string> = {
        "User-Agent": "AuraVoiceMediaProxy/1.0",
        Accept: "video/*,image/*,application/octet-stream,*/*;q=0.8",
      };
      if (typeof req.headers.range === "string") {
        upstreamHeaders.Range = req.headers.range;
      }

      const upstream = await fetch(parsed.toString(), {
        method: "GET",
        headers: upstreamHeaders,
        redirect: "follow",
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      const ct = (upstream.headers.get("content-type") || "application/octet-stream").toLowerCase();
      const isAllowedType =
        ct.startsWith("video/") ||
        ct.startsWith("image/") ||
        ct.startsWith("audio/") ||
        ct.includes("octet-stream") ||
        ct.includes("mp4") ||
        ct.includes("zip") ||
        ct.includes("svga");
      if (!isAllowedType) {
        res.status(415).json({ error: "نوع الملف غير مدعوم." });
        return;
      }

      const contentLength = Number(upstream.headers.get("content-length") || "0");
      if (contentLength > 45 * 1024 * 1024) {
        res.status(413).json({ error: "حجم الملف أكبر من الحد المسموح." });
        return;
      }

      res.status(upstream.status);
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Content-Type", ct.includes("octet-stream") && rawUrl.toLowerCase().includes("vap") ? "video/mp4" : ct);
      res.setHeader("Cache-Control", "public, max-age=3600");

      const passthroughHeaders = ["content-length", "content-range", "accept-ranges", "etag"];
      passthroughHeaders.forEach((h) => {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      });

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(upstream.body as unknown as import("stream/web").ReadableStream);
      nodeStream.on("error", () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: "تعذر تحميل ملف الوسائط." });
      }
    }
  });

  app.get("/api/voice-server/status", (_req, res) => {
    let activePeersCount = 0;
    let activeSpeakersCount = 0;
    const roomsSummary: { roomId: string; peersCount: number; speakersCount: number }[] = [];

    voiceRooms.forEach((peers, roomId) => {
      let speakers = 0;
      peers.forEach((p) => {
        activePeersCount++;
        if (p.onSeat && !p.muted) {
          activeSpeakersCount++;
          speakers++;
        }
      });
      roomsSummary.push({ roomId, peersCount: peers.size, speakersCount: speakers });
    });

    res.json({
      status: "online",
      engine: "self_hosted_webrtc",
      wsPath: "/ws/voice",
      activeRoomsCount: voiceRooms.size,
      activePeersCount,
      activeSpeakersCount,
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      rooms: roomsSummary,
    });
  });

  // Optional Agora Cloud endpoints (kept clean & secure via official agora-token)
  app.get("/api/agora/status", (_req, res) => {
    const envCert = isValidHex32(process.env.AGORA_APP_CERTIFICATE || "");
    const hasCertificate = isValidHex32(runtimeAgoraCertificate);
    res.json({
      appId: runtimeAgoraAppId,
      hasCertificate,
      certificateSource: envCert ? "env" : hasCertificate ? "runtime" : "none",
      mode: hasCertificate ? "secured_token" : "testing_app_id",
    });
  });

  app.post("/api/agora/certificate", async (req, res) => {
    const authCheck = await verifyAdminAuthToken(req.headers.authorization, req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error || "غير مصرح" });
      return;
    }

    const body = (req.body || {}) as { appId?: unknown; appCertificate?: unknown };
    const nextCert = typeof body.appCertificate === "string" ? body.appCertificate.trim() : "";
    const nextAppId = typeof body.appId === "string" ? body.appId.trim() : "";

    if (nextAppId && !isValidHex32(nextAppId)) {
      res.status(400).json({ error: "معرّف App ID يجب أن يكون 32 حرفاً سداسياً (hex)." });
      return;
    }
    if (nextCert && !isValidHex32(nextCert)) {
      res.status(400).json({ error: "شهادة App Certificate يجب أن تكون 32 حرفاً سداسياً (hex)." });
      return;
    }

    if (nextAppId) runtimeAgoraAppId = nextAppId;
    runtimeAgoraCertificate = nextCert;

    const envCert = isValidHex32(process.env.AGORA_APP_CERTIFICATE || "");
    const hasCertificate = isValidHex32(runtimeAgoraCertificate);
    res.json({
      ok: true,
      appId: runtimeAgoraAppId,
      hasCertificate,
      certificateSource: envCert && nextCert === (process.env.AGORA_APP_CERTIFICATE || "").trim()
        ? "env"
        : hasCertificate
        ? "runtime"
        : "none",
      mode: hasCertificate ? "secured_token" : "testing_app_id",
    });
  });

  app.get("/api/agora/token", (req, res) => {
    const queryAppId = typeof req.query.appId === "string" ? req.query.appId.trim() : "";
    const appId = isValidHex32(queryAppId) ? queryAppId : runtimeAgoraAppId;
    const appCertificate = isValidHex32(runtimeAgoraCertificate) ? runtimeAgoraCertificate : "";
    const channel = sanitizeRoomKey(req.query.channel);
    const uid = sanitizeShortString(req.query.uid || "0", 64) || "0";

    if (!channel) {
      res.status(400).json({ error: "channel is required" });
      return;
    }

    if (!appCertificate) {
      res.json({ mode: "testing", appId, token: null });
      return;
    }

    const tokenExpire = 86400;
    const privilegeExpire = 86400;
    const token = RtcTokenBuilder.buildTokenWithUserAccount(
      appId,
      appCertificate,
      channel,
      uid,
      RtcRole.PUBLISHER,
      tokenExpire,
      privilegeExpire
    );

    res.json({ mode: "secured", appId, token });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === "true" ? false : true,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (
            normalized.endsWith("/index.html") ||
            normalized.endsWith("/sw.js") ||
            normalized.endsWith("/registerSW.js") ||
            normalized.endsWith("/manifest.webmanifest")
          ) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          } else if (normalized.includes("/assets/")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server + Self-Hosted Voice Server running on http://0.0.0.0:${PORT}`);
    void hydrateFromSupabaseOnBoot();
  });
}

startServer();
