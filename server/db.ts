import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CommanderId,
  ExternalIntegrationConfig,
  GameConfig,
  PlayerRecord,
  RoundRecord,
  SellerPublicRecord,
  SellerTransaction,
} from '../src/types/game.ts';
import { computeCommitmentHash, generateRoundOutcome } from './pokerEngine.ts';

export interface SellerInternalRecord extends SellerPublicRecord {
  apiKeyHash: string;
}

export interface ExternalIntegrationInternal
  extends Omit<ExternalIntegrationConfig, 'hasWebhookSecret'> {
  webhookSecret: string;
}

export interface DatabaseSchema {
  adminPasscodeHash: string | null;
  config: GameConfig;
  integration: ExternalIntegrationInternal;
  nextRoundNumber: number;
  nextRoundSeed: string;
  players: PlayerRecord[];
  sellers: SellerInternalRecord[];
  transactions: SellerTransaction[];
  rounds: RoundRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'dynasty-db.json');

function ensureSafeDbPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database file path outside data directory');
  }
  return resolved;
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

export function verifyApiKey(key: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashApiKey(key), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function maskSeller(s: SellerInternalRecord): SellerPublicRecord {
  return {
    id: s.id,
    name: s.name,
    code: s.code,
    apiKeyPrefix: s.apiKeyPrefix,
    coinStock: s.coinStock,
    commissionRate: s.commissionRate,
    totalCharged: s.totalCharged,
    totalDebited: s.totalDebited,
    status: s.status,
    createdAt: s.createdAt,
  };
}

export function maskIntegration(i: ExternalIntegrationInternal): ExternalIntegrationConfig {
  return {
    embedEnabled: i.embedEnabled,
    allowedOrigins: i.allowedOrigins,
    databaseMode: i.databaseMode,
    externalDbUrl: i.externalDbUrl,
    externalServerUrl: i.externalServerUrl,
    hasWebhookSecret: Boolean(i.webhookSecret),
    syncOnEveryRound: i.syncOnEveryRound,
    lastSyncAt: i.lastSyncAt,
    lastSyncStatus: i.lastSyncStatus,
  };
}

function createInitialDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const defaultConfig: GameConfig = {
    globalWinRate: 45,
    commanderRates: {
      cao_cao: 15,
      liu_bei: 15,
      sun_quan: 15,
    },
    distributionMode: 'split_three',
    maxBetSlots: 2,
    multiplier: 2.9,
    roundDurationSec: 20,
    minBet: 100,
    maxBet: 100000,
  };

  const samplePlayers: PlayerRecord[] = [
    {
      id: 'player_1',
      username: 'العقرب',
      balance: 50000,
      totalWagered: 0,
      totalWon: 0,
      roundsPlayed: 0,
      sellerId: 'seller_1',
      createdAt: now,
    },
    {
      id: 'player_2',
      username: 'القيصر',
      balance: 84200,
      totalWagered: 42000,
      totalWon: 51620,
      roundsPlayed: 18,
      sellerId: 'seller_1',
      createdAt: now,
    },
    {
      id: 'player_3',
      username: 'صقر الشام',
      balance: 31500,
      totalWagered: 28000,
      totalWon: 34800,
      roundsPlayed: 14,
      sellerId: 'seller_1',
      createdAt: now,
    },
    {
      id: 'player_4',
      username: 'نجم الخليج',
      balance: 62000,
      totalWagered: 19500,
      totalWon: 23200,
      roundsPlayed: 11,
      sellerId: 'seller_1',
      createdAt: now,
    },
  ];

  // Create initial demo seller with random key hashed on disk
  const demoSellerKey = `slr_${crypto.randomBytes(18).toString('hex')}`;
  const sampleSellers: SellerInternalRecord[] = [
    {
      id: 'seller_1',
      name: 'وكيل النخبة الرئيسي',
      code: 'ELITE-01',
      apiKeyPrefix: `${demoSellerKey.slice(0, 10)}••••`,
      apiKeyHash: hashApiKey(demoSellerKey),
      coinStock: 5000000,
      commissionRate: 5,
      totalCharged: 175000,
      totalDebited: 12000,
      status: 'active',
      createdAt: now,
    },
  ];

  const sampleTransactions: SellerTransaction[] = [
    {
      id: 'tx_seed_1',
      sellerId: 'seller_1',
      sellerName: 'وكيل النخبة الرئيسي',
      playerId: 'player_1',
      playerName: 'العقرب',
      type: 'credit',
      amount: 50000,
      balanceAfter: 50000,
      note: 'رصيد ترحيبي ابتدائي',
      createdAt: now,
    },
  ];

  // Seed 10 authentic historical rounds so the history strip & stats start populated
  const seededRounds: RoundRecord[] = [];
  let roundNum = 429890;
  for (let i = 0; i < 10; i++) {
    const outcome = generateRoundOutcome(roundNum, defaultConfig, {});
    seededRounds.unshift({
      roundNumber: roundNum,
      timestamp: new Date(Date.now() - (10 - i) * 35_000).toISOString(),
      winnerId: outcome.winnerId,
      hands: outcome.hands,
      playerId: 'spectator',
      playerName: 'جولة عامة',
      bets: {},
      totalBet: 0,
      totalPayout: 0,
      houseNet: 0,
      winRateUsed: defaultConfig.globalWinRate,
      playerWon: false,
      sha256Hash: outcome.sha256Hash,
      serverSeed: outcome.serverSeed,
      champions: [
        { playerId: 'player_2', username: 'القيصر', bet: 2000, payout: 5800 },
        { playerId: 'player_3', username: 'صقر الشام', bet: 1000, payout: 2900 },
      ],
    });
    roundNum++;
  }

  return {
    adminPasscodeHash: null,
    config: defaultConfig,
    integration: {
      embedEnabled: true,
      allowedOrigins: ['*'],
      databaseMode: 'builtin',
      externalDbUrl: '',
      externalServerUrl: '',
      webhookSecret: '',
      syncOnEveryRound: false,
      lastSyncAt: null,
      lastSyncStatus: null,
    },
    nextRoundNumber: roundNum,
    nextRoundSeed: crypto.randomBytes(24).toString('hex'),
    players: samplePlayers,
    sellers: sampleSellers,
    transactions: sampleTransactions,
    rounds: seededRounds,
  };
}

