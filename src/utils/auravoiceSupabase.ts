import { supabase, handleSupabaseError, OperationType } from './supabase';
import type {
  Agency,
  AgoraVoiceConfig,
  AppStripsConfig,
  BettingGameConfig,
  CpBond,
  CpCenterConfig,
  GiftItem,
  GlobalJackpotBannerState,
  HeroBannerItem,
  LuckyGiftConfig,
  RechargeAgent,
  RocketLevelConfig,
  RoomBackground,
  RoomChatMessage,
  RoomEmote,
  RoomLiveEvent,
  SocialPost,
  StaffMember,
  StoreItem,
  Transaction,
  User,
  VipTier,
  VoiceRoom,
} from '../types';

export type Unsubscribe = () => void;

export interface OwnedStoreItemRecordLite {
  itemId: string;
  purchasedAt: string;
  expiresAt: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return VALID_ID_REGEX.test(cleaned)
    ? cleaned
    : `${fallbackPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      out[k] = v.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? stripUndefined(item as Record<string, unknown>)
          : item
      );
    } else if (v && typeof v === 'object' && !(v instanceof Date)) {
      out[k] = stripUndefined(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function logAndSwallow(error: unknown, op: OperationType, table: string): void {
  try {
    handleSupabaseError(error, op, table);
  } catch {
    // Swallowed so background cloud sync never crashes live UI interactions.
  }
}

// ============================================================================
// Payload Sanitizers
// ============================================================================

export function sanitizeGiftPayload(gift: GiftItem): Record<string, unknown> {
  const id = sanitizeId(gift.id, 'gift');
  const rawPrice = Number(gift.coinPrice);
  const safePrice = Number.isFinite(rawPrice)
    ? Math.max(0, Math.min(9007199254740991, Math.floor(rawPrice)))
    : 0;
  const rawDiamonds = Number(gift.diamondReward);
  const safeDiamonds = Number.isFinite(rawDiamonds)
    ? Math.max(0, Math.min(9007199254740991, Math.floor(rawDiamonds)))
    : 0;
  return stripUndefined({
    id,
    name: clampString(gift.name || gift.nameAr, 120, 'Gift'),
    nameAr: clampString(gift.nameAr || gift.name, 120, 'هدية'),
    category: clampString(gift.category, 32, 'luxury'),
    coinPrice: safePrice,
    diamondReward: safeDiamonds,
    icon: clampString(gift.icon, 32, '🎁'),
    imageUrl: clampString(gift.imageUrl || '', 180000),
    videoUrl: clampString(gift.videoUrl || '', 2048),
    soundUrl: clampString(gift.soundUrl || '', 2048),
    effectDurationSec:
      typeof gift.effectDurationSec === 'number' && Number.isFinite(gift.effectDurationSec)
        ? clampNumber(gift.effectDurationSec, 1, 120, 5)
        : undefined,
    accentColor: clampString(gift.accentColor, 32, '#f59e0b'),
    animationType: clampString(gift.animationType, 32, 'svga'),
    soundEffect: clampString(gift.soundEffect, 32, 'fanfare'),
    vipMinLevel:
      typeof gift.vipMinLevel === 'number' ? clampNumber(gift.vipMinLevel, 0, 15, 0) : 0,
    isLucky: Boolean(gift.isLucky),
    isStarterDefault: Boolean(gift.isStarterDefault),
    descriptionAr: clampString(gift.descriptionAr, 400, ''),
    updatedAt: clampString(gift.updatedAt || new Date().toISOString(), 64),
  });
}

export function sanitizeStoreItemPayload(item: StoreItem): Record<string, unknown> {
  const id = sanitizeId(item.id, 'store');
  return stripUndefined({
    id,
    type: clampString(item.type, 24, 'entrance'),
    nameAr: clampString(item.nameAr || item.nameEn, 120, 'عنصر متجر'),
    nameEn: clampString(item.nameEn || item.nameAr, 120, 'Store Item'),
    priceCoins: clampNumber(item.priceCoins, 0, 1000000000, 1000),
    durationDays: clampNumber(item.durationDays, 1, 3650, 30),
    previewUrl: clampString(item.previewUrl || '', 180000),
    videoUrl: clampString(item.videoUrl || '', 2048),
    effectDurationSec:
      typeof item.effectDurationSec === 'number' && Number.isFinite(item.effectDurationSec)
        ? clampNumber(item.effectDurationSec, 1, 120, 6)
        : undefined,
    previewGradient: clampString(item.previewGradient, 160, 'from-amber-400 to-orange-500'),
    icon: clampString(item.icon, 32, '✨'),
    vipLevelReq:
      typeof item.vipLevelReq === 'number' ? clampNumber(item.vipLevelReq, 0, 15, 0) : 0,
    descriptionAr: clampString(item.descriptionAr, 400, ''),
    updatedAt: clampString(item.updatedAt || new Date().toISOString(), 64),
  });
}

export function sanitizeRoomBackgroundPayload(bg: RoomBackground): Record<string, unknown> {
  const id = sanitizeId(bg.id, 'roombg');
  return stripUndefined({
    id,
    nameAr: clampString(bg.nameAr, 120, 'خلفية غرفة'),
    imageUrl: clampString(bg.imageUrl, 2048, ''),
    createdAt: clampString(bg.createdAt || new Date().toISOString().slice(0, 10), 64),
    updatedAt: clampString(bg.updatedAt || new Date().toISOString(), 64),
  });
}

export function sanitizeUserPayload(user: User): Record<string, unknown> {
  const id = sanitizeId(user.id, 'user');
  return stripUndefined({
    id,
    userCode: clampString(user.userCode, 32, '1000000'),
    username: clampString(user.username, 80, id),
    displayName: clampString(user.displayName, 80, 'مستخدم صوتي'),
    avatar:
      typeof user.avatar === 'string' &&
      user.avatar.trim().startsWith('data:') &&
      user.avatar.trim().length > 4096
        ? undefined
        : clampString(user.avatar, 4096, ''),
    coverImage: clampString(user.coverImage, 2048, ''),
    bio: clampString(user.bio, 400, ''),
    age: typeof user.age === 'number' ? clampNumber(user.age, 13, 99, 22) : 22,
    gender: user.gender === 'female' ? 'female' : 'male',
    level: clampNumber(user.level, 1, 200, 1),
    vipLevel: clampNumber(user.vipLevel, 0, 15, 0),
    coins: clampNumber(user.coins, 0, 100000000000, 0),
    diamonds: clampNumber(user.diamonds, 0, 100000000000, 0),
    country: clampString(user.country, 64, 'السعودية'),
    countryFlag: clampString(user.countryFlag, 16, '🇸🇦'),
    followersCount: clampNumber(user.followersCount, 0, 100000000, 0),
    followingCount: clampNumber(user.followingCount, 0, 100000000, 0),
    friendsCount: clampNumber(user.friendsCount, 0, 100000000, 0),
    likesCount: clampNumber(user.likesCount ?? 0, 0, 100000000, 0),
    visitorsCount: clampNumber(user.visitorsCount ?? 0, 0, 100000000, 0),
    agencyId: clampString(user.agencyId || '', 128),
    agencyName: clampString(user.agencyName || '', 120),
    agencyRole: clampString(user.agencyRole || 'none', 24, 'none'),
    activeFrameId: clampString(user.activeFrameId || '', 128),
    activeEntranceId: clampString(user.activeEntranceId || '', 128),
    activeBadgeId: clampString(user.activeBadgeId || '', 128),
    activeBadgeIds: Array.isArray(user.activeBadgeIds)
      ? Array.from(
          new Set(
            user.activeBadgeIds
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .map((x) => clampString(x, 128))
          )
        ).slice(0, 20)
      : user.activeBadgeId
      ? [clampString(user.activeBadgeId, 128)]
      : [],
    activeBubbleId: clampString(user.activeBubbleId || '', 128),
    activeProfileCardId: clampString(user.activeProfileCardId || '', 128),
    isMuted: Boolean(user.isMuted),
    isBanned: Boolean(user.isBanned),
    online: Boolean(user.online),
    createdAt: clampString(user.createdAt || new Date().toISOString().slice(0, 10), 64),
    updatedAt: new Date().toISOString(),
  });
}

export function sanitizeRoomPayload(room: VoiceRoom): Record<string, unknown> {
  const id = sanitizeId(room.id, 'room');
  const seats = Array.isArray(room.seats)
    ? room.seats.slice(0, 24).map((s, idx) =>
        stripUndefined({
          index: clampNumber(s?.index ?? idx, 0, 23, idx),
          userId: s?.userId ? clampString(s.userId, 128) : null,
          userName: s?.userName ? clampString(s.userName, 80) : undefined,
          userAvatar: s?.userAvatar ? clampString(s.userAvatar, 4096) : undefined,
          vipLevel:
            typeof s?.vipLevel === 'number' ? clampNumber(s.vipLevel, 0, 15, 0) : undefined,
          level: typeof s?.level === 'number' ? clampNumber(s.level, 0, 200, 1) : undefined,
          activeFrameId: s?.activeFrameId ? clampString(s.activeFrameId, 128) : undefined,
          heartPoints: clampNumber(s?.heartPoints ?? 0, 0, 100000000000, 0),
          isMuted: Boolean(s?.isMuted),
          isLocked: Boolean(s?.isLocked),
          isReserved: Boolean(s?.isReserved),
          reservedForName: s?.reservedForName ? clampString(s.reservedForName, 80) : undefined,
          isSpeaking: Boolean(s?.isSpeaking),
          audioLevel: clampNumber(s?.audioLevel ?? 0, 0, 100, 0),
        })
      )
    : [];

  return stripUndefined({
    id,
    roomNo: clampString(room.roomNo, 32, '1000'),
    title: clampString(room.title, 120, 'غرفة صوتية'),
    description: clampString(room.description, 400, ''),
    coverImage: clampString(room.coverImage, 2048, ''),
    backgroundId: clampString(room.backgroundId || '', 128),
    backgroundUrl: clampString(room.backgroundUrl || '', 2048),
    category: clampString(room.category, 32, 'chat'),
    type: clampString(room.type, 24, 'public'),
    password: clampString(room.password || '', 64),
    ownerId: clampString(room.ownerId, 128, 'user_current'),
    ownerName: clampString(room.ownerName, 80, 'المالك'),
    ownerAvatar: clampString(room.ownerAvatar, 4096, ''),
    seatCount: clampNumber(room.seatCount, 4, 24, 8),
    seats,
    moderators: Array.isArray(room.moderators)
      ? room.moderators.slice(0, 50).map((m) => clampString(m, 128))
      : [],
    bannedUserIds: Array.isArray(room.bannedUserIds)
      ? room.bannedUserIds.slice(0, 100).map((b) => clampString(b, 128))
      : [],
    onlineViewersCount: clampNumber(room.onlineViewersCount, 0, 1000000, 1),
    totalDiamondsEarned: clampNumber(room.totalDiamondsEarned, 0, 100000000000, 0),
    tags: Array.isArray(room.tags) ? room.tags.slice(0, 10).map((t) => clampString(t, 40)) : [],
    currentMusicTrack: clampString(room.currentMusicTrack || '', 160),
    isLocked: Boolean(room.isLocked),
    announcement: clampString(room.announcement || '', 500),
    updatedAt: new Date().toISOString(),
  });
}

export function sanitizeTransactionPayload(tx: Transaction): Record<string, unknown> {
  const id = sanitizeId(tx.id, 'tx');
  return stripUndefined({
    id,
    userId: clampString(tx.userId, 128, 'user_current'),
    userName: clampString(tx.userName, 80, 'مستخدم'),
    type: clampString(tx.type, 40, 'gift_sent'),
    coinsDelta: clampNumber(tx.coinsDelta, -100000000000, 100000000000, 0),
    diamondsDelta: clampNumber(tx.diamondsDelta, -100000000000, 100000000000, 0),
    details: clampString(tx.details, 500, ''),
    timestamp: clampString(
      tx.timestamp,
      64,
      new Date().toISOString().replace('T', ' ').slice(0, 16)
    ),
    status: clampString(tx.status, 24, 'completed'),
    referenceId: clampString(tx.referenceId || '', 128),
    createdAtMs: Date.now(),
  });
}

export function sanitizeAgencyPayload(agency: Agency): Record<string, unknown> {
  const id = sanitizeId(agency.id, 'agency');
  return stripUndefined({
    id,
    agencyNo: clampString(agency.agencyNo, 32, 'AG-100'),
    name: clampString(agency.name, 120, 'وكالة'),
    logo: clampString(agency.logo, 2048, ''),
    ownerId: clampString(agency.ownerId, 128, ''),
    ownerName: clampString(agency.ownerName, 80, ''),
    hostCount: clampNumber(agency.hostCount, 0, 100000, 0),
    activeHostsCount: clampNumber(agency.activeHostsCount, 0, 100000, 0),
    totalDiamondsEarned: clampNumber(agency.totalDiamondsEarned, 0, 100000000000, 0),
    netProfitsUSD: clampNumber(agency.netProfitsUSD, 0, 1000000000, 0),
    commissionRate: clampNumber(agency.commissionRate, 0, 100, 20),
    status: clampString(agency.status, 24, 'active'),
    targetDiamondsMonthly: clampNumber(agency.targetDiamondsMonthly, 0, 100000000000, 0),
    createdAt: clampString(agency.createdAt, 64, new Date().toISOString().slice(0, 10)),
  });
}

export function sanitizeAgentPayload(agent: RechargeAgent): Record<string, unknown> {
  const id = sanitizeId(agent.id, 'agent');
  return stripUndefined({
    id,
    agentCode: clampString(agent.agentCode, 32, 'AGENT-100'),
    name: clampString(agent.name, 120, 'وكيل شحن'),
    phone: clampString(agent.phone, 40, ''),
    avatar: clampString(agent.avatar, 2048, ''),
    balanceCoins: clampNumber(agent.balanceCoins, 0, 100000000000, 0),
    totalRechargedCoins: clampNumber(agent.totalRechargedCoins, 0, 100000000000, 0),
    totalOperations: clampNumber(agent.totalOperations, 0, 100000000, 0),
    commissionEarnedCoins: clampNumber(agent.commissionEarnedCoins, 0, 100000000000, 0),
    commissionRate: clampNumber(agent.commissionRate, 0, 100, 5),
    status: clampString(agent.status, 24, 'active'),
    ownerUserId: agent.ownerUserId ? clampString(agent.ownerUserId, 128, '') : undefined,
    ownerUserCode: agent.ownerUserCode ? clampString(agent.ownerUserCode, 32, '') : undefined,
  });
}

function sanitizeBettingGamesPayload(games: BettingGameConfig[]): Record<string, unknown>[] {
  return (games || []).slice(0, 30).map((g) =>
    stripUndefined({
      id: sanitizeId(g.id, 'game'),
      nameAr: clampString(g.nameAr, 100, 'لعبة رهان'),
      nameEn: clampString(g.nameEn || '', 100, ''),
      coverUrl: clampString(g.coverUrl || '', 180000, ''),
      winRatePercent: clampNumber(g.winRatePercent, 0, 100, 35),
      enabled: Boolean(g.enabled),
      engine: g.engine || 'fruit_wheel_77',
      foodWheelConfig: g.foodWheelConfig
        ? stripUndefined({
            bettingDurationSec: clampNumber(g.foodWheelConfig.bettingDurationSec, 8, 60, 20),
            chips:
              Array.isArray(g.foodWheelConfig.chips) && g.foodWheelConfig.chips.length === 4
                ? g.foodWheelConfig.chips.map((c) => clampNumber(c, 10, 100000000, 2000))
                : undefined,
            specialEnabled:
              typeof g.foodWheelConfig.specialEnabled === 'boolean'
                ? g.foodWheelConfig.specialEnabled
                : undefined,
            pizzaWeight:
              typeof g.foodWheelConfig.pizzaWeight === 'number'
                ? clampNumber(g.foodWheelConfig.pizzaWeight, 0, 20, 1.5)
                : undefined,
            saladWeight:
              typeof g.foodWheelConfig.saladWeight === 'number'
                ? clampNumber(g.foodWheelConfig.saladWeight, 0, 20, 2.2)
                : undefined,
            multipliers: g.foodWheelConfig.multipliers
              ? stripUndefined(g.foodWheelConfig.multipliers as unknown as Record<string, unknown>)
              : undefined,
          })
        : undefined,
      fruitJackpotConfig: g.fruitJackpotConfig
        ? stripUndefined({
            maxFruitSelections: clampNumber(g.fruitJackpotConfig.maxFruitSelections, 1, 8, 6),
            bonusChance: clampNumber(g.fruitJackpotConfig.bonusChance, 0, 50, 15),
            roundDuration: clampNumber(g.fruitJackpotConfig.roundDuration, 8, 35, 15),
            jackpotBasePool: clampNumber(
              g.fruitJackpotConfig.jackpotBasePool,
              10000,
              1000000000,
              2893571
            ),
          })
        : undefined,
      worldCupConfig: g.worldCupConfig
        ? stripUndefined({
            roundDuration: clampNumber(g.worldCupConfig.roundDuration, 10, 35, 20),
            jackpotChance: clampNumber(g.worldCupConfig.jackpotChance, 0, 30, 9),
            jackpotBasePool: clampNumber(
              g.worldCupConfig.jackpotBasePool,
              10000,
              1000000000,
              13526242
            ),
            multipliers: g.worldCupConfig.multipliers
              ? stripUndefined(g.worldCupConfig.multipliers as unknown as Record<string, unknown>)
              : undefined,
          })
        : undefined,
      lucky77Config: g.lucky77Config
        ? stripUndefined({
            bettingDurationSec: clampNumber(g.lucky77Config.bettingDurationSec, 8, 30, 15),
            lucky77BonusChance: clampNumber(g.lucky77Config.lucky77BonusChance, 0, 50, 15),
            multipliers: g.lucky77Config.multipliers
              ? stripUndefined(g.lucky77Config.multipliers as unknown as Record<string, unknown>)
              : undefined,
          })
        : undefined,
      rouletteConfig: g.rouletteConfig
        ? stripUndefined({
            bettingDurationSec: clampNumber(g.rouletteConfig.bettingDurationSec, 10, 35, 15),
            zeroMultiplier: clampNumber(g.rouletteConfig.zeroMultiplier, 5, 100, 36),
            dozenMultiplier: clampNumber(g.rouletteConfig.dozenMultiplier, 2, 20, 3),
            evenMoneyMultiplier: clampNumber(g.rouletteConfig.evenMoneyMultiplier, 2, 10, 2),
          })
        : undefined,
      dynastyConfig: g.dynastyConfig
        ? stripUndefined({
            roundDurationSec: clampNumber(g.dynastyConfig.roundDurationSec, 10, 45, 20),
            maxBetSlots: g.dynastyConfig.maxBetSlots === 1 ? 1 : 2,
            multiplier: clampNumber(g.dynastyConfig.multiplier, 1.5, 20, 2.9),
            minBet: clampNumber(g.dynastyConfig.minBet, 10, 1000000, 100),
            maxBet: clampNumber(g.dynastyConfig.maxBet, 100, 50000000, 500000),
            distributionMode:
              g.dynastyConfig.distributionMode === 'split_three' ? 'split_three' : 'direct_global',
            commanderRates: g.dynastyConfig.commanderRates
              ? stripUndefined({
                  cao_cao: clampNumber(g.dynastyConfig.commanderRates.cao_cao, 0, 100, 12),
                  liu_bei: clampNumber(g.dynastyConfig.commanderRates.liu_bei, 0, 100, 12),
                  sun_quan: clampNumber(g.dynastyConfig.commanderRates.sun_quan, 0, 100, 11),
                })
              : undefined,
          })
        : undefined,
      createdAt: clampString(g.createdAt || new Date().toISOString().slice(0, 10), 64, ''),
      updatedAt: clampString(g.updatedAt || new Date().toISOString(), 64, ''),
    })
  );
}

// ============================================================================
// Generic Table Upsert/Delete Helpers (Parameterized via supabase-js)
// ============================================================================

async function upsertRow(
  table: string,
  id: string,
  data: Record<string, unknown>,
  extraCols?: Record<string, unknown>
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const row = {
      id,
      data,
      updated_at: new Date().toISOString(),
      ...(extraCols || {}),
    };
    const { error } = await supabase.from(table).upsert(row, { onConflict: 'id' });
    if (error) {
      logAndSwallow(error, OperationType.WRITE, table);
      return false;
    }
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, table);
    return false;
  }
}

async function deleteRow(table: string, id: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      logAndSwallow(error, OperationType.DELETE, table);
      return false;
    }
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, table);
    return false;
  }
}

async function upsertAppSetting(key: string, data: Record<string, unknown>): Promise<boolean> {
  return upsertRow('app_settings', key, data);
}

// ============================================================================
// Write Operations
// ============================================================================

export async function saveGiftToSupabase(gift: GiftItem): Promise<boolean> {
  const id = sanitizeId(gift.id, 'gift');
  return upsertRow('gifts', id, sanitizeGiftPayload({ ...gift, id }));
}

export async function deleteGiftFromSupabase(giftId: string): Promise<boolean> {
  return deleteRow('gifts', sanitizeId(giftId, 'gift'));
}

export async function saveStoreItemToSupabase(item: StoreItem): Promise<boolean> {
  const id = sanitizeId(item.id, 'store');
  return upsertRow('store_items', id, sanitizeStoreItemPayload({ ...item, id }));
}

export async function deleteStoreItemFromSupabase(itemId: string): Promise<boolean> {
  return deleteRow('store_items', sanitizeId(itemId, 'store'));
}

export async function saveRoomBackgroundToSupabase(bg: RoomBackground): Promise<boolean> {
  const id = sanitizeId(bg.id, 'roombg');
  return upsertRow('room_backgrounds', id, sanitizeRoomBackgroundPayload({ ...bg, id }));
}

export async function deleteRoomBackgroundFromSupabase(bgId: string): Promise<boolean> {
  return deleteRow('room_backgrounds', sanitizeId(bgId, 'roombg'));
}

export async function saveUserToSupabase(user: User): Promise<boolean> {
  const id = sanitizeId(user.id, 'user');
  return upsertRow('users', id, sanitizeUserPayload({ ...user, id }));
}

export async function deleteUserFromSupabase(userId: string): Promise<boolean> {
  const id = sanitizeId(userId, 'user');
  await deleteRow('user_inventories', id);
  return deleteRow('users', id);
}

export async function saveUserInventoryToSupabase(
  userId: string,
  payload: {
    bagGifts?: Record<string, number>;
    ownedStoreItems?: Record<string, OwnedStoreItemRecordLite>;
  }
): Promise<boolean> {
  if (!supabase) return false;
  const id = sanitizeId(userId, 'user');
  try {
    const { data: existing } = await supabase
      .from('user_inventories')
      .select('data')
      .eq('id', id)
      .maybeSingle();
    const prevData =
      existing && existing.data && typeof existing.data === 'object'
        ? (existing.data as Record<string, unknown>)
        : {};
    const merged = stripUndefined({
      ...prevData,
      userId: id,
      ...(payload.bagGifts !== undefined ? { bagGifts: payload.bagGifts } : {}),
      ...(payload.ownedStoreItems !== undefined
        ? { ownedStoreItems: payload.ownedStoreItems }
        : {}),
      updatedAt: new Date().toISOString(),
    });
    return upsertRow('user_inventories', id, merged);
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, 'user_inventories');
    return false;
  }
}

export async function saveRoomToSupabase(room: VoiceRoom): Promise<boolean> {
  const id = sanitizeId(room.id, 'room');
  return upsertRow('rooms', id, sanitizeRoomPayload({ ...room, id }));
}

export async function deleteRoomFromSupabase(roomId: string): Promise<boolean> {
  return deleteRow('rooms', sanitizeId(roomId, 'room'));
}

export async function saveRoomMessageToSupabase(
  roomId: string,
  msg: RoomChatMessage
): Promise<boolean> {
  const cleanRoomId = sanitizeId(roomId, 'room');
  const cleanMsgId = sanitizeId(msg.id, 'msg');
  const createdAtMs = Date.now();
  return upsertRow(
    'room_messages',
    cleanMsgId,
    stripUndefined({
      id: cleanMsgId,
      roomId: cleanRoomId,
      senderId: clampString(msg.senderId, 128, 'system'),
      senderName: clampString(msg.senderName, 80, 'مستخدم'),
      senderAvatar: clampString(msg.senderAvatar || '', 4096),
      vipLevel: clampNumber(msg.vipLevel, 0, 15, 0),
      level: clampNumber(msg.level, 0, 200, 1),
      text: msg.text ? clampString(msg.text, 1000) : undefined,
      isSystem: Boolean(msg.isSystem),
      giftData: msg.giftData,
      liveEvent: msg.liveEvent,
      timestamp: clampString(msg.timestamp, 32, ''),
      createdAtMs,
    }),
    { room_id: cleanRoomId, created_at_ms: createdAtMs }
  );
}

export async function publishRoomLiveEventToSupabase(
  roomId: string,
  event: RoomLiveEvent
): Promise<boolean> {
  const cleanRoomId = sanitizeId(roomId, 'room');
  const cleanEventId = sanitizeId(event.id, 'evt');
  const createdAtMs = typeof event.createdAt === 'number' ? event.createdAt : Date.now();
  return upsertRow(
    'room_live_events',
    cleanEventId,
    stripUndefined({
      ...event,
      id: cleanEventId,
      roomId: cleanRoomId,
      createdAt: createdAtMs,
    }),
    { room_id: cleanRoomId, created_at_ms: createdAtMs }
  );
}

export async function saveTransactionToSupabase(tx: Transaction): Promise<boolean> {
  const id = sanitizeId(tx.id, 'tx');
  const payload = sanitizeTransactionPayload({ ...tx, id });
  return upsertRow('transactions', id, payload, {
    user_id: String(payload.userId || ''),
    created_at_ms: Number(payload.createdAtMs) || Date.now(),
  });
}

export async function saveAgencyToSupabase(agency: Agency): Promise<boolean> {
  const id = sanitizeId(agency.id, 'agency');
  return upsertRow('agencies', id, sanitizeAgencyPayload({ ...agency, id }));
}

export async function saveAgentToSupabase(agent: RechargeAgent): Promise<boolean> {
  const id = sanitizeId(agent.id, 'agent');
  return upsertRow('agents', id, sanitizeAgentPayload({ ...agent, id }));
}

export async function saveStripsConfigToSupabase(cfg: AppStripsConfig): Promise<boolean> {
  return upsertAppSetting(
    'stripsConfig',
    stripUndefined({
      stripsConfig: stripUndefined(cfg as unknown as Record<string, unknown>),
      updatedAt: cfg.updatedAt || new Date().toISOString(),
    })
  );
}

export async function saveLuckyConfigToSupabase(cfg: LuckyGiftConfig): Promise<boolean> {
  return upsertAppSetting(
    'luckyConfig',
    stripUndefined({
      winRatePercent: clampNumber(cfg.winRatePercent, 0, 100, 75),
      lowMultiplierWeight: clampNumber(cfg.lowMultiplierWeight, 0, 100, 70),
      midMultiplierWeight: clampNumber(cfg.midMultiplierWeight, 0, 100, 22),
      highMultiplierWeight: clampNumber(cfg.highMultiplierWeight, 0, 100, 8),
      megaComboThreshold: clampNumber(cfg.megaComboThreshold, 1000, 1000000000, 1000000),
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveBettingGamesToSupabase(games: BettingGameConfig[]): Promise<boolean> {
  return upsertAppSetting(
    'gamesConfig',
    stripUndefined({
      games: sanitizeBettingGamesPayload(games),
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveRocketLevelsToSupabase(levels: RocketLevelConfig[]): Promise<boolean> {
  const cleanLevels = (levels || []).slice(0, 10).map((lvl, idx) =>
    stripUndefined({
      level: clampNumber(lvl.level, 1, 10, idx + 1),
      nameAr: clampString(lvl.nameAr, 60, `المستوى ${idx + 1}`),
      icon: clampString(lvl.icon, 16, '🚀'),
      targetCoins: clampNumber(lvl.targetCoins, 100, 1000000000, 10000),
      rewardCoins: clampNumber(lvl.rewardCoins, 0, 1000000000, 5000),
      accent: clampString(lvl.accent, 64, 'from-sky-400 to-indigo-500'),
    })
  );
  return upsertAppSetting(
    'rocketConfig',
    stripUndefined({
      levels: cleanLevels,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveAdminUserIdsToSupabase(adminUserIds: string[]): Promise<boolean> {
  const cleanIds = Array.from(
    new Set(
      (adminUserIds || [])
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim().replace(/[^a-zA-Z0-9_-]/g, ''))
        .filter((id) => id.length >= 1 && id.length <= 128)
    )
  ).slice(0, 100);
  return upsertAppSetting(
    'adminRoles',
    stripUndefined({
      adminUserIds: cleanIds,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveAgoraConfigToSupabase(cfg: AgoraVoiceConfig): Promise<boolean> {
  return upsertAppSetting(
    'agoraConfig',
    stripUndefined({
      provider: cfg.provider === 'agora' ? 'agora' : 'self_hosted',
      appId: clampString(cfg.appId, 128, ''),
      rtcToken: clampString(cfg.rtcToken || '', 2048, ''),
      note: clampString(cfg.note || '', 300, ''),
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveGlobalJackpotToSupabase(
  banner: GlobalJackpotBannerState
): Promise<boolean> {
  return upsertAppSetting('jackpot', stripUndefined({ ...banner }));
}

export async function saveVipTiersToSupabase(tiers: VipTier[]): Promise<boolean> {
  const cleanTiers = (tiers || []).slice(0, 20).map((t, idx) =>
    stripUndefined({
      ...t,
      level: clampNumber(t.level, 1, 20, idx + 1),
      nameAr: clampString(t.nameAr, 64, `VIP ${idx + 1}`),
      nameEn: clampString(t.nameEn, 64, `VIP ${idx + 1}`),
      coinCostMonthly: clampNumber(t.coinCostMonthly, 0, 1000000000, 10000),
      enabled: t.enabled !== false,
    })
  );
  return upsertAppSetting(
    'vipTiers',
    stripUndefined({
      tiers: cleanTiers,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function saveHeroBannersToSupabase(banners: HeroBannerItem[]): Promise<boolean> {
  const cleanBanners = (banners || []).slice(0, 30).map((b, idx) =>
    stripUndefined({
      id: sanitizeId(b.id, `banner_${idx + 1}`),
      title: typeof b.title === 'string' ? b.title.trim().slice(0, 120) : '',
      subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim().slice(0, 220) : '',
      badge: typeof b.badge === 'string' ? b.badge.trim().slice(0, 48) : '',
      imageUrl: clampString(b.imageUrl, 200000, ''),
      actionModal: clampString(b.actionModal, 32, 'none'),
      enabled: b.enabled !== false,
      order: clampNumber(b.order, 0, 999, idx + 1),
      updatedAt: clampString(b.updatedAt || new Date().toISOString(), 64, ''),
    })
  );
  return upsertAppSetting(
    'heroBanners',
    stripUndefined({
      banners: cleanBanners,
      updatedAt: new Date().toISOString(),
    })
  );
}

// ============================================================================
// Full Seed / Push Utility
// ============================================================================

export async function seedAllAppDataToSupabase(params: {
  gifts: GiftItem[];
  storeItems: StoreItem[];
  roomBackgrounds: RoomBackground[];
  rooms: VoiceRoom[];
  users: User[];
  agencies: Agency[];
  agents: RechargeAgent[];
  luckyConfig: LuckyGiftConfig;
  agoraConfig: AgoraVoiceConfig;
  onlyIfEmpty?: boolean;
}): Promise<{ ok: boolean; syncedCounts: Record<string, number>; errorMessage?: string }> {
  const syncedCounts = {
    gifts: 0,
    storeItems: 0,
    roomBackgrounds: 0,
    rooms: 0,
    users: 0,
    agencies: 0,
    agents: 0,
  };

  if (!supabase) {
    return {
      ok: false,
      syncedCounts,
      errorMessage: 'مفتاح VITE_SUPABASE_ANON_KEY غير مضبوط بعد.',
    };
  }

  try {
    if (params.onlyIfEmpty) {
      const { count } = await supabase.from('gifts').select('id', { count: 'exact', head: true });
      if ((count || 0) > 0) {
        return { ok: true, syncedCounts };
      }
    }

    const now = new Date().toISOString();
    const batchUpsert = async (
      table: string,
      items: Array<{ id: string; data: Record<string, unknown> }>
    ) => {
      if (items.length === 0) return 0;
      const rows = items.map((it) => ({ id: it.id, data: it.data, updated_at: now }));
      const { error } = await supabase!.from(table).upsert(rows, { onConflict: 'id' });
      if (error) throw error;
      return rows.length;
    };

    syncedCounts.gifts = await batchUpsert(
      'gifts',
      params.gifts
        .slice(0, 120)
        .filter((g) => Boolean(g?.id))
        .map((g) => {
          const id = sanitizeId(g.id, 'gift');
          return { id, data: sanitizeGiftPayload({ ...g, id }) };
        })
    );

    syncedCounts.storeItems = await batchUpsert(
      'store_items',
      params.storeItems
        .slice(0, 100)
        .filter((s) => Boolean(s?.id))
        .map((s) => {
          const id = sanitizeId(s.id, 'store');
          return { id, data: sanitizeStoreItemPayload({ ...s, id }) };
        })
    );

    syncedCounts.roomBackgrounds = await batchUpsert(
      'room_backgrounds',
      params.roomBackgrounds
        .slice(0, 60)
        .filter((b) => Boolean(b?.id))
        .map((b) => {
          const id = sanitizeId(b.id, 'roombg');
          return { id, data: sanitizeRoomBackgroundPayload({ ...b, id }) };
        })
    );

    syncedCounts.rooms = await batchUpsert(
      'rooms',
      params.rooms
        .slice(0, 40)
        .filter((r) => Boolean(r?.id))
        .map((r) => {
          const id = sanitizeId(r.id, 'room');
          return { id, data: sanitizeRoomPayload({ ...r, id }) };
        })
    );

    syncedCounts.users = await batchUpsert(
      'users',
      params.users
        .slice(0, 40)
        .filter((u) => Boolean(u?.id))
        .map((u) => {
          const id = sanitizeId(u.id, 'user');
          return { id, data: sanitizeUserPayload({ ...u, id }) };
        })
    );

    syncedCounts.agencies = await batchUpsert(
      'agencies',
      params.agencies
        .slice(0, 30)
        .filter((a) => Boolean(a?.id))
        .map((a) => {
          const id = sanitizeId(a.id, 'agency');
          return { id, data: sanitizeAgencyPayload({ ...a, id }) };
        })
    );

    syncedCounts.agents = await batchUpsert(
      'agents',
      params.agents
        .slice(0, 30)
        .filter((a) => Boolean(a?.id))
        .map((a) => {
          const id = sanitizeId(a.id, 'agent');
          return { id, data: sanitizeAgentPayload({ ...a, id }) };
        })
    );

    await saveLuckyConfigToSupabase(params.luckyConfig);
    await saveAgoraConfigToSupabase(params.agoraConfig);

    return { ok: true, syncedCounts };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    logAndSwallow(error, OperationType.WRITE, 'batch_seed');
    return {
      ok: false,
      syncedCounts,
      errorMessage: rawMsg,
    };
  }
}

// ============================================================================
// Real-Time Supabase Subscriptions (Initial Fetch + Postgres Realtime)
// ============================================================================

function subscribeTable<T>(
  table: string,
  mapRow: (id: string, data: Record<string, unknown>) => T | null,
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
  sortFn?: (a: T, b: T) => number
): Unsubscribe {
  if (!supabase) return () => {};

  let active = true;
  const fetchAll = async () => {
    try {
      const { data, error } = await supabase!.from(table).select('id,data');
      if (error) {
        onError?.(error);
        logAndSwallow(error, OperationType.LIST, table);
        return;
      }
      if (!active || !Array.isArray(data)) return;
      const items: T[] = [];
      for (const row of data) {
        const mapped = mapRow(String(row.id), (row.data || {}) as Record<string, unknown>);
        if (mapped) items.push(mapped);
      }
      if (sortFn) items.sort(sortFn);
      onData(items);
    } catch (error) {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, table);
    }
  };

  void fetchAll();

  const channel = supabase
    .channel(`rt_${table}_${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
      void fetchAll();
    })
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export function subscribeGiftsCollection(
  onData: (gifts: GiftItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<GiftItem>(
    'gifts',
    (id, d) => {
      if (!d || (!d.nameAr && !d.name)) return null;
      return {
        id,
        name: String(d.name || d.nameAr || ''),
        nameAr: String(d.nameAr || d.name || ''),
        category: (d.category || 'luxury') as GiftItem['category'],
        coinPrice: Number(d.coinPrice) || 100,
        diamondReward: Number(d.diamondReward) || 0,
        icon: String(d.icon || '🎁'),
        imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
        videoUrl: typeof d.videoUrl === 'string' && d.videoUrl ? d.videoUrl : undefined,
        soundUrl: typeof d.soundUrl === 'string' && d.soundUrl ? d.soundUrl : undefined,
        effectDurationSec:
          typeof d.effectDurationSec === 'number' ? d.effectDurationSec : undefined,
        accentColor: String(d.accentColor || '#f59e0b'),
        animationType: (d.animationType || 'svga') as GiftItem['animationType'],
        soundEffect: (d.soundEffect || 'fanfare') as GiftItem['soundEffect'],
        vipMinLevel: typeof d.vipMinLevel === 'number' ? d.vipMinLevel : undefined,
        isLucky: Boolean(d.isLucky),
        isStarterDefault: Boolean(d.isStarterDefault),
        descriptionAr: String(d.descriptionAr || ''),
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      };
    },
    onData,
    onError,
    (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

export function subscribeStoreItemsCollection(
  onData: (items: StoreItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<StoreItem>(
    'store_items',
    (id, d) => {
      if (!d || (!d.nameAr && !d.nameEn)) return null;
      return {
        id,
        type: (d.type || 'entrance') as StoreItem['type'],
        nameAr: String(d.nameAr || d.nameEn || ''),
        nameEn: String(d.nameEn || d.nameAr || ''),
        priceCoins: Number(d.priceCoins) || 0,
        durationDays: Number(d.durationDays) || 30,
        previewUrl: String(d.previewUrl || ''),
        videoUrl: typeof d.videoUrl === 'string' && d.videoUrl ? d.videoUrl : undefined,
        effectDurationSec:
          typeof d.effectDurationSec === 'number' ? d.effectDurationSec : undefined,
        previewGradient: String(d.previewGradient || 'from-amber-400 to-orange-500'),
        icon: String(d.icon || '✨'),
        vipLevelReq: typeof d.vipLevelReq === 'number' ? d.vipLevelReq : undefined,
        descriptionAr: String(d.descriptionAr || ''),
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      };
    },
    onData,
    onError,
    (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

export function subscribeRoomBackgroundsCollection(
  onData: (items: RoomBackground[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<RoomBackground>(
    'room_backgrounds',
    (id, d) => {
      if (!d || !d.imageUrl) return null;
      return {
        id,
        nameAr: String(d.nameAr || 'خلفية غرفة'),
        imageUrl: String(d.imageUrl),
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      };
    },
    onData,
    onError,
    (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

export function subscribeRoomsCollection(
  onData: (rooms: VoiceRoom[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<VoiceRoom>(
    'rooms',
    (id, d) => {
      if (!d || !d.title) return null;
      return {
        ...(d as unknown as VoiceRoom),
        id,
        seats: Array.isArray(d.seats) ? d.seats : [],
        moderators: Array.isArray(d.moderators) ? d.moderators : [],
        bannedUserIds: Array.isArray(d.bannedUserIds) ? d.bannedUserIds : [],
        tags: Array.isArray(d.tags) ? d.tags : [],
      };
    },
    onData,
    onError
  );
}

export function subscribeUsersCollection(
  onData: (users: User[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<User>(
    'users',
    (id, d) => {
      if (!d || !d.displayName) return null;
      return {
        ...(d as unknown as User),
        id,
      };
    },
    onData,
    onError
  );
}

export function subscribeUserPrivateInventory(
  userId: string,
  onData: (data: {
    bagGifts?: Record<string, number>;
    ownedStoreItems?: Record<string, OwnedStoreItemRecordLite>;
  }) => void
): Unsubscribe {
  if (!supabase) return () => {};
  const id = sanitizeId(userId, 'user');
  let active = true;

  const fetchOne = async () => {
    try {
      const { data, error } = await supabase!
        .from('user_inventories')
        .select('data')
        .eq('id', id)
        .maybeSingle();
      if (error || !active || !data?.data) return;
      const d = data.data as Record<string, unknown>;
      onData({
        bagGifts:
          d.bagGifts && typeof d.bagGifts === 'object'
            ? (d.bagGifts as Record<string, number>)
            : undefined,
        ownedStoreItems:
          d.ownedStoreItems && typeof d.ownedStoreItems === 'object'
            ? (d.ownedStoreItems as Record<string, OwnedStoreItemRecordLite>)
            : undefined,
      });
    } catch (error) {
      logAndSwallow(error, OperationType.GET, 'user_inventories');
    }
  };

  void fetchOne();

  const channel = supabase
    .channel(`rt_inv_${id}_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user_inventories', filter: `id=eq.${id}` },
      () => void fetchOne()
    )
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export function subscribeAgenciesCollection(onData: (list: Agency[]) => void): Unsubscribe {
  return subscribeTable<Agency>('agencies', (id, d) =>
    d && d.name ? { ...(d as unknown as Agency), id } : null,
    onData
  );
}

export function subscribeAgentsCollection(onData: (list: RechargeAgent[]) => void): Unsubscribe {
  return subscribeTable<RechargeAgent>('agents', (id, d) =>
    d && d.name ? { ...(d as unknown as RechargeAgent), id } : null,
    onData
  );
}

export function subscribeTransactionsCollection(
  onData: (list: Transaction[]) => void
): Unsubscribe {
  if (!supabase) return () => {};
  let active = true;

  const fetchLatest = async () => {
    try {
      const { data, error } = await supabase!
        .from('transactions')
        .select('id,data')
        .order('created_at_ms', { ascending: false })
        .limit(120);
      if (error || !active || !Array.isArray(data)) return;
      const list: Transaction[] = [];
      for (const row of data) {
        const d = row.data as Record<string, unknown>;
        if (d && d.userId) {
          list.push({ ...(d as unknown as Transaction), id: String(row.id) });
        }
      }
      onData(list);
    } catch (error) {
      logAndSwallow(error, OperationType.LIST, 'transactions');
    }
  };

  void fetchLatest();

  const channel = supabase
    .channel(`rt_tx_${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
      void fetchLatest();
    })
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export function subscribeAppSettings(handlers: {
  onLuckyConfig: (cfg: Partial<LuckyGiftConfig>) => void;
  onAgoraConfig: (cfg: Partial<AgoraVoiceConfig>) => void;
  onJackpot: (banner: GlobalJackpotBannerState) => void;
  onGamesConfig?: (games: BettingGameConfig[]) => void;
  onRocketLevels?: (levels: RocketLevelConfig[]) => void;
  onAdminUserIds?: (ids: string[]) => void;
  onVipTiers?: (tiers: VipTier[]) => void;
  onHeroBanners?: (banners: HeroBannerItem[]) => void;
  onStripsConfig?: (cfg: Partial<AppStripsConfig>) => void;
  onCpConfig?: (cfg: Partial<CpCenterConfig>) => void;
}): Unsubscribe {
  if (!supabase) return () => {};
  let active = true;

  const applySetting = (key: string, d: Record<string, unknown>) => {
    if (!d || typeof d !== 'object') return;
    if (key === 'luckyConfig') handlers.onLuckyConfig(d as Partial<LuckyGiftConfig>);
    else if (key === 'agoraConfig') handlers.onAgoraConfig(d as Partial<AgoraVoiceConfig>);
    else if (key === 'jackpot') {
      const b = d as unknown as GlobalJackpotBannerState;
      if (b?.id && b?.winnerName) handlers.onJackpot(b);
    } else if (key === 'gamesConfig' && handlers.onGamesConfig && Array.isArray(d.games)) {
      handlers.onGamesConfig(d.games as BettingGameConfig[]);
    } else if (
      key === 'rocketConfig' &&
      handlers.onRocketLevels &&
      Array.isArray(d.levels) &&
      d.levels.length > 0
    ) {
      handlers.onRocketLevels(d.levels as RocketLevelConfig[]);
    } else if (
      key === 'adminRoles' &&
      handlers.onAdminUserIds &&
      Array.isArray(d.adminUserIds)
    ) {
      const clean = d.adminUserIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .slice(0, 100);
      handlers.onAdminUserIds(clean);
    } else if (
      key === 'vipTiers' &&
      handlers.onVipTiers &&
      Array.isArray(d.tiers) &&
      d.tiers.length > 0
    ) {
      handlers.onVipTiers(d.tiers as VipTier[]);
    } else if (key === 'heroBanners' && handlers.onHeroBanners && Array.isArray(d.banners)) {
      handlers.onHeroBanners(d.banners as HeroBannerItem[]);
    } else if (
      key === 'stripsConfig' &&
      handlers.onStripsConfig &&
      d.stripsConfig &&
      typeof d.stripsConfig === 'object'
    ) {
      handlers.onStripsConfig(d.stripsConfig as Partial<AppStripsConfig>);
    } else if (key === 'cpConfig' && handlers.onCpConfig) {
      handlers.onCpConfig(d as Partial<CpCenterConfig>);
    }
  };

  const fetchAll = async () => {
    try {
      const { data, error } = await supabase!.from('app_settings').select('id,data');
      if (error || !active || !Array.isArray(data)) return;
      for (const row of data) {
        applySetting(String(row.id), (row.data || {}) as Record<string, unknown>);
      }
    } catch (error) {
      logAndSwallow(error, OperationType.LIST, 'app_settings');
    }
  };

  void fetchAll();

  const channel = supabase
    .channel(`rt_settings_${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, (payload) => {
      const row = payload.new as { id?: string; data?: Record<string, unknown> } | null;
      if (row?.id && row.data) {
        applySetting(row.id, row.data);
      } else {
        void fetchAll();
      }
    })
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export function subscribeRoomMessagesAndEvents(
  roomId: string,
  onMessages: (messages: RoomChatMessage[]) => void,
  onLiveEvent: (event: RoomLiveEvent) => void
): Unsubscribe {
  if (!supabase) return () => {};
  const cleanRoomId = sanitizeId(roomId, 'room');
  const seenEventIds = new Set<string>();
  const joinedAt = Date.now() - 2500;
  let active = true;

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase!
        .from('room_messages')
        .select('id,data')
        .eq('room_id', cleanRoomId)
        .order('created_at_ms', { ascending: false })
        .limit(60);
      if (error || !active || !Array.isArray(data)) return;
      const list = data
        .map((row) => ({ ...(row.data as unknown as RoomChatMessage), id: String(row.id) }))
        .reverse();
      onMessages(list);
    } catch (error) {
      logAndSwallow(error, OperationType.LIST, 'room_messages');
    }
  };

  void fetchMessages();

  const channel = supabase
    .channel(`rt_room_${cleanRoomId}_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_messages',
        filter: `room_id=eq.${cleanRoomId}`,
      },
      () => void fetchMessages()
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'room_live_events',
        filter: `room_id=eq.${cleanRoomId}`,
      },
      (payload) => {
        const row = payload.new as { id?: string; data?: RoomLiveEvent } | null;
        const ev = row?.data;
        if (!ev?.id || seenEventIds.has(ev.id)) return;
        seenEventIds.add(ev.id);
        if (typeof ev.createdAt === 'number' && ev.createdAt >= joinedAt) {
          onLiveEvent(ev);
        }
      }
    )
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

// ============================================================================
// Room Emotes, Social Posts (Moments), CP Center, & Staff Sync
// ============================================================================

export async function saveRoomEmoteToSupabase(emote: RoomEmote): Promise<boolean> {
  const id = sanitizeId(emote.id, 'emote');
  const payload = stripUndefined({
    id,
    nameAr: clampString(emote.nameAr, 80, 'إيموشن'),
    url: clampString(emote.url, 200000, ''),
    category: clampString(emote.category, 48, 'متحرك'),
    kind: emote.kind,
    durationSec: emote.durationSec,
    createdAt: clampString(emote.createdAt || new Date().toISOString().slice(0, 10), 64, ''),
    updatedAt: new Date().toISOString(),
  });
  return upsertRow('room_emotes', id, payload);
}

export async function deleteRoomEmoteFromSupabase(emoteId: string): Promise<boolean> {
  return deleteRow('room_emotes', emoteId);
}

export function subscribeRoomEmotesCollection(
  onData: (emotes: RoomEmote[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<RoomEmote>(
    'room_emotes',
    (id, data) => ({ ...(data as unknown as RoomEmote), id }),
    onData,
    onError
  );
}

export async function saveCpConfigToSupabase(cfg: CpCenterConfig): Promise<boolean> {
  return upsertAppSetting(
    'cpConfig',
    stripUndefined({
      designatedGiftId: clampString(cfg.designatedGiftId, 128, ''),
      updatedAt: cfg.updatedAt || new Date().toISOString(),
    })
  );
}

export async function saveCpBondToSupabase(bond: CpBond): Promise<boolean> {
  const id = sanitizeId(bond.id, 'cp');
  const safePoints = clampNumber(bond.points, 0, 100000000000, 0);
  const payload = stripUndefined({
    id,
    user1Id: clampString(bond.user1Id, 128, ''),
    user1Name: clampString(bond.user1Name, 80, ''),
    user1Avatar: clampString(bond.user1Avatar, 200000, ''),
    user2Id: clampString(bond.user2Id, 128, ''),
    user2Name: clampString(bond.user2Name, 80, ''),
    user2Avatar: clampString(bond.user2Avatar, 200000, ''),
    giftId: bond.giftId ? clampString(bond.giftId, 128, '') : undefined,
    giftName: bond.giftName ? clampString(bond.giftName, 80, '') : undefined,
    giftIcon: bond.giftIcon ? clampString(bond.giftIcon, 16, '') : undefined,
    giftImageUrl: bond.giftImageUrl ? clampString(bond.giftImageUrl, 200000, '') : undefined,
    roomTitle: bond.roomTitle ? clampString(bond.roomTitle, 80, '') : undefined,
    points: safePoints,
    level: clampNumber(bond.level, 1, 99, 1),
    createdAt: bond.createdAt || new Date().toISOString(),
    updatedAt: bond.updatedAt || new Date().toISOString(),
  });
  return upsertRow('cp_bonds', id, payload, { points: safePoints });
}

export async function deleteCpBondFromSupabase(bondId: string): Promise<boolean> {
  return deleteRow('cp_bonds', bondId);
}

export function subscribeCpBondsCollection(
  onData: (bonds: CpBond[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!supabase) return () => {};
  let active = true;

  const fetchAll = async () => {
    try {
      const { data, error } = await supabase!
        .from('cp_bonds')
        .select('id,data,points')
        .order('points', { ascending: false })
        .limit(100);
      if (error) {
        onError?.(error);
        logAndSwallow(error, OperationType.LIST, 'cp_bonds');
        return;
      }
      if (!active || !Array.isArray(data)) return;
      onData(
        data.map((row) => ({
          ...(row.data as unknown as CpBond),
          id: String(row.id),
        }))
      );
    } catch (error) {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'cp_bonds');
    }
  };

  void fetchAll();

  const channel = supabase
    .channel(`rt_cp_bonds_${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cp_bonds' }, () => {
      void fetchAll();
    })
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export async function saveSocialPostToSupabase(post: SocialPost): Promise<boolean> {
  const id = sanitizeId(post.id, 'post');
  const createdMs = Date.parse(post.createdAt || '') || Date.now();
  const payload = stripUndefined({
    id,
    authorId: clampString(post.authorId, 128, ''),
    authorName: clampString(post.authorName, 80, 'مستخدم'),
    authorAvatar: clampString(post.authorAvatar, 200000, ''),
    authorVipLevel: clampNumber(post.authorVipLevel, 0, 20, 0),
    authorLevel: clampNumber(post.authorLevel, 1, 200, 1),
    authorCountryFlag: clampString(post.authorCountryFlag, 16, '🇸🇦'),
    authorGender: post.authorGender === 'female' ? 'female' : 'male',
    authorAge: typeof post.authorAge === 'number' ? clampNumber(post.authorAge, 13, 120, 24) : undefined,
    text: clampString(post.text, 2000, ''),
    imageUrl: post.imageUrl ? clampString(post.imageUrl, 220000, '') : undefined,
    topic: post.topic ? clampString(post.topic, 60, '') : undefined,
    likes: Array.isArray(post.likes) ? post.likes.slice(0, 500) : [],
    comments: Array.isArray(post.comments) ? post.comments.slice(0, 200) : [],
    createdAt: post.createdAt || new Date(createdMs).toISOString(),
  });
  return upsertRow('social_posts', id, payload, {
    author_id: clampString(post.authorId, 128, ''),
    created_at_ms: createdMs,
  });
}

export async function deleteSocialPostFromSupabase(postId: string): Promise<boolean> {
  return deleteRow('social_posts', postId);
}

export function subscribeSocialPostsCollection(
  onData: (posts: SocialPost[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!supabase) return () => {};
  let active = true;

  const fetchAll = async () => {
    try {
      const { data, error } = await supabase!
        .from('social_posts')
        .select('id,data,created_at_ms')
        .order('created_at_ms', { ascending: false })
        .limit(80);
      if (error) {
        onError?.(error);
        logAndSwallow(error, OperationType.LIST, 'social_posts');
        return;
      }
      if (!active || !Array.isArray(data)) return;
      onData(
        data.map((row) => ({
          ...(row.data as unknown as SocialPost),
          id: String(row.id),
        }))
      );
    } catch (error) {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'social_posts');
    }
  };

  void fetchAll();

  const channel = supabase
    .channel(`rt_social_posts_${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'social_posts' }, () => {
      void fetchAll();
    })
    .subscribe();

  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export async function saveStaffMemberToSupabase(staff: StaffMember): Promise<boolean> {
  const id = sanitizeId(staff.id, 'staff');
  const payload = stripUndefined({
    id,
    name: clampString(staff.name, 80, ''),
    username: staff.username ? clampString(staff.username, 64, '') : undefined,
    role: clampString(staff.role, 40, 'moderator'),
    avatar: staff.avatar ? clampString(staff.avatar, 200000, '') : undefined,
    permissions: Array.isArray(staff.permissions) ? staff.permissions.slice(0, 64) : [],
    status: staff.status === 'inactive' ? 'inactive' : 'active',
    lastActive: staff.lastActive ? clampString(staff.lastActive, 64, '') : undefined,
    lastActiveAt: staff.lastActiveAt ? clampString(staff.lastActiveAt, 64, '') : undefined,
  });
  return upsertRow('staff_members', id, payload);
}

export async function deleteStaffMemberFromSupabase(staffId: string): Promise<boolean> {
  return deleteRow('staff_members', staffId);
}

export function subscribeStaffMembersCollection(
  onData: (members: StaffMember[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return subscribeTable<StaffMember>(
    'staff_members',
    (id, data) => ({ ...(data as unknown as StaffMember), id }),
    onData,
    onError
  );
}
