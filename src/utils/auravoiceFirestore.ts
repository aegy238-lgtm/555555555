import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Agency,
  AgoraVoiceConfig,
  BettingGameConfig,
  GiftItem,
  GlobalJackpotBannerState,
  HeroBannerItem,
  LuckyGiftConfig,
  RechargeAgent,
  RocketLevelConfig,
  RoomBackground,
  RoomChatMessage,
  RoomLiveEvent,
  StoreItem,
  Transaction,
  User,
  VipTier,
  VoiceRoom,
} from '../types';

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
    } else if (v && typeof v === 'object' && !(v instanceof Date) && !('isEqual' in v)) {
      // Preserve Firestore FieldValue sentinels (like serverTimestamp())
      if (Object.getPrototypeOf(v) !== Object.prototype) {
        out[k] = v;
      } else {
        out[k] = stripUndefined(v as Record<string, unknown>);
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function logAndSwallow(error: unknown, op: OperationType, path: string): void {
  try {
    handleFirestoreError(error, op, path);
  } catch {
    // Error is already logged in structured JSON format by handleFirestoreError.
    // Swallowed here so background cloud sync never crashes live UI interactions.
  }
}

// ============================================================================
// Payload Sanitizers (Synchronized with firebase-blueprint.json & firestore.rules)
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
    serverUpdatedAt: serverTimestamp(),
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
    serverUpdatedAt: serverTimestamp(),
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
    serverUpdatedAt: serverTimestamp(),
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
      typeof user.avatar === 'string' && user.avatar.trim().startsWith('data:') && user.avatar.trim().length > 4096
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
    serverUpdatedAt: serverTimestamp(),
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
          vipLevel: typeof s?.vipLevel === 'number' ? clampNumber(s.vipLevel, 0, 15, 0) : undefined,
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
    serverUpdatedAt: serverTimestamp(),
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
    timestamp: clampString(tx.timestamp, 64, new Date().toISOString().replace('T', ' ').slice(0, 16)),
    status: clampString(tx.status, 24, 'completed'),
    referenceId: clampString(tx.referenceId || '', 128),
    createdAtMs: Date.now(),
    serverCreatedAt: serverTimestamp(),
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
    serverUpdatedAt: serverTimestamp(),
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
    serverUpdatedAt: serverTimestamp(),
  });
}

// ============================================================================
// Write Operations (Gifts, Store, Backgrounds, Rooms, Messages, Users, Wallet)
// ============================================================================