let cachedDb: DatabaseSchema | null = null;

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safePath = ensureSafeDbPath(DB_FILE);
  if (fs.existsSync(safePath)) {
    try {
      const raw = fs.readFileSync(safePath, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && parsed.config && Array.isArray(parsed.players)) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Fall through to recreate fresh DB if corrupted
    }
  }
  cachedDb = createInitialDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safePath = ensureSafeDbPath(DB_FILE);
  const tmpPath = ensureSafeDbPath(path.resolve(DATA_DIR, `dynasty-db.${process.pid}.tmp`));
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, safePath);
  cachedDb = db;
}

export function getNextCommitmentHash(db: DatabaseSchema): string {
  return computeCommitmentHash(db.nextRoundSeed);
}

export function computeLast10Percentages(rounds: RoundRecord[]): Record<CommanderId, number> {
  const last10 = rounds.slice(0, 10);
  if (last10.length === 0) {
    return { cao_cao: 33, liu_bei: 34, sun_quan: 33 };
  }
  const counts: Record<CommanderId, number> = { cao_cao: 0, liu_bei: 0, sun_quan: 0 };
  for (const r of last10) {
    counts[r.winnerId] = (counts[r.winnerId] || 0) + 1;
  }
  return {
    cao_cao: Math.round((counts.cao_cao / last10.length) * 100),
    liu_bei: Math.round((counts.liu_bei / last10.length) * 100),
    sun_quan: Math.round((counts.sun_quan / last10.length) * 100),
  };
}