export async function saveGiftToFirestore(gift: GiftItem): Promise<boolean> {
  const id = sanitizeId(gift.id, 'gift');
  const path = `gifts/${id}`;
  try {
    await setDoc(doc(db, 'gifts', id), sanitizeGiftPayload({ ...gift, id }), { merge: true });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteGiftFromFirestore(giftId: string): Promise<boolean> {
  const id = sanitizeId(giftId, 'gift');
  const path = `gifts/${id}`;
  try {
    await deleteDoc(doc(db, 'gifts', id));
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, path);
    return false;
  }
}

export async function saveStoreItemToFirestore(item: StoreItem): Promise<boolean> {
  const id = sanitizeId(item.id, 'store');
  const path = `storeItems/${id}`;
  try {
    await setDoc(doc(db, 'storeItems', id), sanitizeStoreItemPayload({ ...item, id }), {
      merge: true,
    });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteStoreItemFromFirestore(itemId: string): Promise<boolean> {
  const id = sanitizeId(itemId, 'store');
  const path = `storeItems/${id}`;
  try {
    await deleteDoc(doc(db, 'storeItems', id));
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, path);
    return false;
  }
}

export async function saveRoomBackgroundToFirestore(bg: RoomBackground): Promise<boolean> {
  const id = sanitizeId(bg.id, 'roombg');
  const path = `roomBackgrounds/${id}`;
  try {
    await setDoc(doc(db, 'roomBackgrounds', id), sanitizeRoomBackgroundPayload({ ...bg, id }), {
      merge: true,
    });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteRoomBackgroundFromFirestore(bgId: string): Promise<boolean> {
  const id = sanitizeId(bgId, 'roombg');
  const path = `roomBackgrounds/${id}`;
  try {
    await deleteDoc(doc(db, 'roomBackgrounds', id));
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, path);
    return false;
  }
}

export async function saveUserToFirestore(user: User): Promise<boolean> {
  const id = sanitizeId(user.id, 'user');
  const path = `users/${id}`;
  try {
    await setDoc(doc(db, 'users', id), sanitizeUserPayload({ ...user, id }), { merge: true });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveUserInventoryToFirestore(
  userId: string,
  payload: {
    bagGifts?: Record<string, number>;
    ownedStoreItems?: Record<string, OwnedStoreItemRecordLite>;
  }
): Promise<boolean> {
  const id = sanitizeId(userId, 'user');
  const path = `users/${id}/private/inventory`;
  try {
    await setDoc(
      doc(db, 'users', id, 'private', 'inventory'),
      stripUndefined({
        userId: id,
        ...(payload.bagGifts !== undefined ? { bagGifts: payload.bagGifts } : {}),
        ...(payload.ownedStoreItems !== undefined
          ? { ownedStoreItems: payload.ownedStoreItems }
          : {}),
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveRoomToFirestore(room: VoiceRoom): Promise<boolean> {
  const id = sanitizeId(room.id, 'room');
  const path = `rooms/${id}`;
  try {
    await setDoc(doc(db, 'rooms', id), sanitizeRoomPayload({ ...room, id }), { merge: true });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteRoomFromFirestore(roomId: string): Promise<boolean> {
  const id = sanitizeId(roomId, 'room');
  const path = `rooms/${id}`;
  try {
    await deleteDoc(doc(db, 'rooms', id));
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, path);
    return false;
  }
}

export async function saveRoomMessageToFirestore(
  roomId: string,
  msg: RoomChatMessage
): Promise<boolean> {
  const cleanRoomId = sanitizeId(roomId, 'room');
  const cleanMsgId = sanitizeId(msg.id, 'msg');
  const path = `rooms/${cleanRoomId}/messages/${cleanMsgId}`;
  try {
    await setDoc(
      doc(db, 'rooms', cleanRoomId, 'messages', cleanMsgId),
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
        createdAtMs: Date.now(),
        serverCreatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.CREATE, path);
    return false;
  }
}

export async function publishRoomLiveEventToFirestore(
  roomId: string,
  event: RoomLiveEvent
): Promise<boolean> {
  const cleanRoomId = sanitizeId(roomId, 'room');
  const cleanEventId = sanitizeId(event.id, 'evt');
  const path = `rooms/${cleanRoomId}/liveEvents/${cleanEventId}`;
  try {
    await setDoc(
      doc(db, 'rooms', cleanRoomId, 'liveEvents', cleanEventId),
      stripUndefined({
        ...event,
        id: cleanEventId,
        roomId: cleanRoomId,
        createdAt: typeof event.createdAt === 'number' ? event.createdAt : Date.now(),
        serverCreatedAt: serverTimestamp(),
      })
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.CREATE, path);
    return false;
  }
}

export async function saveTransactionToFirestore(tx: Transaction): Promise<boolean> {
  const id = sanitizeId(tx.id, 'tx');
  const path = `transactions/${id}`;
  try {
    await setDoc(doc(db, 'transactions', id), sanitizeTransactionPayload({ ...tx, id }), {
      merge: true,
    });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.CREATE, path);
    return false;
  }
}

export async function saveAgencyToFirestore(agency: Agency): Promise<boolean> {
  const id = sanitizeId(agency.id, 'agency');
  const path = `agencies/${id}`;
  try {
    await setDoc(doc(db, 'agencies', id), sanitizeAgencyPayload({ ...agency, id }), {
      merge: true,
    });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveAgentToFirestore(agent: RechargeAgent): Promise<boolean> {
  const id = sanitizeId(agent.id, 'agent');
  const path = `agents/${id}`;
  try {
    await setDoc(doc(db, 'agents', id), sanitizeAgentPayload({ ...agent, id }), { merge: true });
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveLuckyConfigToFirestore(cfg: LuckyGiftConfig): Promise<boolean> {
  const path = 'appSettings/luckyConfig';
  try {
    await setDoc(
      doc(db, 'appSettings', 'luckyConfig'),
      stripUndefined({
        winRatePercent: clampNumber(cfg.winRatePercent, 0, 100, 75),
        lowMultiplierWeight: clampNumber(cfg.lowMultiplierWeight, 0, 100, 70),
        midMultiplierWeight: clampNumber(cfg.midMultiplierWeight, 0, 100, 22),
        highMultiplierWeight: clampNumber(cfg.highMultiplierWeight, 0, 100, 8),
        megaComboThreshold: clampNumber(cfg.megaComboThreshold, 1000, 1000000000, 1000000),
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteUserFromFirestore(userId: string): Promise<boolean> {
  const id = sanitizeId(userId, 'user');
  try {
    await deleteDoc(doc(db, 'users', id, 'private', 'inventory')).catch(() => undefined);
    await deleteDoc(doc(db, 'users', id));
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.DELETE, `users/${id}`);
    return false;
  }
}

export async function saveBettingGamesToFirestore(games: BettingGameConfig[]): Promise<boolean> {
  const path = 'appSettings/gamesConfig';
  try {
    const cleanGames = (games || []).slice(0, 30).map((g) =>
      stripUndefined({
        id: sanitizeId(g.id, 'game'),
        nameAr: clampString(g.nameAr, 100, 'لعبة رهان'),
        nameEn: clampString(g.nameEn || '', 100, ''),
        coverUrl: clampString(g.coverUrl || '', 180000, ''),
        winRatePercent: clampNumber(g.winRatePercent, 0, 100, 35),
        enabled: Boolean(g.enabled),
        engine:
          g.engine === 'golden_food_wheel'
            ? ('golden_food_wheel' as const)
            : g.engine === 'fish_hunter'
            ? ('fish_hunter' as const)
            : g.engine === 'fruit_jackpot_arcade'
            ? ('fruit_jackpot_arcade' as const)
            : g.engine === 'world_cup_arena'
            ? ('world_cup_arena' as const)
            : g.engine === 'lucky_fruit_wheel_77'
            ? ('lucky_fruit_wheel_77' as const)
            : g.engine === 'royal_roulette'
            ? ('royal_roulette' as const)
            : ('fruit_wheel_77' as const),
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
                ? stripUndefined({
                    sausage: clampNumber(g.foodWheelConfig.multipliers.sausage, 2, 200, 10),
                    chicken: clampNumber(g.foodWheelConfig.multipliers.chicken, 2, 200, 15),
                    shrimp: clampNumber(g.foodWheelConfig.multipliers.shrimp, 2, 200, 25),
                    steak: clampNumber(g.foodWheelConfig.multipliers.steak, 2, 200, 45),
                    tomato: clampNumber(g.foodWheelConfig.multipliers.tomato, 2, 200, 5),
                    radish: clampNumber(g.foodWheelConfig.multipliers.radish, 2, 200, 5),
                    mushroom: clampNumber(g.foodWheelConfig.multipliers.mushroom, 2, 200, 5),
                    corn: clampNumber(g.foodWheelConfig.multipliers.corn, 2, 200, 5),
                  })
                : undefined,
            })
          : undefined,
        fruitJackpotConfig: g.fruitJackpotConfig
          ? stripUndefined({
              maxFruitSelections: clampNumber(g.fruitJackpotConfig.maxFruitSelections, 1, 8, 6),
              bonusChance: clampNumber(g.fruitJackpotConfig.bonusChance, 0, 50, 15),
              roundDuration: clampNumber(g.fruitJackpotConfig.roundDuration, 8, 35, 15),
              jackpotBasePool: clampNumber(g.fruitJackpotConfig.jackpotBasePool, 10000, 1000000000, 2893571),
            })
          : undefined,
        worldCupConfig: g.worldCupConfig
          ? stripUndefined({
              roundDuration: clampNumber(g.worldCupConfig.roundDuration, 10, 35, 20),
              jackpotChance: clampNumber(g.worldCupConfig.jackpotChance, 0, 30, 9),
              jackpotBasePool: clampNumber(g.worldCupConfig.jackpotBasePool, 10000, 1000000000, 13526242),
              multipliers: g.worldCupConfig.multipliers
                ? stripUndefined({
                    es: clampNumber(g.worldCupConfig.multipliers.es, 2, 100, 4),
                    br: clampNumber(g.worldCupConfig.multipliers.br, 2, 100, 4),
                    pt: clampNumber(g.worldCupConfig.multipliers.pt, 2, 100, 6),
                    ma: clampNumber(g.worldCupConfig.multipliers.ma, 2, 100, 6),
                    fr: clampNumber(g.worldCupConfig.multipliers.fr, 2, 100, 10),
                    ar: clampNumber(g.worldCupConfig.multipliers.ar, 2, 100, 10),
                    de: clampNumber(g.worldCupConfig.multipliers.de, 2, 100, 20),
                    sa: clampNumber(g.worldCupConfig.multipliers.sa, 2, 100, 20),
                  })
                : undefined,
            })
          : undefined,
        lucky77Config: g.lucky77Config
          ? stripUndefined({
              bettingDurationSec: clampNumber(g.lucky77Config.bettingDurationSec, 8, 30, 15),
              lucky77BonusChance: clampNumber(g.lucky77Config.lucky77BonusChance, 0, 50, 15),
              multipliers: g.lucky77Config.multipliers
                ? stripUndefined({
                    watermelon: clampNumber(g.lucky77Config.multipliers.watermelon, 2, 50, 2),
                    seven: clampNumber(g.lucky77Config.multipliers.seven, 2, 100, 8),
                    plum: clampNumber(g.lucky77Config.multipliers.plum, 2, 50, 2),
                  })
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
    await setDoc(
      doc(db, 'appSettings', 'gamesConfig'),
      stripUndefined({
        games: cleanGames,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveRocketLevelsToFirestore(levels: RocketLevelConfig[]): Promise<boolean> {
  const path = 'appSettings/rocketConfig';
  try {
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
    await setDoc(
      doc(db, 'appSettings', 'rocketConfig'),
      stripUndefined({
        levels: cleanLevels,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveAdminUserIdsToFirestore(adminUserIds: string[]): Promise<boolean> {
  const path = 'appSettings/adminRoles';
  try {
    const cleanIds = Array.from(
      new Set(
        (adminUserIds || [])
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim().replace(/[^a-zA-Z0-9_-]/g, ''))
          .filter((id) => id.length >= 1 && id.length <= 128)
      )
    ).slice(0, 100);
    await setDoc(
      doc(db, 'appSettings', 'adminRoles'),
      stripUndefined({
        adminUserIds: cleanIds,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveAgoraConfigToFirestore(cfg: AgoraVoiceConfig): Promise<boolean> {
  const path = 'appSettings/agoraConfig';
  try {
    await setDoc(
      doc(db, 'appSettings', 'agoraConfig'),
      stripUndefined({
        provider: cfg.provider === 'agora' ? 'agora' : 'self_hosted',
        appId: clampString(cfg.appId, 128, ''),
        rtcToken: clampString(cfg.rtcToken || '', 2048, ''),
        note: clampString(cfg.note || '', 300, ''),
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveGlobalJackpotToFirestore(
  banner: GlobalJackpotBannerState
): Promise<boolean> {
  const path = 'appSettings/jackpot';
  try {
    await setDoc(
      doc(db, 'appSettings', 'jackpot'),
      stripUndefined({
        ...banner,
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveVipTiersToFirestore(tiers: VipTier[]): Promise<boolean> {
  const path = 'appSettings/vipTiers';
  try {
    const cleanTiers = (tiers || []).slice(0, 20).map((t, idx) =>
      stripUndefined({
        level: clampNumber(t.level, 1, 20, idx + 1),
        nameAr: clampString(t.nameAr, 64, `VIP ${idx + 1}`),
        nameEn: clampString(t.nameEn, 64, `VIP ${idx + 1}`),
        coinCostMonthly: clampNumber(t.coinCostMonthly, 0, 1000000000, 10000),
        badgeIcon: clampString(t.badgeIcon, 16, '👑'),
        badgeUrl: t.badgeUrl ? clampString(t.badgeUrl, 200000, '') : undefined,
        frameColor: clampString(t.frameColor, 64, '#f59e0b'),
        frameUrl: t.frameUrl ? clampString(t.frameUrl, 200000, '') : undefined,
        entranceName: clampString(t.entranceName, 80, 'دخولية ملكية'),
        entranceIcon: clampString(t.entranceIcon, 16, '✨'),
        entranceVideoUrl: t.entranceVideoUrl ? clampString(t.entranceVideoUrl, 200000, '') : undefined,
        bubbleName: t.bubbleName ? clampString(t.bubbleName, 80, '') : undefined,
        bubbleUrl: t.bubbleUrl ? clampString(t.bubbleUrl, 200000, '') : undefined,
        chatColor: clampString(t.chatColor, 64, '#fde68a'),
        perks: Array.isArray(t.perks)
          ? t.perks.slice(0, 12).map((p) => clampString(p, 140, '')).filter(Boolean)
          : [],
        enabled: t.enabled !== false,
      })
    );
    await setDoc(
      doc(db, 'appSettings', 'vipTiers'),
      stripUndefined({
        tiers: cleanTiers,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

export async function saveHeroBannersToFirestore(banners: HeroBannerItem[]): Promise<boolean> {
  const path = 'appSettings/heroBanners';
  try {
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
    await setDoc(
      doc(db, 'appSettings', 'heroBanners'),
      stripUndefined({
        banners: cleanBanners,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    logAndSwallow(error, OperationType.WRITE, path);
    return false;
  }
}

// ============================================================================
// Full Seed / Push Utility (Seeds all gifts, store items, rooms, settings to qweee3-cafb0)
// ============================================================================

export async function seedAllAppDataToFirestore(params: {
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

  try {
    if (params.onlyIfEmpty) {
      const existingGifts = await getDocs(query(collection(db, 'gifts'), limit(1)));
      if (!existingGifts.empty) {
        return { ok: true, syncedCounts };
      }
    }

    const batch = writeBatch(db);
    let ops = 0;

    for (const gift of params.gifts.slice(0, 120)) {
      if (!gift?.id) continue;
      const id = sanitizeId(gift.id, 'gift');
      batch.set(doc(db, 'gifts', id), sanitizeGiftPayload({ ...gift, id }), { merge: true });
      syncedCounts.gifts++;
      ops++;
    }

    for (const item of params.storeItems.slice(0, 100)) {
      if (!item?.id) continue;
      const id = sanitizeId(item.id, 'store');
      batch.set(doc(db, 'storeItems', id), sanitizeStoreItemPayload({ ...item, id }), {
        merge: true,
      });
      syncedCounts.storeItems++;
      ops++;
    }

    for (const bg of params.roomBackgrounds.slice(0, 60)) {
      if (!bg?.id) continue;
      const id = sanitizeId(bg.id, 'roombg');
      batch.set(doc(db, 'roomBackgrounds', id), sanitizeRoomBackgroundPayload({ ...bg, id }), {
        merge: true,
      });
      syncedCounts.roomBackgrounds++;
      ops++;
    }

    for (const room of params.rooms.slice(0, 40)) {
      if (!room?.id) continue;
      const id = sanitizeId(room.id, 'room');
      batch.set(doc(db, 'rooms', id), sanitizeRoomPayload({ ...room, id }), { merge: true });
      syncedCounts.rooms++;
      ops++;
    }

    for (const user of params.users.slice(0, 40)) {
      if (!user?.id) continue;
      const id = sanitizeId(user.id, 'user');
      batch.set(doc(db, 'users', id), sanitizeUserPayload({ ...user, id }), { merge: true });
      syncedCounts.users++;
      ops++;
    }

    for (const agency of params.agencies.slice(0, 30)) {
      if (!agency?.id) continue;
      const id = sanitizeId(agency.id, 'agency');
      batch.set(doc(db, 'agencies', id), sanitizeAgencyPayload({ ...agency, id }), { merge: true });
      syncedCounts.agencies++;
      ops++;
    }

    for (const agent of params.agents.slice(0, 30)) {
      if (!agent?.id) continue;
      const id = sanitizeId(agent.id, 'agent');
      batch.set(doc(db, 'agents', id), sanitizeAgentPayload({ ...agent, id }), { merge: true });
      syncedCounts.agents++;
      ops++;
    }

    batch.set(
      doc(db, 'appSettings', 'luckyConfig'),
      stripUndefined({
        ...params.luckyConfig,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    ops++;

    batch.set(
      doc(db, 'appSettings', 'agoraConfig'),
      stripUndefined({
        provider: params.agoraConfig.provider === 'agora' ? 'agora' : 'self_hosted',
        appId: clampString(params.agoraConfig.appId, 128, ''),
        rtcToken: clampString(params.agoraConfig.rtcToken || '', 2048, ''),
        note: clampString(params.agoraConfig.note || '', 300, ''),
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    ops++;

    if (ops > 0) {
      await batch.commit();
    }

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
// Real-Time Firestore Listeners (onSnapshot with mandatory error handlers)
// ============================================================================

export function subscribeGiftsCollection(
  onData: (gifts: GiftItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'gifts'),
    (snap) => {
      const items: GiftItem[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && (d.nameAr || d.name)) {
          items.push({
            id: docSnap.id,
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
          });
        }
      });
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    (error) => {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'gifts');
    }
  );
}

export function subscribeStoreItemsCollection(
  onData: (items: StoreItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'storeItems'),
    (snap) => {
      const items: StoreItem[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && (d.nameAr || d.nameEn)) {
          items.push({
            id: docSnap.id,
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
          });
        }
      });
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    (error) => {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'storeItems');
    }
  );
}

export function subscribeRoomBackgroundsCollection(
  onData: (items: RoomBackground[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'roomBackgrounds'),
    (snap) => {
      const items: RoomBackground[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.imageUrl) {
          items.push({
            id: docSnap.id,
            nameAr: String(d.nameAr || 'خلفية غرفة'),
            imageUrl: String(d.imageUrl),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
            updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          });
        }
      });
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    (error) => {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'roomBackgrounds');
    }
  );
}

export function subscribeRoomsCollection(
  onData: (rooms: VoiceRoom[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'rooms'),
    (snap) => {
      const list: VoiceRoom[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.title) {
          list.push({
            ...(d as VoiceRoom),
            id: docSnap.id,
            seats: Array.isArray(d.seats) ? d.seats : [],
            moderators: Array.isArray(d.moderators) ? d.moderators : [],
            bannedUserIds: Array.isArray(d.bannedUserIds) ? d.bannedUserIds : [],
            tags: Array.isArray(d.tags) ? d.tags : [],
          });
        }
      });
      onData(list);
    },
    (error) => {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'rooms');
    }
  );
}

export function subscribeUsersCollection(
  onData: (users: User[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list: User[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.displayName) {
          list.push({
            ...(d as User),
            id: docSnap.id,
          });
        }
      });
      onData(list);
    },
    (error) => {
      onError?.(error);
      logAndSwallow(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeUserPrivateInventory(
  userId: string,
  onData: (data: {
    bagGifts?: Record<string, number>;
    ownedStoreItems?: Record<string, OwnedStoreItemRecordLite>;
  }) => void
): Unsubscribe {
  const id = sanitizeId(userId, 'user');
  const path = `users/${id}/private/inventory`;
  return onSnapshot(
    doc(db, 'users', id, 'private', 'inventory'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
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
    },
    (error) => {
      logAndSwallow(error, OperationType.GET, path);
    }
  );
}

export function subscribeAgenciesCollection(onData: (list: Agency[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'agencies'),
    (snap) => {
      const list: Agency[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.name) {
          list.push({ ...(d as Agency), id: docSnap.id });
        }
      });
      onData(list);
    },
    (error) => {
      logAndSwallow(error, OperationType.LIST, 'agencies');
    }
  );
}

export function subscribeAgentsCollection(onData: (list: RechargeAgent[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'agents'),
    (snap) => {
      const list: RechargeAgent[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.name) {
          list.push({ ...(d as RechargeAgent), id: docSnap.id });
        }
      });
      onData(list);
    },
    (error) => {
      logAndSwallow(error, OperationType.LIST, 'agents');
    }
  );
}

export function subscribeTransactionsCollection(
  onData: (list: Transaction[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'transactions'), orderBy('createdAtMs', 'desc'), limit(120)),
    (snap) => {
      const list: Transaction[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d && d.userId) {
          list.push({ ...(d as Transaction), id: docSnap.id });
        }
      });
      onData(list);
    },
    (error) => {
      logAndSwallow(error, OperationType.LIST, 'transactions');
    }
  );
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
}): Unsubscribe {
  const unsubLucky = onSnapshot(
    doc(db, 'appSettings', 'luckyConfig'),
    (snap) => {
      if (snap.exists()) {
        handlers.onLuckyConfig(snap.data() as Partial<LuckyGiftConfig>);
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/luckyConfig')
  );

  const unsubAgora = onSnapshot(
    doc(db, 'appSettings', 'agoraConfig'),
    (snap) => {
      if (snap.exists()) {
        handlers.onAgoraConfig(snap.data() as Partial<AgoraVoiceConfig>);
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/agoraConfig')
  );

  const unsubJackpot = onSnapshot(
    doc(db, 'appSettings', 'jackpot'),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as GlobalJackpotBannerState;
        if (d?.id && d?.winnerName) {
          handlers.onJackpot(d);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/jackpot')
  );

  const unsubGames = onSnapshot(
    doc(db, 'appSettings', 'gamesConfig'),
    (snap) => {
      if (snap.exists() && handlers.onGamesConfig) {
        const d = snap.data() as { games?: BettingGameConfig[] };
        if (Array.isArray(d?.games)) {
          handlers.onGamesConfig(d.games);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/gamesConfig')
  );

  const unsubRocket = onSnapshot(
    doc(db, 'appSettings', 'rocketConfig'),
    (snap) => {
      if (snap.exists() && handlers.onRocketLevels) {
        const d = snap.data() as { levels?: RocketLevelConfig[] };
        if (Array.isArray(d?.levels) && d.levels.length > 0) {
          handlers.onRocketLevels(d.levels);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/rocketConfig')
  );

  const unsubAdminRoles = onSnapshot(
    doc(db, 'appSettings', 'adminRoles'),
    (snap) => {
      if (snap.exists() && handlers.onAdminUserIds) {
        const d = snap.data() as { adminUserIds?: unknown };
        if (Array.isArray(d?.adminUserIds)) {
          const clean = d.adminUserIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .slice(0, 100);
          handlers.onAdminUserIds(clean);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/adminRoles')
  );

  const unsubVipTiers = onSnapshot(
    doc(db, 'appSettings', 'vipTiers'),
    (snap) => {
      if (snap.exists() && handlers.onVipTiers) {
        const d = snap.data() as { tiers?: VipTier[] };
        if (Array.isArray(d?.tiers) && d.tiers.length > 0) {
          handlers.onVipTiers(d.tiers);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/vipTiers')
  );

  const unsubHeroBanners = onSnapshot(
    doc(db, 'appSettings', 'heroBanners'),
    (snap) => {
      if (snap.exists() && handlers.onHeroBanners) {
        const d = snap.data() as { banners?: HeroBannerItem[] };
        if (Array.isArray(d?.banners)) {
          handlers.onHeroBanners(d.banners);
        }
      }
    },
    (error) => logAndSwallow(error, OperationType.GET, 'appSettings/heroBanners')
  );

  return () => {
    unsubLucky();
    unsubAgora();
    unsubJackpot();
    unsubGames();
    unsubRocket();
    unsubAdminRoles();
    unsubVipTiers();
    unsubHeroBanners();
  };
}

export function subscribeRoomMessagesAndEvents(
  roomId: string,
  onMessages: (messages: RoomChatMessage[]) => void,
  onLiveEvent: (event: RoomLiveEvent) => void
): Unsubscribe {
  const cleanRoomId = sanitizeId(roomId, 'room');
  const seenEventIds = new Set<string>();
  const joinedAt = Date.now() - 2500;

  const unsubMsgs = onSnapshot(
    query(
      collection(db, 'rooms', cleanRoomId, 'messages'),
      orderBy('createdAtMs', 'desc'),
      limit(60)
    ),
    (snap) => {
      const list: RoomChatMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d) {
          list.push({ ...(d as RoomChatMessage), id: docSnap.id });
        }
      });
      list.reverse();
      onMessages(list);
    },
    (error) => logAndSwallow(error, OperationType.LIST, `rooms/${cleanRoomId}/messages`)
  );

  const unsubEvents = onSnapshot(
    query(
      collection(db, 'rooms', cleanRoomId, 'liveEvents'),
      orderBy('createdAt', 'desc'),
      limit(25)
    ),
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const ev = change.doc.data() as RoomLiveEvent;
        if (!ev?.id || seenEventIds.has(ev.id)) return;
        seenEventIds.add(ev.id);
        if (typeof ev.createdAt === 'number' && ev.createdAt >= joinedAt) {
          onLiveEvent(ev);
        }
      });
    },
    (error) => logAndSwallow(error, OperationType.LIST, `rooms/${cleanRoomId}/liveEvents`)
  );

  return () => {
    unsubMsgs();
    unsubEvents();
  };
}
