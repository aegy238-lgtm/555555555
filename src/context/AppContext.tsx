import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Language,
  User,
  VoiceRoom,
  GiftItem,
  VipTier,
  StoreItem,
  Transaction,
  Agency,
  RechargeAgent,
  StaffMember,
  RoomChatMessage,
  UserInventoryItem,
  ActiveScreenTab,
  RoomSeat,
  RoomBackground,
  LuckyGiftConfig,
  GlobalJackpotBannerState,
  AgoraVoiceConfig,
  RoomLiveEvent,
  BettingGameConfig,
  BettingGameEngine,
  RocketLevelConfig,
  SocialPost,
  HeroBannerItem,
  CpBond,
  CpCenterConfig,
  RoomEmote,
  AppStripsConfig,
  GlobalGiftStripBroadcast,
} from '../types';
import { uploadAdminMediaFile, type ProcessedGiftImageResult } from '../utils/giftImageUpload';
import { translations, Translations } from '../utils/i18n';
import {
  INITIAL_USERS,
  INITIAL_ROOMS,
  VIP_TIERS,
  INITIAL_AGENCIES,
  INITIAL_AGENTS,
  INITIAL_STAFF,
  INITIAL_TRANSACTIONS,
  DEFAULT_ROCKET_LEVELS,
  DEFAULT_HERO_BANNERS,
  CP_EXCLUSIVE_GIFT,
  CP_EXCLUSIVE_GIFT_ID,
  STARTER_DEFAULT_GIFT,
  STARTER_DEFAULT_GIFT_ID,
  LEGACY_MOCK_GIFT_IDS,
  LEGACY_MOCK_STORE_IDS,
  SNAPSHOT_GIFTS,
  SNAPSHOT_STORE_ITEMS,
  SNAPSHOT_ROOM_BACKGROUNDS,
} from '../data/appDefaults';
import { sound } from '../utils/audio';
import { buildVoiceAvatarSvg } from '../utils/voiceProfileOptions';
import { resolveEntranceStageMedia } from '../utils/mediaFormats';
import { agoraVoice, getAgoraConfig } from '../utils/agoraVoice';
import { selfHostedVoice } from '../utils/selfHostedVoice';
import {
  supabase,
  SUPABASE_PROJECT_ID,
  testSupabaseConnection,
  onSupabaseAuthStateChange,
  signInWithGoogleSupabase,
  signInSupabaseEmail,
  registerSupabaseEmail,
  ensureSupabaseAdminAuth,
  updateSupabaseAdminPasswordIfSignedIn,
  resendSupabaseVerificationEmail,
  reloadSupabaseUser,
  getSupabaseAccessToken,
  signOutSupabase,
  type SupabaseUser,
  type SupabaseConnectionStatus,
} from '../utils/supabase';
import {
  saveGiftToSupabase,
  deleteGiftFromSupabase,
  saveStoreItemToSupabase,
  deleteStoreItemFromSupabase,
  saveRoomBackgroundToSupabase,
  deleteRoomBackgroundFromSupabase,
  saveUserToSupabase,
  deleteUserFromSupabase,
  saveUserInventoryToSupabase,
  saveRoomToSupabase,
  deleteRoomFromSupabase,
  saveRoomMessageToSupabase,
  publishRoomLiveEventToSupabase,
  saveTransactionToSupabase,
  saveAgencyToSupabase,
  saveAgentToSupabase,
  saveLuckyConfigToSupabase,
  saveBettingGamesToSupabase,
  saveRocketLevelsToSupabase,
  saveAdminUserIdsToSupabase,
  saveAgoraConfigToSupabase,
  saveGlobalJackpotToSupabase,
  saveVipTiersToSupabase,
  saveHeroBannersToSupabase,
  saveStripsConfigToSupabase,
  seedAllAppDataToSupabase,
  subscribeGiftsCollection,
  subscribeStoreItemsCollection,
  subscribeRoomBackgroundsCollection,
  subscribeRoomsCollection,
  subscribeUsersCollection,
  subscribeUserPrivateInventory,
  subscribeAgenciesCollection,
  subscribeAgentsCollection,
  subscribeTransactionsCollection,
  subscribeAppSettings,
  subscribeRoomMessagesAndEvents,
  saveRoomEmoteToSupabase,
  deleteRoomEmoteFromSupabase,
  subscribeRoomEmotesCollection,
  saveSocialPostToSupabase,
  subscribeSocialPostsCollection,
  saveCpBondToSupabase,
  deleteCpBondFromSupabase,
  subscribeCpBondsCollection,
  saveCpConfigToSupabase,
} from '../utils/auravoiceSupabase';

interface FlyingGiftState {
  id: string;
  gift: GiftItem;
  count: number;
  senderName: string;
  senderVip: number;
  targetName: string;
}

interface EntranceBannerState {
  id: string;
  userName: string;
  userAvatar?: string;
  vipLevel: number;
  entranceName: string;
  entranceIcon: string;
  entrancePreviewUrl?: string;
  entranceVideoUrl?: string;
  entranceMediaUrl?: string;
  preferVideo?: boolean;
  isVideoEntrance?: boolean;
  durationMs?: number;
  hasExplicitDuration?: boolean;
}

export interface AdminEmailSession {
  token: string;
  email: string;
  displayName: string;
  expiresAt: number;
}

export interface LocalAuthUser {
  uid: string;
  email: string;
  displayName: string;
}

export interface OwnedStoreItemRecord {
  itemId: string;
  purchasedAt: string;
  expiresAt: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed' | 'unknown';
  emailHint: string;
}

interface AppContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: Translations;
  currentView: 'user_app' | 'agent_portal' | 'admin_dashboard';
  setCurrentView: (view: 'user_app' | 'agent_portal' | 'admin_dashboard') => void;
  isAdminAccount: boolean;
  adminEmail: string;
  adminSession: AdminEmailSession | null;
  adminUserIds: string[];
  adminGrantFullAdmin: (userId: string) => { ok: boolean; message: string };
  adminRevokeFullAdmin: (userId: string) => { ok: boolean; message: string };
  adminAuthStatus: AdminAuthStatus | null;
  serverAdminSessionValid: boolean;
  refreshAdminAuthStatus: () => Promise<void>;
  claimAdminEmailAccount: (params: {
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<boolean>;
  loginAdminEmailAccount: (email: string, password: string) => Promise<boolean>;
  updateAdminEmailCredentials: (params: {
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  activeTab: ActiveScreenTab;
  setActiveTab: (tab: ActiveScreenTab) => void;
  currentUser: User;
  users: User[];
  rooms: VoiceRoom[];
  roomBackgrounds: RoomBackground[];
  roomEmotes: RoomEmote[];
  activeRoom: VoiceRoom | null;
  activeRoomMessages: RoomChatMessage[];
  gifts: GiftItem[];
  vipTiers: VipTier[];
  heroBanners: HeroBannerItem[];
  cpConfig: CpCenterConfig;
  cpBonds: CpBond[];
  isCpTriggerGift: (gift: Pick<GiftItem, 'id' | 'category'> | null | undefined) => boolean;
  setDesignatedCpGift: (giftId: string) => void;
  upsertCpBond: (params: {
    partnerId?: string;
    partnerName: string;
    partnerAvatar?: string;
    gift: GiftItem;
    addPoints: number;
    roomTitle?: string;
  }) => CpBond | null;
  dissolveCpBond: (bondId: string) => void;
  storeItems: StoreItem[];
  agencies: Agency[];
  agents: RechargeAgent[];
  staff: StaffMember[];
  transactions: Transaction[];
  flyingGift: FlyingGiftState | null;
  entranceBanner: EntranceBannerState | null;
  luckyConfig: LuckyGiftConfig;
  updateLuckyConfig: (updates: Partial<LuckyGiftConfig>) => void;
  rocketLevels: RocketLevelConfig[];
  updateRocketLevels: (levels: RocketLevelConfig[]) => void;
  agoraConfig: AgoraVoiceConfig;
  updateAgoraConfig: (updates: Partial<AgoraVoiceConfig>, resetToDefault?: boolean) => AgoraVoiceConfig;
  bagGifts: Record<string, number>;
  addBagGifts: (items: { giftId: string; count: number }[]) => void;
  consumeBagGift: (giftId: string, count: number) => boolean;
  globalJackpotBanner: GlobalJackpotBannerState | null;
  triggerGlobalJackpotBanner: (payload: Omit<GlobalJackpotBannerState, 'id' | 'createdAt'>) => void;
  stripsConfig: AppStripsConfig;
  globalGiftStripEvent: GlobalGiftStripBroadcast | null;
  triggerGlobalGiftStrip: (payload: Omit<GlobalGiftStripBroadcast, 'id' | 'createdAt'>) => void;
  adminSaveStripsConfig: (cfg: AppStripsConfig) => Promise<{ ok: boolean; error?: string }>;
  adminResetStripsConfig: () => void;
  adminUploadMediaFile: (file: File, options?: { maxDim?: number; maxDataUrlChars?: number }) => Promise<ProcessedGiftImageResult>;
  evaluateLuckyGiftWin: (
    gift: GiftItem,
    count: number,
    comboHits: number,
    comboCumulativeCoins: number,
    roomTitle?: string
  ) => { won: boolean; multiplier: number; winCoins: number };
  activeModal: 'none' | 'wallet' | 'vip' | 'store' | 'backpack' | 'games' | 'agency' | 'profile' | 'create_room' | 'messages' | 'leaderboard' | 'daily_checkin' | 'cp_center' | 'top_supporters';
  setActiveModal: (modal: 'none' | 'wallet' | 'vip' | 'store' | 'backpack' | 'games' | 'agency' | 'profile' | 'create_room' | 'messages' | 'leaderboard' | 'daily_checkin' | 'cp_center' | 'top_supporters') => void;
  socialPosts: SocialPost[];
  createSocialPost: (content: string, imageUrl?: string, topic?: string) => Promise<boolean>;
  toggleLikeSocialPost: (postId: string) => void;
  commentSocialPost: (postId: string, text: string) => void;
  dailyCheckInDays: number;
  lastCheckInDate: string;
  claimDailyCheckIn: () => { claimed: boolean; rewardCoins: number; dayIndex: number; message: string };
  viewingProfileUser: User | null;
  setViewingProfileUser: (u: User | null) => void;

  // Room Role Helpers
  isRoomOwner: (room: VoiceRoom, userId?: string) => boolean;
  isRoomModerator: (room: VoiceRoom, userId?: string) => boolean;
  canManageRoom: (room: VoiceRoom, userId?: string) => boolean;

  // Actions
  joinRoom: (
    roomId: string,
    enteredPassword?: string
  ) => {
    success: boolean;
    reason?: 'banned' | 'password_required' | 'wrong_password' | 'vip_only' | 'locked' | 'not_found';
    message?: string;
  };
  isRoomMinimized: boolean;
  minimizeRoom: () => void;
  reopenMinimizedRoom: () => void;
  leaveRoom: (options?: { keepOpen?: boolean }) => void;
  deleteVoiceRoom: (roomId: string) => void;
  takeSeat: (seatIndex: number) => void;
  leaveSeat: () => void;
  toggleMic: () => void;
  toggleSeatLock: (seatIndex: number) => void;
  toggleAllSeatsLock: () => void;
  toggleSeatMuteByModerator: (seatIndex: number) => void;
  kickUserFromSeat: (seatIndex: number) => void;
  clearSeatHeartPoints: (seatIndex: number) => void;
  toggleRoomModerator: (roomId: string, targetUserId: string) => { success: boolean; message: string };
  adminToggleRoomModerator: (roomId: string, targetUserId: string) => { success: boolean; message: string };
  banUserFromRoom: (roomId: string, targetUserId: string) => void;
  unbanUserFromRoom: (roomId: string, targetUserId: string) => void;
  updateRoomPrivacySettings: (
    roomId: string,
    updates: {
      title?: string;
      announcement?: string;
      type?: VoiceRoom['type'];
      password?: string;
      isLocked?: boolean;
      backgroundId?: string;
      backgroundUrl?: string;
      coverImage?: string;
    }
  ) => boolean;
  sendRoomMessage: (text: string) => void;
  appendRoomMessage: (msg: RoomChatMessage) => void;
  sendGift: (
    giftId: string,
    count: number,
    targetType: 'speaker' | 'seat' | 'all',
    seatIndex?: number,
    seatIndices?: number[],
    options?: { skipLiveBroadcast?: boolean }
  ) => boolean;
  triggerFlyingGift: (gift: GiftItem, count: number, targetName: string) => void;
  rechargeCoins: (coins: number, paymentMethod: string) => void;
  agentRechargeUser: (agentId: string, targetUserCode: string, coinAmount: number) => { success: boolean; message: string };
  purchaseVip: (level: number, durationMonths: number) => boolean;
  ownedStoreItems: Record<string, OwnedStoreItemRecord>;
  isStoreItemOwned: (itemId: string) => boolean;
  purchaseStoreItem: (itemId: string) => boolean;
  equipInventoryItem: (
    type: 'frame' | 'entrance' | 'badge' | 'bubble' | 'profile_card' | 'vip',
    itemId: string,
    bypassOwnership?: boolean
  ) => boolean;
  triggerEntranceEffect: (item?: StoreItem) => void;
  clearEntranceBanner: () => void;
  convertDiamondsToCoins: (diamonds: number) => boolean;
  requestWithdrawal: (diamonds: number, bankInfo: string) => boolean;
  createVoiceRoom: (roomData: {
    title: string;
    category: VoiceRoom['category'];
    type: VoiceRoom['type'];
    seatCount: VoiceRoom['seatCount'];
    password?: string;
    backgroundId?: string;
    backgroundUrl?: string;
  }) => void;
  updateUserProfile: (updates: Partial<User>) => void;
  
  // Admin & Staff Actions
  adminAddBalance: (userId: string, coins: number, diamonds: number, note: string) => void;
  adminToggleBan: (userId: string) => void;
  adminToggleMute: (userId: string) => void;
  adminSetVipLevel: (userId: string, level: number) => void;
  adminSaveVipTiers: (tiers: VipTier[]) => Promise<{ ok: boolean; error?: string }>;
  adminResetVipTiers: () => void;
  adminSaveHeroBanners: (banners: HeroBannerItem[]) => void;
  adminResetHeroBanners: () => void;
  adminCloseRoom: (roomId: string) => void;
  adminCreateRoomBackground: (bg: { nameAr: string; imageUrl: string }) => RoomBackground;
  adminDeleteRoomBackground: (bgId: string) => void;
  adminCreateRoomEmote: (
    emote: { nameAr: string; url: string; category?: string },
    options?: { deferServerSync?: boolean }
  ) => RoomEmote;
  adminSaveRoomEmotes: (explicitList?: RoomEmote[]) => Promise<{ ok: boolean; error?: string }>;
  adminDeleteRoomEmote: (emoteId: string) => void;
  adminCreateGift: (gift: GiftItem) => void;
  adminUpdateGift: (giftId: string, updates: Partial<GiftItem>) => void;
  adminDeleteGift: (giftId: string) => void;
  adminCreateStoreItem: (item: StoreItem) => void;
  adminUpdateStoreItem: (itemId: string, updates: Partial<StoreItem>) => void;
  adminDeleteStoreItem: (itemId: string) => void;
  adminCreateAgent: (agent: Partial<RechargeAgent>) => void;
  adminTopupAgent: (agentId: string, coins: number) => void;
  adminUpdateAgencyStatus: (agencyId: string, status: 'active' | 'pending' | 'suspended') => void;
  adminZeroUserAccount: (userId: string) => void;
  adminDeleteUserAccount: (userId: string) => void;
  adminClearAllMessages: () => void;
  adminResetMonthlyCharisma: () => void;
  adminResetAllBalances: () => void;
  adminResetEverything: () => void;
  bettingGames: BettingGameConfig[];
  adminCreateBettingGame: (game: {
    nameAr: string;
    nameEn?: string;
    coverUrl?: string;
    winRatePercent: number;
    enabled?: boolean;
    engine?: BettingGameEngine;
    foodWheelConfig?: BettingGameConfig['foodWheelConfig'];
    fruitJackpotConfig?: BettingGameConfig['fruitJackpotConfig'];
    worldCupConfig?: BettingGameConfig['worldCupConfig'];
    lucky77Config?: BettingGameConfig['lucky77Config'];
    rouletteConfig?: BettingGameConfig['rouletteConfig'];
    dynastyConfig?: BettingGameConfig['dynastyConfig'];
  }) => BettingGameConfig;
  adminUpdateBettingGame: (gameId: string, updates: Partial<BettingGameConfig>) => void;
  adminDeleteBettingGame: (gameId: string) => void;
  applyGameRoundResult: (params: { betCoins: number; winCoins: number; gameName: string }) => { coins: number };
  switchUserIdentity: (userId: string) => void;
  triggerSoundboard: (type: 'applause' | 'oud' | 'fanfare' | 'roar' | 'magic') => void;

  // Auth & Cloud Sync (Supabase + Server)
  authUser: LocalAuthUser | null;
  supabaseUser: SupabaseUser | null;
  supabaseStatus: SupabaseConnectionStatus;
  refreshSupabaseConnection: () => Promise<SupabaseConnectionStatus>;
  syncAllDataToSupabase: () => Promise<{ ok: boolean; message: string }>;
  resendSupabaseVerification: () => Promise<{ ok: boolean; message: string }>;
  reloadSupabaseAuthStatus: () => Promise<boolean>;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  guestAccessBypass: boolean;
  enterAsGuestDemo: () => void;
  returnToAuthScreen: () => void;
  cloudMessage: string | null;
  registerWithEmailProfile: (params: {
    displayName: string;
    email: string;
    password: string;
    country: string;
    countryFlag: string;
    age: number;
    gender: 'male' | 'female';
    avatar?: string;
  }) => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  publishRoomLiveEvent: (roomId: string, event: RoomLiveEvent) => void;
  subscribeRoomLiveEvents: (cb: (ev: RoomLiveEvent) => void) => () => void;
  signOutCloud: () => Promise<void>;
  purgeMockCatalogs: () => Promise<string>;
}

const LEGACY_GIFT_ID_SET = new Set(LEGACY_MOCK_GIFT_IDS);
const LEGACY_STORE_ID_SET = new Set(LEGACY_MOCK_STORE_IDS);

function stripLegacyMockCosmetics(user: User): User {
  let changed = false;
  const next = { ...user };
  if (next.activeFrameId && LEGACY_STORE_ID_SET.has(next.activeFrameId)) {
    next.activeFrameId = '';
    changed = true;
  }
  if (next.activeEntranceId && LEGACY_STORE_ID_SET.has(next.activeEntranceId)) {
    next.activeEntranceId = '';
    changed = true;
  }
  if (next.activeBadgeId && LEGACY_STORE_ID_SET.has(next.activeBadgeId)) {
    next.activeBadgeId = '';
    changed = true;
  }
  return changed ? next : user;
}

function sanitizeRealGifts(list: GiftItem[]): GiftItem[] {
  return list.filter(
    (g) =>
      Boolean(g?.id) &&
      !g.isStarterDefault &&
      g.id !== STARTER_DEFAULT_GIFT_ID &&
      !LEGACY_GIFT_ID_SET.has(g.id)
  );
}

function sanitizeRealStoreItems(list: StoreItem[]): StoreItem[] {
  return list.filter(
    (item) => Boolean(item?.id) && !LEGACY_STORE_ID_SET.has(item.id) && !item.isVipExclusive
  );
}

function buildVipTierRewardItems(tier: VipTier): StoreItem[] {
  const lvl = tier.level;
  const frameGradient =
    lvl >= 7
      ? 'from-indigo-400 via-fuchsia-400 to-amber-300'
      : lvl >= 5
      ? 'from-emerald-400 via-amber-300 to-orange-500'
      : lvl >= 3
      ? 'from-amber-300 via-yellow-400 to-orange-500'
      : 'from-amber-400 via-stone-300 to-amber-600';

  return [
    {
      id: `vip_tier_${lvl}_frame`,
      type: 'frame',
      nameAr: `إطار ${tier.nameAr} (VIP ${lvl})`,
      nameEn: `${tier.nameEn} Frame`,
      priceCoins: 0,
      durationDays: 30,
      previewUrl: tier.frameUrl || '',
      previewGradient: frameGradient,
      icon: '👑',
      vipLevelReq: lvl,
      isVipExclusive: true,
      descriptionAr: `إطار عضوية ${tier.nameAr} الحصري — يُسلم تلقائياً في الحقيبة عند تفعيل VIP ${lvl}`,
    },
    {
      id: `vip_tier_${lvl}_entrance`,
      type: 'entrance',
      nameAr: `${tier.entranceName} (VIP ${lvl})`,
      nameEn: `${tier.nameEn} Entrance`,
      priceCoins: 0,
      durationDays: 30,
      previewUrl: tier.entranceVideoUrl || '',
      videoUrl: tier.entranceVideoUrl || undefined,
      previewGradient: frameGradient,
      icon: tier.entranceIcon || '🚘',
      vipLevelReq: lvl,
      isVipExclusive: true,
      descriptionAr: `دخولية ${tier.entranceName} الحصرية لأعضاء VIP ${lvl}`,
    },
    {
      id: `vip_tier_${lvl}_badge`,
      type: 'badge',
      nameAr: `وسام ${tier.nameAr} (VIP ${lvl})`,
      nameEn: `${tier.nameEn} Badge`,
      priceCoins: 0,
      durationDays: 30,
      previewUrl: tier.badgeUrl || '',
      previewGradient: frameGradient,
      icon: tier.badgeIcon || '👑',
      vipLevelReq: lvl,
      isVipExclusive: true,
      descriptionAr: `وسام شرف ملكي لعضوية ${tier.nameAr} VIP ${lvl}`,
    },
    {
      id: `vip_tier_${lvl}_bubble`,
      type: 'bubble',
      nameAr: tier.bubbleName?.trim() || `فقاعة كتابة ${tier.nameAr} (VIP ${lvl})`,
      nameEn: `${tier.nameEn} Chat Bubble`,
      priceCoins: 0,
      durationDays: 30,
      previewUrl: tier.bubbleUrl || '',
      previewGradient: frameGradient,
      icon: '💬',
      vipLevelReq: lvl,
      isVipExclusive: true,
      descriptionAr: `فقاعة كتابة مميزة داخل الغرف الصوتية لأعضاء VIP ${lvl}`,
    },
  ];
}

function sanitizeBagGiftsRecord(raw: Record<string, number>): Record<string, number> {
  const clean: Record<string, number> = {};
  Object.entries(raw || {}).forEach(([giftId, count]) => {
    if (
      giftId &&
      !LEGACY_GIFT_ID_SET.has(giftId) &&
      typeof count === 'number' &&
      count > 0
    ) {
      clean[giftId] = count;
    }
  });
  return clean;
}

const LOCAL_ACCOUNTS_KEY = 'auravoice_local_accounts_v1';
const LOCAL_SESSION_KEY = 'auravoice_auth_session_v1';
const LOCAL_ADMIN_SESSION_KEY = 'auravoice_admin_session_v1';
const LOCAL_GUEST_SESSION_KEY = 'auravoice_guest_bypass_v1';
const LOCAL_CURRENT_USER_KEY = 'auravoice_current_user_id_v1';
const LOCAL_VIEW_KEY = 'auravoice_current_view_v1';
const LOCAL_ACTIVE_USER_SNAPSHOT_KEY = 'auravoice_active_user_v1';
const AUTH_COOKIE_NAME = 'fokashat_auth_v1';
const ADMIN_COOKIE_NAME = 'fokashat_admin_v1';

const DISPOSABLE_CACHE_KEYS = [
  'auravoice_transactions',
  'auravoice_store_items_v1',
  'auravoice_gifts',
  'auravoice_room_backgrounds_v1',
  'auravoice_room_emotes_v1',
  'auravoice_rooms_8mic_v4',
];

function safeStorageSet(key: string, value: string, critical = false): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    if (!critical) return false;
    try {
      for (const cacheKey of DISPOSABLE_CACHE_KEYS) {
        if (cacheKey !== key) {
          localStorage.removeItem(cacheKey);
        }
      }
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

function setSessionCookie(name: string, value: string | null): void {
  if (typeof document === 'undefined') return;
  try {
    if (!value) {
      document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
      return;
    }
    const encoded = encodeURIComponent(value);
    if (encoded.length > 3800) return;
    document.cookie = `${name}=${encoded}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

function readSessionCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  } catch {
    // ignore cookie errors
  }
  return null;
}

function isCustomUploadedAvatar(avatar: unknown): avatar is string {
  if (typeof avatar !== 'string') return false;
  const trimmed = avatar.trim();
  if (!trimmed || trimmed === '/logo.png') return false;
  if (trimmed.startsWith('data:image/svg+xml')) return false;
  if (trimmed.startsWith('data:image/') && trimmed.length === 4096) return false;
  return (
    trimmed.startsWith('/api/avatars/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    (trimmed.startsWith('data:image/') && trimmed.length > 256)
  );
}

function isBrokenOrFallbackAvatar(avatar: unknown): boolean {
  if (typeof avatar !== 'string') return true;
  const trimmed = avatar.trim();
  if (!trimmed || trimmed === '/logo.png') return true;
  if (trimmed.startsWith('data:image/svg+xml')) return true;
  if (trimmed.startsWith('data:image/') && trimmed.length === 4096) return true;
  return false;
}

interface StoredLocalAccount {
  uid: string;
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

function readSavedAdminSession(): AdminEmailSession | null {
  try {
    const raw =
      localStorage.getItem(LOCAL_ADMIN_SESSION_KEY) || readSessionCookie(ADMIN_COOKIE_NAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminEmailSession>;
    if (
      parsed &&
      typeof parsed.token === 'string' &&
      parsed.token.trim() &&
      typeof parsed.email === 'string' &&
      parsed.email.trim()
    ) {
      if (typeof parsed.expiresAt === 'number' && parsed.expiresAt > 0 && parsed.expiresAt < Date.now()) {
        return null;
      }
      const restored: AdminEmailSession = {
        token: parsed.token,
        email: parsed.email,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : 'مدير التطبيق',
        expiresAt:
          typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now()
            ? parsed.expiresAt
            : Date.now() + 365 * 24 * 60 * 60 * 1000,
      };
      safeStorageSet(LOCAL_ADMIN_SESSION_KEY, JSON.stringify(restored), true);
      return restored;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeSavedAdminSession(session: AdminEmailSession | null): void {
  try {
    if (session) {
      const json = JSON.stringify(session);
      safeStorageSet(LOCAL_ADMIN_SESSION_KEY, json, true);
      setSessionCookie(ADMIN_COOKIE_NAME, json);
    } else {
      localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
      setSessionCookie(ADMIN_COOKIE_NAME, null);
    }
  } catch {
    // ignore
  }
}

function readSavedGuestBypass(): boolean {
  try {
    return localStorage.getItem(LOCAL_GUEST_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below when Web Crypto is unavailable
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function readLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAccounts(accounts: StoredLocalAccount[]): void {
  safeStorageSet(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts), true);
}

function persistSavedAuthSession(session: LocalAuthUser | null): void {
  try {
    if (session) {
      const json = JSON.stringify(session);
      safeStorageSet(LOCAL_SESSION_KEY, json, true);
      setSessionCookie(AUTH_COOKIE_NAME, json);
      localStorage.removeItem(LOCAL_GUEST_SESSION_KEY);
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setSessionCookie(AUTH_COOKIE_NAME, null);
    }
  } catch {
    // ignore
  }
}

function readSavedAuthSession(): LocalAuthUser | null {
  try {
    const raw =
      localStorage.getItem(LOCAL_SESSION_KEY) || readSessionCookie(AUTH_COOKIE_NAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalAuthUser>;
    if (parsed && typeof parsed.uid === 'string' && typeof parsed.email === 'string') {
      const session: LocalAuthUser = {
        uid: parsed.uid,
        email: parsed.email,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : 'مستخدم صوتي',
      };
      safeStorageSet(LOCAL_SESSION_KEY, JSON.stringify(session), true);
      return session;
    }
  } catch {
    // ignore
  }
  return null;
}

const ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'yeygxffnu@gmail.com'
)
  .trim()
  .toLowerCase();

const ADMIN_EMAILS = new Set([
  ADMIN_EMAIL,
  'yeygxffnu@gmail.com',
  'aegy238@gmail.com',
  'hhsiggidfhkgogfc@gmail.com',
  'dbehswvxdsbsn@gmail.com',
]);

const GUEST_FALLBACK_USER: User = {
  id: 'guest_fallback',
  userCode: '0000000',
  username: 'guest',
  displayName: 'زائر',
  avatar: '/logo.png',
  coverImage: '',
  bio: '',
  age: 20,
  gender: 'male',
  level: 1,
  vipLevel: 0,
  coins: 0,
  diamonds: 0,
  country: 'مصر',
  countryFlag: '🇪🇬',
  followersCount: 0,
  followingCount: 0,
  friendsCount: 0,
  likesCount: 0,
  visitorsCount: 0,
  activeFrameId: '',
  activeEntranceId: '',
  activeBadgeId: '',
  activeBubbleId: '',
  activeProfileCardId: '',
  isMuted: false,
  isBanned: false,
  online: false,
  createdAt: '2026-01-01',
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>('ar');
  const [currentView, setCurrentViewRaw] = useState<'user_app' | 'agent_portal' | 'admin_dashboard'>(() => {
    try {
      const savedView = localStorage.getItem(LOCAL_VIEW_KEY);
      if (savedView === 'user_app' || savedView === 'agent_portal' || savedView === 'admin_dashboard') {
        return savedView;
      }
    } catch {
      // ignore
    }
    return 'user_app';
  });
  const [activeTab, setActiveTab] = useState<ActiveScreenTab>('room');
  
  // State loaded from localStorage or clean initial defaults
  const [users, setUsers] = useState<User[]>(() => {
    const byId = new Map<string, User>();
    INITIAL_USERS.forEach((u) => {
      const clean = stripLegacyMockCosmetics(u);
      byId.set(clean.id, clean);
    });
    try {
      const saved = localStorage.getItem('auravoice_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((raw: User) => {
            if (raw && typeof raw.id === 'string') {
              const clean = stripLegacyMockCosmetics(raw);
              const existing = byId.get(clean.id);
              if (existing && isBrokenOrFallbackAvatar(clean.avatar) && isCustomUploadedAvatar(existing.avatar)) {
                byId.set(clean.id, { ...clean, avatar: existing.avatar });
              } else {
                byId.set(clean.id, clean);
              }
            }
          });
        }
      }
      const snapRaw = localStorage.getItem(LOCAL_ACTIVE_USER_SNAPSHOT_KEY);
      if (snapRaw) {
        const snap = JSON.parse(snapRaw) as User;
        if (snap && typeof snap.id === 'string' && snap.id !== 'guest_fallback') {
          const cleanSnap = stripLegacyMockCosmetics(snap);
          const existing = byId.get(cleanSnap.id);
          if (existing) {
            const avatar =
              isBrokenOrFallbackAvatar(cleanSnap.avatar) && isCustomUploadedAvatar(existing.avatar)
                ? existing.avatar
                : cleanSnap.avatar;
            byId.set(cleanSnap.id, { ...existing, ...cleanSnap, avatar });
          } else {
            byId.set(cleanSnap.id, cleanSnap);
          }
        }
      }
    } catch {
      // ignore
    }
    return Array.from(byId.values());
  });

  const [currentUserId, setCurrentUserId] = useState<string>(() => {
    try {
      const savedSession = readSavedAuthSession();
      if (savedSession?.uid) return savedSession.uid;
      const savedAdmin = readSavedAdminSession();
      if (savedAdmin) return 'admin_email_owner';
      const savedUid = localStorage.getItem(LOCAL_CURRENT_USER_KEY);
      if (savedUid && savedUid.trim()) return savedUid.trim();
    } catch {
      // ignore
    }
    return 'user_current';
  });
  const currentUserIdRef = React.useRef<string>(currentUserId);
  currentUserIdRef.current = currentUserId;

  useEffect(() => {
    if (currentUserId && currentUserId !== 'guest_fallback') {
      safeStorageSet(LOCAL_CURRENT_USER_KEY, currentUserId, true);
    }
  }, [currentUserId]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_VIEW_KEY, currentView);
    } catch {
      // ignore
    }
  }, [currentView]);

  const closedRoomIdsRef = React.useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('auravoice_closed_rooms_v1');
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch {
        return new Set<string>();
      }
    })()
  );

  const autoLockedRoomIdsRef = React.useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('auravoice_autolocked_rooms_v1');
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch {
        return new Set<string>();
      }
    })()
  );

  const persistClosedRoomIds = React.useCallback((ids: Set<string>) => {
    try {
      localStorage.setItem(
        'auravoice_closed_rooms_v1',
        JSON.stringify(Array.from(ids).slice(-300))
      );
    } catch {
      // ignore
    }
  }, []);

  const persistAutoLockedRoomIds = React.useCallback((ids: Set<string>) => {
    try {
      localStorage.setItem(
        'auravoice_autolocked_rooms_v1',
        JSON.stringify(Array.from(ids).slice(-200))
      );
    } catch {
      // ignore
    }
  }, []);

  const [rooms, setRooms] = useState<VoiceRoom[]>(() => {
    const saved = localStorage.getItem('auravoice_rooms_8mic_v4');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          parsed.every((r: VoiceRoom) => Array.isArray(r?.seats) && r.seats.length === 8)
        ) {
          return parsed
            .filter((r: VoiceRoom) => r?.id && !closedRoomIdsRef.current.has(r.id))
            .map((r: VoiceRoom) => ({
              ...r,
              seats: Array.isArray(r.seats)
                ? r.seats.map((s) =>
                    s.activeFrameId && LEGACY_STORE_ID_SET.has(s.activeFrameId)
                      ? { ...s, activeFrameId: '' }
                      : s
                  )
                : r.seats,
            }));
        }
      } catch {
        // ignore
      }
    }
    return INITIAL_ROOMS.filter((r) => !closedRoomIdsRef.current.has(r.id));
  });

  const [roomBackgrounds, setRoomBackgrounds] = useState<RoomBackground[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_room_backgrounds_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return SNAPSHOT_ROOM_BACKGROUNDS;
  });

  const [roomEmotes, setRoomEmotes] = useState<RoomEmote[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_room_emotes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [gifts, setGifts] = useState<GiftItem[]>(() => {
    const saved = localStorage.getItem('auravoice_gifts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = sanitizeRealGifts(parsed);
          const seededFlag = localStorage.getItem('auravoice_cp_gift_seeded_v1');
          if (!seededFlag) {
            try {
              localStorage.setItem('auravoice_cp_gift_seeded_v1', '1');
            } catch {
              // ignore
            }
            if (!clean.some((g) => g.id === CP_EXCLUSIVE_GIFT_ID)) {
              return [CP_EXCLUSIVE_GIFT, ...clean];
            }
          }
          if (clean.length > 0) return clean;
        }
      } catch (e) {
        // ignore
      }
    }
    try {
      localStorage.setItem('auravoice_cp_gift_seeded_v1', '1');
    } catch {
      // ignore
    }
    const snapshotClean = sanitizeRealGifts(SNAPSHOT_GIFTS);
    return snapshotClean.length > 0 ? snapshotClean : [CP_EXCLUSIVE_GIFT, STARTER_DEFAULT_GIFT];
  });

  const normalizeVipTiers = React.useCallback((raw: unknown): VipTier[] => {
    if (!Array.isArray(raw) || raw.length === 0) return VIP_TIERS;
    const valid = raw
      .filter((t): t is Partial<VipTier> => Boolean(t && typeof t === 'object'))
      .map((t, idx) => {
        const lvl = Math.min(20, Math.max(1, Math.round(Number(t.level) || idx + 1)));
        const fallback = VIP_TIERS.find((def) => def.level === lvl) || VIP_TIERS[VIP_TIERS.length - 1];
        return {
          level: lvl,
          nameAr:
            typeof t.nameAr === 'string' && t.nameAr.trim() ? t.nameAr.trim() : fallback?.nameAr || `VIP ${lvl}`,
          nameEn:
            typeof t.nameEn === 'string' && t.nameEn.trim() ? t.nameEn.trim() : fallback?.nameEn || `VIP ${lvl}`,
          coinCostMonthly:
            typeof t.coinCostMonthly === 'number' && Number.isFinite(t.coinCostMonthly)
              ? Math.max(0, Math.round(t.coinCostMonthly))
              : fallback?.coinCostMonthly || 10000,
          badgeIcon:
            typeof t.badgeIcon === 'string' && t.badgeIcon.trim()
              ? t.badgeIcon.trim()
              : fallback?.badgeIcon || '👑',
          badgeUrl: typeof t.badgeUrl === 'string' && t.badgeUrl.trim() ? t.badgeUrl.trim() : undefined,
          frameColor:
            typeof t.frameColor === 'string' && t.frameColor.trim()
              ? t.frameColor.trim()
              : fallback?.frameColor || '#f59e0b',
          frameUrl: typeof t.frameUrl === 'string' && t.frameUrl.trim() ? t.frameUrl.trim() : undefined,
          entranceName:
            typeof t.entranceName === 'string' && t.entranceName.trim()
              ? t.entranceName.trim()
              : fallback?.entranceName || 'دخولية ملكية',
          entranceIcon:
            typeof t.entranceIcon === 'string' && t.entranceIcon.trim()
              ? t.entranceIcon.trim()
              : fallback?.entranceIcon || '✨',
          entranceVideoUrl:
            typeof t.entranceVideoUrl === 'string' && t.entranceVideoUrl.trim()
              ? t.entranceVideoUrl.trim()
              : undefined,
          bubbleName:
            typeof t.bubbleName === 'string' && t.bubbleName.trim()
              ? t.bubbleName.trim()
              : undefined,
          bubbleUrl:
            typeof t.bubbleUrl === 'string' && t.bubbleUrl.trim()
              ? t.bubbleUrl.trim()
              : undefined,
          emblemUrl:
            typeof t.emblemUrl === 'string' && t.emblemUrl.trim()
              ? t.emblemUrl.trim()
              : undefined,
          profileBgUrl:
            typeof t.profileBgUrl === 'string' && t.profileBgUrl.trim()
              ? t.profileBgUrl.trim()
              : undefined,
          micWaveUrl:
            typeof t.micWaveUrl === 'string' && t.micWaveUrl.trim()
              ? t.micWaveUrl.trim()
              : undefined,
          homeCoverUrl:
            typeof t.homeCoverUrl === 'string' && t.homeCoverUrl.trim()
              ? t.homeCoverUrl.trim()
              : undefined,
          carUrl:
            typeof t.carUrl === 'string' && t.carUrl.trim()
              ? t.carUrl.trim()
              : undefined,
          promoNoteAr:
            typeof t.promoNoteAr === 'string' && t.promoNoteAr.trim()
              ? t.promoNoteAr.trim()
              : undefined,
          nobleItems: Array.isArray(t.nobleItems)
            ? t.nobleItems
                .filter((item): item is NonNullable<VipTier['nobleItems']>[number] =>
                  Boolean(item && typeof item === 'object' && typeof item.titleAr === 'string')
                )
                .slice(0, 24)
                .map((item, itemIdx) => ({
                  id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `noble_${itemIdx + 1}`,
                  kind: item.kind || 'custom',
                  titleAr: item.titleAr.trim(),
                  titleEn: typeof item.titleEn === 'string' && item.titleEn.trim() ? item.titleEn.trim() : undefined,
                  mediaUrl: typeof item.mediaUrl === 'string' && item.mediaUrl.trim() ? item.mediaUrl.trim() : undefined,
                  icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined,
                  unlocked: item.unlocked !== false,
                  previewable: Boolean(item.previewable),
                }))
            : undefined,
          exclusivePrivileges: Array.isArray(t.exclusivePrivileges)
            ? t.exclusivePrivileges
                .filter((priv): priv is NonNullable<VipTier['exclusivePrivileges']>[number] =>
                  Boolean(priv && typeof priv === 'object' && typeof priv.titleAr === 'string')
                )
                .slice(0, 32)
                .map((priv, privIdx) => ({
                  id: typeof priv.id === 'string' && priv.id.trim() ? priv.id.trim() : `priv_${privIdx + 1}`,
                  titleAr: priv.titleAr.trim(),
                  descAr: typeof priv.descAr === 'string' && priv.descAr.trim() ? priv.descAr.trim() : undefined,
                  icon: typeof priv.icon === 'string' && priv.icon.trim() ? priv.icon.trim() : '✨',
                  mediaUrl: typeof priv.mediaUrl === 'string' && priv.mediaUrl.trim() ? priv.mediaUrl.trim() : undefined,
                  unlocked: priv.unlocked !== false,
                  previewable: Boolean(priv.previewable),
                }))
            : undefined,
          perks: Array.isArray(t.perks)
            ? t.perks.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            : fallback?.perks || [],
          chatColor:
            typeof t.chatColor === 'string' && t.chatColor.trim()
              ? t.chatColor.trim()
              : fallback?.chatColor || '#fde68a',
          enabled: t.enabled !== false,
        };
      })
      .sort((a, b) => a.level - b.level);
    return valid.length > 0 ? valid : VIP_TIERS;
  }, []);

  const [vipTiers, setVipTiers] = useState<VipTier[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_vip_tiers_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return VIP_TIERS;
  });

  const normalizeHeroBanners = React.useCallback((raw: unknown): HeroBannerItem[] => {
    if (!Array.isArray(raw)) return DEFAULT_HERO_BANNERS;
    return raw
      .filter((b): b is Partial<HeroBannerItem> => Boolean(b && typeof b === 'object'))
      .map((b, idx) => ({
        id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `banner_${Date.now()}_${idx}`,
        title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : 'بنر إعلاني',
        subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim() : '',
        badge: typeof b.badge === 'string' && b.badge.trim() ? b.badge.trim() : 'مميز ✨',
        imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl.trim() : '',
        actionModal: (b.actionModal || 'none') as HeroBannerItem['actionModal'],
        enabled: b.enabled !== false,
        order: typeof b.order === 'number' && Number.isFinite(b.order) ? b.order : idx + 1,
        updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : undefined,
      }))
      .sort((a, b) => a.order - b.order);
  }, []);

  const [heroBanners, setHeroBanners] = useState<HeroBannerItem[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_hero_banners_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_HERO_BANNERS;
  });

  const DEFAULT_STRIPS_CONFIG: AppStripsConfig = React.useMemo(
    () => ({
      cpBanner: {
        enabled: true,
        mediaUrl: '',
        displayMode: 'auto',
        durationSec: 6.5,
        textColor: '#ffffff',
        accentColor: '#f472b6',
        titleText: '',
        subtitleText: '',
        showDefaultFallback: true,
      },
      globalGiftStrip: {
        enabled: true,
        mediaUrl: '',
        displayMode: 'auto',
        durationSec: 2,
        minGiftCoins: 0,
        scrollMotion: 'marquee',
        textColor: '#ffffff',
        accentColor: '#fbbf24',
        showRoomName: true,
      },
      updatedAt: '',
    }),
    []
  );

  const normalizeStripsConfig = React.useCallback(
    (raw: unknown): AppStripsConfig => {
      const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
      const cp =
        obj.cpBanner && typeof obj.cpBanner === 'object'
          ? (obj.cpBanner as Record<string, unknown>)
          : {};
      const gg =
        obj.globalGiftStrip && typeof obj.globalGiftStrip === 'object'
          ? (obj.globalGiftStrip as Record<string, unknown>)
          : {};
      const clampMode = (v: unknown): 'auto' | 'overlay_cards' | 'vap_masks_only' =>
        v === 'overlay_cards' || v === 'vap_masks_only' ? v : 'auto';
      const clampSec = (v: unknown, fb: number, min = 1, max = 30) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 10) / 10)) : fb;
      };
      return {
        cpBanner: {
          enabled: cp.enabled !== false,
          mediaUrl: typeof cp.mediaUrl === 'string' ? cp.mediaUrl.trim() : '',
          displayMode: clampMode(cp.displayMode),
          durationSec: clampSec(cp.durationSec, 6.5, 1, 30),
          textColor:
            typeof cp.textColor === 'string' && cp.textColor.trim() ? cp.textColor.trim() : '#ffffff',
          accentColor:
            typeof cp.accentColor === 'string' && cp.accentColor.trim()
              ? cp.accentColor.trim()
              : '#f472b6',
          titleText: typeof cp.titleText === 'string' ? cp.titleText : '',
          subtitleText: typeof cp.subtitleText === 'string' ? cp.subtitleText : '',
          showDefaultFallback: cp.showDefaultFallback !== false,
        },
        globalGiftStrip: {
          enabled: gg.enabled !== false,
          mediaUrl: typeof gg.mediaUrl === 'string' ? gg.mediaUrl.trim() : '',
          displayMode: clampMode(gg.displayMode),
          durationSec: clampSec(gg.durationSec, 2, 1, 20),
          minGiftCoins: Math.max(0, Number(gg.minGiftCoins) || 0),
          scrollMotion: gg.scrollMotion === 'float_top' ? 'float_top' : 'marquee',
          textColor:
            typeof gg.textColor === 'string' && gg.textColor.trim() ? gg.textColor.trim() : '#ffffff',
          accentColor:
            typeof gg.accentColor === 'string' && gg.accentColor.trim()
              ? gg.accentColor.trim()
              : '#fbbf24',
          showRoomName: gg.showRoomName !== false,
        },
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      };
    },
    []
  );

  const [stripsConfig, setStripsConfig] = useState<AppStripsConfig>(() => {
    try {
      const saved = localStorage.getItem('auravoice_strips_config_v1');
      if (saved) {
        return JSON.parse(saved) as AppStripsConfig;
      }
    } catch {
      // ignore
    }
    return {
      cpBanner: {
        enabled: true,
        mediaUrl: '',
        displayMode: 'auto',
        durationSec: 6.5,
        textColor: '#ffffff',
        accentColor: '#f472b6',
        titleText: '',
        subtitleText: '',
        showDefaultFallback: true,
      },
      globalGiftStrip: {
        enabled: true,
        mediaUrl: '',
        displayMode: 'auto',
        durationSec: 2,
        minGiftCoins: 0,
        scrollMotion: 'marquee',
        textColor: '#ffffff',
        accentColor: '#fbbf24',
        showRoomName: true,
      },
    };
  });
  const stripsConfigRef = React.useRef<AppStripsConfig>(stripsConfig);
  stripsConfigRef.current = stripsConfig;

  const normalizeCpBonds = React.useCallback((raw: unknown): CpBond[] => {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .map((b) => {
        const points = Math.max(0, Number(b.points) || 0);
        return {
          id: String(b.id || `cp_${Date.now()}`),
          user1Id: String(b.user1Id || ''),
          user1Name: String(b.user1Name || 'مستخدم'),
          user1Avatar: String(b.user1Avatar || ''),
          user2Id: String(b.user2Id || ''),
          user2Name: String(b.user2Name || 'الشريك'),
          user2Avatar: String(b.user2Avatar || ''),
          giftId: String(b.giftId || CP_EXCLUSIVE_GIFT_ID),
          giftName: String(b.giftName || 'هدية السي بي'),
          giftIcon: typeof b.giftIcon === 'string' ? b.giftIcon : '💑',
          giftImageUrl: typeof b.giftImageUrl === 'string' ? b.giftImageUrl : undefined,
          points,
          level: Math.max(1, Number(b.level) || Math.floor(Math.sqrt(points / 1000)) + 1),
          roomTitle: typeof b.roomTitle === 'string' ? b.roomTitle : undefined,
          createdAt: String(b.createdAt || new Date().toISOString()),
          updatedAt: String(b.updatedAt || new Date().toISOString()),
        };
      })
      .filter((b) => b.user1Id && b.user2Id && b.user1Id !== b.user2Id)
      .sort((a, b) => b.points - a.points)
      .slice(0, 100);
  }, []);

  const [cpConfig, setCpConfig] = useState<CpCenterConfig>(() => {
    try {
      const saved = localStorage.getItem('auravoice_cp_config_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CpCenterConfig>;
        if (parsed && typeof parsed.designatedGiftId === 'string' && parsed.designatedGiftId.trim()) {
          return {
            designatedGiftId: parsed.designatedGiftId.trim(),
            updatedAt: parsed.updatedAt,
          };
        }
      }
    } catch {
      // ignore
    }
    return { designatedGiftId: CP_EXCLUSIVE_GIFT_ID };
  });

  const [cpBonds, setCpBonds] = useState<CpBond[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_cp_bonds_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_cp_config_v1', JSON.stringify(cpConfig));
    } catch {
      // ignore
    }
  }, [cpConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_cp_bonds_v1', JSON.stringify(cpBonds));
    } catch {
      // ignore
    }
  }, [cpBonds]);
  const [storeItems, setStoreItems] = useState<StoreItem[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_store_items_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = sanitizeRealStoreItems(parsed);
          if (clean.length > 0) return clean;
        }
      }
    } catch {
      // ignore
    }
    return sanitizeRealStoreItems(SNAPSHOT_STORE_ITEMS);
  });

  // Merge public store items with derived VIP-exclusive reward items so Backpack, Profile, and VoiceRoom resolve VIP items seamlessly
  const storeItemsWithVip = React.useMemo<StoreItem[]>(() => {
    const existingIds = new Set(storeItems.map((i) => i.id));
    const derivedVipItems = vipTiers
      .flatMap((tier) => buildVipTierRewardItems(tier))
      .filter((item) => !existingIds.has(item.id));
    return [...storeItems, ...derivedVipItems];
  }, [storeItems, vipTiers]);

  const [agencies, setAgencies] = useState<Agency[]>(() => {
    const saved = localStorage.getItem('auravoice_agencies');
    return saved ? JSON.parse(saved) : INITIAL_AGENCIES;
  });

  const [agents, setAgents] = useState<RechargeAgent[]>(() => {
    const saved = localStorage.getItem('auravoice_agents');
    return saved ? JSON.parse(saved) : INITIAL_AGENTS;
  });

  const [staff, setStaff] = useState<StaffMember[]>(() => {
    const saved = localStorage.getItem('auravoice_staff');
    return saved ? JSON.parse(saved) : INITIAL_STAFF;
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('auravoice_transactions');
    return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
  });

  // Active in-room state
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [isRoomMinimized, setIsRoomMinimized] = useState<boolean>(false);
  const [activeRoomMessages, setActiveRoomMessages] = useState<RoomChatMessage[]>([]);
  const [flyingGift, setFlyingGift] = useState<FlyingGiftState | null>(null);
  const flyingTimerRef = React.useRef<number | null>(null);
  const [entranceBanner, setEntranceBanner] = useState<EntranceBannerState | null>(null);
  const entranceTimerRef = React.useRef<number | null>(null);

  // Lucky Gifts Configuration (Controlled via Admin Dashboard)
  const [luckyConfig, setLuckyConfig] = useState<LuckyGiftConfig>(() => {
    try {
      const saved = localStorage.getItem('auravoice_lucky_config_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      winRatePercent: 75,
      lowMultiplierWeight: 70,
      midMultiplierWeight: 22,
      highMultiplierWeight: 8,
      megaComboThreshold: 1000000,
    };
  });

  const normalizeRocketLevels = React.useCallback((raw: unknown): RocketLevelConfig[] => {
    const incoming = Array.isArray(raw) ? raw : [];
    return DEFAULT_ROCKET_LEVELS.map((def) => {
      const match = incoming.find(
        (item) => item && typeof item === 'object' && Number((item as { level?: unknown }).level) === def.level
      ) as Partial<RocketLevelConfig> | undefined;
      if (!match) return def;
      const targetNum = Number(match.targetCoins);
      const rewardNum = Number(match.rewardCoins);
      return {
        ...def,
        nameAr:
          typeof match.nameAr === 'string' && match.nameAr.trim()
            ? match.nameAr.trim().slice(0, 60)
            : def.nameAr,
        icon:
          typeof match.icon === 'string' && match.icon.trim()
            ? match.icon.trim().slice(0, 16)
            : def.icon,
        targetCoins:
          Number.isFinite(targetNum) && targetNum >= 100
            ? Math.round(targetNum)
            : def.targetCoins,
        rewardCoins:
          Number.isFinite(rewardNum) && rewardNum >= 0
            ? Math.round(rewardNum)
            : def.rewardCoins,
      };
    });
  }, []);

  const [rocketLevels, setRocketLevels] = useState<RocketLevelConfig[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_rocket_levels_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return DEFAULT_ROCKET_LEVELS.map((def) => {
            const match = parsed.find(
              (item: Partial<RocketLevelConfig>) => Number(item?.level) === def.level
            ) as Partial<RocketLevelConfig> | undefined;
            if (!match) return def;
            const targetNum = Number(match.targetCoins);
            const rewardNum = Number(match.rewardCoins);
            return {
              ...def,
              targetCoins:
                Number.isFinite(targetNum) && targetNum >= 100
                  ? Math.round(targetNum)
                  : def.targetCoins,
              rewardCoins:
                Number.isFinite(rewardNum) && rewardNum >= 0
                  ? Math.round(rewardNum)
                  : def.rewardCoins,
            };
          });
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_ROCKET_LEVELS;
  });

  const [agoraConfig, setAgoraConfig] = useState<AgoraVoiceConfig>(() => getAgoraConfig());

  const DEFAULT_BETTING_GAMES: BettingGameConfig[] = [
    {
      id: 'game_fruit_wheel_77',
      nameAr: 'عجلة الفواكه 77',
      nameEn: 'Fruit Wheel 77',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'fruit_wheel_77',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_fish_hunter',
      nameAr: 'صائد الأسماك الملكي',
      nameEn: 'Fish Hunter',
      coverUrl: '',
      winRatePercent: 15,
      enabled: true,
      engine: 'fish_hunter',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_golden_food_wheel',
      nameAr: 'عجلة الأطعمة الذهبية',
      nameEn: 'Golden Food Wheel',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'golden_food_wheel',
      foodWheelConfig: {
        bettingDurationSec: 20,
        chips: [2000, 10000, 50000, 100000],
        specialEnabled: true,
        pizzaWeight: 1.5,
        saladWeight: 2.2,
        multipliers: {
          sausage: 10,
          chicken: 15,
          shrimp: 25,
          steak: 45,
          tomato: 5,
          radish: 5,
          mushroom: 5,
          corn: 5,
        },
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_fruit_jackpot',
      nameAr: 'جاكبوت الفواكه',
      nameEn: 'Fruit Jackpot Arcade',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'fruit_jackpot_arcade',
      fruitJackpotConfig: {
        maxFruitSelections: 6,
        bonusChance: 15,
        roundDuration: 15,
        jackpotBasePool: 2893571,
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_world_cup_arena',
      nameAr: 'بطولة كأس العالم',
      nameEn: 'World Cup Arena',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'world_cup_arena',
      worldCupConfig: {
        roundDuration: 20,
        jackpotChance: 9,
        jackpotBasePool: 13526242,
        multipliers: {
          es: 4,
          br: 4,
          pt: 6,
          ma: 6,
          fr: 10,
          ar: 10,
          de: 20,
          sa: 20,
        },
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_lucky_fruit_wheel_77',
      nameAr: 'عجلة الحظ 77 الملكية',
      nameEn: 'Lucky Fruit Wheel 77',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'lucky_fruit_wheel_77',
      lucky77Config: {
        bettingDurationSec: 15,
        lucky77BonusChance: 15,
        multipliers: {
          watermelon: 2,
          seven: 8,
          plum: 2,
        },
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_royal_roulette',
      nameAr: 'الروليت الملكي',
      nameEn: 'Royal Roulette',
      coverUrl: '',
      winRatePercent: 35,
      enabled: true,
      engine: 'royal_roulette',
      rouletteConfig: {
        bettingDurationSec: 15,
        zeroMultiplier: 36,
        dozenMultiplier: 3,
        evenMoneyMultiplier: 2,
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'game_dynasty_clash',
      nameAr: 'صراع الممالك',
      nameEn: 'Dynasty Clash',
      coverUrl: '/assets/games/dynasty-clash/commander_cao_cao_1797602665313.jpg',
      winRatePercent: 35,
      enabled: true,
      engine: 'dynasty_clash',
      dynastyConfig: {
        roundDurationSec: 20,
        maxBetSlots: 2,
        multiplier: 2.9,
        minBet: 100,
        maxBet: 500000,
        distributionMode: 'direct_global',
        commanderRates: {
          cao_cao: 12,
          liu_bei: 12,
          sun_quan: 11,
        },
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const deletedGameIdsRef = React.useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('auravoice_deleted_games_v1');
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch {
        return new Set<string>();
      }
    })()
  );

  const normalizeBettingEngine = (engine: unknown, id?: string): BettingGameEngine => {
    if (engine === 'golden_food_wheel' || id === 'game_golden_food_wheel') return 'golden_food_wheel';
    if (engine === 'fish_hunter' || id === 'game_fish_hunter') return 'fish_hunter';
    if (engine === 'fruit_jackpot_arcade' || id === 'game_fruit_jackpot') return 'fruit_jackpot_arcade';
    if (engine === 'world_cup_arena' || id === 'game_world_cup_arena') return 'world_cup_arena';
    if (engine === 'lucky_fruit_wheel_77' || id === 'game_lucky_fruit_wheel_77') return 'lucky_fruit_wheel_77';
    if (engine === 'royal_roulette' || id === 'game_royal_roulette') return 'royal_roulette';
    if (engine === 'dynasty_clash' || id === 'game_dynasty_clash') return 'dynasty_clash';
    return 'fruit_wheel_77';
  };

  const mergeBuiltInBettingGames = React.useCallback((list: BettingGameConfig[]): BettingGameConfig[] => {
    const normalized = list.map((g) => ({
      ...g,
      engine: normalizeBettingEngine(g.engine, g.id),
    }));
    const result = [...normalized];
    for (let i = 1; i < DEFAULT_BETTING_GAMES.length; i += 1) {
      const builtIn = DEFAULT_BETTING_GAMES[i];
      const exists = result.some((g) => g.engine === builtIn.engine || g.id === builtIn.id);
      if (!exists && !deletedGameIdsRef.current.has(builtIn.id)) {
        result.push(builtIn);
      }
    }
    return result;
  }, []);

  const [bettingGames, setBettingGames] = useState<BettingGameConfig[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_betting_games_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeBuiltInBettingGames(parsed as BettingGameConfig[]);
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_BETTING_GAMES;
  });

  const deletedUserIdsRef = React.useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('auravoice_deleted_users_v1');
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
      } catch {
        return new Set<string>();
      }
    })()
  );

  // Persistent Backpack Lucky/Bag Gifts (no mock pre-filled items)
  const [bagGifts, setBagGifts] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('auravoice_bag_gifts_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return sanitizeBagGiftsRecord(parsed as Record<string, number>);
        }
      }
    } catch {
      // ignore
    }
    return {};
  });

  // Persistent Store Ownership Inventory per User (Store purchase -> Backpack -> Equip/Unequip)
  const [ownedStoreInventory, setOwnedStoreInventory] = useState<
    Record<string, Record<string, OwnedStoreItemRecord>>
  >(() => {
    try {
      const saved = localStorage.getItem('auravoice_owned_store_inventory_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, Record<string, OwnedStoreItemRecord>>;
        }
      }
    } catch {
      // ignore
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        'auravoice_owned_store_inventory_v1',
        JSON.stringify(ownedStoreInventory)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [ownedStoreInventory]);

  // Global 3-Second Jackpot Ticker Banner across entire app & all rooms
  const [globalJackpotBanner, setGlobalJackpotBanner] = useState<GlobalJackpotBannerState | null>(null);
  const jackpotTimerRef = React.useRef<number | null>(null);
  const lastJackpotIdRef = React.useRef<string | null>(null);

  // Global Cross-Room Rotating Gift Strip (triggers on gifts & sweeps across all active rooms)
  const [globalGiftStripEvent, setGlobalGiftStripEvent] = useState<GlobalGiftStripBroadcast | null>(null);
  const giftStripTimerRef = React.useRef<number | null>(null);
  const lastGiftStripIdRef = React.useRef<string | null>(null);

  // Social Moments Posts (Server-persisted + Local cache)
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>(() => {
    try {
      const saved = localStorage.getItem('auravoice_social_posts_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as SocialPost[];
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_social_posts_v1', JSON.stringify(socialPosts.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [socialPosts]);

  // Daily Check-In State (Server-persisted per user)
  const [dailyCheckInDays, setDailyCheckInDays] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('auravoice_checkin_days_v1') || '0');
      return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch {
      return 0;
    }
  });
  const [lastCheckInDate, setLastCheckInDate] = useState<string>(() => {
    try {
      return localStorage.getItem('auravoice_checkin_date_v1') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_checkin_days_v1', String(dailyCheckInDays));
      localStorage.setItem('auravoice_checkin_date_v1', lastCheckInDate);
    } catch {
      // ignore
    }
  }, [dailyCheckInDays, lastCheckInDate]);

  // Authoritative Server Persistence Sync (prevents coins/items/cosmetics from ever resetting on reload)
  const syncUserToServer = React.useCallback(
    (
      userId: string,
      payload: {
        profilePatch?: Partial<User>;
        ownedStoreItems?: Record<string, OwnedStoreItemRecord>;
        bagGifts?: Record<string, number>;
        dailyCheckInDays?: number;
        lastCheckInDate?: string;
      }
    ) => {
      if (!userId || !payload) return;
      try {
        void fetch('/api/user/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            userId,
            ...(payload.profilePatch ? { profilePatch: payload.profilePatch } : {}),
            ...(payload.ownedStoreItems ? { ownedStoreItems: payload.ownedStoreItems } : {}),
            ...(payload.bagGifts ? { bagGifts: payload.bagGifts } : {}),
            ...(typeof payload.dailyCheckInDays === 'number'
              ? { dailyCheckInDays: payload.dailyCheckInDays }
              : {}),
            ...(typeof payload.lastCheckInDate === 'string'
              ? { lastCheckInDate: payload.lastCheckInDate }
              : {}),
          }),
        }).catch(() => {
          // best-effort offline fallback
        });
      } catch {
        // ignore
      }
    },
    []
  );

  // Modals
  const [activeModal, setActiveModal] = useState<'none' | 'wallet' | 'vip' | 'store' | 'backpack' | 'games' | 'agency' | 'profile' | 'create_room' | 'messages' | 'leaderboard' | 'daily_checkin' | 'cp_center' | 'top_supporters'>('none');
  const [viewingProfileUser, setViewingProfileUser] = useState<User | null>(null);

  // Local Auth, Supabase Auth & Cloud Sync State
  const [authUser, setAuthUser] = useState<LocalAuthUser | null>(() => readSavedAuthSession());
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseConnectionStatus>({
    state: 'checking',
    projectId: SUPABASE_PROJECT_ID,
    databaseId: 'postgres (public)',
    message: `جاري الاتصال بـ Supabase (${SUPABASE_PROJECT_ID})...`,
    lastCheckedAt: new Date().toISOString(),
  });
  const [authReady, setAuthReady] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [guestAccessBypass, setGuestAccessBypass] = useState<boolean>(() => readSavedGuestBypass());
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);

  // Persistent Admin Email+Password session restored across reloads until explicit sign-out
  const [adminSession, setAdminSession] = useState<AdminEmailSession | null>(() => readSavedAdminSession());
  const adminSessionRef = React.useRef<AdminEmailSession | null>(adminSession);
  adminSessionRef.current = adminSession;
  const [serverAdminSessionValid, setServerAdminSessionValid] = useState<boolean>(() =>
    Boolean(readSavedAdminSession()?.token)
  );
  const serverAdminSessionValidRef = React.useRef<boolean>(serverAdminSessionValid);
  serverAdminSessionValidRef.current = serverAdminSessionValid;
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus | null>(null);
  const activeRoomIdRef = React.useRef<string | null>(activeRoomId);
  activeRoomIdRef.current = activeRoomId;
  const processedCommandIdsRef = React.useRef<Set<string>>(new Set());
  const roomLiveEventListenersRef = React.useRef<Set<(ev: RoomLiveEvent) => void>>(new Set());

  const refreshSupabaseConnection = React.useCallback(async () => {
    setSupabaseStatus((prev) => ({
      ...prev,
      state: 'checking',
      message: `جاري فحص الاتصال بـ ${SUPABASE_PROJECT_ID}...`,
    }));
    const status = await testSupabaseConnection();
    setSupabaseStatus(status);
    return status;
  }, []);

  const refreshAdminAuthStatus = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return;
      const data = (await res.json()) as Partial<AdminAuthStatus>;
      setAdminAuthStatus({
        configured: Boolean(data.configured),
        source:
          data.source === 'env' || data.source === 'claimed' || data.source === 'unclaimed'
            ? data.source
            : 'unknown',
        emailHint: typeof data.emailHint === 'string' ? data.emailHint : '',
      });
    } catch {
      // ignore on offline/serverless
    }
  }, []);

  const exchangeSupabaseForServerAdminSession = React.useCallback(async (): Promise<boolean> => {
    try {
      const sbToken = await getSupabaseAccessToken();
      if (!sbToken) return false;
      const res = await fetch('/api/admin/auth/supabase-exchange', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${sbToken}`,
        },
      });
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return false;
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        email?: string;
        displayName?: string;
        expiresAt?: number;
      };
      if (data.ok && data.token && data.email) {
        const sessionObj: AdminEmailSession = {
          token: data.token,
          email: data.email,
          displayName: data.displayName || 'مدير التطبيق',
          expiresAt: data.expiresAt || Date.now() + 365 * 24 * 60 * 60 * 1000,
        };
        adminSessionRef.current = sessionObj;
        writeSavedAdminSession(sessionObj);
        setAdminSession(sessionObj);
        serverAdminSessionValidRef.current = true;
        setServerAdminSessionValid(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const restoreServerAdminSession = React.useCallback(async () => {
    try {
      const savedAdmin = readSavedAdminSession();
      const headers: Record<string, string> = {};
      if (savedAdmin?.token) {
        headers.Authorization = `Bearer ${savedAdmin.token}`;
      }
      const res = await fetch('/api/admin/auth/me', {
        cache: 'no-store',
        credentials: 'include',
        headers,
      });
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
        if (res.status === 401 || res.status === 403) {
          const exchanged = await exchangeSupabaseForServerAdminSession();
          if (!exchanged) {
            serverAdminSessionValidRef.current = false;
            setServerAdminSessionValid(false);
          }
        }
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        email?: string;
        displayName?: string;
        expiresAt?: number;
      };
      if (data.ok && data.token && data.email) {
        const restored: AdminEmailSession = {
          token: data.token,
          email: data.email,
          displayName: data.displayName || 'مدير التطبيق',
          expiresAt: data.expiresAt || Date.now() + 365 * 24 * 60 * 60 * 1000,
        };
        adminSessionRef.current = restored;
        writeSavedAdminSession(restored);
        setAdminSession(restored);
        serverAdminSessionValidRef.current = true;
        setServerAdminSessionValid(true);
        try {
          localStorage.removeItem(LOCAL_GUEST_SESSION_KEY);
        } catch {
          // ignore
        }
        setGuestAccessBypass(false);
        setUsers((prev) => {
          const adminUserId = 'admin_email_owner';
          const existing = prev.find((u) => u.id === adminUserId);
          if (existing) {
            return prev.map((u) =>
              u.id === adminUserId
                ? { ...u, displayName: restored.displayName || u.displayName, online: true }
                : u
            );
          }
          const created: User = {
            id: adminUserId,
            userCode: '1000001',
            username: 'admin_owner',
            displayName: restored.displayName || 'مدير التطبيق',
            avatar: '/logo.png',
            coverImage: '',
            bio: 'الحساب الرسمي لمدير التطبيق 👑',
            age: 28,
            gender: 'male',
            level: 50,
            vipLevel: 10,
            coins: 500000,
            diamonds: 0,
            country: 'مصر',
            countryFlag: '🇪🇬',
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
            likesCount: 0,
            visitorsCount: 0,
            activeFrameId: '',
            activeEntranceId: '',
            activeBadgeId: '',
            activeBubbleId: '',
            isMuted: false,
            isBanned: false,
            online: true,
            createdAt: new Date().toISOString(),
          };
          return [created, ...prev];
        });
        setCurrentUserId((prevId) => (prevId && prevId !== 'guest_fallback' ? prevId : 'admin_email_owner'));
      }
    } catch {
      // ignore on offline/serverless
    }
  }, [exchangeSupabaseForServerAdminSession]);

  useEffect(() => {
    void refreshAdminAuthStatus();
    void restoreServerAdminSession();
    void refreshSupabaseConnection();
  }, [refreshAdminAuthStatus, restoreServerAdminSession, refreshSupabaseConnection]);

  const [adminUserIds, setAdminUserIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('auravoice_admin_users_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return Array.from(
            new Set(
              parsed
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map((id) => id.trim())
            )
          ).slice(0, 100);
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('auravoice_admin_users_v1', JSON.stringify(adminUserIds));
    } catch {
      // ignore
    }
  }, [adminUserIds]);

  const resolvedActiveUserId =
    users.find((u) => u.id === currentUserId)?.id || users[0]?.id || GUEST_FALLBACK_USER.id;

  // Exclusive Admin Account Check (Server-Verified Admin Session, Verified Admin Supabase Email, OR Granted Full Admin Account)
  const isAdminAccount =
    Boolean(adminSession) ||
    Boolean(supabaseUser?.email && ADMIN_EMAILS.has(supabaseUser.email.trim().toLowerCase())) ||
    adminUserIds.includes(resolvedActiveUserId) ||
    Boolean(supabaseUser?.uid && adminUserIds.includes(supabaseUser.uid));

  const setCurrentView = (view: 'user_app' | 'agent_portal' | 'admin_dashboard') => {
    if (view === 'admin_dashboard' && !isAdminAccount) {
      setCurrentViewRaw('user_app');
      return;
    }
    setCurrentViewRaw(view);
  };

  useEffect(() => {
    if (currentView === 'admin_dashboard' && !isAdminAccount) {
      setCurrentViewRaw('user_app');
    }
  }, [currentView, isAdminAccount]);

  const upsertUserIntoState = (userObj: User) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === userObj.id);
      if (exists) {
        return prev.map((u) => (u.id === userObj.id ? { ...u, ...userObj } : u));
      }
      return [userObj, ...prev];
    });
  };

  const buildAuthenticatedVoiceUser = (params: {
    uid: string;
    displayName: string;
    country: string;
    countryFlag: string;
    age: number;
    gender: 'male' | 'female';
    avatar?: string;
  }): User => {
    const cleanName = params.displayName.trim() || 'مستخدم صوتي';
    const rawSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    const username = `${rawSlug || 'voice_user'}_${params.uid.slice(0, 5)}`;
    const userCode = String(Math.floor(1000000 + Math.random() * 8999999));
    const rawAvatar = typeof params.avatar === 'string' ? params.avatar.trim() : '';
    const safeAvatar =
      rawAvatar &&
      rawAvatar.length <= 200_000 &&
      !(rawAvatar.startsWith('data:image/') && rawAvatar.length === 4096)
        ? rawAvatar
        : buildVoiceAvatarSvg(params.gender, cleanName);

    return {
      id: params.uid,
      userCode,
      username,
      displayName: cleanName,
      avatar: safeAvatar,
      coverImage: '',
      bio: 'عضو جديد في غرف الدردشة الصوتية 🎙️',
      age: params.age,
      gender: params.gender,
      level: 1,
      vipLevel: 0,
      coins: 5000,
      diamonds: 0,
      country: params.country,
      countryFlag: params.countryFlag,
      followersCount: 0,
      followingCount: 0,
      friendsCount: 0,
      likesCount: 0,
      visitorsCount: 0,
      isMuted: false,
      isBanned: false,
      online: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
  };

  const currentUser: User =
    users.find((u) => u.id === currentUserId) || users[0] || GUEST_FALLBACK_USER;
  const rawActiveRoom = rooms.find((r) => r.id === activeRoomId) || null;
  const activeRoom: VoiceRoom | null = rawActiveRoom
    ? {
        ...rawActiveRoom,
        seatCount: 8,
        seats: Array.from({ length: 8 }, (_, idx) => {
          const existing = rawActiveRoom.seats?.[idx];
          if (existing && (!existing.userId || !existing.userId.startsWith('u_s'))) {
            return {
              ...existing,
              index: idx,
              heartPoints: existing.heartPoints ?? 0,
            };
          }
          return {
            index: idx,
            userId: null,
            heartPoints: 0,
            isMuted: false,
            isLocked: false,
            isReserved: false,
            isSpeaking: false,
            audioLevel: 0,
          };
        }),
      }
    : null;
  const t = translations[lang];

  // Sync active user snapshot + collections safely to localStorage
  useEffect(() => {
    if (currentUser && currentUser.id && currentUser.id !== 'guest_fallback') {
      safeStorageSet(LOCAL_ACTIVE_USER_SNAPSHOT_KEY, JSON.stringify(currentUser), true);
    }
  }, [currentUser]);
  useEffect(() => {
    safeStorageSet('auravoice_users', JSON.stringify(users));
  }, [users]);
  useEffect(() => {
    safeStorageSet('auravoice_rooms_8mic_v4', JSON.stringify(rooms));
  }, [rooms]);
  useEffect(() => {
    safeStorageSet('auravoice_gifts', JSON.stringify(sanitizeRealGifts(gifts)));
  }, [gifts]);
  useEffect(() => {
    safeStorageSet('auravoice_agencies', JSON.stringify(agencies));
  }, [agencies]);
  useEffect(() => {
    safeStorageSet('auravoice_agents', JSON.stringify(agents));
  }, [agents]);
  useEffect(() => {
    safeStorageSet('auravoice_transactions', JSON.stringify(transactions));
  }, [transactions]);
  useEffect(() => {
    safeStorageSet('auravoice_lucky_config_v1', JSON.stringify(luckyConfig));
  }, [luckyConfig]);
  useEffect(() => {
    safeStorageSet('auravoice_rocket_levels_v1', JSON.stringify(rocketLevels));
  }, [rocketLevels]);
  useEffect(() => {
    safeStorageSet('auravoice_bag_gifts_v1', JSON.stringify(bagGifts));
  }, [bagGifts]);
  useEffect(() => {
    safeStorageSet('auravoice_store_items_v1', JSON.stringify(storeItems));
  }, [storeItems]);
  useEffect(() => {
    try {
      localStorage.setItem('auravoice_room_backgrounds_v1', JSON.stringify(roomBackgrounds));
    } catch {
      // ignore
    }
  }, [roomBackgrounds]);
  useEffect(() => {
    safeStorageSet('auravoice_room_emotes_v1', JSON.stringify(roomEmotes), true);
  }, [roomEmotes]);
  useEffect(() => {
    try {
      localStorage.setItem('auravoice_betting_games_v1', JSON.stringify(bettingGames));
    } catch {
      // ignore storage quota errors
    }
  }, [bettingGames]);
  useEffect(() => {
    try {
      localStorage.setItem('auravoice_vip_tiers_v1', JSON.stringify(vipTiers));
    } catch {
      // ignore storage quota errors
    }
  }, [vipTiers]);
  useEffect(() => {
    try {
      localStorage.setItem('auravoice_hero_banners_v1', JSON.stringify(heroBanners));
    } catch {
      // ignore storage quota errors
    }
  }, [heroBanners]);
  useEffect(() => {
    try {
      localStorage.setItem('auravoice_strips_config_v1', JSON.stringify(stripsConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [stripsConfig]);

  // Restore saved local auth user profile + attach Supabase Auth observer
  useEffect(() => {
    const saved = readSavedAuthSession();
    if (saved) {
      setAuthUser(saved);
      setUsers((prev) => {
        if (prev.some((u) => u.id === saved.uid)) {
          return prev.map((u) => (u.id === saved.uid ? { ...u, online: true } : u));
        }
        const restoredProfile = buildAuthenticatedVoiceUser({
          uid: saved.uid,
          displayName: saved.displayName || 'مستخدم صوتي',
          country: 'مصر',
          countryFlag: '🇪🇬',
          age: 24,
          gender: 'male',
        });
        return [restoredProfile, ...prev];
      });
      setCurrentUserId(saved.uid);
      setGuestAccessBypass(false);
    }

    const savedAdmin = readSavedAdminSession();
    if (savedAdmin) {
      setAdminSession(savedAdmin);
      adminSessionRef.current = savedAdmin;
      setGuestAccessBypass(false);
      if (!saved) {
        const adminUserId = 'admin_email_owner';
        setUsers((prev) => {
          if (prev.some((u) => u.id === adminUserId)) {
            return prev.map((u) => (u.id === adminUserId ? { ...u, online: true } : u));
          }
          const created = {
            ...buildAuthenticatedVoiceUser({
              uid: adminUserId,
              displayName: savedAdmin.displayName || 'مدير التطبيق',
              country: 'مصر',
              countryFlag: '🇪🇬',
              age: 28,
              gender: 'male',
            }),
            userCode: '1000001',
            level: 50,
            vipLevel: 10,
            coins: 500000,
            bio: 'الحساب الرسمي لمدير التطبيق 👑',
          };
          return [created, ...prev];
        });
        setCurrentUserId((prevId) => (prevId && prevId !== 'guest_fallback' ? prevId : adminUserId));
      }
    }

    const unsubAuth = onSupabaseAuthStateChange((sbUser) => {
      setSupabaseUser(sbUser);
      if (sbUser) {
        const cleanEmail = (sbUser.email || '').trim().toLowerCase();
        const displayName = sbUser.displayName || cleanEmail.split('@')[0] || 'مستخدم صوتي';
        const sessionObj: LocalAuthUser = {
          uid: sbUser.uid,
          email: sbUser.email || `${sbUser.uid}@supabase.user`,
          displayName,
        };
        setAuthUser(sessionObj);
        persistSavedAuthSession(sessionObj);
        setUsers((prev) => {
          const existing = prev.find((u) => u.id === sbUser.uid);
          if (existing) {
            return prev.map((u) =>
              u.id === sbUser.uid
                ? {
                    ...u,
                    online: true,
                    displayName: existing.displayName || displayName,
                    avatar:
                      isCustomUploadedAvatar(existing.avatar)
                        ? existing.avatar
                        : existing.avatar || sbUser.photoURL || u.avatar,
                  }
                : u
            );
          }
          const created = buildAuthenticatedVoiceUser({
            uid: sbUser.uid,
            displayName,
            country: 'مصر',
            countryFlag: '🇪🇬',
            age: 24,
            gender: 'male',
            avatar: sbUser.photoURL || undefined,
          });
          void saveUserToSupabase(created);
          return [created, ...prev];
        });
        setCurrentUserId(sbUser.uid);
        setGuestAccessBypass(false);
        if (cleanEmail && ADMIN_EMAILS.has(cleanEmail)) {
          void exchangeSupabaseForServerAdminSession();
        }
      }
      setAuthReady(true);
    });

    return () => {
      unsubAuth();
    };
  }, []);

  // Authoritative Server + Supabase Catalog Refs
  const serverCatalogRef = React.useRef<{
    loaded: boolean;
    gifts: GiftItem[];
    storeItems: StoreItem[];
    roomBackgrounds: RoomBackground[];
    roomEmotes: RoomEmote[];
    deletedGiftIds: string[];
    deletedStoreIds: string[];
    deletedBackgroundIds: string[];
    deletedEmoteIds: string[];
  }>({
    loaded: false,
    gifts: [],
    storeItems: [],
    roomBackgrounds: [],
    roomEmotes: [],
    deletedGiftIds: [],
    deletedStoreIds: [],
    deletedBackgroundIds: [],
    deletedEmoteIds: [],
  });

  const supabaseCatalogRef = React.useRef<{
    loadedGifts: boolean;
    loadedStore: boolean;
    loadedBgs: boolean;
    gifts: GiftItem[];
    storeItems: StoreItem[];
    roomBackgrounds: RoomBackground[];
  }>({
    loadedGifts: false,
    loadedStore: false,
    loadedBgs: false,
    gifts: [],
    storeItems: [],
    roomBackgrounds: [],
  });

  const applyMergedCatalog = React.useCallback(() => {
    const hasServer = serverCatalogRef.current.loaded;
    const hasSbGifts = supabaseCatalogRef.current.loadedGifts;
    const hasSbStore = supabaseCatalogRef.current.loadedStore;
    const hasSbBgs = supabaseCatalogRef.current.loadedBgs;

    if (hasServer || hasSbGifts) {
      const deletedGiftSet = new Set(serverCatalogRef.current.deletedGiftIds);
      const byId = new Map<string, GiftItem>();
      const pushGift = (g: GiftItem) => {
        if (!g?.id || deletedGiftSet.has(g.id)) return;
        const prev = byId.get(g.id);
        if (!prev || (g.updatedAt || '') >= (prev.updatedAt || '')) {
          byId.set(g.id, g);
        }
      };
      serverCatalogRef.current.gifts.forEach(pushGift);
      supabaseCatalogRef.current.gifts.forEach(pushGift);
      const mergedGifts = sanitizeRealGifts(Array.from(byId.values())).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
      if (mergedGifts.length > 0 || hasServer) {
        setGifts(mergedGifts.length > 0 ? mergedGifts : [STARTER_DEFAULT_GIFT]);
      }
    }

    if (hasServer || hasSbStore) {
      const deletedStoreSet = new Set(serverCatalogRef.current.deletedStoreIds);
      const byId = new Map<string, StoreItem>();
      const pushItem = (item: StoreItem) => {
        if (!item?.id || deletedStoreSet.has(item.id)) return;
        const prev = byId.get(item.id);
        if (!prev || (item.updatedAt || '') >= (prev.updatedAt || '')) {
          byId.set(item.id, item);
        }
      };
      serverCatalogRef.current.storeItems.forEach(pushItem);
      supabaseCatalogRef.current.storeItems.forEach(pushItem);
      const mergedStore = sanitizeRealStoreItems(Array.from(byId.values())).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
      if (mergedStore.length > 0 || hasServer) {
        setStoreItems(mergedStore);
      }
    }

    if (hasServer || hasSbBgs) {
      const deletedBgSet = new Set(serverCatalogRef.current.deletedBackgroundIds);
      const byId = new Map<string, RoomBackground>();
      const pushBg = (bg: RoomBackground) => {
        if (!bg?.id || deletedBgSet.has(bg.id)) return;
        const prev = byId.get(bg.id);
        if (!prev || (bg.updatedAt || '') >= (prev.updatedAt || '')) {
          byId.set(bg.id, bg);
        }
      };
      serverCatalogRef.current.roomBackgrounds.forEach(pushBg);
      supabaseCatalogRef.current.roomBackgrounds.forEach(pushBg);
      const mergedBgs = Array.from(byId.values()).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
      if (mergedBgs.length > 0 || hasServer) {
        setRoomBackgrounds(mergedBgs);
      }
    }

    if (hasServer) {
      const deletedEmoteSet = new Set(serverCatalogRef.current.deletedEmoteIds);
      setRoomEmotes((currentLocal) => {
        const byId = new Map<string, RoomEmote>();
        const pushEmote = (em: RoomEmote) => {
          if (!em?.id || !em.url || deletedEmoteSet.has(em.id)) return;
          const prev = byId.get(em.id);
          if (!prev || (em.updatedAt || '') >= (prev.updatedAt || '')) {
            byId.set(em.id, em);
          }
        };
        currentLocal.forEach(pushEmote);
        serverCatalogRef.current.roomEmotes.forEach(pushEmote);
        return Array.from(byId.values()).sort((a, b) =>
          (b.updatedAt || '').localeCompare(a.updatedAt || '')
        );
      });
    }
  }, []);

  // Real-Time Supabase Subscriptions (Gifts, Store, Backgrounds, Rooms, Users, Wallet, Agencies, Agents, Settings)
  const hasSeededSupabaseRef = React.useRef(false);
  const snapshotRefsForSeed = React.useRef({
    gifts,
    storeItems,
    roomBackgrounds,
    rooms,
    users,
    agencies,
    agents,
    luckyConfig,
    agoraConfig,
  });
  snapshotRefsForSeed.current = {
    gifts,
    storeItems,
    roomBackgrounds,
    rooms,
    users,
    agencies,
    agents,
    luckyConfig,
    agoraConfig,
  };

  useEffect(() => {
    const markConnected = () => {
      setSupabaseStatus((prev) =>
        prev.state === 'connected'
          ? prev
          : {
              state: 'connected',
              projectId: SUPABASE_PROJECT_ID,
              databaseId: 'postgres (public)',
              message: `متصل ومزامن مباشرة مع Supabase (${SUPABASE_PROJECT_ID})`,
              lastCheckedAt: new Date().toISOString(),
            }
      );
    };

    const handleSubError = (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      if (lower.includes('permission') || lower.includes('rls') || lower.includes('does not exist')) {
        setSupabaseStatus({
          state: 'permission_denied',
          projectId: SUPABASE_PROJECT_ID,
          databaseId: 'postgres (public)',
          message: `يرجى تنفيذ ملف supabase/schema.sql في SQL Editor داخل مشروع Supabase (${SUPABASE_PROJECT_ID}) لإنشاء الجداول وسياسات RLS.`,
          lastCheckedAt: new Date().toISOString(),
        });
      }
    };

    const unsubGifts = subscribeGiftsCollection((sbGifts) => {
      markConnected();
      const clean = sanitizeRealGifts(sbGifts);
      supabaseCatalogRef.current.loadedGifts = true;
      supabaseCatalogRef.current.gifts = clean;
      if (clean.length === 0 && !hasSeededSupabaseRef.current) {
        hasSeededSupabaseRef.current = true;
        const snap = snapshotRefsForSeed.current;
        void seedAllAppDataToSupabase({
          gifts: sanitizeRealGifts(snap.gifts),
          storeItems: sanitizeRealStoreItems(snap.storeItems),
          roomBackgrounds: snap.roomBackgrounds,
          rooms: snap.rooms,
          users: snap.users,
          agencies: snap.agencies,
          agents: snap.agents,
          luckyConfig: snap.luckyConfig,
          agoraConfig: snap.agoraConfig,
          onlyIfEmpty: true,
        });
      }
      applyMergedCatalog();
    }, handleSubError);

    const unsubStore = subscribeStoreItemsCollection((sbStore) => {
      markConnected();
      supabaseCatalogRef.current.loadedStore = true;
      supabaseCatalogRef.current.storeItems = sanitizeRealStoreItems(sbStore);
      applyMergedCatalog();
    }, handleSubError);

    const unsubBgs = subscribeRoomBackgroundsCollection((sbBgs) => {
      markConnected();
      supabaseCatalogRef.current.loadedBgs = true;
      supabaseCatalogRef.current.roomBackgrounds = sbBgs;
      applyMergedCatalog();
    }, handleSubError);

    const unsubRooms = subscribeRoomsCollection((fbRooms) => {
      if (fbRooms.length === 0) return;
      markConnected();
      setRooms((prev) => {
        const closedSet = closedRoomIdsRef.current;
        const byId = new Map<string, VoiceRoom>();
        prev.forEach((r) => {
          if (!closedSet.has(r.id)) byId.set(r.id, r);
        });
        fbRooms.forEach((r) => {
          if (!closedSet.has(r.id)) byId.set(r.id, r);
        });
        return Array.from(byId.values());
      });
    }, handleSubError);

    const unsubUsers = subscribeUsersCollection((fbUsers) => {
      if (fbUsers.length === 0) return;
      markConnected();
      setUsers((prev) => {
        const byId = new Map<string, User>();
        prev.forEach((u) => {
          if (!deletedUserIdsRef.current.has(u.id)) byId.set(u.id, u);
        });
        fbUsers.forEach((u) => {
          if (!deletedUserIdsRef.current.has(u.id)) {
            const cleaned = stripLegacyMockCosmetics(u);
            const existing = byId.get(u.id);
            if (
              existing &&
              isCustomUploadedAvatar(existing.avatar) &&
              isBrokenOrFallbackAvatar(cleaned.avatar)
            ) {
              byId.set(u.id, { ...cleaned, avatar: existing.avatar });
            } else {
              byId.set(u.id, cleaned);
            }
          }
        });
        return Array.from(byId.values());
      });
    }, handleSubError);

    const unsubAgencies = subscribeAgenciesCollection((fbAgencies) => {
      if (fbAgencies.length === 0) return;
      setAgencies((prev) => {
        const byId = new Map<string, Agency>();
        prev.forEach((a) => byId.set(a.id, a));
        fbAgencies.forEach((a) => byId.set(a.id, a));
        return Array.from(byId.values());
      });
    });

    const unsubAgents = subscribeAgentsCollection((fbAgents) => {
      if (fbAgents.length === 0) return;
      setAgents((prev) => {
        const byId = new Map<string, RechargeAgent>();
        prev.forEach((a) => byId.set(a.id, a));
        fbAgents.forEach((a) => byId.set(a.id, a));
        return Array.from(byId.values());
      });
    });

    const unsubTxs = subscribeTransactionsCollection((fbTxs) => {
      if (fbTxs.length === 0) return;
      setTransactions((prev) => {
        const byId = new Map<string, Transaction>();
        fbTxs.forEach((tx) => byId.set(tx.id, tx));
        prev.forEach((tx) => {
          if (!byId.has(tx.id)) byId.set(tx.id, tx);
        });
        return Array.from(byId.values()).slice(0, 200);
      });
    });

    const unsubSettings = subscribeAppSettings({
      onLuckyConfig: (cfg) => {
        setLuckyConfig((prev) => ({ ...prev, ...cfg }));
      },
      onAgoraConfig: (cfg) => {
        const applied = agoraVoice.setConfig(cfg, true);
        setAgoraConfig(applied);
      },
      onJackpot: (banner) => {
        if (banner.id && banner.id !== lastJackpotIdRef.current) {
          const ageMs = Date.now() - (banner.createdAt || 0);
          if (ageMs >= -5000 && ageMs <= 12000) {
            lastJackpotIdRef.current = banner.id;
            if (jackpotTimerRef.current) window.clearTimeout(jackpotTimerRef.current);
            sound.playLuckySplashJackpot();
            setGlobalJackpotBanner(banner);
            jackpotTimerRef.current = window.setTimeout(() => {
              setGlobalJackpotBanner(null);
              jackpotTimerRef.current = null;
            }, 3000);
          }
        }
      },
      onGamesConfig: (games) => {
        if (Array.isArray(games) && games.length > 0) {
          setBettingGames(mergeBuiltInBettingGames(games));
        }
      },
      onRocketLevels: (levels) => {
        if (Array.isArray(levels) && levels.length > 0) {
          setRocketLevels(normalizeRocketLevels(levels));
        }
      },
      onAdminUserIds: (ids) => {
        if (Array.isArray(ids)) {
          const delSet = deletedUserIdsRef.current;
          setAdminUserIds(
            Array.from(new Set(ids.map((id) => id.trim()).filter((id) => id && !delSet.has(id)))).slice(
              0,
              100
            )
          );
        }
      },
      onVipTiers: (tiers) => {
        if (Array.isArray(tiers) && tiers.length > 0) {
          setVipTiers(normalizeVipTiers(tiers));
        }
      },
      onHeroBanners: (banners) => {
        if (Array.isArray(banners)) {
          setHeroBanners(normalizeHeroBanners(banners));
        }
      },
      onStripsConfig: (cfg) => {
        if (cfg && typeof cfg === 'object') {
          setStripsConfig(normalizeStripsConfig(cfg));
        }
      },
      onCpConfig: (cfg) => {
        if (cfg && typeof cfg.designatedGiftId === 'string' && cfg.designatedGiftId.trim()) {
          setCpConfig({
            designatedGiftId: cfg.designatedGiftId.trim(),
            updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : undefined,
          });
        }
      },
    });

    const unsubEmotes = subscribeRoomEmotesCollection((sbEmotes) => {
      if (sbEmotes.length === 0) return;
      markConnected();
      setRoomEmotes((prev) => {
        const deleted = new Set(serverCatalogRef.current.deletedEmoteIds || []);
        const byId = new Map<string, RoomEmote>();
        prev.forEach((e) => {
          if (!deleted.has(e.id)) byId.set(e.id, e);
        });
        sbEmotes.forEach((e) => {
          if (e?.id && !deleted.has(e.id)) byId.set(e.id, e);
        });
        return Array.from(byId.values());
      });
    }, handleSubError);

    const unsubPosts = subscribeSocialPostsCollection((sbPosts) => {
      if (sbPosts.length === 0) return;
      markConnected();
      setSocialPosts((prev) => {
        const byId = new Map<string, SocialPost>();
        sbPosts.forEach((p) => {
          if (p?.id) byId.set(p.id, p);
        });
        prev.forEach((p) => {
          if (p?.id && !byId.has(p.id)) byId.set(p.id, p);
        });
        return Array.from(byId.values())
          .sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0))
          .slice(0, 100);
      });
    }, handleSubError);

    const unsubCpBonds = subscribeCpBondsCollection((sbBonds) => {
      if (sbBonds.length === 0) return;
      markConnected();
      setCpBonds((prev) => {
        const byId = new Map<string, CpBond>();
        prev.forEach((b) => {
          if (b?.id) byId.set(b.id, b);
        });
        sbBonds.forEach((b) => {
          if (b?.id) byId.set(b.id, b);
        });
        return Array.from(byId.values())
          .sort((a, b) => b.points - a.points)
          .slice(0, 100);
      });
    }, handleSubError);

    return () => {
      unsubGifts();
      unsubStore();
      unsubBgs();
      unsubRooms();
      unsubUsers();
      unsubAgencies();
      unsubAgents();
      unsubTxs();
      unsubSettings();
      unsubEmotes();
      unsubPosts();
      unsubCpBonds();
    };
  }, [applyMergedCatalog]);

  // Real-time Private Inventory Sync (Backpack Gifts & Owned Store Items) for current user
  useEffect(() => {
    if (!currentUser?.id) return;
    const unsubInv = subscribeUserPrivateInventory(currentUser.id, (inv) => {
      if (inv.bagGifts) {
        setBagGifts(sanitizeBagGiftsRecord(inv.bagGifts));
      }
      if (inv.ownedStoreItems) {
        setOwnedStoreInventory((prev) => ({
          ...prev,
          [currentUser.id]: {
            ...(prev[currentUser.id] || {}),
            ...inv.ownedStoreItems,
          },
        }));
      }
    });
    return () => unsubInv();
  }, [currentUser?.id]);

  // Real-time Active Room Messages & Live Gift Events Sync from Supabase
  useEffect(() => {
    if (!activeRoomId) return;
    const unsubRoomLive = subscribeRoomMessagesAndEvents(
      activeRoomId,
      (fbMessages) => {
        if (fbMessages.length === 0) return;
        setActiveRoomMessages((prev) => {
          const byId = new Map<string, RoomChatMessage>();
          prev.forEach((m) => byId.set(m.id, m));
          fbMessages.forEach((m) => byId.set(m.id, m));
          return Array.from(byId.values()).slice(-120);
        });
      },
      (liveEvent) => {
        roomLiveEventListenersRef.current.forEach((cb) => {
          try {
            cb(liveEvent);
          } catch {
            // ignore listener errors
          }
        });
      }
    );
    return () => unsubRoomLive();
  }, [activeRoomId]);

  const syncAllDataToSupabase = React.useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const result = await seedAllAppDataToSupabase({
      gifts: sanitizeRealGifts(gifts),
      storeItems: sanitizeRealStoreItems(storeItems),
      roomBackgrounds,
      rooms,
      users,
      agencies,
      agents,
      luckyConfig,
      agoraConfig,
      onlyIfEmpty: false,
    });
    if (result.ok) {
      const msg = `تم رفع ومزامنة ${result.syncedCounts.gifts} هدية، ${result.syncedCounts.storeItems} عنصر متجر، ${result.syncedCounts.roomBackgrounds} خلفية، و${result.syncedCounts.rooms} غرفة إلى Supabase (${SUPABASE_PROJECT_ID}) بنجاح!`;
      setCloudMessage(msg);
      setSupabaseStatus({
        state: 'connected',
        projectId: SUPABASE_PROJECT_ID,
        databaseId: 'postgres (public)',
        message: msg,
        lastCheckedAt: new Date().toISOString(),
      });
      return { ok: true, message: msg };
    }
    const errMsg =
      result.errorMessage || 'فشلت المزامنة مع Supabase — تحقق من إعداد الجداول و VITE_SUPABASE_ANON_KEY.';
    setCloudMessage(errMsg);
    return { ok: false, message: errMsg };
  }, [gifts, storeItems, roomBackgrounds, rooms, users, agencies, agents, luckyConfig, agoraConfig]);

  const lastServerVersionsRef = React.useRef<{ catalog: number; dashboard: number }>({
    catalog: 0,
    dashboard: 0,
  });

  const handleServerCatalogPayload = React.useCallback(
    (payload: {
      version?: number;
      gifts?: GiftItem[];
      storeItems?: StoreItem[];
      roomBackgrounds?: RoomBackground[];
      roomEmotes?: RoomEmote[];
      deletedGiftIds?: string[];
      deletedStoreIds?: string[];
      deletedBackgroundIds?: string[];
      deletedEmoteIds?: string[];
    }) => {
      if (!payload || typeof payload !== 'object') return;
      if (typeof payload.version === 'number') {
        lastServerVersionsRef.current.catalog = payload.version;
      }
      serverCatalogRef.current = {
        loaded: true,
        gifts: Array.isArray(payload.gifts) ? sanitizeRealGifts(payload.gifts) : [],
        storeItems: Array.isArray(payload.storeItems)
          ? sanitizeRealStoreItems(payload.storeItems)
          : [],
        roomBackgrounds: Array.isArray(payload.roomBackgrounds) ? payload.roomBackgrounds : [],
        roomEmotes: Array.isArray(payload.roomEmotes) ? payload.roomEmotes : [],
        deletedGiftIds: Array.isArray(payload.deletedGiftIds)
          ? payload.deletedGiftIds.map(String)
          : serverCatalogRef.current.deletedGiftIds,
        deletedStoreIds: Array.isArray(payload.deletedStoreIds)
          ? payload.deletedStoreIds.map(String)
          : serverCatalogRef.current.deletedStoreIds,
        deletedBackgroundIds: Array.isArray(payload.deletedBackgroundIds)
          ? payload.deletedBackgroundIds.map(String)
          : serverCatalogRef.current.deletedBackgroundIds,
        deletedEmoteIds: Array.isArray(payload.deletedEmoteIds)
          ? payload.deletedEmoteIds.map(String)
          : serverCatalogRef.current.deletedEmoteIds,
      };
      applyMergedCatalog();
    },
    [applyMergedCatalog]
  );

  const executeLocalMessagesClear = React.useCallback(() => {
    setActiveRoomMessages([]);
    try {
      localStorage.removeItem('auravoice_inbox_messages_v1');
      localStorage.removeItem('auravoice_dm_messages_v1');
      window.dispatchEvent(new CustomEvent('auravoice:clear_messages'));
    } catch {
      // ignore
    }
  }, []);

  const executeLocalCharismaReset = React.useCallback(() => {
    setRooms((prev) =>
      prev.map((r) => ({
        ...r,
        totalDiamondsEarned: 0,
        giftsLeaderboard: [],
        seats: r.seats.map((s) => ({ ...s, heartPoints: 0 })),
      }))
    );
    setUsers((prev) =>
      prev.map((u) => ({
        ...u,
        diamonds: 0,
        likesCount: 0,
        visitorsCount: 0,
      }))
    );
    setGlobalJackpotBanner(null);
  }, []);

  const executeLocalBalancesReset = React.useCallback(() => {
    setUsers((prev) =>
      prev.map((u) => ({
        ...u,
        coins: 0,
        diamonds: 0,
      }))
    );
    setBagGifts({});
    setTransactions([]);
    try {
      localStorage.setItem('auravoice_bag_gifts_v1', '{}');
      localStorage.setItem('auravoice_transactions', '[]');
    } catch {
      // ignore
    }
  }, []);

  const executeLocalFullReset = React.useCallback(() => {
    setUsers((prev) =>
      prev.map((u) => ({
        ...u,
        coins: 0,
        diamonds: 0,
        vipLevel: 0,
        level: 1,
        followersCount: 0,
        followingCount: 0,
        friendsCount: 0,
        likesCount: 0,
        visitorsCount: 0,
        activeFrameId: '',
        activeEntranceId: '',
        activeBadgeId: '',
        activeBadgeIds: [],
        activeBubbleId: '',
        activeProfileCardId: '',
      }))
    );
    setRooms((prev) =>
      prev.map((r) => ({
        ...r,
        totalDiamondsEarned: 0,
        giftsLeaderboard: [],
        seats: r.seats.map((s) => ({
          ...s,
          heartPoints: 0,
          vipLevel: 0,
          level: 1,
          activeFrameId: '',
        })),
      }))
    );
    setActiveRoomMessages([]);
    setTransactions([]);
    setBagGifts({});
    setOwnedStoreInventory({});
    setSocialPosts([]);
    setDailyCheckInDays(0);
    setLastCheckInDate('');
    setGlobalJackpotBanner(null);
    setCpBonds([]);
    try {
      localStorage.removeItem('auravoice_inbox_messages_v1');
      localStorage.removeItem('auravoice_dm_messages_v1');
      localStorage.removeItem('auravoice_cp_bond_v1');
      localStorage.setItem('auravoice_cp_bonds_v1', '[]');
      localStorage.setItem('auravoice_bag_gifts_v1', '{}');
      localStorage.setItem('auravoice_owned_store_inventory_v1', '{}');
      localStorage.setItem('auravoice_transactions', '[]');
      localStorage.setItem('auravoice_social_posts_v1', '[]');
      localStorage.setItem('auravoice_checkin_days_v1', '0');
      localStorage.setItem('auravoice_checkin_date_v1', '');
      window.dispatchEvent(new CustomEvent('auravoice:clear_messages'));
    } catch {
      // ignore
    }
  }, []);

  const applyServerDashboardState = React.useCallback((state: Record<string, unknown>) => {
    if (!state || typeof state !== 'object') return;

    // Apply server-authoritative global resets once per reset timestamp so reloads never revive wiped data
    try {
      const rawWatermarks = localStorage.getItem('auravoice_reset_watermarks_v1');
      const marks = rawWatermarks ? (JSON.parse(rawWatermarks) as Record<string, number>) : {};
      let marksChanged = false;
      const fullTs = typeof state.lastFullResetAt === 'number' ? state.lastFullResetAt : 0;
      const charismaTs = typeof state.lastCharismaResetAt === 'number' ? state.lastCharismaResetAt : 0;
      const messagesTs = typeof state.lastMessagesResetAt === 'number' ? state.lastMessagesResetAt : 0;
      const balancesTs = typeof state.lastBalancesResetAt === 'number' ? state.lastBalancesResetAt : 0;

      if (fullTs > (marks.full || 0)) {
        executeLocalFullReset();
        marks.full = fullTs;
        marks.charisma = Math.max(marks.charisma || 0, fullTs);
        marks.messages = Math.max(marks.messages || 0, fullTs);
        marks.balances = Math.max(marks.balances || 0, fullTs);
        marksChanged = true;
      } else {
        if (charismaTs > (marks.charisma || 0)) {
          executeLocalCharismaReset();
          marks.charisma = charismaTs;
          marksChanged = true;
        }
        if (messagesTs > (marks.messages || 0)) {
          executeLocalMessagesClear();
          marks.messages = messagesTs;
          marksChanged = true;
        }
        if (balancesTs > (marks.balances || 0)) {
          executeLocalBalancesReset();
          marks.balances = balancesTs;
          marksChanged = true;
        }
      }
      if (marksChanged) {
        localStorage.setItem('auravoice_reset_watermarks_v1', JSON.stringify(marks));
      }
    } catch {
      // ignore watermark errors
    }

    if (state.luckyConfig && typeof state.luckyConfig === 'object' && !Array.isArray(state.luckyConfig)) {
      setLuckyConfig((prev) => ({
        ...prev,
        ...(state.luckyConfig as Partial<LuckyGiftConfig>),
      }));
    }

    if (state.agoraConfig && typeof state.agoraConfig === 'object' && !Array.isArray(state.agoraConfig)) {
      const applied = agoraVoice.setConfig(state.agoraConfig as Partial<AgoraVoiceConfig>, true);
      setAgoraConfig(applied);
    }

    if (Array.isArray(state.deletedUserIds) && state.deletedUserIds.length > 0) {
      let addedDeleted = false;
      const incomingDeleted = state.deletedUserIds.map(String);
      incomingDeleted.forEach((id) => {
        if (!deletedUserIdsRef.current.has(id)) {
          deletedUserIdsRef.current.add(id);
          addedDeleted = true;
        }
      });
      if (addedDeleted) {
        try {
          localStorage.setItem(
            'auravoice_deleted_users_v1',
            JSON.stringify(Array.from(deletedUserIdsRef.current).slice(-500))
          );
        } catch {
          // ignore
        }
      }
      const delSet = deletedUserIdsRef.current;
      setUsers((prev) => prev.filter((u) => !delSet.has(u.id)));
      if (delSet.has(currentUserIdRef.current)) {
        persistSavedAuthSession(null);
        setAuthUser(null);
        setActiveRoomId(null);
        setGuestAccessBypass(false);
      }
    }

    if (Array.isArray(state.bettingGames) && state.bettingGames.length > 0) {
      setBettingGames(mergeBuiltInBettingGames(state.bettingGames as BettingGameConfig[]));
    }

    if (Array.isArray(state.rocketLevels) && state.rocketLevels.length > 0) {
      setRocketLevels(normalizeRocketLevels(state.rocketLevels));
    }

    if (Array.isArray(state.vipTiers) && state.vipTiers.length > 0) {
      setVipTiers(normalizeVipTiers(state.vipTiers));
    }

    if (Array.isArray(state.heroBanners)) {
      setHeroBanners(normalizeHeroBanners(state.heroBanners));
    }

    if (state.stripsConfig && typeof state.stripsConfig === 'object' && !Array.isArray(state.stripsConfig)) {
      setStripsConfig(normalizeStripsConfig(state.stripsConfig));
    }

    if (state.cpConfig && typeof state.cpConfig === 'object' && !Array.isArray(state.cpConfig)) {
      const cfg = state.cpConfig as Record<string, unknown>;
      if (typeof cfg.designatedGiftId === 'string' && cfg.designatedGiftId.trim()) {
        setCpConfig({
          designatedGiftId: cfg.designatedGiftId.trim(),
          updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : undefined,
        });
      }
    }

    if (Array.isArray(state.cpBonds)) {
      setCpBonds(normalizeCpBonds(state.cpBonds));
    }

    if (Array.isArray(state.adminUserIds)) {
      const delSet = deletedUserIdsRef.current;
      const cleanIds = Array.from(
        new Set(
          state.adminUserIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim())
            .filter((id) => !delSet.has(id))
        )
      ).slice(0, 100);
      setAdminUserIds(cleanIds);
    }

    if (state.userOverrides && typeof state.userOverrides === 'object' && !Array.isArray(state.userOverrides)) {
      const overrides = state.userOverrides as Record<string, Record<string, unknown>>;
      const entries = Object.entries(overrides);
      if (entries.length > 0) {
        setUsers((prev) =>
          prev.map((u) => {
            const patch = overrides[u.id];
            if (!patch || typeof patch !== 'object') return u;
            return {
              ...u,
              ...(typeof patch.coins === 'number' ? { coins: Math.max(0, patch.coins) } : {}),
              ...(typeof patch.diamonds === 'number'
                ? { diamonds: Math.max(0, patch.diamonds) }
                : {}),
              ...(typeof patch.isBanned === 'boolean' ? { isBanned: patch.isBanned } : {}),
              ...(typeof patch.isMuted === 'boolean' ? { isMuted: patch.isMuted } : {}),
              ...(typeof patch.vipLevel === 'number' ? { vipLevel: patch.vipLevel } : {}),
              ...(typeof patch.level === 'number' ? { level: patch.level } : {}),
              ...(typeof patch.displayName === 'string' && patch.displayName.trim()
                ? { displayName: patch.displayName }
                : {}),
              ...(typeof patch.userCode === 'string' && patch.userCode.trim()
                ? { userCode: patch.userCode }
                : {}),
              ...(typeof patch.avatar === 'string' &&
              patch.avatar.trim() &&
              !isBrokenOrFallbackAvatar(patch.avatar)
                ? { avatar: patch.avatar }
                : {}),
              ...(typeof patch.bio === 'string' ? { bio: patch.bio } : {}),
              ...(typeof patch.country === 'string' && patch.country.trim()
                ? { country: patch.country }
                : {}),
              ...(typeof patch.countryFlag === 'string' && patch.countryFlag.trim()
                ? { countryFlag: patch.countryFlag }
                : {}),
              ...(typeof patch.age === 'number' ? { age: patch.age } : {}),
              ...(patch.gender === 'male' || patch.gender === 'female'
                ? { gender: patch.gender }
                : {}),
              ...(typeof patch.activeFrameId === 'string' ? { activeFrameId: patch.activeFrameId } : {}),
              ...(typeof patch.activeEntranceId === 'string'
                ? { activeEntranceId: patch.activeEntranceId }
                : {}),
              ...(typeof patch.activeBadgeId === 'string' ? { activeBadgeId: patch.activeBadgeId } : {}),
              ...(Array.isArray(patch.activeBadgeIds)
                ? { activeBadgeIds: patch.activeBadgeIds as string[] }
                : {}),
              ...(typeof patch.activeBubbleId === 'string'
                ? { activeBubbleId: patch.activeBubbleId }
                : {}),
              ...(typeof patch.activeProfileCardId === 'string'
                ? { activeProfileCardId: patch.activeProfileCardId }
                : {}),
            };
          })
        );
      }
    }

    if (state.userInventories && typeof state.userInventories === 'object' && !Array.isArray(state.userInventories)) {
      const serverInvs = state.userInventories as Record<
        string,
        {
          ownedStoreItems?: Record<string, OwnedStoreItemRecord>;
          bagGifts?: Record<string, number>;
          dailyCheckInDays?: number;
          lastCheckInDate?: string;
        }
      >;
      setOwnedStoreInventory((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [uid, inv] of Object.entries(serverInvs)) {
          if (!inv || typeof inv !== 'object') continue;
          if (inv.ownedStoreItems && typeof inv.ownedStoreItems === 'object') {
            const mergedUserOwned = {
              ...(next[uid] || {}),
              ...inv.ownedStoreItems,
            };
            next[uid] = mergedUserOwned;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      const myInv = serverInvs[currentUserIdRef.current];
      if (myInv && typeof myInv === 'object') {
        if (myInv.bagGifts && typeof myInv.bagGifts === 'object') {
          setBagGifts(sanitizeBagGiftsRecord(myInv.bagGifts));
        }
        if (typeof myInv.dailyCheckInDays === 'number' && Number.isFinite(myInv.dailyCheckInDays)) {
          setDailyCheckInDays(myInv.dailyCheckInDays);
        }
        if (typeof myInv.lastCheckInDate === 'string' && myInv.lastCheckInDate.trim()) {
          setLastCheckInDate(myInv.lastCheckInDate);
        }
      }
    }

    if (Array.isArray(state.socialPosts)) {
      const normalizedPosts: SocialPost[] = (state.socialPosts as Array<Record<string, unknown>>)
        .filter((p) => p && typeof p === 'object' && typeof p.id === 'string')
        .map((p) => ({
          id: String(p.id),
          authorId: String(p.authorId || ''),
          authorName: String(p.authorName || 'مستخدم'),
          authorAvatar: String(p.authorAvatar || ''),
          authorVipLevel: Number(p.authorVipLevel) || 0,
          authorLevel: Number(p.authorLevel) || 1,
          authorCountryFlag: typeof p.authorCountryFlag === 'string' ? p.authorCountryFlag : '🇸🇦',
          authorGender: p.authorGender === 'female' ? 'female' : 'male',
          authorAge: typeof p.authorAge === 'number' ? p.authorAge : undefined,
          text: String(p.content ?? p.text ?? ''),
          imageUrl: typeof p.imageUrl === 'string' && p.imageUrl.trim() ? p.imageUrl : undefined,
          topic: typeof p.topic === 'string' ? p.topic : undefined,
          likes: Array.isArray(p.likes) ? p.likes.map(String) : [],
          comments: Array.isArray(p.comments)
            ? (p.comments as Array<Record<string, unknown>>).map((c) => ({
                id: String(c.id || `c_${Date.now()}`),
                userId: String(c.userId || ''),
                userName: String(c.userName || 'مستخدم'),
                userAvatar: String(c.userAvatar || ''),
                text: String(c.text || ''),
                createdAt: String(c.createdAt || new Date().toISOString()),
              }))
            : [],
          createdAt: String(p.createdAt || new Date().toISOString()),
        }));
      setSocialPosts(normalizedPosts);
    }

    const closedRoomIds = Array.isArray(state.closedRoomIds)
      ? state.closedRoomIds.map(String)
      : [];
    let addedClosedRoom = false;
    closedRoomIds.forEach((id) => {
      if (!closedRoomIdsRef.current.has(id)) {
        closedRoomIdsRef.current.add(id);
        addedClosedRoom = true;
      }
    });
    if (addedClosedRoom) {
      persistClosedRoomIds(closedRoomIdsRef.current);
    }
    const closedSet = closedRoomIdsRef.current;
    if (activeRoomIdRef.current && closedSet.has(activeRoomIdRef.current)) {
      setActiveRoomId(null);
      setActiveRoomMessages([]);
      setFlyingGift(null);
      setEntranceBanner(null);
    }

    const customRooms = Array.isArray(state.customRooms)
      ? (state.customRooms as VoiceRoom[])
      : [];
    const roomModOverrides =
      state.roomModOverrides && typeof state.roomModOverrides === 'object'
        ? (state.roomModOverrides as Record<
            string,
            { moderators?: string[]; bannedUserIds?: string[] }
          >)
        : {};
    const roomLockOverrides =
      state.roomLockOverrides && typeof state.roomLockOverrides === 'object'
        ? (state.roomLockOverrides as Record<string, { isLocked?: boolean }>)
        : {};

    if (
      closedSet.size > 0 ||
      customRooms.length > 0 ||
      Object.keys(roomModOverrides).length > 0 ||
      Object.keys(roomLockOverrides).length > 0
    ) {
      setRooms((prev) => {
        const byId = new Map<string, VoiceRoom>();
        for (const r of prev) {
          if (!closedSet.has(r.id)) {
            byId.set(r.id, r);
          }
        }
        for (const cr of customRooms) {
          if (cr?.id && !closedSet.has(cr.id)) {
            const existing = byId.get(cr.id);
            byId.set(cr.id, existing ? { ...existing, ...cr } : cr);
          }
        }
        return Array.from(byId.values()).map((r) => {
          const modPatch = roomModOverrides[r.id];
          const lockPatch = roomLockOverrides[r.id];
          if (!modPatch && !lockPatch) return r;
          return {
            ...r,
            ...(modPatch && Array.isArray(modPatch.moderators)
              ? { moderators: modPatch.moderators }
              : {}),
            ...(modPatch && Array.isArray(modPatch.bannedUserIds)
              ? { bannedUserIds: modPatch.bannedUserIds }
              : {}),
            ...(lockPatch && typeof lockPatch.isLocked === 'boolean'
              ? { isLocked: lockPatch.isLocked }
              : {}),
          };
        });
      });
    }

    if (Array.isArray(state.agents) && state.agents.length > 0) {
      const serverAgents = state.agents as RechargeAgent[];
      setAgents((prev) => {
        const byId = new Map<string, RechargeAgent>();
        prev.forEach((a) => byId.set(a.id, a));
        serverAgents.forEach((a) => {
          if (a?.id) byId.set(a.id, a);
        });
        return Array.from(byId.values());
      });
    }

    if (
      state.agencyStatusOverrides &&
      typeof state.agencyStatusOverrides === 'object' &&
      !Array.isArray(state.agencyStatusOverrides)
    ) {
      const agencyOv = state.agencyStatusOverrides as Record<string, { status?: string }>;
      setAgencies((prev) =>
        prev.map((ag) => {
          const patch = agencyOv[ag.id];
          if (
            patch?.status === 'active' ||
            patch?.status === 'pending' ||
            patch?.status === 'suspended'
          ) {
            return { ...ag, status: patch.status };
          }
          return ag;
        })
      );
    }

    if (Array.isArray(state.adminTransactions) && state.adminTransactions.length > 0) {
      const serverTxs = state.adminTransactions as Transaction[];
      setTransactions((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const incoming = serverTxs.filter((tx) => tx?.id && !seen.has(tx.id));
        return incoming.length > 0 ? [...incoming, ...prev] : prev;
      });
    }

    if (Array.isArray(state.recentCommands)) {
      for (const c of state.recentCommands as Array<{ id?: string }>) {
        if (c?.id) {
          processedCommandIdsRef.current.add(String(c.id));
        }
      }
    }
  }, []);

  const applyDashboardCommand = React.useCallback((cmd: Record<string, unknown>) => {
    if (!cmd || typeof cmd !== 'object') return;
    const cmdId = typeof cmd.id === 'string' ? cmd.id : '';
    const cmdType = typeof cmd.type === 'string' ? cmd.type : '';
    const payload =
      cmd.payload && typeof cmd.payload === 'object' && !Array.isArray(cmd.payload)
        ? (cmd.payload as Record<string, unknown>)
        : {};
    if (!cmdId || !cmdType || processedCommandIdsRef.current.has(cmdId)) return;
    processedCommandIdsRef.current.add(cmdId);

    if (cmdType === 'ADD_BALANCE') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      const absCoins = typeof payload.coins === 'number' ? payload.coins : undefined;
      const absDiamonds = typeof payload.diamonds === 'number' ? payload.diamonds : undefined;
      const coinsDelta = typeof payload.coinsDelta === 'number' ? payload.coinsDelta : 0;
      const diamondsDelta = typeof payload.diamondsDelta === 'number' ? payload.diamondsDelta : 0;

      if (userId) {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== userId) return u;
            return {
              ...u,
              coins: absCoins !== undefined ? Math.max(0, absCoins) : Math.max(0, u.coins + coinsDelta),
              diamonds:
                absDiamonds !== undefined
                  ? Math.max(0, absDiamonds)
                  : Math.max(0, u.diamonds + diamondsDelta),
            };
          })
        );
      }
      if (payload.tx && typeof payload.tx === 'object' && !Array.isArray(payload.tx)) {
        const txObj = payload.tx as Transaction;
        if (txObj.id) {
          setTransactions((prev) => (prev.some((t) => t.id === txObj.id) ? prev : [txObj, ...prev]));
        }
      }
    } else if (cmdType === 'TOGGLE_BAN') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      if (userId && typeof payload.isBanned === 'boolean') {
        const nextBanned = payload.isBanned;
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isBanned: nextBanned } : u)));
      }
    } else if (cmdType === 'TOGGLE_MUTE') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      if (userId && typeof payload.isMuted === 'boolean') {
        const nextMuted = payload.isMuted;
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isMuted: nextMuted } : u)));
      }
    } else if (cmdType === 'SET_VIP_LEVEL') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      if (userId && typeof payload.vipLevel === 'number') {
        const lvl = payload.vipLevel;
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, vipLevel: lvl } : u)));
      }
    } else if (cmdType === 'CLOSE_ROOM') {
      const roomId = typeof payload.roomId === 'string' ? payload.roomId : '';
      if (roomId) {
        closedRoomIdsRef.current.add(roomId);
        persistClosedRoomIds(closedRoomIdsRef.current);
        if (activeRoomIdRef.current === roomId) {
          setIsRoomMinimized(false);
          setActiveRoomId(null);
          setActiveRoomMessages([]);
          setFlyingGift(null);
          setEntranceBanner(null);
        }
        setRooms((prev) => prev.filter((r) => r.id !== roomId));
      }
    } else if (cmdType === 'ROOM_LOCK_STATE') {
      const roomId = typeof payload.roomId === 'string' ? payload.roomId : '';
      const isLocked = typeof payload.isLocked === 'boolean' ? payload.isLocked : undefined;
      const ownerId = typeof payload.ownerId === 'string' ? payload.ownerId : '';
      if (roomId && isLocked !== undefined) {
        setRooms((prev) =>
          prev.map((r) =>
            r.id === roomId
              ? {
                  ...r,
                  isLocked,
                  seats:
                    isLocked && ownerId
                      ? r.seats.map((s) =>
                          s.userId === ownerId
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
                      : r.seats,
                }
              : r
          )
        );
      }
    } else if (cmdType === 'OWNER_ROOMS_CLOSED') {
      const ownerId = typeof payload.ownerId === 'string' ? payload.ownerId : '';
      const lockedIds = new Set(Array.isArray(payload.roomIds) ? payload.roomIds.map(String) : []);
      if (ownerId || lockedIds.size > 0) {
        setRooms((prev) =>
          prev.map((r) => {
            if (!lockedIds.has(r.id) && (!ownerId || r.ownerId !== ownerId)) return r;
            return {
              ...r,
              isLocked: true,
              seats: ownerId
                ? r.seats.map((s) =>
                    s.userId === ownerId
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
                : r.seats,
            };
          })
        );
      }
    } else if (cmdType === 'SYNC_SOCIAL_POSTS') {
      if (Array.isArray(payload.socialPosts)) {
        const normalizedPosts: SocialPost[] = (payload.socialPosts as Array<Record<string, unknown>>)
          .filter((p) => p && typeof p === 'object' && typeof p.id === 'string')
          .map((p) => ({
            id: String(p.id),
            authorId: String(p.authorId || ''),
            authorName: String(p.authorName || 'مستخدم'),
            authorAvatar: String(p.authorAvatar || ''),
            authorVipLevel: Number(p.authorVipLevel) || 0,
            authorLevel: Number(p.authorLevel) || 1,
            authorCountryFlag: typeof p.authorCountryFlag === 'string' ? p.authorCountryFlag : '🇸🇦',
            authorGender: p.authorGender === 'female' ? 'female' : 'male',
            authorAge: typeof p.authorAge === 'number' ? p.authorAge : undefined,
            text: String(p.content ?? p.text ?? ''),
            imageUrl: typeof p.imageUrl === 'string' && p.imageUrl.trim() ? p.imageUrl : undefined,
            topic: typeof p.topic === 'string' ? p.topic : undefined,
            likes: Array.isArray(p.likes) ? p.likes.map(String) : [],
            comments: Array.isArray(p.comments)
              ? (p.comments as Array<Record<string, unknown>>).map((c) => ({
                  id: String(c.id || `c_${Date.now()}`),
                  userId: String(c.userId || ''),
                  userName: String(c.userName || 'مستخدم'),
                  userAvatar: String(c.userAvatar || ''),
                  text: String(c.text || ''),
                  createdAt: String(c.createdAt || new Date().toISOString()),
                }))
              : [],
            createdAt: String(p.createdAt || new Date().toISOString()),
          }));
        setSocialPosts(normalizedPosts);
      }
    } else if (cmdType === 'CREATE_ROOM') {
      const room =
        payload.room && typeof payload.room === 'object' && !Array.isArray(payload.room)
          ? (payload.room as VoiceRoom)
          : null;
      if (room?.id) {
        closedRoomIdsRef.current.delete(room.id);
        persistClosedRoomIds(closedRoomIdsRef.current);
        setRooms((prev) => [room, ...prev.filter((r) => r.id !== room.id)]);
      }
    } else if (cmdType === 'TOGGLE_ROOM_MODERATOR') {
      const roomId = typeof payload.roomId === 'string' ? payload.roomId : '';
      if (roomId) {
        const moderators = Array.isArray(payload.moderators) ? payload.moderators.map(String) : null;
        const bannedUserIds = Array.isArray(payload.bannedUserIds)
          ? payload.bannedUserIds.map(String)
          : null;
        setRooms((prev) =>
          prev.map((r) =>
            r.id === roomId
              ? {
                  ...r,
                  ...(moderators ? { moderators } : {}),
                  ...(bannedUserIds ? { bannedUserIds } : {}),
                }
              : r
          )
        );
      }
    } else if (cmdType === 'UPDATE_LUCKY_CONFIG') {
      if (payload.luckyConfig && typeof payload.luckyConfig === 'object') {
        setLuckyConfig((prev) => ({
          ...prev,
          ...(payload.luckyConfig as Partial<LuckyGiftConfig>),
        }));
      }
    } else if (cmdType === 'UPDATE_ROCKET_CONFIG') {
      if (Array.isArray(payload.levels) && payload.levels.length > 0) {
        setRocketLevels(normalizeRocketLevels(payload.levels));
      }
    } else if (cmdType === 'UPDATE_AGORA_CONFIG') {
      if (payload.agoraConfig && typeof payload.agoraConfig === 'object') {
        const applied = agoraVoice.setConfig(payload.agoraConfig as Partial<AgoraVoiceConfig>, true);
        setAgoraConfig(applied);
      }
    } else if (cmdType === 'CREATE_AGENT' || cmdType === 'TOPUP_AGENT') {
      const agent =
        payload.agent && typeof payload.agent === 'object' && !Array.isArray(payload.agent)
          ? (payload.agent as RechargeAgent)
          : null;
      if (agent?.id) {
        setAgents((prev) => [agent, ...prev.filter((a) => a.id !== agent.id)]);
      }
    } else if (cmdType === 'UPDATE_AGENCY_STATUS') {
      const agencyId = typeof payload.agencyId === 'string' ? payload.agencyId : '';
      const status = payload.status;
      if (agencyId && (status === 'active' || status === 'pending' || status === 'suspended')) {
        setAgencies((prev) => prev.map((a) => (a.id === agencyId ? { ...a, status } : a)));
      }
    } else if (cmdType === 'PURGE_MOCK_CATALOGS') {
      setGifts((prev) => {
        const clean = sanitizeRealGifts(prev);
        return clean.length > 0 ? clean : [STARTER_DEFAULT_GIFT];
      });
      setStoreItems((prev) => sanitizeRealStoreItems(prev));
      setBagGifts((prev) => sanitizeBagGiftsRecord(prev));
      setUsers((prev) => prev.map((u) => stripLegacyMockCosmetics(u)));
    } else if (cmdType === 'ZERO_USER_ACCOUNT') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      if (userId) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  coins: 0,
                  diamonds: 0,
                  vipLevel: 0,
                  level: 1,
                  activeFrameId: '',
                  activeEntranceId: '',
                  activeBadgeId: '',
                  activeBadgeIds: [],
                  activeBubbleId: '',
                  activeProfileCardId: '',
                }
              : u
          )
        );
        setRooms((prev) =>
          prev.map((r) => ({
            ...r,
            seats: r.seats.map((s) =>
              s.userId === userId ? { ...s, vipLevel: 0, level: 1, activeFrameId: '' } : s
            ),
          }))
        );
        setOwnedStoreInventory((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
        if (userId === currentUserId) {
          setBagGifts({});
        }
      }
    } else if (cmdType === 'RESET_ALL_APP_DATA') {
      executeLocalFullReset();
    } else if (cmdType === 'RESET_MONTHLY_CHARISMA') {
      executeLocalCharismaReset();
    } else if (cmdType === 'CLEAR_ALL_MESSAGES') {
      executeLocalMessagesClear();
    } else if (cmdType === 'RESET_ALL_BALANCES') {
      executeLocalBalancesReset();
    } else if (cmdType === 'DELETE_USER_ACCOUNT') {
      const userId = typeof payload.userId === 'string' ? payload.userId : '';
      if (userId) {
        deletedUserIdsRef.current.add(userId);
        try {
          localStorage.setItem(
            'auravoice_deleted_users_v1',
            JSON.stringify(Array.from(deletedUserIdsRef.current).slice(-500))
          );
        } catch {
          // ignore
        }
        setUsers((prev) => prev.filter((u) => u.id !== userId));
        setAdminUserIds((prev) => prev.filter((id) => id !== userId));
        setRooms((prev) =>
          prev
            .filter((r) => r.ownerId !== userId)
            .map((r) => ({
              ...r,
              moderators: r.moderators.filter((id) => id !== userId),
              bannedUserIds: r.bannedUserIds.filter((id) => id !== userId),
              seats: r.seats.map((s) =>
                s.userId === userId
                  ? {
                      index: s.index,
                      userId: null,
                      heartPoints: 0,
                      isMuted: false,
                      isLocked: s.isLocked,
                      isReserved: false,
                      isSpeaking: false,
                      audioLevel: 0,
                    }
                  : s
              ),
            }))
        );
        if (userId === currentUserIdRef.current) {
          persistSavedAuthSession(null);
          setAuthUser(null);
          setActiveRoomId(null);
          setGuestAccessBypass(false);
        }
      }
    } else if (cmdType === 'GRANT_FULL_ADMIN') {
      const userId = typeof payload.userId === 'string' ? payload.userId.trim() : '';
      if (userId && !deletedUserIdsRef.current.has(userId)) {
        setAdminUserIds((prev) =>
          prev.includes(userId) ? prev : [userId, ...prev].slice(0, 100)
        );
      }
    } else if (cmdType === 'REVOKE_FULL_ADMIN') {
      const userId = typeof payload.userId === 'string' ? payload.userId.trim() : '';
      if (userId) {
        setAdminUserIds((prev) => prev.filter((id) => id !== userId));
      }
    } else if (cmdType === 'UPDATE_BETTING_GAMES') {
      if (Array.isArray(payload.games)) {
        setBettingGames(payload.games as BettingGameConfig[]);
      }
    } else if (cmdType === 'UPDATE_VIP_TIERS') {
      if (Array.isArray(payload.tiers) && payload.tiers.length > 0) {
        setVipTiers(normalizeVipTiers(payload.tiers));
      }
    } else if (cmdType === 'UPDATE_HERO_BANNERS') {
      if (Array.isArray(payload.banners)) {
        setHeroBanners(normalizeHeroBanners(payload.banners));
      }
    } else if (cmdType === 'UPDATE_STRIPS_CONFIG') {
      if (payload.stripsConfig && typeof payload.stripsConfig === 'object') {
        setStripsConfig(normalizeStripsConfig(payload.stripsConfig));
      }
    } else if (cmdType === 'SET_CP_CONFIG') {
      const designatedGiftId =
        typeof payload.designatedGiftId === 'string' ? payload.designatedGiftId.trim() : '';
      if (designatedGiftId) {
        setCpConfig({
          designatedGiftId,
          updatedAt: new Date().toISOString(),
        });
      }
    } else if (cmdType === 'SYNC_CP_BONDS') {
      if (Array.isArray(payload.cpBonds)) {
        setCpBonds(normalizeCpBonds(payload.cpBonds));
      }
    } else if (cmdType === 'REMOVE_CP_BOND') {
      const bondId = typeof payload.bondId === 'string' ? payload.bondId : '';
      if (bondId) {
        setCpBonds((prev) => prev.filter((b) => b.id !== bondId));
      }
    } else if (cmdType === 'AGENT_RECHARGE_USER') {
      const agent =
        payload.agent && typeof payload.agent === 'object' && !Array.isArray(payload.agent)
          ? (payload.agent as RechargeAgent)
          : null;
      if (agent?.id) {
        setAgents((prev) => [agent, ...prev.filter((a) => a.id !== agent.id)]);
      }
      const targetUserId = typeof payload.targetUserId === 'string' ? payload.targetUserId : '';
      const targetCoins = typeof payload.targetCoins === 'number' ? payload.targetCoins : undefined;
      if (targetUserId && targetCoins !== undefined) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUserId ? { ...u, coins: Math.max(0, targetCoins) } : u))
        );
      }
      const txU = payload.txUser as Transaction | undefined;
      const txA = payload.txAgent as Transaction | undefined;
      const incoming = [txU, txA].filter((x): x is Transaction => Boolean(x?.id));
      if (incoming.length > 0) {
        setTransactions((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          const add = incoming.filter((t) => !seen.has(t.id));
          return add.length > 0 ? [...add, ...prev] : prev;
        });
      }
    }
  }, [currentUserId]);

  // Immediately re-hydrate authoritative server balance & inventory whenever active account changes
  useEffect(() => {
    let cancelled = false;
    void fetch('/api/server/state', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.dashboardState) {
          applyServerDashboardState(data.dashboardState as Record<string, unknown>);
        }
      })
      .catch(() => {
        // offline fallback
      });
    return () => {
      cancelled = true;
    };
  }, [currentUserId, applyServerDashboardState]);

  // Real-Time Multi-User Server Catalog & Command Sync (Initial Fetch + SSE + WebSocket + 5s Version Heartbeat)
  useEffect(() => {
    let closed = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    const isServerlessModeRef = { active: false };

    const fetchServerStateNow = async () => {
      if (isServerlessModeRef.active) return;
      try {
        const res = await fetch('/api/server/state', { cache: 'no-store' });
        if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return;
        const data = (await res.json()) as {
          catalog?: Parameters<typeof handleServerCatalogPayload>[0];
          dashboardState?: Record<string, unknown>;
        };
        if (!closed) {
          if (data.catalog) handleServerCatalogPayload(data.catalog);
          if (data.dashboardState) {
            if (typeof data.dashboardState.version === 'number') {
              lastServerVersionsRef.current.dashboard = data.dashboardState.version;
            }
            applyServerDashboardState(data.dashboardState);
          }
        }
      } catch {
        // ignore transient offline error
      }
    };

    const fetchServerCatalogNow = async (): Promise<boolean> => {
      if (isServerlessModeRef.active) return true;
      try {
        const res = await fetch('/api/catalog', { cache: 'no-store' });
        if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
          return false;
        }
        const data = (await res.json()) as {
          mode?: string;
          version?: number;
          gifts?: GiftItem[];
          storeItems?: StoreItem[];
          roomBackgrounds?: RoomBackground[];
          roomEmotes?: RoomEmote[];
          deletedGiftIds?: string[];
          deletedStoreIds?: string[];
          deletedBackgroundIds?: string[];
          deletedEmoteIds?: string[];
        };
        const isServerlessSnapshot =
          data?.mode === 'serverless_cloud' ||
          data?.mode === 'serverless_snapshot' ||
          data?.mode === 'serverless_api';
        if (isServerlessSnapshot) {
          isServerlessModeRef.active = true;
          eventSource?.close();
          eventSource = null;
        }
        if (!closed) {
          handleServerCatalogPayload(data);
        }
        return true;
      } catch {
        return false;
      }
    };

    const connectCatalogStream = () => {
      if (closed || isServerlessModeRef.active || typeof EventSource === 'undefined') return;
      try {
        eventSource?.close();
        const es = new EventSource('/api/catalog/stream');
        eventSource = es;

        const onCatalogEvent = (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (!closed) handleServerCatalogPayload(parsed);
          } catch {
            // ignore malformed event
          }
        };

        const onServerStateEvent = (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (!closed) {
              if (typeof parsed?.version === 'number') {
                lastServerVersionsRef.current.dashboard = parsed.version;
              }
              applyServerDashboardState(parsed);
            }
          } catch {
            // ignore
          }
        };

        const onDashboardCommandEvent = (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (!closed) applyDashboardCommand(parsed);
          } catch {
            // ignore
          }
        };

        const onStripGiftEvent = (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data) as GlobalGiftStripBroadcast;
            if (closed || !parsed?.id) return;
            if (lastGiftStripIdRef.current === parsed.id) return;
            lastGiftStripIdRef.current = parsed.id;
            const cfg = stripsConfigRef.current;
            if (!cfg.globalGiftStrip.enabled) return;
            const durMs = Math.max(1000, Math.min(20000, (cfg.globalGiftStrip.durationSec || 2) * 1000));
            if (giftStripTimerRef.current) window.clearTimeout(giftStripTimerRef.current);
            setGlobalGiftStripEvent(parsed);
            giftStripTimerRef.current = window.setTimeout(() => {
              setGlobalGiftStripEvent(null);
              giftStripTimerRef.current = null;
            }, durMs);
          } catch {
            // ignore
          }
        };

        es.addEventListener('catalog:init', onCatalogEvent as EventListener);
        es.addEventListener('catalog:update', onCatalogEvent as EventListener);
        es.addEventListener('server:state', onServerStateEvent as EventListener);
        es.addEventListener('dashboard:command', onDashboardCommandEvent as EventListener);
        es.addEventListener('strip:gift', onStripGiftEvent as EventListener);

        es.onerror = () => {
          es.close();
          if (eventSource === es) eventSource = null;
          if (!closed && !isServerlessModeRef.active && !reconnectTimer) {
            reconnectTimer = window.setTimeout(() => {
              reconnectTimer = null;
              void fetchServerCatalogNow().then((ok) => {
                if (ok && !isServerlessModeRef.active) {
                  void fetchServerStateNow();
                  connectCatalogStream();
                }
              });
            }, 5000);
          }
        };
      } catch {
        // Fallback already handled by fetchServerCatalogNow & heartbeat
      }
    };

    void fetchServerCatalogNow().then((ok) => {
      if (ok && !isServerlessModeRef.active) {
        void fetchServerStateNow();
        connectCatalogStream();
      }
    });

    const unsubWsSync = selfHostedVoice.subscribeServerSync((ev) => {
      if (closed) return;
      if (ev.type === 'server:catalog_update' && ev.catalog) {
        handleServerCatalogPayload(ev.catalog as Parameters<typeof handleServerCatalogPayload>[0]);
      } else if (ev.type === 'server:dashboard_command') {
        if (ev.command) applyDashboardCommand(ev.command);
        if (ev.state) {
          if (typeof ev.state.version === 'number') {
            lastServerVersionsRef.current.dashboard = ev.state.version;
          }
          applyServerDashboardState(ev.state);
        }
      } else if (ev.type === 'strip:gift' && ev.event) {
        const parsed = ev.event as unknown as GlobalGiftStripBroadcast;
        if (parsed?.id && lastGiftStripIdRef.current !== parsed.id) {
          const cfg = stripsConfigRef.current;
          if (cfg.globalGiftStrip.enabled) {
            lastGiftStripIdRef.current = parsed.id;
            const durMs = Math.max(1000, Math.min(20000, (cfg.globalGiftStrip.durationSec || 2) * 1000));
            if (giftStripTimerRef.current) window.clearTimeout(giftStripTimerRef.current);
            setGlobalGiftStripEvent(parsed);
            giftStripTimerRef.current = window.setTimeout(() => {
              setGlobalGiftStripEvent(null);
              giftStripTimerRef.current = null;
            }, durMs);
          }
        }
      }
    });

    // Guarantee instant cross-user gift & command propagation on Express host even if SSE/WS is buffered by proxy
    const heartbeatPoll = window.setInterval(() => {
      if (closed || document.visibilityState !== 'visible' || isServerlessModeRef.active) return;
      void (async () => {
        try {
          const res = await fetch('/api/health', { cache: 'no-store' });
          if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return;
          const health = (await res.json()) as {
            mode?: string;
            catalogVersion?: number;
            dashboardVersion?: number;
          };
          if (
            health?.mode === 'serverless_cloud' ||
            health?.mode === 'serverless_api' ||
            health?.mode === 'serverless_snapshot'
          ) {
            isServerlessModeRef.active = true;
            eventSource?.close();
            eventSource = null;
            return;
          }
          const catChanged =
            typeof health.catalogVersion === 'number' &&
            health.catalogVersion !== lastServerVersionsRef.current.catalog;
          const dashChanged =
            typeof health.dashboardVersion === 'number' &&
            health.dashboardVersion !== lastServerVersionsRef.current.dashboard;
          if (catChanged || dashChanged) {
            await fetchServerStateNow();
          }
        } catch {
          // ignore transient network check
        }
      })();
    }, 5000);

    const handleResumeSync = () => {
      if (document.visibilityState === 'visible' && !isServerlessModeRef.active) {
        void fetchServerCatalogNow();
        void fetchServerStateNow();
        if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
          connectCatalogStream();
        }
      }
    };
    const handleOnline = () => {
      if (isServerlessModeRef.active) return;
      void fetchServerCatalogNow();
      void fetchServerStateNow();
      if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
        connectCatalogStream();
      }
    };

    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('online', handleOnline);

    return () => {
      closed = true;
      window.clearInterval(heartbeatPoll);
      unsubWsSync();
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('online', handleOnline);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      eventSource?.close();
    };
  }, [handleServerCatalogPayload, applyServerDashboardState, applyDashboardCommand]);

  const clearAuthError = () => setAuthError(null);

  // Background coalesced persistence queues so gift throws broadcast in <1ms and sync data in the background
  const pendingUserSyncMapRef = React.useRef<Map<string, User>>(new Map());
  const pendingRoomSyncMapRef = React.useRef<Map<string, VoiceRoom>>(new Map());
  const backgroundGiftFlushTimerRef = React.useRef<number | null>(null);

  const flushBackgroundGiftPersistence = React.useCallback(() => {
    if (backgroundGiftFlushTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(backgroundGiftFlushTimerRef.current);
      backgroundGiftFlushTimerRef.current = null;
    }
    const usersToFlush = Array.from(pendingUserSyncMapRef.current.values());
    const roomsToFlush = Array.from(pendingRoomSyncMapRef.current.values());
    pendingUserSyncMapRef.current.clear();
    pendingRoomSyncMapRef.current.clear();

    usersToFlush.forEach((u) => {
      void saveUserToSupabase(u);
    });
    roomsToFlush.forEach((r) => {
      void saveRoomToSupabase(r);
    });
  }, []);

  const queueBackgroundGiftSync = React.useCallback(
    (params: { users?: User[]; room?: VoiceRoom; tx?: Transaction; roomMsg?: { roomId: string; msg: RoomChatMessage } }) => {
      if (params.users) {
        params.users.forEach((u) => pendingUserSyncMapRef.current.set(u.id, u));
      }
      if (params.room) {
        pendingRoomSyncMapRef.current.set(params.room.id, params.room);
      }
      if (params.tx || params.roomMsg) {
        const tx = params.tx;
        const roomMsg = params.roomMsg;
        setTimeout(() => {
          if (tx) void saveTransactionToSupabase(tx);
          if (roomMsg) void saveRoomMessageToSupabase(roomMsg.roomId, roomMsg.msg);
        }, 120);
      }
      if (typeof window !== 'undefined') {
        if (backgroundGiftFlushTimerRef.current !== null) {
          window.clearTimeout(backgroundGiftFlushTimerRef.current);
        }
        backgroundGiftFlushTimerRef.current = window.setTimeout(() => {
          flushBackgroundGiftPersistence();
        }, 350);
      } else {
        flushBackgroundGiftPersistence();
      }
    },
    [flushBackgroundGiftPersistence]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleVisibilityOrUnload = () => {
      if (document.visibilityState === 'hidden') {
        flushBackgroundGiftPersistence();
      }
    };
    window.addEventListener('pagehide', flushBackgroundGiftPersistence);
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    return () => {
      window.removeEventListener('pagehide', flushBackgroundGiftPersistence);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      flushBackgroundGiftPersistence();
    };
  }, [flushBackgroundGiftPersistence]);

  const publishRoomLiveEvent = React.useCallback((roomId: string, event: RoomLiveEvent) => {
    // 1. Instant real-time broadcast over WebSocket + same-device BroadcastChannel (0ms latency)
    selfHostedVoice.broadcastRoomEvent(event);
    // 2. Non-blocking background cloud relay via Supabase so remote serverless clients also see it
    setTimeout(() => {
      void publishRoomLiveEventToSupabase(roomId, event);
    }, 0);
  }, []);

  const subscribeRoomLiveEvents = React.useCallback(
    (cb: (ev: RoomLiveEvent) => void): (() => void) => {
      roomLiveEventListenersRef.current.add(cb);
      return () => {
        roomLiveEventListenersRef.current.delete(cb);
      };
    },
    []
  );

  const enterAsGuestDemo = () => {
    setAuthError(null);
    try {
      localStorage.setItem(LOCAL_GUEST_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setGuestAccessBypass(true);
  };

  const returnToAuthScreen = () => {
    setAuthError(null);
    try {
      localStorage.removeItem(LOCAL_GUEST_SESSION_KEY);
    } catch {
      // ignore
    }
    setGuestAccessBypass(false);
    setActiveRoomId(null);
    setCurrentView('user_app');
  };

  const registerWithEmailProfile = async (params: {
    displayName: string;
    email: string;
    password: string;
    country: string;
    countryFlag: string;
    age: number;
    gender: 'male' | 'female';
    avatar?: string;
  }): Promise<boolean> => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const cleanEmail = params.email.trim().toLowerCase();

      // Seamless server-side claim for owner admin email without needing a separate Admin button
      if (ADMIN_EMAILS.has(cleanEmail)) {
        try {
          const statusRes = await fetch('/api/admin/auth/status');
          if (statusRes.ok) {
            const statusData = (await statusRes.json().catch(() => ({}))) as {
              configured?: boolean;
            };
            if (!statusData.configured) {
              const claimed = await claimAdminEmailAccount({
                email: params.email.trim(),
                password: params.password,
                displayName: params.displayName.trim() || 'مدير التطبيق',
              });
              if (claimed) return true;
            }
          }
        } catch {
          // Fall through to local account registration
        }
      }

      const accounts = readLocalAccounts();
      if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
        setAuthError('هذا البريد الإلكتروني مسجل مسبقاً، يمكنك تسجيل الدخول مباشرة.');
        return false;
      }

      const uid = `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const salt = Math.random().toString(36).slice(2, 12);
      const passwordHash = await hashLocalPassword(params.password, salt);
      const cleanDisplayName = params.displayName.trim() || 'مستخدم صوتي';

      const newAccount: StoredLocalAccount = {
        uid,
        email: cleanEmail,
        displayName: cleanDisplayName,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      writeLocalAccounts([newAccount, ...accounts]);

      const newUser = buildAuthenticatedVoiceUser({
        uid,
        displayName: cleanDisplayName,
        country: params.country,
        countryFlag: params.countryFlag,
        age: params.age,
        gender: params.gender,
        avatar: params.avatar,
      });
      upsertUserIntoState(newUser);
      setCurrentUserId(newUser.id);
      void saveUserToSupabase(newUser);

      // Best-effort Supabase Email/Password account creation on rujxqwdeedpktdtqkapn
      void registerSupabaseEmail(cleanEmail, params.password, cleanDisplayName).catch(() => {});

      const sessionUser: LocalAuthUser = {
        uid: newUser.id,
        email: cleanEmail,
        displayName: newUser.displayName,
      };
      setAuthUser(sessionUser);
      persistSavedAuthSession(sessionUser);
      setGuestAccessBypass(false);
      setCloudMessage('تم إنشاء حسابك في الدردشة الصوتية ومزامنته مع Supabase بنجاح.');
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<boolean> => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const cleanEmail = email.trim();
      const lowerEmail = cleanEmail.toLowerCase();

      // 1. Check server-verified Admin Email + Password login first
      let adminStatusCode = 0;
      let adminServerError = '';
      try {
        const adminRes = await fetch('/api/admin/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        adminStatusCode = adminRes.status;
        const adminData = (await adminRes.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          email?: string;
          displayName?: string;
          expiresAt?: number;
          error?: string;
        };
        if (adminRes.ok && adminData.ok && adminData.token && adminData.email) {
          const sessionObj = {
            token: adminData.token,
            email: adminData.email,
            displayName: adminData.displayName || 'مدير التطبيق',
            expiresAt: adminData.expiresAt || Date.now() + 86400000,
          };
          adminSessionRef.current = sessionObj;
          activateAdminEmailSession(sessionObj);
          void linkAdminAccountWithSupabase(
            adminData.email,
            password,
            adminData.displayName || 'مدير التطبيق'
          );
          return true;
        }
        if (adminData.error) {
          adminServerError = adminData.error;
        }
        if (adminStatusCode === 401 || adminStatusCode === 429) {
          setAuthError(adminServerError || 'كلمة مرور حساب المدير غير صحيحة.');
          return false;
        }
      } catch {
        // Network error on admin route — continue to local account verification
      }

      // 2. Verify against local user accounts
      const accounts = readLocalAccounts();
      const matchedAccount = accounts.find((acc) => acc.email.toLowerCase() === lowerEmail);
      if (!matchedAccount) {
        setAuthError(
          adminServerError && ADMIN_EMAILS.has(lowerEmail)
            ? adminServerError
            : 'البريد الإلكتروني غير مسجل أو كلمة المرور غير صحيحة.'
        );
        return false;
      }

      const candidateHash = await hashLocalPassword(password, matchedAccount.salt);
      if (candidateHash !== matchedAccount.passwordHash) {
        setAuthError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        return false;
      }

      const existingProfile = users.find((u) => u.id === matchedAccount.uid) || null;
      const resolvedProfile =
        existingProfile ||
        buildAuthenticatedVoiceUser({
          uid: matchedAccount.uid,
          displayName: matchedAccount.displayName,
          country: 'السعودية',
          countryFlag: '🇸🇦',
          age: 22,
          gender: 'male',
        });

      upsertUserIntoState({ ...resolvedProfile, online: true });
      setCurrentUserId(resolvedProfile.id);
      void saveUserToSupabase({ ...resolvedProfile, online: true });
      void signInSupabaseEmail(lowerEmail, password).catch(() => {});

      const sessionUser: LocalAuthUser = {
        uid: resolvedProfile.id,
        email: matchedAccount.email,
        displayName: resolvedProfile.displayName,
      };
      setAuthUser(sessionUser);
      persistSavedAuthSession(sessionUser);
      setGuestAccessBypass(false);
      setCloudMessage('مرحباً بعودتك! تم تسجيل الدخول ومزامنة حسابك مع Supabase.');
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithGoogle = async (): Promise<boolean> => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      await signInWithGoogleSupabase();
      setCloudMessage('جاري تحويلك لإتمام تسجيل الدخول عبر Google (Supabase)...');
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.';
      setAuthError(msg);
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const activateAdminEmailSession = (session: AdminEmailSession) => {
    writeSavedAdminSession(session);
    adminSessionRef.current = session;
    setAdminSession(session);
    serverAdminSessionValidRef.current = true;
    setServerAdminSessionValid(true);
    const adminUserId = 'admin_email_owner';
    const existingAdmin = users.find((u) => u.id === adminUserId);
    const adminUserProfile: User = existingAdmin
      ? { ...existingAdmin, displayName: session.displayName || existingAdmin.displayName, online: true }
      : {
          ...buildAuthenticatedVoiceUser({
            uid: adminUserId,
            displayName: session.displayName || 'مدير التطبيق',
            country: 'مصر',
            countryFlag: '🇪🇬',
            age: 28,
            gender: 'male',
          }),
          userCode: '1000001',
          level: 50,
          vipLevel: 10,
          coins: 500000,
          bio: 'الحساب الرسمي لمدير التطبيق 👑',
        };
    upsertUserIntoState(adminUserProfile);
    setCurrentUserId(adminUserProfile.id);
    const adminAuthUser: LocalAuthUser = {
      uid: adminUserId,
      email: session.email,
      displayName: adminUserProfile.displayName,
    };
    setAuthUser(adminAuthUser);
    persistSavedAuthSession(adminAuthUser);
    setGuestAccessBypass(false);
    setCurrentViewRaw('admin_dashboard');
    setCloudMessage(`مرحباً ${session.displayName}! تم فتح لوحة تحكم المدير بنجاح.`);
  };

  const linkAdminAccountWithSupabase = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    const sbLink = await ensureSupabaseAdminAuth(email, password, displayName);
    if (sbLink.ok && sbLink.user) {
      setSupabaseUser(sbLink.user);
      if (sbLink.emailVerified) {
        setCloudMessage(`تم ربط حساب المدير (${email}) بـ Supabase بنجاح — كل تعديل يتزامن فورياً مع جميع المستخدمين.`);
      } else if (sbLink.verificationSent) {
        setCloudMessage(
          `تم ربط حساب المدير (${email}) بـ Supabase وأُرسل رابط تفعيل إلى بريدك الإلكتروني لتفعيل المزامنة الكاملة.`
        );
      }
      return sbLink;
    }
    return sbLink;
  };

  const resendSupabaseVerification = React.useCallback(async () => {
    const res = await resendSupabaseVerificationEmail();
    setCloudMessage(res.message);
    return res;
  }, []);

  const reloadSupabaseAuthStatus = React.useCallback(async (): Promise<boolean> => {
    const reloaded = await reloadSupabaseUser();
    if (reloaded) {
      setSupabaseUser({ ...reloaded });
      if (reloaded.emailVerified) {
        setCloudMessage('تم تأكيد بريدك الإلكتروني في Supabase! أصبحت مزامنة لوحة التحكم مفعّلة لجميع المستخدمين.');
        void refreshSupabaseConnection();
        return true;
      }
    }
    return false;
  }, [refreshSupabaseConnection]);

  const claimAdminEmailAccount = async (params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<boolean> => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          email: params.email.trim(),
          password: params.password,
          displayName: params.displayName?.trim() || 'مدير التطبيق',
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAuthError('خادم المصادقة غير متاح حالياً لتعيين حساب المدير.');
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        email?: string;
        displayName?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.email) {
        setAuthError(data.error || 'تعذر إنشاء حساب المدير.');
        return false;
      }
      const sessionObj: AdminEmailSession = {
        token: data.token,
        email: data.email,
        displayName: data.displayName || 'مدير التطبيق',
        expiresAt: data.expiresAt || Date.now() + 86400000,
      };
      adminSessionRef.current = sessionObj;
      setAdminAuthStatus({
        configured: true,
        source: 'claimed',
        emailHint: data.email,
      });
      activateAdminEmailSession(sessionObj);
      void linkAdminAccountWithSupabase(
        data.email,
        params.password,
        data.displayName || 'مدير التطبيق'
      );
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم لتعيين حساب المدير.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const loginAdminEmailAccount = async (email: string, password: string): Promise<boolean> => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAuthError('خادم المصادقة غير متاح حالياً.');
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        email?: string;
        displayName?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.email) {
        setAuthError(data.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        return false;
      }
      const sessionObj = {
        token: data.token,
        email: data.email,
        displayName: data.displayName || 'مدير التطبيق',
        expiresAt: data.expiresAt || Date.now() + 86400000,
      };
      adminSessionRef.current = sessionObj;
      setAdminAuthStatus({
        configured: true,
        source: 'claimed',
        emailHint: data.email,
      });
      activateAdminEmailSession(sessionObj);
      void linkAdminAccountWithSupabase(
        data.email,
        password,
        data.displayName || 'مدير التطبيق'
      );
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const updateAdminEmailCredentials = async (params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<{ ok: boolean; message: string }> => {
    const headers = await getAdminAuthHeaders();
    if (!headers) {
      return { ok: false, message: 'يرجى تسجيل الدخول بحساب المدير أولاً.' };
    }
    try {
      const res = await fetch('/api/admin/auth/update', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          email: params.email.trim(),
          password: params.password,
          displayName: params.displayName?.trim() || 'مدير التطبيق',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        email?: string;
        displayName?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.email) {
        return { ok: false, message: data.error || 'تعذر تحديث بيانات حساب المدير.' };
      }
      const nextSession: AdminEmailSession = {
        token: data.token,
        email: data.email,
        displayName: data.displayName || 'مدير التطبيق',
        expiresAt: data.expiresAt || Date.now() + 365 * 24 * 60 * 60 * 1000,
      };
      adminSessionRef.current = nextSession;
      writeSavedAdminSession(nextSession);
      setAdminSession(nextSession);
      setAdminAuthStatus({
        configured: true,
        source: 'claimed',
        emailHint: data.email,
      });
      // Keep Supabase Auth admin account in sync with updated credentials
      const currentSbUser = supabase ? (await supabase.auth.getUser()).data.user : null;
      const currentSbEmail = (currentSbUser?.email || '').trim().toLowerCase();
      if (currentSbEmail === data.email.trim().toLowerCase()) {
        await updateSupabaseAdminPasswordIfSignedIn(params.password);
      } else {
        void linkAdminAccountWithSupabase(
          data.email,
          params.password,
          data.displayName || 'مدير التطبيق'
        );
      }
      setCloudMessage(`تم تحديث حساب المدير إلى ${data.email} وربطه بـ Supabase بنجاح.`);
      return { ok: true, message: `تم تحديث حساب المدير إلى ${data.email} وربطه بـ Supabase بنجاح.` };
    } catch {
      return { ok: false, message: 'تعذر الاتصال بالخادم لتحديث بيانات المدير.' };
    }
  };

  const signOutCloud = async () => {
    // 1. Force-exit any active or minimized room & close all rooms owned by currentUser on server
    const signingOutUserId = currentUser.id;
    const ownedRoomIds = rooms
      .filter((r) => r.ownerId === signingOutUserId)
      .map((r) => r.id);

    if (activeRoomIdRef.current) {
      leaveRoom();
    }

    if (signingOutUserId && !signingOutUserId.startsWith('u_s')) {
      if (ownedRoomIds.length > 0) {
        setRooms((prev) =>
          prev.map((r) =>
            r.ownerId === signingOutUserId
              ? {
                  ...r,
                  isLocked: true,
                  seats: r.seats.map((s) =>
                    s.userId === signingOutUserId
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
                  ),
                }
              : r
          )
        );
      }
      try {
        await fetch('/api/rooms/lifecycle', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'owner_logout',
            ownerId: signingOutUserId,
            roomIds: ownedRoomIds,
          }),
        });
      } catch {
        // ignore if offline
      }
    }

    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // ignore if offline
    }
    try {
      await signOutSupabase();
    } catch {
      // ignore if not signed into supabase auth
    }
    persistSavedAuthSession(null);
    writeSavedAdminSession(null);
    try {
      localStorage.removeItem(LOCAL_GUEST_SESSION_KEY);
      localStorage.removeItem(LOCAL_CURRENT_USER_KEY);
      localStorage.removeItem(LOCAL_VIEW_KEY);
      localStorage.removeItem(LOCAL_ACTIVE_USER_SNAPSHOT_KEY);
    } catch {
      // ignore
    }
    setAuthUser(null);
    setSupabaseUser(null);
    setAdminSession(null);
    adminSessionRef.current = null;
    serverAdminSessionValidRef.current = false;
    setServerAdminSessionValid(false);
    setIsRoomMinimized(false);
    setActiveRoomId(null);
    setGuestAccessBypass(false);
    setAuthError(null);
    setCurrentViewRaw('user_app');
    setCloudMessage('تم تسجيل الخروج وإغلاق غرفك المفتوحة بنجاح.');
  };

  const getAdminAuthHeaders = React.useCallback(
    async (preferSupabaseToken = false): Promise<Record<string, string> | null> => {
      const activeAdminSession = adminSessionRef.current || adminSession;
      if (!preferSupabaseToken && activeAdminSession?.token && serverAdminSessionValidRef.current) {
        return {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${activeAdminSession.token}`,
        };
      }
      // Seamless fallback: if signed into Supabase Auth with an authorized admin email (Google or Email)
      const sbToken = await getSupabaseAccessToken();
      if (sbToken) {
        return {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${sbToken}`,
        };
      }
      if (activeAdminSession?.token) {
        return {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${activeAdminSession.token}`,
        };
      }
      return null;
    },
    [adminSession]
  );

  const sendAdminCommand = React.useCallback(
    async (type: string, payload: Record<string, unknown>) => {
      const cmdId = `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      processedCommandIdsRef.current.add(cmdId);

      const headers = await getAdminAuthHeaders();
      if (!headers) return;
      try {
        await fetch('/api/admin/commands', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ id: cmdId, type, payload }),
        });
      } catch {
        // Best-effort live server dispatch
      }
    },
    [getAdminAuthHeaders]
  );

  const purgeMockCatalogs = async (): Promise<string> => {
    setGifts((prev) => {
      const clean = sanitizeRealGifts(prev);
      return clean.length > 0 ? clean : [STARTER_DEFAULT_GIFT];
    });
    setStoreItems((prev) => sanitizeRealStoreItems(prev));
    setBagGifts((prev) => sanitizeBagGiftsRecord(prev));
    setUsers((prev) => prev.map((u) => stripLegacyMockCosmetics(u)));

    await sendAdminCommand('PURGE_MOCK_CATALOGS', {
      legacyGiftIds: LEGACY_MOCK_GIFT_IDS,
      legacyStoreIds: LEGACY_MOCK_STORE_IDS,
    });

    const msg = 'تم تنظيف الهدايا والمتجر والحقيبة الوهمية على السيرفر وتحديث جميع المستخدمين.';
    setCloudMessage(msg);
    return msg;
  };

  const sendRoomLifecycleUpdate = React.useCallback(
    async (payload: {
      action: 'create' | 'lock' | 'unlock' | 'delete';
      roomId: string;
      ownerId: string;
      room?: VoiceRoom;
    }) => {
      try {
        const headers = (await getAdminAuthHeaders()) || { 'Content-Type': 'application/json' };
        const res = await fetch('/api/rooms/lifecycle', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        if (!res.ok) return;
        const jsonData = (await res.json().catch(() => ({}))) as { version?: number };
        if (typeof jsonData.version === 'number') {
          lastServerVersionsRef.current.dashboard = jsonData.version;
        }
      } catch {
        // ignore in offline/serverless mode
      }
    },
    [getAdminAuthHeaders]
  );

  const updateLuckyConfig = (updates: Partial<LuckyGiftConfig>) => {
    const next = { ...luckyConfig, ...updates };
    setLuckyConfig(next);
    void sendAdminCommand('UPDATE_LUCKY_CONFIG', { luckyConfig: next });
    void saveLuckyConfigToSupabase(next);
  };

  const updateRocketLevels = (levels: RocketLevelConfig[]) => {
    const next = normalizeRocketLevels(levels);
    setRocketLevels(next);
    void sendAdminCommand('UPDATE_ROCKET_CONFIG', { levels: next });
    void saveRocketLevelsToSupabase(next);
  };

  const updateAgoraConfig = (
    updates: Partial<AgoraVoiceConfig>,
    resetToDefault = false
  ): AgoraVoiceConfig => {
    const applied = resetToDefault
      ? agoraVoice.resetConfig()
      : agoraVoice.setConfig(updates, true);
    setAgoraConfig(applied);
    void sendAdminCommand('UPDATE_AGORA_CONFIG', { agoraConfig: applied });
    void saveAgoraConfigToSupabase(applied);
    return applied;
  };

  const addBagGifts = (items: { giftId: string; count: number }[]) => {
    setBagGifts((prev) => {
      const next = { ...prev };
      items.forEach(({ giftId, count }) => {
        if (count > 0) next[giftId] = (next[giftId] || 0) + count;
      });
      void saveUserInventoryToSupabase(currentUser.id, { bagGifts: next });
      syncUserToServer(currentUser.id, { bagGifts: next });
      return next;
    });
  };

  const consumeBagGift = (giftId: string, count: number): boolean => {
    const owned = bagGifts[giftId] || 0;
    if (owned < count || count <= 0) return false;
    setBagGifts((prev) => {
      const next = { ...prev };
      const rem = (next[giftId] || 0) - count;
      if (rem <= 0) delete next[giftId];
      else next[giftId] = rem;
      void saveUserInventoryToSupabase(currentUser.id, { bagGifts: next });
      syncUserToServer(currentUser.id, { bagGifts: next });
      return next;
    });
    return true;
  };

  const triggerGlobalJackpotBanner = (
    payload: Omit<GlobalJackpotBannerState, 'id' | 'createdAt'>
  ) => {
    const now = Date.now();
    const banner: GlobalJackpotBannerState = {
      ...payload,
      id: `jackpot_${now}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
    };
    lastJackpotIdRef.current = banner.id;
    if (jackpotTimerRef.current) {
      window.clearTimeout(jackpotTimerRef.current);
    }
    sound.playLuckySplashJackpot();
    setGlobalJackpotBanner(banner);
    void saveGlobalJackpotToSupabase(banner);
    jackpotTimerRef.current = window.setTimeout(() => {
      setGlobalJackpotBanner(null);
      jackpotTimerRef.current = null;
    }, 3000);
  };

  const triggerGlobalGiftStrip = (
    payload: Omit<GlobalGiftStripBroadcast, 'id' | 'createdAt'>
  ) => {
    const cfg = stripsConfigRef.current;
    if (!cfg.globalGiftStrip.enabled) return;
    const now = Date.now();
    const stripEvent: GlobalGiftStripBroadcast = {
      ...payload,
      id: `gstrip_${now}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
    };
    lastGiftStripIdRef.current = stripEvent.id;
    const durMs = Math.max(1000, Math.min(20000, (cfg.globalGiftStrip.durationSec || 2) * 1000));
    if (giftStripTimerRef.current) {
      window.clearTimeout(giftStripTimerRef.current);
    }
    setGlobalGiftStripEvent(stripEvent);
    giftStripTimerRef.current = window.setTimeout(() => {
      setGlobalGiftStripEvent(null);
      giftStripTimerRef.current = null;
    }, durMs);

    void fetch('/api/strips/gift-broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stripEvent),
    }).catch(() => {});
  };

  const evaluateLuckyGiftWin = (
    gift: GiftItem,
    count: number,
    comboHits: number,
    comboCumulativeCoins: number,
    roomTitle?: string
  ): { won: boolean; multiplier: number; winCoins: number } => {
    const roll = Math.random() * 100;
    const isWin = roll <= luckyConfig.winRatePercent;

    let multiplier = 0;
    let winCoins = 0;

    if (isWin) {
      const lowW = Math.max(0, luckyConfig.lowMultiplierWeight);
      const midW = Math.max(0, luckyConfig.midMultiplierWeight);
      const highW = Math.max(0, luckyConfig.highMultiplierWeight);
      const totalW = lowW + midW + highW || 100;
      const tierRoll = Math.random() * totalW;

      if (tierRoll < highW) {
        const highPool = comboHits >= 5 ? [188, 250] : [128, 188];
        multiplier = highPool[Math.floor(Math.random() * highPool.length)];
      } else if (tierRoll < highW + midW) {
        const midPool = [50, 66, 88];
        multiplier = midPool[Math.floor(Math.random() * midPool.length)];
      } else {
        const lowPool = [5, 8, 12, 18, 25];
        multiplier = lowPool[Math.floor(Math.random() * lowPool.length)];
      }

      winCoins = Math.round(gift.coinPrice * multiplier * count);

      // Credit lucky winnings to current user + record lucky_win transaction
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === currentUser.id) {
            const updated = { ...u, coins: u.coins + winCoins };
            void saveUserToSupabase(updated);
            syncUserToServer(updated.id, { profilePatch: { coins: updated.coins } });
            return updated;
          }
          return u;
        })
      );

      const winTx: Transaction = {
        id: `tx_lucky_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        userId: currentUser.id,
        userName: currentUser.displayName,
        type: 'lucky_win',
        coinsDelta: winCoins,
        diamondsDelta: 0,
        details: `ربح هدية الحظ (${gift.nameAr} ×${count}) بمضاعف ${multiplier}X`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
        status: 'completed',
      };
      setTransactions((prev) => [winTx, ...prev]);
      void saveTransactionToSupabase(winTx);
    }

    const threshold = luckyConfig.megaComboThreshold || 1000000;
    const hitComboMillion = comboCumulativeCoins >= threshold || winCoins >= threshold;
    if (hitComboMillion) {
      const displayWin = winCoins > 0 ? winCoins : comboCumulativeCoins;
      triggerGlobalJackpotBanner({
        winnerName: currentUser.displayName,
        winnerAvatar: currentUser.avatar,
        roomTitle: roomTitle || activeRoom?.title || 'غرفة صوتية',
        giftName: gift.nameAr,
        giftIcon: gift.icon,
        giftImageUrl: gift.imageUrl,
        amountWon: displayWin,
        comboTotalCoins: comboCumulativeCoins,
        multiplier: multiplier || Math.max(1, comboHits),
      });
    }

    return { won: isWin, multiplier, winCoins };
  };

  // Set RTL or LTR on document
  const setLang = (newLang: Language) => {
    setLangState(newLang);
    document.documentElement.lang = newLang;
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr';
  };

  // Switch identity
  const switchUserIdentity = (userId: string) => {
    const found = users.find((u) => u.id === userId);
    if (found) {
      setCurrentUserId(found.id);
    }
  };

  const isRoomOwner = (room: VoiceRoom, userId?: string): boolean => {
    const uid = userId ?? currentUser.id;
    return room.ownerId === uid;
  };

  const isRoomModerator = (room: VoiceRoom, userId?: string): boolean => {
    const uid = userId ?? currentUser.id;
    return Array.isArray(room.moderators) && room.moderators.includes(uid);
  };

  const canManageRoom = (room: VoiceRoom, userId?: string): boolean => {
    const uid = userId ?? currentUser.id;
    return room.ownerId === uid || (Array.isArray(room.moderators) && room.moderators.includes(uid));
  };

  // Join Room (Enforces Bans, Locked Rooms, Password Rooms & VIP Privacy — Owner & Moderators bypass locks)
  const joinRoom = (
    roomId: string,
    enteredPassword?: string
  ): {
    success: boolean;
    reason?: 'banned' | 'password_required' | 'wrong_password' | 'vip_only' | 'locked' | 'not_found';
    message?: string;
  } => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      return { success: false, reason: 'not_found', message: 'الغرفة غير موجودة أو تم إغلاقها.' };
    }

    if (Array.isArray(room.bannedUserIds) && room.bannedUserIds.includes(currentUser.id)) {
      return {
        success: false,
        reason: 'banned',
        message: 'تم حظرك من دخول هذه الغرفة من قِبل المالك أو المشرفين.',
      };
    }

    const isManager = canManageRoom(room, currentUser.id);
    if (!isManager) {
      if (room.isLocked) {
        return {
          success: false,
          reason: 'locked',
          message: 'هذه الغرفة مغلقة حالياً من قِبل صاحب الغرفة.',
        };
      }
      const cleanPass = room.password?.trim() || '';
      if (room.type === 'password' && cleanPass) {
        if (!enteredPassword || !enteredPassword.trim()) {
          return {
            success: false,
            reason: 'password_required',
            message: 'هذه الغرفة محمية برمز مرور للدخول.',
          };
        }
        if (enteredPassword.trim() !== cleanPass) {
          return {
            success: false,
            reason: 'wrong_password',
            message: 'رمز المرور غير صحيح، يرجى المحاولة مرة أخرى.',
          };
        }
      }

      if (room.type === 'vip' && currentUser.vipLevel < 1) {
        return {
          success: false,
          reason: 'vip_only',
          message: 'هذه الغرفة مخصصة لأعضاء VIP فقط.',
        };
      }
    }

    const shouldReopenOnOwnerReturn =
      isRoomOwner(room, currentUser.id) && Boolean(room.isLocked);

    if (shouldReopenOnOwnerReturn || autoLockedRoomIdsRef.current.has(roomId)) {
      autoLockedRoomIdsRef.current.delete(roomId);
      persistAutoLockedRoomIds(autoLockedRoomIdsRef.current);
    }

    setIsRoomMinimized(false);
    setActiveRoomId(roomId);
    
    // Increment viewer count (and auto-reopen when owner re-enters their room)
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          const updated: VoiceRoom = {
            ...r,
            onlineViewersCount: r.onlineViewersCount + 1,
            ...(shouldReopenOnOwnerReturn ? { isLocked: false } : {}),
          };
          if (shouldReopenOnOwnerReturn) {
            void saveRoomToSupabase(updated);
            void sendRoomLifecycleUpdate({
              action: 'unlock',
              roomId: updated.id,
              ownerId: currentUser.id,
            });
          }
          return updated;
        }
        return r;
      })
    );

    // Initial greeting in room chat
    const roleTag = isRoomOwner(room, currentUser.id)
      ? ' · المالك 👑'
      : isRoomModerator(room, currentUser.id)
      ? ' · مشرف الغرفة 🛡️'
      : '';

    const welcomeMsg: RoomChatMessage = {
      id: `msg_${Date.now()}`,
      roomId,
      senderId: 'system',
      senderName: 'نظام الغرفة',
      senderAvatar: '',
      vipLevel: 0,
      level: 0,
      isSystem: true,
      text: `دخل ${currentUser.displayName} إلى الغرفة (VIP ${currentUser.vipLevel}${roleTag}) ✨`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveRoomMessages([welcomeMsg]);

    // Trigger equipped store entrance effect OR VIP tier entrance on joining room
    // Respect explicit entrance removal (`activeEntranceId === ''`)
    const hasRemovedEntrance = currentUser.activeEntranceId === '';
    const activeStoreEntrance = currentUser.activeEntranceId
      ? storeItemsWithVip.find((i) => i.id === currentUser.activeEntranceId && i.type === 'entrance')
      : undefined;

    if (activeStoreEntrance || (!hasRemovedEntrance && currentUser.vipLevel >= 1)) {
      sound.unlockAudio();
      const vipInfo = vipTiers.find((v) => v.level === currentUser.vipLevel) || vipTiers[0];
      const resolved = resolveEntranceStageMedia(activeStoreEntrance);
      if (entranceTimerRef.current) {
        window.clearTimeout(entranceTimerRef.current);
        entranceTimerRef.current = null;
      }
      setEntranceBanner({
        id: `ent_${Date.now()}`,
        userName: currentUser.displayName,
        userAvatar: currentUser.avatar,
        vipLevel: currentUser.vipLevel,
        entranceName: activeStoreEntrance?.nameAr || vipInfo?.entranceName || 'دخولية ملكية',
        entranceIcon: activeStoreEntrance?.icon || vipInfo?.entranceIcon || '🚘',
        entrancePreviewUrl: resolved.previewThumbUrl,
        entranceVideoUrl: activeStoreEntrance?.videoUrl?.trim() || undefined,
        entranceMediaUrl: resolved.primaryUrl,
        preferVideo: resolved.preferVideo,
        isVideoEntrance: resolved.isVideoEntrance,
        durationMs: resolved.durationMs,
        hasExplicitDuration: resolved.hasExplicitDuration,
      });

      sound.playGiftSound('fanfare');

      // Media-backed entrances (Video, APNG, GIF, WebP) dismiss via SmartMediaView.onEnded;
      // keep only a generous safety net unless icon-only VIP entrance.
      const timerMs = resolved.primaryUrl ? 180000 : resolved.durationMs;
      entranceTimerRef.current = window.setTimeout(() => {
        setEntranceBanner(null);
        entranceTimerRef.current = null;
      }, timerMs);
    }

    return { success: true };
  };

  const minimizeRoom = () => {
    if (activeRoomId) {
      setIsRoomMinimized(true);
    }
  };

  const reopenMinimizedRoom = () => {
    if (activeRoomId) {
      setIsRoomMinimized(false);
    }
  };

  // Leave Room (keepOpen minimizes into floating bubble; full exit closes/locks owner's room from outside)
  const leaveRoom = (options?: { keepOpen?: boolean }) => {
    if (options?.keepOpen) {
      if (activeRoomId) {
        setIsRoomMinimized(true);
      }
      return;
    }

    if (activeRoomId) {
      const targetRoomId = activeRoomId;
      const targetRoom = rooms.find((r) => r.id === targetRoomId);
      const shouldLockForOwner = Boolean(targetRoom && isRoomOwner(targetRoom, currentUser.id));

      if (shouldLockForOwner && targetRoom && !targetRoom.isLocked) {
        autoLockedRoomIdsRef.current.add(targetRoomId);
        persistAutoLockedRoomIds(autoLockedRoomIdsRef.current);
      }

      // Free up any seat held by currentUser, reset its charisma, and close room outside if owner left
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id === targetRoomId) {
            const wasSeated = r.seats.some((s) => s.userId === currentUser.id);
            const updated: VoiceRoom = {
              ...r,
              onlineViewersCount: Math.max(0, r.onlineViewersCount - 1),
              isLocked: shouldLockForOwner ? true : r.isLocked,
              seats: r.seats.map((s) =>
                s.userId === currentUser.id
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
              ),
            };
            if (shouldLockForOwner || wasSeated) {
              void saveRoomToSupabase(updated);
            }
            if (shouldLockForOwner) {
              void sendRoomLifecycleUpdate({
                action: 'lock',
                roomId: targetRoomId,
                ownerId: currentUser.id,
              });
            }
            return updated;
          }
          return r;
        })
      );
    }
    setIsRoomMinimized(false);
    setActiveRoomId(null);
    setActiveRoomMessages([]);
    setFlyingGift(null);
    setEntranceBanner(null);
  };

  // Take Mic Seat
  const takeSeat = (seatIndex: number) => {
    if (!activeRoom || seatIndex < 0 || seatIndex >= 8) return;
    const currentSeats = activeRoom.seats || [];
    const seat = currentSeats[seatIndex];
    if (seat?.isLocked) {
      return;
    }
    if (seat?.userId === currentUser.id) {
      return;
    }

    sound.playMicClick(true);

    const previousSeat = currentSeats.find((s) => s.userId === currentUser.id);
    const carriedCharisma = previousSeat?.heartPoints || 0;

    const expandedSeatsForSync: RoomSeat[] = Array.from({ length: 8 }, (_, idx) => {
      if (activeRoom.seats && activeRoom.seats[idx]) return activeRoom.seats[idx];
      return {
        index: idx,
        userId: null,
        heartPoints: 0,
        isMuted: false,
        isLocked: false,
        isReserved: false,
        isSpeaking: false,
        audioLevel: 0,
      };
    }).map((s, idx) => {
      if (s.userId === currentUser.id) {
        return {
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
        };
      }
      if (idx === seatIndex) {
        return {
          ...s,
          userId: currentUser.id,
          userName: currentUser.displayName,
          userAvatar: currentUser.avatar,
          vipLevel: currentUser.vipLevel,
          level: currentUser.level,
          activeFrameId: currentUser.activeFrameId,
          heartPoints: carriedCharisma,
          isMuted: false,
          isSpeaking: true,
          audioLevel: 65,
        };
      }
      return s;
    });

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updatedRoom = { ...r, seats: expandedSeatsForSync };
          void saveRoomToSupabase(updatedRoom);
          return updatedRoom;
        }
        return r;
      })
    );

    // Announce in room chat
    const msg: RoomChatMessage = {
      id: `msg_${Date.now()}`,
      roomId: activeRoom.id,
      senderId: 'system',
      senderName: 'نظام الغرفة',
      senderAvatar: '',
      vipLevel: 0,
      level: 0,
      isSystem: true,
      text: `صعد ${currentUser.displayName} إلى المايك رقم ${seatIndex + 1} 🎙️`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setActiveRoomMessages((prev) => [...prev, msg]);
    void saveRoomMessageToSupabase(activeRoom.id, msg);
  };

  // Leave Seat
  const leaveSeat = () => {
    if (!activeRoom) return;
    sound.playMicClick(false);

    const nextSeats = activeRoom.seats.map((s) =>
      s.userId === currentUser.id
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
    );

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updatedRoom = { ...r, seats: nextSeats };
          void saveRoomToSupabase(updatedRoom);
          return updatedRoom;
        }
        return r;
      })
    );
  };

  // Toggle Mic (Mute/Unmute self)
  const toggleMic = () => {
    if (!activeRoom) return;
    const mySeat = activeRoom.seats.find((s) => s.userId === currentUser.id);
    if (!mySeat) return;

    const nextMuted = !mySeat.isMuted;
    sound.playMicClick(!nextMuted);

    const nextSeats = activeRoom.seats.map((s) =>
      s.userId === currentUser.id
        ? {
            ...s,
            isMuted: nextMuted,
            isSpeaking: !nextMuted,
            audioLevel: nextMuted ? 0 : 70,
          }
        : s
    );

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updatedRoom = { ...r, seats: nextSeats };
          void saveRoomToSupabase(updatedRoom);
          return updatedRoom;
        }
        return r;
      })
    );
  };

  const pushRoomSystemNotice = (roomId: string, text: string) => {
    const sysMsg: RoomChatMessage = {
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      roomId,
      senderId: 'system',
      senderName: 'نظام الغرفة',
      senderAvatar: '',
      vipLevel: 0,
      level: 0,
      isSystem: true,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    if (activeRoomId === roomId) {
      setActiveRoomMessages((prev) => [...prev, sysMsg]);
    }
  };

  // Toggle Seat Lock (strictly restricted to room owner or granted moderators)
  const toggleSeatLock = (seatIndex: number) => {
    if (!activeRoom || seatIndex < 0 || seatIndex >= 8) return;
    if (!canManageRoom(activeRoom, currentUser.id)) return;

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const expandedSeats: RoomSeat[] = Array.from({ length: 8 }, (_, idx) => {
            if (r.seats && r.seats[idx]) return r.seats[idx];
            return {
              index: idx,
              userId: null,
              heartPoints: 0,
              isMuted: false,
              isLocked: false,
              isReserved: false,
              isSpeaking: false,
              audioLevel: 0,
            };
          });

          const updated = {
            ...r,
            seats: expandedSeats.map((s, idx) =>
              idx === seatIndex ? { ...s, isLocked: !s.isLocked } : s
            ),
          };
          return updated;
        }
        return r;
      })
    );
  };

  const toggleAllSeatsLock = () => {
    if (!activeRoom || !canManageRoom(activeRoom, currentUser.id)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const expandedSeats: RoomSeat[] = Array.from({ length: 8 }, (_, idx) => {
            if (r.seats && r.seats[idx]) return r.seats[idx];
            return {
              index: idx,
              userId: null,
              heartPoints: 0,
              isMuted: false,
              isLocked: false,
              isReserved: false,
              isSpeaking: false,
              audioLevel: 0,
            };
          });
          const anyUnlocked = expandedSeats.some((s) => !s.isLocked);
          const updated = {
            ...r,
            seats: expandedSeats.map((s) => ({ ...s, isLocked: anyUnlocked })),
          };
          return updated;
        }
        return r;
      })
    );
  };

  const toggleSeatMuteByModerator = (seatIndex: number) => {
    if (!activeRoom || seatIndex < 0 || seatIndex >= 8) return;
    const seat = activeRoom.seats[seatIndex];
    if (!seat?.userId) return;
    const isSelf = seat.userId === currentUser.id;
    if (!isSelf && !canManageRoom(activeRoom, currentUser.id)) return;

    const nextMuted = !seat.isMuted;
    sound.playMicClick(!nextMuted);

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updated = {
            ...r,
            seats: r.seats.map((s, idx) =>
              idx === seatIndex
                ? {
                    ...s,
                    isMuted: nextMuted,
                    isSpeaking: !nextMuted,
                    audioLevel: nextMuted ? 0 : 70,
                  }
                : s
            ),
          };
          return updated;
        }
        return r;
      })
    );

    if (!isSelf) {
      pushRoomSystemNotice(
        activeRoom.id,
        nextMuted
          ? `قام ${currentUser.displayName} بكتم مايك ${seat.userName || `مايك ${seatIndex + 1}`} 🔇`
          : `قام ${currentUser.displayName} بفتح مايك ${seat.userName || `مايك ${seatIndex + 1}`} 🎙️`
      );
    }
  };

  const kickUserFromSeat = (seatIndex: number) => {
    if (!activeRoom || seatIndex < 0 || seatIndex >= 8) return;
    if (!canManageRoom(activeRoom, currentUser.id)) return;
    const seat = activeRoom.seats[seatIndex];
    if (!seat?.userId) return;
    if (seat.userId === activeRoom.ownerId && currentUser.id !== activeRoom.ownerId) return;

    sound.playMicClick(false);
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updated = {
            ...r,
            seats: r.seats.map((s, idx) =>
              idx === seatIndex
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
            ),
          };
          void saveRoomToSupabase(updated);
          return updated;
        }
        return r;
      })
    );

    pushRoomSystemNotice(
      activeRoom.id,
      `قام ${currentUser.displayName} بإنزال ${seat.userName || `مايك ${seatIndex + 1}`} من المايك`
    );
  };

  const clearSeatHeartPoints = (seatIndex: number) => {
    if (!activeRoom || seatIndex < 0 || seatIndex >= 8) return;
    if (!canManageRoom(activeRoom, currentUser.id)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updated = {
            ...r,
            seats: r.seats.map((s, idx) => (idx === seatIndex ? { ...s, heartPoints: 0 } : s)),
          };
          return updated;
        }
        return r;
      })
    );
  };

  const applyModeratorToggle = (
    roomId: string,
    targetUserId: string,
    requireOwner: boolean
  ): { success: boolean; message: string } => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return { success: false, message: 'الغرفة غير موجودة.' };
    if (requireOwner && room.ownerId !== currentUser.id) {
      return { success: false, message: 'منح أو سحب الإشراف متاح لمالك الغرفة فقط.' };
    }
    if (targetUserId === room.ownerId) {
      return { success: false, message: 'مالك الغرفة يمتلك كافة الصلاحيات بشكل دائم.' };
    }

    const targetUser = users.find((u) => u.id === targetUserId);
    const targetName = targetUser?.displayName || targetUserId;
    const currentMods = Array.isArray(room.moderators) ? room.moderators : [room.ownerId];
    const isAlreadyMod = currentMods.includes(targetUserId);

    const nextMods = isAlreadyMod
      ? currentMods.filter((id) => id !== targetUserId)
      : Array.from(new Set([...currentMods, targetUserId]));

    const nextBanned = isAlreadyMod
      ? room.bannedUserIds || []
      : (room.bannedUserIds || []).filter((id) => id !== targetUserId);

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          const updated = { ...r, moderators: nextMods, bannedUserIds: nextBanned };
          return updated;
        }
        return r;
      })
    );

    if (!requireOwner || isAdminAccount) {
      void sendAdminCommand('TOGGLE_ROOM_MODERATOR', {
        roomId,
        moderators: nextMods,
        bannedUserIds: nextBanned,
      });
    }

    const noticeText = isAlreadyMod
      ? `تم سحب صلاحيات إشراف الغرفة من ${targetName}`
      : `تم منح ${targetName} إشراف الغرفة الكامل 🛡️`;

    if (activeRoomId === roomId) {
      pushRoomSystemNotice(roomId, noticeText);
    }

    return { success: true, message: noticeText };
  };

  const toggleRoomModerator = (roomId: string, targetUserId: string) =>
    applyModeratorToggle(roomId, targetUserId, true);

  const adminToggleRoomModerator = (roomId: string, targetUserId: string) =>
    applyModeratorToggle(roomId, targetUserId, false);

  const banUserFromRoom = (roomId: string, targetUserId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room || !canManageRoom(room, currentUser.id)) return;
    if (targetUserId === room.ownerId) return;

    const targetUser = users.find((u) => u.id === targetUserId);
    const targetName = targetUser?.displayName || 'عضو';

    const updatedRoom: VoiceRoom = {
      ...room,
      moderators: (room.moderators || []).filter((id) => id !== targetUserId),
      bannedUserIds: Array.from(new Set([...(room.bannedUserIds || []), targetUserId])),
      seats: room.seats.map((s) =>
        s.userId === targetUserId
          ? {
              ...s,
              userId: null,
              userName: undefined,
              userAvatar: undefined,
              vipLevel: undefined,
              level: undefined,
              activeFrameId: undefined,
              isSpeaking: false,
              audioLevel: 0,
            }
          : s
      ),
    };

    setRooms((prev) => prev.map((r) => (r.id === roomId ? updatedRoom : r)));
    void saveRoomToSupabase(updatedRoom);

    if (activeRoomId === roomId) {
      pushRoomSystemNotice(roomId, `تم حظر ${targetName} وطرده من الغرفة بواسطة ${currentUser.displayName} 🚫`);
    }
  };

  const unbanUserFromRoom = (roomId: string, targetUserId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room || !canManageRoom(room, currentUser.id)) return;

    const targetUser = users.find((u) => u.id === targetUserId);
    const targetName = targetUser?.displayName || 'عضو';

    const updatedRoom: VoiceRoom = {
      ...room,
      bannedUserIds: (room.bannedUserIds || []).filter((id) => id !== targetUserId),
    };

    setRooms((prev) => prev.map((r) => (r.id === roomId ? updatedRoom : r)));
    void saveRoomToSupabase(updatedRoom);

    if (activeRoomId === roomId) {
      pushRoomSystemNotice(roomId, `تم رفع الحظر عن ${targetName} في الغرفة ✅`);
    }
  };

  const updateRoomPrivacySettings = (
    roomId: string,
    updates: {
      title?: string;
      announcement?: string;
      type?: VoiceRoom['type'];
      password?: string;
      isLocked?: boolean;
      backgroundId?: string;
      backgroundUrl?: string;
      coverImage?: string;
    }
  ): boolean => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room || !canManageRoom(room, currentUser.id)) return false;

    const nextType = updates.type ?? room.type;
    const nextPassword =
      updates.password !== undefined
        ? updates.password.trim()
        : nextType === 'public' || nextType === 'official'
        ? ''
        : room.password || '';
    const nextBgUrl =
      updates.backgroundUrl !== undefined ? updates.backgroundUrl.trim() : room.backgroundUrl;
    const nextCover =
      updates.coverImage !== undefined
        ? updates.coverImage
        : updates.backgroundUrl !== undefined && updates.backgroundUrl.trim()
        ? updates.backgroundUrl.trim()
        : room.coverImage;

    const updatedRoom: VoiceRoom = {
      ...room,
      title: updates.title !== undefined ? updates.title.trim() || room.title : room.title,
      announcement:
        updates.announcement !== undefined ? updates.announcement.trim() : room.announcement,
      type: nextType,
      password: nextPassword,
      isLocked: updates.isLocked !== undefined ? updates.isLocked : room.isLocked,
      backgroundId:
        updates.backgroundId !== undefined ? updates.backgroundId : room.backgroundId,
      backgroundUrl: nextBgUrl,
      coverImage: nextCover,
    };

    setRooms((prev) => prev.map((r) => (r.id === roomId ? updatedRoom : r)));
    void saveRoomToSupabase(updatedRoom);
    if (updates.isLocked !== undefined) {
      autoLockedRoomIdsRef.current.delete(roomId);
      persistAutoLockedRoomIds(autoLockedRoomIdsRef.current);
      void sendRoomLifecycleUpdate({
        action: updates.isLocked ? 'lock' : 'unlock',
        roomId,
        ownerId: currentUser.id,
      });
    }

    return true;
  };

  // Append incoming room message (from WebSocket / real-time sync) with deduplication
  const appendRoomMessage = (msg: RoomChatMessage) => {
    if (!msg || !msg.id) return;
    setActiveRoomMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev.slice(-119), msg];
    });
  };

  // Send Room Chat Message
  const sendRoomMessage = (text: string) => {
    if (!activeRoom || !text.trim()) return;
    const now = Date.now();
    const trimmed = text.trim();
    const newMsg: RoomChatMessage = {
      id: `msg_${now}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderId: currentUser.id,
      senderName: currentUser.displayName,
      senderAvatar: currentUser.avatar,
      vipLevel: currentUser.vipLevel,
      level: currentUser.level,
      text: trimmed,
      timestamp: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveRoomMessages((prev) => [...prev, newMsg]);
    void saveRoomMessageToSupabase(activeRoom.id, newMsg);
    selfHostedVoice.broadcastRoomEvent({
      id: newMsg.id,
      kind: 'chat_message',
      roomId: activeRoom.id,
      senderId: currentUser.id,
      senderName: currentUser.displayName,
      senderAvatar: currentUser.avatar,
      senderVipLevel: currentUser.vipLevel,
      senderLevel: currentUser.level,
      text: trimmed,
      isSystem: false,
      timestamp: newMsg.timestamp,
      createdAt: now,
    });
  };

  // Trigger Flying Gift Stage State (used by sendGift, GiftModal, and BackpackModal)
  const triggerFlyingGift = (gift: GiftItem, count: number, targetName: string) => {
    if (flyingTimerRef.current) {
      window.clearTimeout(flyingTimerRef.current);
      flyingTimerRef.current = null;
    }
    setFlyingGift({
      id: `fly_${Date.now()}_${Math.random()}`,
      gift,
      count,
      senderName: currentUser.displayName,
      senderVip: currentUser.vipLevel,
      targetName,
    });
    flyingTimerRef.current = window.setTimeout(() => {
      setFlyingGift(null);
      flyingTimerRef.current = null;
    }, 4500);
  };

  // Send Gift inside Room
  const sendGift = (
    giftId: string,
    count: number,
    targetType: 'speaker' | 'seat' | 'all',
    seatIndex?: number,
    seatIndices?: number[],
    options?: { skipLiveBroadcast?: boolean }
  ): boolean => {
    if (!activeRoom) return false;
    const gift = gifts.find((g) => g.id === giftId);
    if (!gift) return false;

    // Identify target users & seat indices — STRICTLY OCCUPIED MICS ONLY (no gifting empty seats!)
    let targets: { id: string; name: string; seatIndex?: number }[] = [];

    if (seatIndices && seatIndices.length > 0) {
      seatIndices.forEach((sIdx) => {
        const seat = activeRoom.seats[sIdx];
        if (seat && seat.userId) {
          targets.push({ id: seat.userId, name: seat.userName || `مايك ${sIdx + 1}`, seatIndex: sIdx });
        }
      });
    } else if (targetType === 'all') {
      const activeSeats = activeRoom.seats.filter((s) => Boolean(s.userId));
      targets = activeSeats.map((s) => ({
        id: s.userId!,
        name: s.userName || `مايك ${s.index + 1}`,
        seatIndex: s.index,
      }));
    } else if (targetType === 'seat' && seatIndex !== undefined) {
      const targetSeat = activeRoom.seats[seatIndex];
      if (targetSeat && targetSeat.userId) {
        targets = [{ id: targetSeat.userId, name: targetSeat.userName || `مايك ${seatIndex + 1}`, seatIndex }];
      }
    } else {
      const speakingSeat = activeRoom.seats.find((s) => s.userId && s.isSpeaking) || activeRoom.seats.find((s) => Boolean(s.userId));
      if (speakingSeat && speakingSeat.userId) {
        targets = [{ id: speakingSeat.userId, name: speakingSeat.userName || 'المتحدث', seatIndex: speakingSeat.index }];
      }
    }

    if (targets.length === 0) {
      return false;
    }

    const totalCoinsNeeded = gift.coinPrice * count * targets.length;

    if (currentUser.coins < totalCoinsNeeded) {
      setActiveModal('wallet');
      return false;
    }

    // 1. INSTANT LIVE BROADCAST FIRST (before heavier state/DB writes so ALL users see & hear simultaneously!)
    const now = Date.now();
    const resolvedTargets = targets.map((t) => {
      const seatObj = t.seatIndex !== undefined ? activeRoom.seats[t.seatIndex] : undefined;
      const usrObj = users.find((u) => u.id === t.id);
      return {
        ...t,
        avatar: seatObj?.userAvatar || usrObj?.avatar || '',
      };
    });
    const targetLabelJoined = resolvedTargets.map((t) => t.name).join(' & ');
    const targetSeatIndices = resolvedTargets
      .map((t) => t.seatIndex)
      .filter((x): x is number => x !== undefined);
    const giftIsCpTrigger = gift.id === cpConfig.designatedGiftId || gift.category === 'cp';
    const giftLiveEvent: RoomLiveEvent | undefined = options?.skipLiveBroadcast
      ? undefined
      : {
          id: `gift_${now}_${Math.random().toString(36).slice(2, 7)}`,
          kind: 'gift_throw',
          roomId: activeRoom.id,
          senderId: currentUser.id,
          senderName: currentUser.displayName,
          senderAvatar: currentUser.avatar,
          senderVipLevel: currentUser.vipLevel,
          senderLevel: currentUser.level,
          createdAt: now,
          gift: {
            id: gift.id,
            name: gift.name,
            nameAr: gift.nameAr,
            category: gift.category,
            coinPrice: gift.coinPrice,
            diamondReward: gift.diamondReward,
            icon: gift.icon,
            imageUrl: gift.imageUrl,
            videoUrl: gift.videoUrl,
            soundUrl: gift.soundUrl,
            effectDurationSec: gift.effectDurationSec,
            accentColor: gift.accentColor,
            animationType: gift.animationType,
            soundEffect: gift.soundEffect,
            isLucky: gift.isLucky,
          },
          targetSeats: targetSeatIndices,
          targetIds: resolvedTargets.map((t) => t.id),
          targetNames: targetLabelJoined,
          targetAvatars: resolvedTargets.map((t) => t.avatar),
          isCpGift: giftIsCpTrigger,
          count,
          comboHits: 1,
          isLucky: Boolean(gift.isLucky || gift.category === 'lucky'),
        };

    if (giftLiveEvent) {
      publishRoomLiveEvent(activeRoom.id, giftLiveEvent);
    }

    // Trigger Flying Gift Banner Animation immediately
    triggerFlyingGift(gift, count, targets.map((t) => t.name).join(', '));

    // Trigger Global Cross-Room Gift Strip across all rooms when enabled & meets min threshold
    if (
      stripsConfigRef.current.globalGiftStrip.enabled &&
      (totalCoinsNeeded >= (stripsConfigRef.current.globalGiftStrip.minGiftCoins || 0) ||
        gift.coinPrice >= (stripsConfigRef.current.globalGiftStrip.minGiftCoins || 0))
    ) {
      triggerGlobalGiftStrip({
        senderId: currentUser.id,
        senderName: currentUser.displayName,
        senderAvatar: currentUser.avatar,
        senderVipLevel: currentUser.vipLevel,
        receiverName: targetLabelJoined || 'الجميع',
        receiverAvatar: resolvedTargets[0]?.avatar || '',
        giftId: gift.id,
        giftName: gift.nameAr || gift.name,
        giftIcon: gift.icon,
        giftImageUrl: gift.imageUrl || gift.videoUrl || '',
        giftCoins: totalCoinsNeeded,
        count,
        roomId: activeRoom.id,
        roomTitle: activeRoom.title || 'غرفة صوتية',
      });
    }

    // Update CP Bond support ranking points whenever designated CP gift OR any gift to an active CP partner is thrown
    if (resolvedTargets.length > 0) {
      for (const target of resolvedTargets) {
        if (!target || !target.id || target.id === currentUser.id) continue;
        const alreadyCpPartner = cpBonds.some(
          (b) =>
            (b.user1Id === currentUser.id && b.user2Id === target.id) ||
            (b.user2Id === currentUser.id && b.user1Id === target.id)
        );
        if (giftIsCpTrigger || alreadyCpPartner) {
          upsertCpBond({
            partnerId: target.id,
            partnerName: target.name,
            partnerAvatar: target.avatar,
            gift,
            addPoints: Math.max(1, gift.coinPrice * count),
            roomTitle: activeRoom.title,
          });
        }
      }
    }

    // 2. FAST IN-MEMORY BALANCE & ROOM STATE UPDATE + BACKGROUND CLOUD SYNC
    const effectiveDiamondPerUnit = gift.diamondReward > 0 ? gift.diamondReward : gift.coinPrice;
    const modifiedUsersForBgSync: User[] = [];
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const isSelfTarget = targets.some((t) => t.id === u.id);
          const selfDiamondsReward = isSelfTarget ? effectiveDiamondPerUnit * count : 0;
          const updated = {
            ...u,
            coins: Math.max(0, u.coins - totalCoinsNeeded),
            diamonds: u.diamonds + selfDiamondsReward,
            level: Math.min(100, u.level + Math.floor(totalCoinsNeeded / 20000)),
          };
          modifiedUsersForBgSync.push(updated);
          return updated;
        }
        const isTarget = targets.some((t) => t.id === u.id);
        if (isTarget) {
          const diamondsReward = effectiveDiamondPerUnit * count;
          const updated = {
            ...u,
            diamonds: u.diamonds + diamondsReward,
            level: Math.min(100, u.level + Math.floor(diamondsReward / 10000)),
          };
          modifiedUsersForBgSync.push(updated);
          return updated;
        }
        return u;
      })
    );

    const diamondsTotal = effectiveDiamondPerUnit * count * targets.length;
    const heartPointsPerSeat = gift.coinPrice * count;
    const targetSeatSet = new Set(
      targets.map((t) => t.seatIndex).filter((x): x is number => x !== undefined)
    );

    let updatedRoomForBgSync: VoiceRoom | undefined;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === activeRoom.id) {
          const updatedSeats = r.seats.map((s, idx) =>
            targetSeatSet.has(idx)
              ? { ...s, heartPoints: (s.heartPoints || 0) + heartPointsPerSeat }
              : s
          );
          const updatedRoom = {
            ...r,
            totalDiamondsEarned: r.totalDiamondsEarned + diamondsTotal,
            seats: updatedSeats,
          };
          updatedRoomForBgSync = updatedRoom;
          return updatedRoom;
        }
        return r;
      })
    );

    const formattedNow = new Date(now).toISOString().replace('T', ' ').slice(0, 16);
    const newTx: Transaction = {
      id: `tx_${now}_${Math.random().toString(36).slice(2, 5)}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'gift_sent',
      coinsDelta: -totalCoinsNeeded,
      diamondsDelta: 0,
      details: `إرسال هدية (${gift.nameAr}) x${count} إلى ${targets.map((t) => t.name).join(', ')}`,
      timestamp: formattedNow,
      status: 'completed',
      referenceId: activeRoom.id,
    };
    const recipientTxs: Transaction[] = targets.map((target, idx) => ({
      id: `tx_rcv_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      userId: target.id,
      userName: target.name,
      type: 'gift_received',
      coinsDelta: 0,
      diamondsDelta: effectiveDiamondPerUnit * count,
      details: `استلام دعم (${gift.nameAr}) x${count} من ${currentUser.displayName}`,
      timestamp: formattedNow,
      status: 'completed',
      referenceId: activeRoom.id,
    }));
    setTransactions((prev) => [...recipientTxs, newTx, ...prev]);
    recipientTxs.forEach((rtx) => {
      void saveTransactionToSupabase(rtx);
    });

    const chatGiftMsg: RoomChatMessage = {
      id: `msg_${now}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderId: currentUser.id,
      senderName: currentUser.displayName,
      senderAvatar: currentUser.avatar,
      vipLevel: currentUser.vipLevel,
      level: currentUser.level,
      isSystem: false,
      giftData: {
        giftId: gift.id,
        giftName: gift.nameAr,
        giftIcon: gift.icon,
        giftCount: count,
        targetUserName: targetLabelJoined,
        totalCoins: totalCoinsNeeded,
      },
      liveEvent: giftLiveEvent,
      timestamp: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveRoomMessages((prev) => [...prev, chatGiftMsg]);

    // 3. IMMEDIATE & BACKGROUND PERSISTENCE
    if (updatedRoomForBgSync) {
      void saveRoomToSupabase(updatedRoomForBgSync);
    }
    modifiedUsersForBgSync.forEach((u) => {
      void saveUserToSupabase(u);
      syncUserToServer(u.id, {
        profilePatch: {
          coins: u.coins,
          diamonds: u.diamonds,
          level: u.level,
        },
      });
    });

    queueBackgroundGiftSync({
      users: modifiedUsersForBgSync,
      room: updatedRoomForBgSync,
      tx: newTx,
      roomMsg: { roomId: activeRoom.id, msg: chatGiftMsg },
    });
    return true;
  };

  // Recharge Coins (Authoritatively synced to Express server + Supabase)
  const rechargeCoins = (coins: number, paymentMethod: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const updated = { ...u, coins: Math.max(0, u.coins + coins) };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, { profilePatch: { coins: updated.coins } });
          return updated;
        }
        return u;
      })
    );

    const newTx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'recharge',
      coinsDelta: coins,
      diamondsDelta: 0,
      details: `شحن رصيد ${coins.toLocaleString()} عملة عبر (${paymentMethod})`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [newTx, ...prev]);
    void saveTransactionToSupabase(newTx);
  };

  // Agent Recharge User
  const agentRechargeUser = (
    agentId: string,
    targetUserCode: string,
    coinAmount: number
  ): { success: boolean; message: string } => {
    const cleanCode = targetUserCode.trim();
    const agent = agents.find((a) => a.id === agentId);
    if (!agent) {
      return { success: false, message: 'وكيل الشحن غير مسجل' };
    }
    if (agent.status !== 'active') {
      return { success: false, message: 'وكالة الشحن متوقفة حالياً' };
    }
    const isOwner =
      isAdminAccount ||
      (agent.ownerUserId && agent.ownerUserId === currentUser.id) ||
      (agent.ownerUserCode && agent.ownerUserCode === currentUser.userCode);
    if (!isOwner) {
      return { success: false, message: 'هذه الوكالة غير مخصصة لحسابك' };
    }
    if (!Number.isFinite(coinAmount) || coinAmount <= 0) {
      return { success: false, message: 'يرجى إدخال كمية كوينز صحيحة' };
    }
    if (agent.balanceCoins < coinAmount) {
      return { success: false, message: 'رصيد وكالة الشحن لا يكفي لإتمام هذه العملية' };
    }

    const targetUser = users.find((u) => u.userCode.trim() === cleanCode || u.id === cleanCode);
    if (!targetUser) {
      return { success: false, message: 'لم يتم العثور على مستخدم بهذا الـ ID داخل التطبيق' };
    }

    const commissionEarned = Math.round(coinAmount * (agent.commissionRate / 100));
    const updatedAgent: RechargeAgent = {
      ...agent,
      balanceCoins: agent.balanceCoins - coinAmount,
      totalRechargedCoins: agent.totalRechargedCoins + coinAmount,
      totalOperations: agent.totalOperations + 1,
      commissionEarnedCoins: agent.commissionEarnedCoins + commissionEarned,
    };

    // Deduct coins from agent, add commission
    setAgents((prev) =>
      prev.map((a) => {
        if (a.id === agentId) {
          void saveAgentToSupabase(updatedAgent);
          return updatedAgent;
        }
        return a;
      })
    );

    // Add coins to target user
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === targetUser.id) {
          const updated = { ...u, coins: u.coins + coinAmount };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );

    const nowTs = Date.now();
    // Add transactions
    const txUser: Transaction = {
      id: `tx_${nowTs}_u`,
      userId: targetUser.id,
      userName: targetUser.displayName,
      type: 'recharge',
      coinsDelta: coinAmount,
      diamondsDelta: 0,
      details: `شحن رصيد ${coinAmount.toLocaleString()} كوينز من وكالة (${agent.name})`,
      timestamp: new Date(nowTs).toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
      referenceId: agent.agentCode,
    };

    const txAgent: Transaction = {
      id: `tx_${nowTs}_a`,
      userId: agent.ownerUserId || agent.id,
      userName: agent.name,
      type: 'agent_recharge_payout',
      coinsDelta: -coinAmount,
      diamondsDelta: 0,
      details: `شحن للمستخدم ${targetUser.displayName} (ID: ${targetUser.userCode}) — عمولة +${commissionEarned.toLocaleString()}`,
      timestamp: new Date(nowTs).toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };

    setTransactions((prev) => [txUser, txAgent, ...prev]);
    void saveTransactionToSupabase(txUser);
    void saveTransactionToSupabase(txAgent);

    // Sync agency recharge to server so recipient & all online devices receive updated balance
    void (async () => {
      try {
        const headers = (await getAdminAuthHeaders()) || { 'Content-Type': 'application/json' };
        await fetch('/api/agency/recharge', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            agentId: agent.id,
            callerUserId: currentUser.id,
            callerUserCode: currentUser.userCode,
            targetUserId: targetUser.id,
            targetUserCode: targetUser.userCode,
            targetDisplayName: targetUser.displayName,
            targetCurrentCoins: targetUser.coins,
            coinAmount,
            updatedAgent,
            txUser,
            txAgent,
          }),
        });
      } catch {
        // best effort offline fallback
      }
    })();

    sound.playWinChime();
    return {
      success: true,
      message: `تم شحن ${coinAmount.toLocaleString()} كوينز بنجاح للمستخدم ${targetUser.displayName} (ID: ${targetUser.userCode})!`,
    };
  };

  // Purchase VIP -> Upgrades VIP level and delivers all VIP tier contents directly into user's Backpack
  const purchaseVip = (level: number, durationMonths: number): boolean => {
    const tier = vipTiers.find((v) => v.level === level);
    if (!tier) return false;

    const discountMultiplier = durationMonths === 3 ? 0.9 : durationMonths === 12 ? 0.75 : 1.0;
    const totalCost = Math.round(tier.coinCostMonthly * durationMonths * discountMultiplier);
    if (currentUser.coins < totalCost) {
      setActiveModal('wallet');
      return false;
    }

    const nextCoinsAfterVip = Math.max(0, currentUser.coins - totalCost);
    const nextVipLevel = Math.max(currentUser.vipLevel, level);

    // Collect all VIP bundle items for this tier + any store items linked to this VIP level
    const tierBundleItems = buildVipTierRewardItems(tier);
    const linkedStoreItems = storeItems.filter(
      (item) => !item.isVipExclusive && item.vipLevelReq === level
    );
    const allGrantedItemIds = Array.from(
      new Set([...tierBundleItems.map((i) => i.id), ...linkedStoreItems.map((i) => i.id)])
    );

    const nowMs = Date.now();
    const vipDurationDays = Math.max(30, durationMonths * 30);
    const vipDurationMs = vipDurationDays * 24 * 60 * 60 * 1000;

    let updatedOwnedMapForSync: Record<string, OwnedStoreItemRecord> = {};
    setOwnedStoreInventory((prev) => {
      const userMap = { ...(prev[currentUser.id] || {}) };
      for (const itemId of allGrantedItemIds) {
        const existing = userMap[itemId];
        const baseMs =
          existing && new Date(existing.expiresAt).getTime() > nowMs
            ? new Date(existing.expiresAt).getTime()
            : nowMs;
        userMap[itemId] = {
          itemId,
          purchasedAt: existing?.purchasedAt || new Date(nowMs).toISOString(),
          expiresAt: new Date(baseMs + vipDurationMs).toISOString(),
        };
      }
      updatedOwnedMapForSync = userMap;
      void saveUserInventoryToSupabase(currentUser.id, { ownedStoreItems: userMap });
      return {
        ...prev,
        [currentUser.id]: userMap,
      };
    });

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const updated: User = {
            ...u,
            coins: Math.max(0, u.coins - totalCost),
            vipLevel: Math.max(u.vipLevel, level),
          };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, {
            profilePatch: { coins: updated.coins, vipLevel: updated.vipLevel },
            ownedStoreItems: updatedOwnedMapForSync,
          });
          return updated;
        }
        return u;
      })
    );

    // Also ensure syncUserToServer receives ownedStoreItems even if setOwnedStoreInventory batched
    if (Object.keys(updatedOwnedMapForSync).length > 0) {
      syncUserToServer(currentUser.id, {
        profilePatch: { coins: nextCoinsAfterVip, vipLevel: nextVipLevel },
        ownedStoreItems: updatedOwnedMapForSync,
      });
    }

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'vip_purchase',
      coinsDelta: -totalCost,
      diamondsDelta: 0,
      details: `اشتراك في عضوية ${tier.nameAr} لمدة ${durationMonths} شهر + تنزيل ${allGrantedItemIds.length} محتويات VIP في الحقيبة`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);
    sound.playWinChime();

    return true;
  };

  // Helper to sync current user's equipped frame onto any active mic seat immediately
  const syncUserFrameToSeats = (frameId: string) => {
    setRooms((prev) =>
      prev.map((r) => {
        const hasSeatedUser = r.seats.some((s) => s.userId === currentUser.id);
        if (!hasSeatedUser) return r;
        const updatedRoom = {
          ...r,
          seats: r.seats.map((s) =>
            s.userId === currentUser.id ? { ...s, activeFrameId: frameId } : s
          ),
        };
        return updatedRoom;
      })
    );
  };

  const clearEntranceBanner = () => {
    if (entranceTimerRef.current) {
      window.clearTimeout(entranceTimerRef.current);
      entranceTimerRef.current = null;
    }
    setEntranceBanner(null);
  };

  const triggerEntranceEffect = (item?: StoreItem) => {
    const hasRemovedEntrance = currentUser.activeEntranceId === '';
    if (!item && hasRemovedEntrance) return;
    const resolvedItem =
      item ||
      (currentUser.activeEntranceId
        ? storeItemsWithVip.find((i) => i.id === currentUser.activeEntranceId && i.type === 'entrance')
        : undefined);
    const vipInfo = vipTiers.find((v) => v.level === currentUser.vipLevel) || vipTiers[0];
    if (!resolvedItem && (currentUser.vipLevel < 1 || hasRemovedEntrance)) return;

    const vipEntranceFallbackItem: StoreItem | undefined =
      !resolvedItem && vipInfo?.entranceVideoUrl
        ? {
            id: `vip_ent_${vipInfo.level}`,
            type: 'entrance',
            nameAr: vipInfo.entranceName || 'دخولية ملكية',
            nameEn: vipInfo.nameEn || 'VIP Entrance',
            priceCoins: 0,
            durationDays: 30,
            previewUrl: vipInfo.entranceVideoUrl,
            videoUrl: vipInfo.entranceVideoUrl,
            previewGradient: 'from-amber-400 to-orange-500',
            icon: vipInfo.entranceIcon || '🚘',
            descriptionAr: '',
          }
        : undefined;

    sound.unlockAudio();
    if (entranceTimerRef.current) {
      window.clearTimeout(entranceTimerRef.current);
      entranceTimerRef.current = null;
    }
    const resolved = resolveEntranceStageMedia(resolvedItem || vipEntranceFallbackItem);
    setEntranceBanner({
      id: `ent_${Date.now()}`,
      userName: currentUser.displayName,
      userAvatar: currentUser.avatar,
      vipLevel: currentUser.vipLevel,
      entranceName: resolvedItem?.nameAr || vipInfo?.entranceName || 'دخولية ملكية',
      entranceIcon: resolvedItem?.icon || vipInfo?.entranceIcon || '🚘',
      entrancePreviewUrl: resolved.previewThumbUrl,
      entranceVideoUrl: resolvedItem?.videoUrl?.trim() || vipInfo?.entranceVideoUrl?.trim() || undefined,
      entranceMediaUrl: resolved.primaryUrl,
      preferVideo: resolved.preferVideo,
      isVideoEntrance: resolved.isVideoEntrance,
      durationMs: resolved.durationMs,
      hasExplicitDuration: resolved.hasExplicitDuration,
    });
    sound.playGiftSound('fanfare');
    const timerMs = resolved.primaryUrl ? 180000 : resolved.durationMs;
    entranceTimerRef.current = window.setTimeout(() => {
      setEntranceBanner(null);
      entranceTimerRef.current = null;
    }, timerMs);
  };

  // Compute active owned store items for currentUser (including already-equipped legacy items)
  const ownedStoreItems: Record<string, OwnedStoreItemRecord> = React.useMemo(() => {
    const activeUid = currentUser?.id || GUEST_FALLBACK_USER.id;
    const userOwned = ownedStoreInventory[activeUid] || {};
    const now = Date.now();
    const result: Record<string, OwnedStoreItemRecord> = {};

    for (const [id, rec] of Object.entries(userOwned)) {
      if (rec && rec.itemId && new Date(rec.expiresAt).getTime() > now) {
        result[id] = rec;
      }
    }

    // Backwards compatibility: ensure currently equipped store items remain visible in Backpack
    const equippedIds = [
      currentUser?.activeFrameId,
      currentUser?.activeEntranceId,
      currentUser?.activeBadgeId,
      ...(Array.isArray(currentUser?.activeBadgeIds) ? currentUser.activeBadgeIds : []),
      currentUser?.activeBubbleId,
      currentUser?.activeProfileCardId,
    ].filter((id): id is string => Boolean(id && id.trim().length > 0));

    for (const eqId of equippedIds) {
      if (!result[eqId] && storeItemsWithVip.some((s) => s.id === eqId)) {
        const matched = storeItemsWithVip.find((s) => s.id === eqId);
        const days = Math.max(1, matched?.durationDays || 30);
        result[eqId] = {
          itemId: eqId,
          purchasedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
        };
      }
    }

    return result;
  }, [
    ownedStoreInventory,
    currentUser?.id,
    currentUser?.activeFrameId,
    currentUser?.activeEntranceId,
    currentUser?.activeBadgeId,
    currentUser?.activeBadgeIds,
    currentUser?.activeBubbleId,
    currentUser?.activeProfileCardId,
    storeItemsWithVip,
  ]);

  const isStoreItemOwned = (itemId: string): boolean => {
    if (!itemId) return false;
    const rec = ownedStoreItems[itemId];
    if (!rec) return false;
    return new Date(rec.expiresAt).getTime() > Date.now();
  };

  // Purchase Store Item (Frame, Entrance, Badge, Bubble) -> Deducts coins and transfers item to Backpack
  const purchaseStoreItem = (itemId: string): boolean => {
    const item = storeItems.find((i) => i.id === itemId);
    if (!item) return false;

    if (currentUser.coins < item.priceCoins) {
      setActiveModal('wallet');
      return false;
    }

    let nextCoinsAfterPurchase = Math.max(0, currentUser.coins - item.priceCoins);
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          nextCoinsAfterPurchase = Math.max(0, u.coins - item.priceCoins);
          const updated: User = {
            ...u,
            coins: nextCoinsAfterPurchase,
          };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );

    const nowMs = Date.now();
    const durationMs = Math.max(1, item.durationDays || 30) * 24 * 60 * 60 * 1000;
    setOwnedStoreInventory((prev) => {
      const userMap = { ...(prev[currentUser.id] || {}) };
      const existing = userMap[item.id];
      const baseMs =
        existing && new Date(existing.expiresAt).getTime() > nowMs
          ? new Date(existing.expiresAt).getTime()
          : nowMs;
      userMap[item.id] = {
        itemId: item.id,
        purchasedAt: existing?.purchasedAt || new Date(nowMs).toISOString(),
        expiresAt: new Date(baseMs + durationMs).toISOString(),
      };
      void saveUserInventoryToSupabase(currentUser.id, { ownedStoreItems: userMap });
      syncUserToServer(currentUser.id, {
        profilePatch: { coins: nextCoinsAfterPurchase },
        ownedStoreItems: userMap,
      });
      return {
        ...prev,
        [currentUser.id]: userMap,
      };
    });

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'item_purchase',
      coinsDelta: -item.priceCoins,
      diamondsDelta: 0,
      details: `شراء ${item.nameAr} من المتجر ونقله إلى الحقيبة لمدة ${item.durationDays} يوم`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);

    sound.playWinChime();
    return true;
  };

  // Equip or Unequip (itemId === '' or 'remove:<id>' for multi-badges) Item from Backpack
  const equipInventoryItem = (
    type: 'frame' | 'entrance' | 'badge' | 'bubble' | 'profile_card' | 'vip',
    itemId: string,
    bypassOwnership = false
  ): boolean => {
    const isRemovingSpecificBadge = type === 'badge' && itemId.startsWith('remove:');
    const targetBadgeId = isRemovingSpecificBadge ? itemId.slice('remove:'.length) : itemId;

    if (
      itemId &&
      !isRemovingSpecificBadge &&
      type !== 'vip' &&
      !bypassOwnership &&
      !isStoreItemOwned(itemId)
    ) {
      return false;
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          let updated = u;
          if (type === 'frame') updated = { ...u, activeFrameId: itemId };
          if (type === 'entrance') updated = { ...u, activeEntranceId: itemId };
          if (type === 'badge') {
            const currentBadges = Array.from(
              new Set([
                ...(Array.isArray(u.activeBadgeIds) ? u.activeBadgeIds : []),
                ...(u.activeBadgeId ? [u.activeBadgeId] : []),
              ].filter(Boolean))
            );
            let nextBadges: string[];
            if (!itemId) {
              nextBadges = [];
            } else if (isRemovingSpecificBadge) {
              nextBadges = currentBadges.filter((id) => id !== targetBadgeId);
            } else if (currentBadges.includes(itemId)) {
              nextBadges = currentBadges.filter((id) => id !== itemId);
            } else {
              nextBadges = [...currentBadges, itemId].slice(-20);
            }
            updated = {
              ...u,
              activeBadgeIds: nextBadges,
              activeBadgeId: nextBadges[0] || '',
            };
          }
          if (type === 'bubble') updated = { ...u, activeBubbleId: itemId };
          if (type === 'profile_card') updated = { ...u, activeProfileCardId: itemId };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, {
            profilePatch: {
              activeFrameId: updated.activeFrameId ?? '',
              activeEntranceId: updated.activeEntranceId ?? '',
              activeBadgeId: updated.activeBadgeId ?? '',
              activeBadgeIds: updated.activeBadgeIds ?? [],
              activeBubbleId: updated.activeBubbleId ?? '',
              activeProfileCardId: updated.activeProfileCardId ?? '',
            },
          });
          return updated;
        }
        return u;
      })
    );
    if (type === 'frame') {
      syncUserFrameToSeats(itemId);
    }
    if (type === 'entrance') {
      if (!itemId) {
        clearEntranceBanner();
      } else if (activeRoomId) {
        const targetEntrance = storeItemsWithVip.find(
          (i) => i.id === itemId && i.type === 'entrance'
        );
        if (targetEntrance) triggerEntranceEffect(targetEntrance);
      }
    }
    sound.playMicClick(Boolean(itemId));
    return true;
  };

  // Convert Diamonds to Coins (1:1 exact exchange rate)
  const convertDiamondsToCoins = (diamondsToExchange: number): boolean => {
    if (diamondsToExchange <= 0 || currentUser.diamonds < diamondsToExchange) {
      return false;
    }

    // Exchange rate: 1 Diamond = 1 Coin
    const coinsReceived = Math.round(diamondsToExchange);

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const updated = {
            ...u,
            diamonds: u.diamonds - diamondsToExchange,
            coins: u.coins + coinsReceived,
          };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, {
            profilePatch: { coins: updated.coins, diamonds: updated.diamonds },
          });
          return updated;
        }
        return u;
      })
    );

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'exchange_diamonds',
      coinsDelta: coinsReceived,
      diamondsDelta: -diamondsToExchange,
      details: `استبدال ${diamondsToExchange.toLocaleString()} ألماس بـ ${coinsReceived.toLocaleString()} عملة ذهبية`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);

    return true;
  };

  // Request Profit Withdrawal
  const requestWithdrawal = (diamondsAmount: number, bankInfo: string): boolean => {
    if (currentUser.diamonds < diamondsAmount) {
      return false;
    }

    // Deduction
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const updated = { ...u, diamonds: u.diamonds - diamondsAmount };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, {
            profilePatch: { diamonds: updated.diamonds },
          });
          return updated;
        }
        return u;
      })
    );

    // 100,000 Diamonds = 500 USD approx
    const usdValue = Math.round(diamondsAmount / 200);

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'withdrawal',
      coinsDelta: 0,
      diamondsDelta: -diamondsAmount,
      details: `طلب سحب أرباح بقيمة $${usdValue.toLocaleString()} (${diamondsAmount.toLocaleString()} ألماس) إلى حساب: ${bankInfo}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'pending',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);

    return true;
  };

  // Create Voice Room
  const createVoiceRoom = (roomData: {
    title: string;
    category: VoiceRoom['category'];
    type: VoiceRoom['type'];
    seatCount: VoiceRoom['seatCount'];
    password?: string;
    backgroundId?: string;
    backgroundUrl?: string;
  }) => {
    const cleanBgUrl = roomData.backgroundUrl?.trim() || '';
    const newRoom: VoiceRoom = {
      id: `room_${Date.now()}`,
      roomNo: `${Math.floor(1000 + Math.random() * 9000)}`,
      title: roomData.title,
      description: 'مرحباً بالجميع في غرفتنا الصوتية',
      coverImage:
        cleanBgUrl ||
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      backgroundId: roomData.backgroundId || (cleanBgUrl ? undefined : 'midnight'),
      backgroundUrl: cleanBgUrl || undefined,
      category: roomData.category,
      type: roomData.type,
      password: roomData.type === 'password' ? roomData.password?.trim() || '' : undefined,
      ownerId: currentUser.id,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatar,
      seatCount: roomData.seatCount,
      seats: Array.from({ length: roomData.seatCount }, (_, i) => ({
        index: i,
        userId: i === 0 ? currentUser.id : null,
        userName: i === 0 ? currentUser.displayName : undefined,
        userAvatar: i === 0 ? currentUser.avatar : undefined,
        vipLevel: i === 0 ? currentUser.vipLevel : 0,
        level: i === 0 ? currentUser.level : 0,
        activeFrameId: i === 0 ? currentUser.activeFrameId : undefined,
        isMuted: false,
        isLocked: false,
        isReserved: false,
        isSpeaking: i === 0,
        audioLevel: i === 0 ? 50 : 0,
      })),
      moderators: [currentUser.id],
      bannedUserIds: [],
      onlineViewersCount: 1,
      totalDiamondsEarned: 0,
      tags: ['غرفة جديدة', 'ترحيب'],
    };

    closedRoomIdsRef.current.delete(newRoom.id);
    persistClosedRoomIds(closedRoomIdsRef.current);
    setRooms((prev) => [newRoom, ...prev]);
    void saveRoomToSupabase(newRoom);
    void sendRoomLifecycleUpdate({
      action: 'create',
      roomId: newRoom.id,
      ownerId: currentUser.id,
      room: newRoom,
    });
    if (isAdminAccount) {
      void sendAdminCommand('CREATE_ROOM', { room: newRoom });
    }
    setIsRoomMinimized(false);
    setActiveRoomId(newRoom.id);
    setActiveRoomMessages([
      {
        id: `msg_${Date.now()}`,
        roomId: newRoom.id,
        senderId: 'system',
        senderName: 'نظام الغرفة',
        senderAvatar: '',
        vipLevel: 0,
        level: 0,
        isSystem: true,
        text: `أنشأ ${currentUser.displayName} الغرفة (${newRoom.title}) كمالك الغرفة 👑`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  // Update User Profile (Name, Avatar, Bio, Country, Special ID userCode, etc.)
  const updateUserProfile = (updates: Partial<User>) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          const updated = { ...u, ...updates };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, { profilePatch: updates });
          return updated;
        }
        return u;
      })
    );
    if (typeof updates.displayName === 'string' || typeof updates.avatar === 'string') {
      setRooms((prev) =>
        prev.map((room) => ({
          ...room,
          seats: room.seats.map((seat) =>
            seat.userId === currentUser.id
              ? {
                  ...seat,
                  ...(typeof updates.displayName === 'string' && updates.displayName.trim()
                    ? { userName: updates.displayName.trim() }
                    : {}),
                  ...(typeof updates.avatar === 'string' && updates.avatar.trim()
                    ? { userAvatar: updates.avatar.trim() }
                    : {}),
                }
              : seat
          ),
        }))
      );
    }
  };

  // Social Moments Actions (Server-Persisted)
  const createSocialPost = async (
    content: string,
    imageUrl?: string,
    topic?: string
  ): Promise<boolean> => {
    const cleanText = content.trim();
    const cleanImg = imageUrl?.trim() || '';
    if (!cleanText && !cleanImg) return false;
    const optimisticPost: SocialPost = {
      id: `post_${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.displayName,
      authorAvatar: currentUser.avatar,
      authorVipLevel: currentUser.vipLevel,
      authorLevel: currentUser.level,
      authorCountryFlag: currentUser.countryFlag || '🇸🇦',
      authorGender: currentUser.gender || 'male',
      authorAge: currentUser.age || 24,
      text: cleanText,
      imageUrl: cleanImg || undefined,
      topic: topic?.trim() || undefined,
      likes: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    setSocialPosts((prev) => [optimisticPost, ...prev].slice(0, 100));
    void saveSocialPostToSupabase(optimisticPost);
    try {
      const res = await fetch('/api/moments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: currentUser.id,
          authorName: currentUser.displayName,
          authorAvatar: currentUser.avatar,
          authorVipLevel: currentUser.vipLevel,
          authorLevel: currentUser.level,
          authorCountryFlag: currentUser.countryFlag || '🇸🇦',
          topic: topic?.trim() || undefined,
          content: cleanText,
          imageUrl: cleanImg || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.post?.id) {
          const syncedPost: SocialPost = {
            ...optimisticPost,
            id: String(data.post.id),
            imageUrl:
              typeof data.post.imageUrl === 'string' && data.post.imageUrl.trim()
                ? data.post.imageUrl
                : optimisticPost.imageUrl,
            createdAt: String(data.post.createdAt || optimisticPost.createdAt),
          };
          setSocialPosts((prev) =>
            prev.map((p) => (p.id === optimisticPost.id ? syncedPost : p))
          );
          void saveSocialPostToSupabase(syncedPost);
        }
      }
    } catch {
      // keep optimistic local post
    }
    sound.playWinChime();
    return true;
  };

  const toggleLikeSocialPost = (postId: string) => {
    let updatedForSupabase: SocialPost | null = null;
    setSocialPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const liked = p.likes.includes(currentUser.id);
        const nextPost = {
          ...p,
          likes: liked
            ? p.likes.filter((id) => id !== currentUser.id)
            : [...p.likes, currentUser.id],
        };
        updatedForSupabase = nextPost;
        return nextPost;
      })
    );
    if (updatedForSupabase) {
      void saveSocialPostToSupabase(updatedForSupabase);
    }
    void fetch(`/api/moments/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ userId: currentUser.id }),
    }).catch(() => {
      // best effort
    });
  };

  const commentSocialPost = (postId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const newComment = {
      id: `c_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      userAvatar: currentUser.avatar,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    let updatedPostWithComment: SocialPost | null = null;
    setSocialPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextPost = { ...p, comments: [...p.comments, newComment] };
        updatedPostWithComment = nextPost;
        return nextPost;
      })
    );
    if (updatedPostWithComment) {
      void saveSocialPostToSupabase(updatedPostWithComment);
    }
    void fetch(`/api/moments/${encodeURIComponent(postId)}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        userId: currentUser.id,
        userName: currentUser.displayName,
        text: clean,
      }),
    }).catch(() => {
      // best effort
    });
  };

  // Daily Check-In (7-Day Rewards Cycle, Server-Persisted)
  const claimDailyCheckIn = (): {
    claimed: boolean;
    rewardCoins: number;
    dayIndex: number;
    message: string;
  } => {
    const todayKey = new Date().toISOString().slice(0, 10);
    if (lastCheckInDate === todayKey) {
      return {
        claimed: false,
        rewardCoins: 0,
        dayIndex: Math.min(7, Math.max(1, dailyCheckInDays)),
        message: 'لقد استلمت مكافأة تسجيل الدخول اليومي بالفعل! عد غداً لمكافأة أكبر.',
      };
    }
    const rewardsTable = [500, 1000, 1500, 2500, 3500, 5000, 10000];
    const nextDayCount = dailyCheckInDays >= 7 ? 1 : dailyCheckInDays + 1;
    const rewardCoins = rewardsTable[Math.min(6, Math.max(0, nextDayCount - 1))];

    setDailyCheckInDays(nextDayCount);
    setLastCheckInDate(todayKey);

    let nextCoins = currentUser.coins + rewardCoins;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          nextCoins = u.coins + rewardCoins;
          const updated = { ...u, coins: nextCoins };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );

    syncUserToServer(currentUser.id, {
      profilePatch: { coins: nextCoins },
      dailyCheckInDays: nextDayCount,
      lastCheckInDate: todayKey,
    });

    const tx: Transaction = {
      id: `tx_checkin_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.displayName,
      type: 'recharge',
      coinsDelta: rewardCoins,
      diamondsDelta: 0,
      details: `مكافأة تسجيل الدخول اليومي (اليوم ${nextDayCount}) +${rewardCoins.toLocaleString()} عملة`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);
    sound.playWinChime();

    return {
      claimed: true,
      rewardCoins,
      dayIndex: nextDayCount,
      message: `مبروك! تم إضافة +${rewardCoins.toLocaleString()} عملة ذهبية لرصيدك.`,
    };
  };

  // Admin Actions
  const adminAddBalance = (userId: string, coins: number, diamonds: number, note: string) => {
    const targetUser = users.find((u) => u.id === userId);
    const nextCoins = targetUser ? Math.max(0, targetUser.coins + coins) : undefined;
    const nextDiamonds = targetUser ? Math.max(0, targetUser.diamonds + diamonds) : undefined;

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = {
            ...u,
            coins: Math.max(0, u.coins + coins),
            diamonds: Math.max(0, u.diamonds + diamonds),
          };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      userId,
      userName: targetUser?.displayName || 'مستخدم',
      type: 'admin_adjustment',
      coinsDelta: coins,
      diamondsDelta: diamonds,
      details: `تعديل رصيد إداري: ${note}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    void saveTransactionToSupabase(tx);
    void sendAdminCommand('ADD_BALANCE', {
      userId,
      ...(nextCoins !== undefined ? { coins: nextCoins } : {}),
      ...(nextDiamonds !== undefined ? { diamonds: nextDiamonds } : {}),
      coinsDelta: coins,
      diamondsDelta: diamonds,
      note,
      tx,
    });
  };

  const adminToggleBan = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    const nextBanned = target ? !target.isBanned : true;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, isBanned: !u.isBanned };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );
    void sendAdminCommand('TOGGLE_BAN', { userId, isBanned: nextBanned });
  };

  const adminToggleMute = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    const nextMuted = target ? !target.isMuted : true;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, isMuted: !u.isMuted };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );
    void sendAdminCommand('TOGGLE_MUTE', { userId, isMuted: nextMuted });
  };

  const adminSetVipLevel = (userId: string, level: number) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, vipLevel: level };
          void saveUserToSupabase(updated);
          return updated;
        }
        return u;
      })
    );
    void sendAdminCommand('SET_VIP_LEVEL', { userId, vipLevel: level });
  };

  const adminSaveVipTiers = async (tiers: VipTier[]): Promise<{ ok: boolean; error?: string }> => {
    const cleanTiers = normalizeVipTiers(tiers);
    setVipTiers(cleanTiers);
    const [fsOk] = await Promise.all([
      saveVipTiersToSupabase(cleanTiers),
      sendAdminCommand('UPDATE_VIP_TIERS', { tiers: cleanTiers }),
    ]);
    if (!fsOk) {
      const warn = 'تم الحفظ على السيرفر، لكن حجم الصور المرفوعة تجاوز حد السحابة (1MB) — يُفضل لصق روابط مباشرة للصور الكبيرة.';
      setCloudMessage(warn);
      return { ok: true, error: warn };
    }
    setCloudMessage('تم حفظ وتحديث مستويات ومزايا الـ VIP لجميع المستخدمين بنجاح.');
    return { ok: true };
  };

  const adminResetVipTiers = () => {
    setVipTiers(VIP_TIERS);
    void saveVipTiersToSupabase(VIP_TIERS);
    void sendAdminCommand('UPDATE_VIP_TIERS', { tiers: VIP_TIERS });
    setCloudMessage('تم استعادة مستويات VIP الافتراضية بنجاح.');
  };

  const adminSaveHeroBanners = (banners: HeroBannerItem[]) => {
    const cleanBanners = normalizeHeroBanners(banners);
    setHeroBanners(cleanBanners);
    void saveHeroBannersToSupabase(cleanBanners);
    void sendAdminCommand('UPDATE_HERO_BANNERS', { banners: cleanBanners });
    setCloudMessage('تم حفظ ونشر البنرات والإعلانات الرئيسية لجميع المستخدمين بنجاح.');
  };

  const adminResetHeroBanners = () => {
    setHeroBanners(DEFAULT_HERO_BANNERS);
    void saveHeroBannersToSupabase(DEFAULT_HERO_BANNERS);
    void sendAdminCommand('UPDATE_HERO_BANNERS', { banners: DEFAULT_HERO_BANNERS });
    setCloudMessage('تم استعادة البنرات الإعلانية الافتراضية بنجاح.');
  };

  const adminSaveStripsConfig = async (
    cfg: AppStripsConfig
  ): Promise<{ ok: boolean; error?: string }> => {
    const clean = normalizeStripsConfig({ ...cfg, updatedAt: new Date().toISOString() });
    setStripsConfig(clean);
    await Promise.all([
      saveStripsConfigToSupabase(clean),
      sendAdminCommand('UPDATE_STRIPS_CONFIG', { stripsConfig: clean }),
    ]);
    setCloudMessage('تم حفظ وتطبيق إعدادات الشرايط عبر التطبيق بالكامل بنجاح.');
    return { ok: true };
  };

  const adminResetStripsConfig = () => {
    setStripsConfig(DEFAULT_STRIPS_CONFIG);
    void saveStripsConfigToSupabase(DEFAULT_STRIPS_CONFIG);
    void sendAdminCommand('UPDATE_STRIPS_CONFIG', { stripsConfig: DEFAULT_STRIPS_CONFIG });
    setCloudMessage('تم استعادة الإعدادات الافتراضية لقسم الشرايط.');
  };

  const adminUploadMediaFile = async (
    file: File,
    options?: { maxDim?: number; maxDataUrlChars?: number }
  ): Promise<ProcessedGiftImageResult> => {
    const authHeaders = await getAdminAuthHeaders();
    return uploadAdminMediaFile(file, { ...options, authHeaders });
  };

  const isCpTriggerGift = React.useCallback(
    (gift: Pick<GiftItem, 'id' | 'category'> | null | undefined): boolean => {
      if (!gift) return false;
      return gift.id === cpConfig.designatedGiftId || gift.category === 'cp';
    },
    [cpConfig.designatedGiftId]
  );

  const setDesignatedCpGift = (giftId: string) => {
    const cleanId = giftId.trim();
    if (!cleanId) return;
    const nextCfg: CpCenterConfig = {
      designatedGiftId: cleanId,
      updatedAt: new Date().toISOString(),
    };
    setCpConfig(nextCfg);
    void saveCpConfigToSupabase(nextCfg);
    void sendAdminCommand('SET_CP_CONFIG', { designatedGiftId: cleanId });
    setCloudMessage('تم تعيين هدية السي بي المعتمدة ومزامنتها لجميع الغرف ومركز السي بي.');
  };

  const upsertCpBond = (params: {
    partnerId?: string;
    partnerName: string;
    partnerAvatar?: string;
    gift: GiftItem;
    addPoints: number;
    roomTitle?: string;
  }): CpBond | null => {
    const targetName = params.partnerName.trim();
    if (!targetName) return null;
    const matchedUser =
      (params.partnerId ? users.find((u) => u.id === params.partnerId) : undefined) ||
      users.find(
        (u) =>
          u.id !== currentUser.id &&
          (u.displayName.trim().toLowerCase() === targetName.toLowerCase() ||
            u.userCode === targetName ||
            u.username.toLowerCase() === targetName.toLowerCase())
      );
    const partnerId = params.partnerId || matchedUser?.id || `cp_partner_${targetName.replace(/\s+/g, '_')}`;
    if (partnerId === currentUser.id) return null;
    const partnerAvatar = params.partnerAvatar || matchedUser?.avatar || '';
    const resolvedName = matchedUser?.displayName || targetName;
    const nowIso = new Date().toISOString();
    const safeAdd = Math.max(0, Math.round(params.addPoints || 0));

    let createdOrUpdated: CpBond | null = null;
    setCpBonds((prev) => {
      const existingIdx = prev.findIndex(
        (b) =>
          (b.user1Id === currentUser.id && b.user2Id === partnerId) ||
          (b.user1Id === partnerId && b.user2Id === currentUser.id)
      );
      let nextList: CpBond[];
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        const nextPoints = existing.points + safeAdd;
        const nextLevel = Math.max(1, Math.min(99, Math.floor(Math.sqrt(nextPoints / 1000)) + 1));
        createdOrUpdated = {
          ...existing,
          user1Name: existing.user1Id === currentUser.id ? currentUser.displayName : resolvedName,
          user1Avatar: existing.user1Id === currentUser.id ? currentUser.avatar : partnerAvatar || existing.user1Avatar,
          user2Name: existing.user2Id === partnerId ? resolvedName : currentUser.displayName,
          user2Avatar: existing.user2Id === partnerId ? partnerAvatar || existing.user2Avatar : currentUser.avatar,
          giftId: params.gift.id,
          giftName: params.gift.nameAr || params.gift.name,
          giftIcon: params.gift.icon,
          giftImageUrl: params.gift.imageUrl || params.gift.videoUrl,
          roomTitle: params.roomTitle || existing.roomTitle,
          points: nextPoints,
          level: nextLevel,
          updatedAt: nowIso,
        };
        nextList = [...prev];
        nextList[existingIdx] = createdOrUpdated;
      } else {
        const initialPoints = Math.max(1, safeAdd);
        const nextLevel = Math.max(1, Math.min(99, Math.floor(Math.sqrt(initialPoints / 1000)) + 1));
        createdOrUpdated = {
          id: `cp_${[currentUser.id, partnerId].sort().join('_')}`,
          user1Id: currentUser.id,
          user1Name: currentUser.displayName,
          user1Avatar: currentUser.avatar,
          user2Id: partnerId,
          user2Name: resolvedName,
          user2Avatar: partnerAvatar,
          giftId: params.gift.id,
          giftName: params.gift.nameAr || params.gift.name,
          giftIcon: params.gift.icon,
          giftImageUrl: params.gift.imageUrl || params.gift.videoUrl,
          roomTitle: params.roomTitle,
          points: initialPoints,
          level: nextLevel,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        nextList = [createdOrUpdated, ...prev];
      }
      return nextList.sort((a, b) => b.points - a.points).slice(0, 100);
    });

    if (createdOrUpdated) {
      void saveCpBondToSupabase(createdOrUpdated);
    }

    // Authoritative multi-user server sync
    void fetch('/api/cp/bond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upsert',
        user1Id: currentUser.id,
        user1Name: currentUser.displayName,
        user1Avatar: currentUser.avatar,
        user2Id: partnerId,
        user2Name: resolvedName,
        user2Avatar: partnerAvatar,
        giftId: params.gift.id,
        giftName: params.gift.nameAr || params.gift.name,
        giftIcon: params.gift.icon,
        giftImageUrl: params.gift.imageUrl || params.gift.videoUrl || '',
        addPoints: safeAdd,
        roomTitle: params.roomTitle || '',
      }),
    })
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json().catch(() => null)) as { cpBonds?: unknown } | null;
          if (data?.cpBonds && Array.isArray(data.cpBonds)) {
            setCpBonds(normalizeCpBonds(data.cpBonds));
          }
        }
      })
      .catch(() => {
        // fallback persisted locally
      });

    return createdOrUpdated;
  };

  const dissolveCpBond = (bondId: string) => {
    setCpBonds((prev) => prev.filter((b) => b.id !== bondId));
    void deleteCpBondFromSupabase(bondId);
    void fetch('/api/cp/bond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'remove',
        bondId,
        userId: currentUser.id,
      }),
    }).catch(() => {
      // ignore
    });
  };

  const deleteVoiceRoom = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!isAdminAccount && (!room || !isRoomOwner(room, currentUser.id))) return;

    closedRoomIdsRef.current.add(roomId);
    persistClosedRoomIds(closedRoomIdsRef.current);
    autoLockedRoomIdsRef.current.delete(roomId);
    persistAutoLockedRoomIds(autoLockedRoomIdsRef.current);

    if (activeRoomId === roomId) {
      setActiveRoomId(null);
      setActiveRoomMessages([]);
      setFlyingGift(null);
      setEntranceBanner(null);
    }

    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    void deleteRoomFromSupabase(roomId);
    void sendRoomLifecycleUpdate({
      action: 'delete',
      roomId,
      ownerId: currentUser.id,
    });
    if (isAdminAccount) {
      void sendAdminCommand('CLOSE_ROOM', { roomId });
    }
  };

  const adminCloseRoom = (roomId: string) => {
    closedRoomIdsRef.current.add(roomId);
    persistClosedRoomIds(closedRoomIdsRef.current);
    autoLockedRoomIdsRef.current.delete(roomId);
    persistAutoLockedRoomIds(autoLockedRoomIdsRef.current);

    if (activeRoomId === roomId) {
      setActiveRoomId(null);
      setActiveRoomMessages([]);
      setFlyingGift(null);
      setEntranceBanner(null);
    }
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    void deleteRoomFromSupabase(roomId);
    void sendRoomLifecycleUpdate({
      action: 'delete',
      roomId,
      ownerId: currentUser.id,
    });
    void sendAdminCommand('CLOSE_ROOM', { roomId });
  };

  const sendAdminCatalogMutation = React.useCallback(
    async (
      url: string,
      method: 'POST' | 'PUT' | 'DELETE',
      body?: unknown
    ): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> => {
      const headers = await getAdminAuthHeaders();
      if (!headers) {
        const msg = 'يرجى تسجيل الدخول بحساب المدير لمزامنة التعديلات لجميع المستخدمين.';
        setCloudMessage(msg);
        return { ok: false, error: msg };
      }

      const execFetch = async (hdrs: Record<string, string>) => {
        const res = await fetch(url, {
          method,
          credentials: 'include',
          headers: hdrs,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const contentType = res.headers.get('content-type') || '';
        const jsonData =
          contentType.includes('application/json')
            ? ((await res.json().catch(() => ({}))) as Record<string, unknown>)
            : {};
        return { res, contentType, jsonData };
      };

      try {
        let { res, contentType, jsonData } = await execFetch(headers);

        // If stored adm1 token is stale/expired (e.g. after server secret rotation), auto-refresh via Supabase Auth and retry once
        if (res.status === 401 || res.status === 403) {
          serverAdminSessionValidRef.current = false;
          setServerAdminSessionValid(false);
          const exchanged = await exchangeSupabaseForServerAdminSession();
          const retryHeaders = await getAdminAuthHeaders(!exchanged);
          if (retryHeaders && retryHeaders.Authorization !== headers.Authorization) {
            ({ res, contentType, jsonData } = await execFetch(retryHeaders));
          }
        }

        if (res.status === 404 || !contentType.includes('application/json')) {
          return {
            ok: false,
            error: 'تعذر الوصول إلى نقطة مزامنة السيرفر (404).',
          };
        }
        if (!res.ok) {
          const errMsg =
            (typeof jsonData.error === 'string' && jsonData.error) ||
            'تعذر مزامنة التعديل مع الخادم لجميع المستخدمين.';
          setCloudMessage(errMsg);
          return { ok: false, error: errMsg, data: jsonData };
        }
        serverAdminSessionValidRef.current = true;
        setServerAdminSessionValid(true);
        if (typeof jsonData.version === 'number') {
          lastServerVersionsRef.current.catalog = jsonData.version;
        }
        return { ok: true, data: jsonData };
      } catch {
        const msg = 'تعذر الاتصال بالخادم لمزامنة التعديل، يرجى المحاولة مرة أخرى.';
        setCloudMessage(msg);
        return { ok: false, error: msg };
      }
    },
    [getAdminAuthHeaders, exchangeSupabaseForServerAdminSession]
  );

  // When Admin logs in with a verified token, push any existing local real gifts/storeItems/backgrounds/emotes to Server Catalog
  const syncedCatalogKeyRef = React.useRef<string>('');
  useEffect(() => {
    if (!isAdminAccount) return;
    const syncKey = `${adminSession?.token || ''}|${supabaseUser?.uid || ''}|${
      serverAdminSessionValid ? '1' : '0'
    }`;
    if (!syncKey || syncKey === '||0' || syncedCatalogKeyRef.current === syncKey) return;
    const realLocalGifts = sanitizeRealGifts(gifts);
    const realLocalStore = sanitizeRealStoreItems(storeItems);
    const realLocalBgs = roomBackgrounds;
    const realLocalEmotes = roomEmotes;
    if (
      realLocalGifts.length === 0 &&
      realLocalStore.length === 0 &&
      realLocalBgs.length === 0 &&
      realLocalEmotes.length === 0
    ) {
      return;
    }
    syncedCatalogKeyRef.current = syncKey;
    void sendAdminCatalogMutation('/api/admin/catalog/sync', 'POST', {
      gifts: realLocalGifts,
      storeItems: realLocalStore,
      roomBackgrounds: realLocalBgs,
      roomEmotes: realLocalEmotes,
    }).then((result) => {
      if (result.ok && result.data) {
        handleServerCatalogPayload(result.data as Parameters<typeof handleServerCatalogPayload>[0]);
      } else if (!result.ok) {
        syncedCatalogKeyRef.current = '';
      }
    });
  }, [
    isAdminAccount,
    adminSession?.token,
    supabaseUser?.uid,
    serverAdminSessionValid,
    gifts,
    storeItems,
    roomBackgrounds,
    roomEmotes,
    sendAdminCatalogMutation,
    handleServerCatalogPayload,
  ]);

  const adminCreateRoomBackground = (bg: { nameAr: string; imageUrl: string }): RoomBackground => {
    const nowIso = new Date().toISOString();
    const newBg: RoomBackground = {
      id: `roombg_${Date.now()}`,
      nameAr: bg.nameAr.trim() || 'خلفية غرفة مخصصة',
      imageUrl: bg.imageUrl.trim(),
      createdAt: nowIso.slice(0, 10),
      updatedAt: nowIso,
    };
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedBackgroundIds: serverCatalogRef.current.deletedBackgroundIds.filter((id) => id !== newBg.id),
      roomBackgrounds: [newBg, ...serverCatalogRef.current.roomBackgrounds.filter((b) => b.id !== newBg.id)],
    };
    supabaseCatalogRef.current.roomBackgrounds = [
      newBg,
      ...supabaseCatalogRef.current.roomBackgrounds.filter((b) => b.id !== newBg.id),
    ];
    setRoomBackgrounds((prev) => [newBg, ...prev]);
    void saveRoomBackgroundToSupabase(newBg);
    void sendAdminCatalogMutation('/api/admin/catalog/backgrounds', 'POST', newBg);
    return newBg;
  };

  const adminDeleteRoomBackground = (bgId: string) => {
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedBackgroundIds: Array.from(new Set([bgId, ...serverCatalogRef.current.deletedBackgroundIds])),
      roomBackgrounds: serverCatalogRef.current.roomBackgrounds.filter((b) => b.id !== bgId),
    };
    supabaseCatalogRef.current.roomBackgrounds = supabaseCatalogRef.current.roomBackgrounds.filter(
      (b) => b.id !== bgId
    );
    setRoomBackgrounds((prev) => prev.filter((b) => b.id !== bgId));
    void deleteRoomBackgroundFromSupabase(bgId);
    void sendAdminCatalogMutation(
      `/api/admin/catalog/backgrounds/${encodeURIComponent(bgId)}`,
      'DELETE'
    );
  };

  const roomEmotesRef = React.useRef<RoomEmote[]>(roomEmotes);
  roomEmotesRef.current = roomEmotes;

  const normalizeEmoteUrlInput = (raw: string): string => {
    let trimmed = raw.trim();
    if (trimmed.startsWith('//')) trimmed = `https:${trimmed}`;
    else if (/^https:\/\//i.test(trimmed)) trimmed = `https://${trimmed.slice(8)}`;
    else if (/^http:\/\//i.test(trimmed)) trimmed = `http://${trimmed.slice(7)}`;
    return trimmed;
  };

  const adminSaveRoomEmotes = async (
    explicitList?: RoomEmote[]
  ): Promise<{ ok: boolean; error?: string }> => {
    const rawList = explicitList ?? roomEmotesRef.current;
    const listToSave = rawList.map((em) => ({
      ...em,
      url: normalizeEmoteUrlInput(em.url || ''),
    }));
    roomEmotesRef.current = listToSave;
    setRoomEmotes(listToSave);
    safeStorageSet('auravoice_room_emotes_v1', JSON.stringify(listToSave), true);
    listToSave.forEach((em) => void saveRoomEmoteToSupabase(em));
    const res = await sendAdminCatalogMutation('/api/admin/catalog/sync', 'POST', {
      roomEmotes: listToSave,
    });
    if (res.ok && res.data) {
      handleServerCatalogPayload(res.data as Parameters<typeof handleServerCatalogPayload>[0]);
      return { ok: true };
    }
    return {
      ok: false,
      error: res.error || 'تعذر حفظ الإيموشن على السيرفر — يرجى تأكيد جلسة المدير.',
    };
  };

  const adminCreateRoomEmote = (
    emote: {
      nameAr: string;
      url: string;
      category?: string;
    },
    options?: { deferServerSync?: boolean }
  ): RoomEmote => {
    const nowIso = new Date().toISOString();
    const cleanUrl = normalizeEmoteUrlInput(emote.url);
    const newEmote: RoomEmote = {
      id: `emote_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nameAr: emote.nameAr.trim() || 'إيموشن متحرك',
      url: cleanUrl,
      category: emote.category?.trim() || 'متحرك',
      createdAt: nowIso.slice(0, 10),
      updatedAt: nowIso,
    };
    const nextList = [newEmote, ...roomEmotesRef.current.filter((e) => e.id !== newEmote.id)];
    roomEmotesRef.current = nextList;
    safeStorageSet('auravoice_room_emotes_v1', JSON.stringify(nextList), true);
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedEmoteIds: serverCatalogRef.current.deletedEmoteIds.filter((id) => id !== newEmote.id),
      roomEmotes: [newEmote, ...serverCatalogRef.current.roomEmotes.filter((e) => e.id !== newEmote.id)],
    };
    setRoomEmotes(nextList);
    void saveRoomEmoteToSupabase(newEmote);
    if (!options?.deferServerSync) {
      void sendAdminCatalogMutation('/api/admin/catalog/emotes', 'POST', newEmote);
    }
    return newEmote;
  };

  const adminDeleteRoomEmote = (emoteId: string) => {
    const nextList = roomEmotesRef.current.filter((e) => e.id !== emoteId);
    roomEmotesRef.current = nextList;
    safeStorageSet('auravoice_room_emotes_v1', JSON.stringify(nextList), true);
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedEmoteIds: Array.from(new Set([emoteId, ...serverCatalogRef.current.deletedEmoteIds])),
      roomEmotes: serverCatalogRef.current.roomEmotes.filter((e) => e.id !== emoteId),
    };
    setRoomEmotes(nextList);
    void deleteRoomEmoteFromSupabase(emoteId);
    void sendAdminCatalogMutation(`/api/admin/catalog/emotes/${encodeURIComponent(emoteId)}`, 'DELETE');
  };

  const adminCreateGift = (gift: GiftItem) => {
    const stampedGift: GiftItem = { ...gift, updatedAt: new Date().toISOString() };
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedGiftIds: serverCatalogRef.current.deletedGiftIds.filter((id) => id !== stampedGift.id),
      gifts: [
        stampedGift,
        ...serverCatalogRef.current.gifts.filter(
          (g) => g.id !== stampedGift.id && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID
        ),
      ],
    };
    supabaseCatalogRef.current.gifts = [
      stampedGift,
      ...supabaseCatalogRef.current.gifts.filter(
        (g) => g.id !== stampedGift.id && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID
      ),
    ];
    setGifts((prev) => [
      stampedGift,
      ...prev.filter((g) => g.id !== stampedGift.id && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID),
    ]);
    void saveGiftToSupabase(stampedGift).then((savedSb) => {
      if (savedSb) {
        setCloudMessage(`تم حفظ الهدية (${stampedGift.nameAr}) في Supabase (${SUPABASE_PROJECT_ID}) ونشرها في صندوق الهدايا فوراً.`);
      }
    });
    void sendAdminCatalogMutation('/api/admin/catalog/gifts', 'POST', stampedGift).then((res) => {
      if (res.ok) {
        setCloudMessage('تم حفظ الهدية على السيرفر و Supabase ونشرها في صندوق الهدايا لجميع المستخدمين فوراً.');
      }
    });
  };

  const adminUpdateGift = (giftId: string, updates: Partial<GiftItem>) => {
    const nowIso = new Date().toISOString();
    const stampedUpdates: Partial<GiftItem> = { ...updates, updatedAt: nowIso };
    const currentGift = gifts.find((g) => g.id === giftId);
    const mergedGift = currentGift ? { ...currentGift, ...stampedUpdates } : undefined;
    if (giftId !== STARTER_DEFAULT_GIFT_ID && currentGift) {
      serverCatalogRef.current = {
        ...serverCatalogRef.current,
        gifts: serverCatalogRef.current.gifts.map((g) =>
          g.id === giftId ? { ...g, ...stampedUpdates } : g
        ),
      };
      supabaseCatalogRef.current.gifts = supabaseCatalogRef.current.gifts.map((g) =>
        g.id === giftId ? { ...g, ...stampedUpdates } : g
      );
    }
    setGifts((prev) =>
      prev.map((g) => {
        if (g.id === giftId) {
          const updated = { ...g, ...stampedUpdates };
          return updated;
        }
        return g;
      })
    );
    if (giftId !== STARTER_DEFAULT_GIFT_ID) {
      if (mergedGift) {
        void saveGiftToSupabase(mergedGift);
      }
      void sendAdminCatalogMutation(
        `/api/admin/catalog/gifts/${encodeURIComponent(giftId)}`,
        'PUT',
        mergedGift || stampedUpdates
      );
    }
  };

  const adminDeleteGift = (giftId: string) => {
    if (giftId === STARTER_DEFAULT_GIFT_ID) return;
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedGiftIds: Array.from(new Set([giftId, ...serverCatalogRef.current.deletedGiftIds])),
      gifts: serverCatalogRef.current.gifts.filter(
        (g) => g.id !== giftId && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID
      ),
    };
    supabaseCatalogRef.current.gifts = supabaseCatalogRef.current.gifts.filter(
      (g) => g.id !== giftId && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID
    );
    setGifts((prev) => {
      const remaining = prev.filter(
        (g) => g.id !== giftId && !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID
      );
      return remaining.length > 0 ? remaining : [STARTER_DEFAULT_GIFT];
    });
    void deleteGiftFromSupabase(giftId);
    void sendAdminCatalogMutation(`/api/admin/catalog/gifts/${encodeURIComponent(giftId)}`, 'DELETE');
  };

  const adminCreateStoreItem = (item: StoreItem) => {
    const stampedItem: StoreItem = { ...item, updatedAt: new Date().toISOString() };
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedStoreIds: serverCatalogRef.current.deletedStoreIds.filter((id) => id !== stampedItem.id),
      storeItems: [
        stampedItem,
        ...serverCatalogRef.current.storeItems.filter((i) => i.id !== stampedItem.id),
      ],
    };
    supabaseCatalogRef.current.storeItems = [
      stampedItem,
      ...supabaseCatalogRef.current.storeItems.filter((i) => i.id !== stampedItem.id),
    ];
    setStoreItems((prev) => [stampedItem, ...prev.filter((i) => i.id !== stampedItem.id)]);
    void saveStoreItemToSupabase(stampedItem);
    void sendAdminCatalogMutation('/api/admin/catalog/store-items', 'POST', stampedItem);
  };

  const adminUpdateStoreItem = (itemId: string, updates: Partial<StoreItem>) => {
    const nowIso = new Date().toISOString();
    const stampedUpdates: Partial<StoreItem> = { ...updates, updatedAt: nowIso };
    const currentItem = storeItems.find((item) => item.id === itemId);
    const mergedItem = currentItem ? { ...currentItem, ...stampedUpdates } : undefined;
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      storeItems: serverCatalogRef.current.storeItems.map((item) =>
        item.id === itemId ? { ...item, ...stampedUpdates } : item
      ),
    };
    supabaseCatalogRef.current.storeItems = supabaseCatalogRef.current.storeItems.map((item) =>
      item.id === itemId ? { ...item, ...stampedUpdates } : item
    );
    setStoreItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const updated = { ...item, ...stampedUpdates };
          return updated;
        }
        return item;
      })
    );
    if (mergedItem) {
      void saveStoreItemToSupabase(mergedItem);
    }
    void sendAdminCatalogMutation(
      `/api/admin/catalog/store-items/${encodeURIComponent(itemId)}`,
      'PUT',
      mergedItem || stampedUpdates
    );
  };

  const adminDeleteStoreItem = (itemId: string) => {
    serverCatalogRef.current = {
      ...serverCatalogRef.current,
      deletedStoreIds: Array.from(new Set([itemId, ...serverCatalogRef.current.deletedStoreIds])),
      storeItems: serverCatalogRef.current.storeItems.filter((item) => item.id !== itemId),
    };
    supabaseCatalogRef.current.storeItems = supabaseCatalogRef.current.storeItems.filter(
      (item) => item.id !== itemId
    );
    setStoreItems((prev) => prev.filter((item) => item.id !== itemId));
    void deleteStoreItemFromSupabase(itemId);
    void sendAdminCatalogMutation(
      `/api/admin/catalog/store-items/${encodeURIComponent(itemId)}`,
      'DELETE'
    );
  };

  const adminCreateAgent = (agentData: Partial<RechargeAgent>) => {
    const ownerUser: User | undefined = agentData.ownerUserId
      ? users.find((u) => u.id === agentData.ownerUserId)
      : agentData.ownerUserCode
      ? users.find((u) => u.userCode === agentData.ownerUserCode)
      : undefined;
    const newAgent: RechargeAgent = {
      id: `agent_${Date.now()}`,
      agentCode: `AGENT-${Math.floor(100 + Math.random() * 900)}`,
      name: agentData.name?.trim() || (ownerUser ? `وكالة ${ownerUser.displayName}` : 'وكالة شحن جديدة'),
      phone: agentData.phone || (ownerUser ? `ID: ${ownerUser.userCode}` : ''),
      avatar: ownerUser?.avatar || agentData.avatar || '/logo.png',
      balanceCoins: Math.max(0, Number(agentData.balanceCoins) || 0),
      totalRechargedCoins: 0,
      totalOperations: 0,
      commissionEarnedCoins: 0,
      commissionRate: agentData.commissionRate ?? 5,
      status: 'active',
      ownerUserId: ownerUser?.id || agentData.ownerUserId || undefined,
      ownerUserCode: ownerUser?.userCode || agentData.ownerUserCode || undefined,
    };
    setAgents((prev) => [newAgent, ...prev]);
    void saveAgentToSupabase(newAgent);
    void sendAdminCommand('CREATE_AGENT', { agent: newAgent });
  };

  const adminTopupAgent = (agentId: string, coins: number) => {
    const targetAgent = agents.find((a) => a.id === agentId);
    const updatedAgent = targetAgent
      ? { ...targetAgent, balanceCoins: targetAgent.balanceCoins + coins }
      : null;

    setAgents((prev) =>
      prev.map((a) => {
        if (a.id === agentId) {
          const updated = { ...a, balanceCoins: a.balanceCoins + coins };
          return updated;
        }
        return a;
      })
    );
    if (updatedAgent) {
      void saveAgentToSupabase(updatedAgent);
      void sendAdminCommand('TOPUP_AGENT', { agent: updatedAgent });
    }
  };

  const adminUpdateAgencyStatus = (agencyId: string, status: 'active' | 'pending' | 'suspended') => {
    setAgencies((prev) =>
      prev.map((a) => {
        if (a.id === agencyId) {
          const updated = { ...a, status };
          void saveAgencyToSupabase(updated);
          return updated;
        }
        return a;
      })
    );
    void sendAdminCommand('UPDATE_AGENCY_STATUS', { agencyId, status });
  };

  const adminZeroUserAccount = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const zeroed: User = {
          ...u,
          coins: 0,
          diamonds: 0,
          vipLevel: 0,
          level: 1,
          activeFrameId: '',
          activeEntranceId: '',
          activeBadgeId: '',
          activeBadgeIds: [],
          activeBubbleId: '',
          activeProfileCardId: '',
        };
        void saveUserToSupabase(zeroed);
        return zeroed;
      })
    );
    setRooms((prev) =>
      prev.map((r) => ({
        ...r,
        seats: r.seats.map((s) =>
          s.userId === userId ? { ...s, vipLevel: 0, level: 1, activeFrameId: '' } : s
        ),
      }))
    );
    setOwnedStoreInventory((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
    if (userId === currentUser.id) {
      setBagGifts({});
    }
    void saveUserInventoryToSupabase(userId, { bagGifts: {}, ownedStoreItems: {} });
    void sendAdminCommand('ZERO_USER_ACCOUNT', { userId });
    setCloudMessage('تم تصفير رصيد وحقيبة ومستوى الحساب بنجاح.');
  };

  const stampLocalResetWatermark = (kind: 'full' | 'charisma' | 'messages' | 'balances') => {
    try {
      const nowMs = Date.now();
      const raw = localStorage.getItem('auravoice_reset_watermarks_v1');
      const marks = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      marks[kind] = nowMs;
      if (kind === 'full') {
        marks.charisma = nowMs;
        marks.messages = nowMs;
        marks.balances = nowMs;
      }
      localStorage.setItem('auravoice_reset_watermarks_v1', JSON.stringify(marks));
    } catch {
      // ignore
    }
  };

  const adminClearAllMessages = () => {
    executeLocalMessagesClear();
    stampLocalResetWatermark('messages');
    void sendAdminCommand('CLEAR_ALL_MESSAGES', {});
    setCloudMessage('تم حذف وتصفير جميع الرسائل والمحادثات داخل التطبيق بنجاح.');
  };

  const adminResetMonthlyCharisma = () => {
    executeLocalCharismaReset();
    stampLocalResetWatermark('charisma');
    rooms.forEach((r) => {
      void saveRoomToSupabase({
        ...r,
        totalDiamondsEarned: 0,
        seats: r.seats.map((s) => ({ ...s, heartPoints: 0 })),
      });
    });
    users.forEach((u) => {
      void saveUserToSupabase({
        ...u,
        diamonds: 0,
        likesCount: 0,
        visitorsCount: 0,
      });
    });
    void sendAdminCommand('RESET_MONTHLY_CHARISMA', {});
    setCloudMessage('تم تصفير الكاريزما ونقاط المايكات وترتيب المتصدرين بنجاح.');
  };

  const adminResetAllBalances = () => {
    executeLocalBalancesReset();
    stampLocalResetWatermark('balances');
    users.forEach((u) => {
      void saveUserToSupabase({
        ...u,
        coins: 0,
        diamonds: 0,
      });
      void saveUserInventoryToSupabase(u.id, {
        bagGifts: {},
        ownedStoreItems: ownedStoreInventory[u.id] || {},
      });
    });
    void sendAdminCommand('RESET_ALL_BALANCES', {});
    setCloudMessage('تم تصفير جميع الكوينزات والألماس وحقائب الهدايا والسجلات المالية بنجاح.');
  };

  const adminResetEverything = () => {
    executeLocalFullReset();
    stampLocalResetWatermark('full');
    users.forEach((u) => {
      void saveUserToSupabase({
        ...u,
        coins: 0,
        diamonds: 0,
        vipLevel: 0,
        level: 1,
        followersCount: 0,
        followingCount: 0,
        friendsCount: 0,
        likesCount: 0,
        visitorsCount: 0,
        activeFrameId: '',
        activeEntranceId: '',
        activeBadgeId: '',
        activeBadgeIds: [],
        activeBubbleId: '',
        activeProfileCardId: '',
      });
      void saveUserInventoryToSupabase(u.id, { bagGifts: {}, ownedStoreItems: {} });
    });
    rooms.forEach((r) => {
      void saveRoomToSupabase({
        ...r,
        totalDiamondsEarned: 0,
        seats: r.seats.map((s) => ({
          ...s,
          heartPoints: 0,
          vipLevel: 0,
          level: 1,
          activeFrameId: '',
        })),
      });
    });
    void sendAdminCommand('RESET_ALL_APP_DATA', {});
    setCloudMessage('تم التصفير الشامل للكاريزما، المتصدرين، الرسائل، الكوينزات، الألماس، الحقائب وكل الإحصائيات بنجاح.');
  };

  const adminDeleteUserAccount = (userId: string) => {
    deletedUserIdsRef.current.add(userId);
    try {
      localStorage.setItem(
        'auravoice_deleted_users_v1',
        JSON.stringify(Array.from(deletedUserIdsRef.current).slice(-500))
      );
      const localAccounts = readLocalAccounts().filter((acc) => acc.uid !== userId);
      writeLocalAccounts(localAccounts);
    } catch {
      // ignore
    }

    const remainingUsers = users.filter((u) => u.id !== userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setAdminUserIds((prev) => {
      if (!prev.includes(userId)) return prev;
      const next = prev.filter((id) => id !== userId);
      void saveAdminUserIdsToSupabase(next);
      return next;
    });
    setRooms((prev) =>
      prev
        .filter((r) => r.ownerId !== userId)
        .map((r) => ({
          ...r,
          moderators: r.moderators.filter((id) => id !== userId),
          bannedUserIds: r.bannedUserIds.filter((id) => id !== userId),
          seats: r.seats.map((s) =>
            s.userId === userId
              ? {
                  index: s.index,
                  userId: null,
                  heartPoints: 0,
                  isMuted: false,
                  isLocked: s.isLocked,
                  isReserved: false,
                  isSpeaking: false,
                  audioLevel: 0,
                }
              : s
          ),
        }))
    );
    setOwnedStoreInventory((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
    if (userId === currentUserId) {
      setCurrentUserId(remainingUsers[0]?.id || GUEST_FALLBACK_USER.id);
    }
    if (authUser?.uid === userId && !adminSessionRef.current) {
      void signOutCloud();
    }
    void deleteUserFromSupabase(userId);
    void sendAdminCommand('DELETE_USER_ACCOUNT', { userId });
    setCloudMessage('تم حذف الحساب نهائياً من النظام.');
  };

  const adminGrantFullAdmin = (userId: string): { ok: boolean; message: string } => {
    const cleanId = (userId || '').trim();
    if (!cleanId || deletedUserIdsRef.current.has(cleanId)) {
      return { ok: false, message: 'تعذر العثور على الحساب المطلوب.' };
    }
    const targetUser = users.find((u) => u.id === cleanId);
    if (!targetUser) {
      return { ok: false, message: 'الحساب غير موجود في قائمة المستخدمين.' };
    }
    if (adminUserIds.includes(cleanId)) {
      return {
        ok: true,
        message: `الحساب (${targetUser.displayName}) يمتلك صلاحية الأدمن الكامل بالفعل.`,
      };
    }
    const nextIds = [cleanId, ...adminUserIds].slice(0, 100);
    setAdminUserIds(nextIds);
    void saveAdminUserIdsToSupabase(nextIds);
    void sendAdminCommand('GRANT_FULL_ADMIN', { userId: cleanId });
    const msg = `تم منح (${targetUser.displayName} - ID: ${targetUser.userCode}) صلاحية الأدمن الكامل في لوحة التحكم!`;
    setCloudMessage(msg);
    return { ok: true, message: msg };
  };

  const adminRevokeFullAdmin = (userId: string): { ok: boolean; message: string } => {
    const cleanId = (userId || '').trim();
    if (!cleanId) {
      return { ok: false, message: 'معرّف الحساب غير صالح.' };
    }
    const isMasterSession =
      Boolean(adminSessionRef.current) ||
      Boolean(supabaseUser?.email && ADMIN_EMAILS.has(supabaseUser.email.trim().toLowerCase()));
    if (!isMasterSession && (cleanId === currentUser.id || cleanId === supabaseUser?.uid)) {
      return {
        ok: false,
        message: 'لا يمكنك سحب صلاحية الأدمن الكامل من حسابك النشط حالياً.',
      };
    }
    const targetUser = users.find((u) => u.id === cleanId);
    const nextIds = adminUserIds.filter((id) => id !== cleanId);
    setAdminUserIds(nextIds);
    void saveAdminUserIdsToSupabase(nextIds);
    void sendAdminCommand('REVOKE_FULL_ADMIN', { userId: cleanId });
    const msg = `تم سحب صلاحية الأدمن الكامل من (${targetUser?.displayName || cleanId}).`;
    setCloudMessage(msg);
    return { ok: true, message: msg };
  };

  const adminCreateBettingGame = (gameData: {
    nameAr: string;
    nameEn?: string;
    coverUrl?: string;
    winRatePercent: number;
    enabled?: boolean;
    engine?: BettingGameEngine;
    foodWheelConfig?: BettingGameConfig['foodWheelConfig'];
    fruitJackpotConfig?: BettingGameConfig['fruitJackpotConfig'];
    worldCupConfig?: BettingGameConfig['worldCupConfig'];
    lucky77Config?: BettingGameConfig['lucky77Config'];
    rouletteConfig?: BettingGameConfig['rouletteConfig'];
    dynastyConfig?: BettingGameConfig['dynastyConfig'];
  }): BettingGameConfig => {
    const nowIso = new Date().toISOString();
    const chosenEngine: BettingGameEngine = normalizeBettingEngine(gameData.engine);
    const defaultMetaByEngine: Record<BettingGameEngine, { ar: string; en: string }> = {
      fruit_wheel_77: { ar: 'عجلة الفواكه 77', en: 'Fruit Wheel 77' },
      fish_hunter: { ar: 'صائد الأسماك الملكي', en: 'Fish Hunter' },
      golden_food_wheel: { ar: 'عجلة الأطعمة الذهبية', en: 'Golden Food Wheel' },
      fruit_jackpot_arcade: { ar: 'جاكبوت الفواكه', en: 'Fruit Jackpot Arcade' },
      world_cup_arena: { ar: 'بطولة كأس العالم', en: 'World Cup Arena' },
      lucky_fruit_wheel_77: { ar: 'عجلة الحظ 77 الملكية', en: 'Lucky Fruit Wheel 77' },
      royal_roulette: { ar: 'الروليت الملكي', en: 'Royal Roulette' },
      dynasty_clash: { ar: 'صراع الممالك', en: 'Dynasty Clash' },
    };
    const defaultMeta = defaultMetaByEngine[chosenEngine];
    const newGame: BettingGameConfig = {
      id: `game_${Date.now()}`,
      nameAr: gameData.nameAr.trim() || defaultMeta.ar,
      nameEn: gameData.nameEn?.trim() || defaultMeta.en,
      coverUrl: gameData.coverUrl?.trim() || '',
      winRatePercent: Math.min(100, Math.max(0, Math.round(gameData.winRatePercent))),
      enabled: gameData.enabled !== false,
      engine: chosenEngine,
      ...(chosenEngine === 'golden_food_wheel'
        ? {
            foodWheelConfig: gameData.foodWheelConfig || {
              bettingDurationSec: 20,
              chips: [2000, 10000, 50000, 100000],
              specialEnabled: true,
              pizzaWeight: 1.5,
              saladWeight: 2.2,
              multipliers: {
                sausage: 10,
                chicken: 15,
                shrimp: 25,
                steak: 45,
                tomato: 5,
                radish: 5,
                mushroom: 5,
                corn: 5,
              },
            },
          }
        : {}),
      ...(chosenEngine === 'fruit_jackpot_arcade'
        ? {
            fruitJackpotConfig: gameData.fruitJackpotConfig || {
              maxFruitSelections: 6,
              bonusChance: 15,
              roundDuration: 15,
              jackpotBasePool: 2893571,
            },
          }
        : {}),
      ...(chosenEngine === 'world_cup_arena'
        ? {
            worldCupConfig: gameData.worldCupConfig || {
              roundDuration: 20,
              jackpotChance: 9,
              jackpotBasePool: 13526242,
              multipliers: {
                es: 4,
                br: 4,
                pt: 6,
                ma: 6,
                fr: 10,
                ar: 10,
                de: 20,
                sa: 20,
              },
            },
          }
        : {}),
      ...(chosenEngine === 'lucky_fruit_wheel_77'
        ? {
            lucky77Config: gameData.lucky77Config || {
              bettingDurationSec: 15,
              lucky77BonusChance: 15,
              multipliers: {
                watermelon: 2,
                seven: 8,
                plum: 2,
              },
            },
          }
        : {}),
      ...(chosenEngine === 'royal_roulette'
        ? {
            rouletteConfig: gameData.rouletteConfig || {
              bettingDurationSec: 15,
              zeroMultiplier: 36,
              dozenMultiplier: 3,
              evenMoneyMultiplier: 2,
            },
          }
        : {}),
      ...(chosenEngine === 'dynasty_clash'
        ? {
            dynastyConfig: gameData.dynastyConfig || {
              roundDurationSec: 20,
              maxBetSlots: 2,
              multiplier: 2.9,
              minBet: 100,
              maxBet: 500000,
              distributionMode: 'direct_global',
              commanderRates: {
                cao_cao: 12,
                liu_bei: 12,
                sun_quan: 11,
              },
            },
          }
        : {}),
      createdAt: nowIso.slice(0, 10),
      updatedAt: nowIso,
    };
    setBettingGames((prev) => {
      const next = [newGame, ...prev];
      void saveBettingGamesToSupabase(next);
      void sendAdminCommand('UPDATE_BETTING_GAMES', { games: next });
      return next;
    });
    return newGame;
  };

  const adminUpdateBettingGame = (gameId: string, updates: Partial<BettingGameConfig>) => {
    const nowIso = new Date().toISOString();
    setBettingGames((prev) => {
      const next = prev.map((g) =>
        g.id === gameId
          ? {
              ...g,
              ...updates,
              ...(typeof updates.winRatePercent === 'number'
                ? { winRatePercent: Math.min(100, Math.max(0, Math.round(updates.winRatePercent))) }
                : {}),
              updatedAt: nowIso,
            }
          : g
      );
      void saveBettingGamesToSupabase(next);
      void sendAdminCommand('UPDATE_BETTING_GAMES', { games: next });
      return next;
    });
  };

  const adminDeleteBettingGame = (gameId: string) => {
    deletedGameIdsRef.current.add(gameId);
    try {
      localStorage.setItem(
        'auravoice_deleted_games_v1',
        JSON.stringify(Array.from(deletedGameIdsRef.current).slice(-50))
      );
    } catch {
      // ignore
    }
    setBettingGames((prev) => {
      const next = prev.filter((g) => g.id !== gameId);
      void saveBettingGamesToSupabase(next);
      void sendAdminCommand('UPDATE_BETTING_GAMES', { games: next });
      return next;
    });
  };

  const applyGameRoundResult = (params: {
    betCoins: number;
    winCoins: number;
    gameName: string;
  }): { coins: number } => {
    const betCoins = Math.max(0, Math.round(params.betCoins));
    const winCoins = Math.max(0, Math.round(params.winCoins));
    const delta = winCoins - betCoins;
    let resultingCoins = Math.max(0, currentUser.coins + delta);

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === currentUser.id) {
          resultingCoins = Math.max(0, u.coins + delta);
          const updated = { ...u, coins: resultingCoins };
          void saveUserToSupabase(updated);
          syncUserToServer(updated.id, { profilePatch: { coins: resultingCoins } });
          return updated;
        }
        return u;
      })
    );

    const now = Date.now();
    const txs: Transaction[] = [];
    if (betCoins > 0) {
      txs.push({
        id: `tx_gbet_${now}`,
        userId: currentUser.id,
        userName: currentUser.displayName,
        type: 'game_bet',
        coinsDelta: -betCoins,
        diamondsDelta: 0,
        details: `مشاركة رهان في (${params.gameName})`,
        timestamp: new Date(now).toISOString().replace('T', ' ').slice(0, 16),
        status: 'completed',
      });
    }
    if (winCoins > 0) {
      txs.push({
        id: `tx_gwin_${now + 1}`,
        userId: currentUser.id,
        userName: currentUser.displayName,
        type: 'game_win',
        coinsDelta: winCoins,
        diamondsDelta: 0,
        details: `فوز في (${params.gameName}) +${winCoins.toLocaleString()} كوينز`,
        timestamp: new Date(now).toISOString().replace('T', ' ').slice(0, 16),
        status: 'completed',
      });
    }
    if (txs.length > 0) {
      setTransactions((prev) => [...txs, ...prev]);
      txs.forEach((tx) => void saveTransactionToSupabase(tx));
    }
    return { coins: resultingCoins };
  };

  // Phone / Hardware Back Button History API Navigation Layer
  const activeModalRef = React.useRef(activeModal);
  activeModalRef.current = activeModal;
  const currentViewRef = React.useRef(currentView);
  currentViewRef.current = currentView;
  const activeTabRef = React.useRef(activeTab);
  activeTabRef.current = activeTab;
  const historySentinelRef = React.useRef(false);

  const ensureBackSentinel = React.useCallback(() => {
    if (typeof window === 'undefined' || historySentinelRef.current) return;
    try {
      window.history.pushState({ auraNav: true }, '');
      historySentinelRef.current = true;
    } catch {
      // ignore in restricted environments
    }
  }, []);

  useEffect(() => {
    const hasLayer =
      activeModal !== 'none' ||
      (activeRoomId !== null && !isRoomMinimized) ||
      currentView !== 'user_app' ||
      activeTab !== 'room';
    if (hasLayer) {
      ensureBackSentinel();
    }
  }, [activeModal, activeRoomId, isRoomMinimized, currentView, activeTab, ensureBackSentinel]);

  const leaveRoomRef = React.useRef(leaveRoom);
  leaveRoomRef.current = leaveRoom;
  const isRoomMinimizedRef = React.useRef(isRoomMinimized);
  isRoomMinimizedRef.current = isRoomMinimized;

  useEffect(() => {
    const onLayerOpened = () => {
      ensureBackSentinel();
    };
    const onPopState = () => {
      historySentinelRef.current = false;
      const backEvent = new CustomEvent('auravoice:back', { cancelable: true });
      window.dispatchEvent(backEvent);
      if (backEvent.defaultPrevented) {
        return;
      }
      if (activeModalRef.current !== 'none') {
        setActiveModal('none');
        return;
      }
      if (activeRoomIdRef.current !== null && !isRoomMinimizedRef.current) {
        leaveRoomRef.current();
        return;
      }
      if (currentViewRef.current !== 'user_app') {
        setCurrentViewRaw('user_app');
        return;
      }
      if (activeTabRef.current !== 'room') {
        setActiveTab('room');
        return;
      }
    };
    window.addEventListener('auravoice:layer-opened', onLayerOpened);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('auravoice:layer-opened', onLayerOpened);
      window.removeEventListener('popstate', onPopState);
    };
  }, [ensureBackSentinel]);

  // Soundboard Trigger
  const triggerSoundboard = (type: 'applause' | 'oud' | 'fanfare' | 'roar' | 'magic') => {
    if (type === 'applause') sound.playApplause();
    else if (type === 'oud') sound.playOudSample();
    else sound.playGiftSound(type);

    if (activeRoom) {
      const msg: RoomChatMessage = {
        id: `msg_${Date.now()}`,
        roomId: activeRoom.id,
        senderId: currentUser.id,
        senderName: currentUser.displayName,
        senderAvatar: currentUser.avatar,
        vipLevel: currentUser.vipLevel,
        level: currentUser.level,
        isSystem: true,
        text: `قام ${currentUser.displayName} بتشغيل مؤثر صوتي (${type === 'applause' ? 'تصفيق حار 👏' : type === 'oud' ? 'تقاسيم عود 🎶' : type})`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setActiveRoomMessages((prev) => [...prev, msg]);
    }
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        currentView,
        setCurrentView,
        isAdminAccount,
        adminEmail: adminSession?.email || adminAuthStatus?.emailHint || ADMIN_EMAIL,
        adminSession,
        adminUserIds,
        adminGrantFullAdmin,
        adminRevokeFullAdmin,
        adminAuthStatus,
        serverAdminSessionValid,
        refreshAdminAuthStatus,
        claimAdminEmailAccount,
        loginAdminEmailAccount,
        updateAdminEmailCredentials,
        activeTab,
        setActiveTab,
        currentUser,
        users,
        rooms,
        roomBackgrounds,
        roomEmotes,
        activeRoom,
        activeRoomMessages,
        gifts,
        vipTiers,
        heroBanners,
        cpConfig,
        cpBonds,
        isCpTriggerGift,
        setDesignatedCpGift,
        upsertCpBond,
        dissolveCpBond,
        storeItems: storeItemsWithVip,
        agencies,
        agents,
        staff,
        transactions,
        flyingGift,
        entranceBanner,
        luckyConfig,
        updateLuckyConfig,
        rocketLevels,
        updateRocketLevels,
        agoraConfig,
        updateAgoraConfig,
        bagGifts,
        addBagGifts,
        consumeBagGift,
        globalJackpotBanner,
        triggerGlobalJackpotBanner,
        stripsConfig,
        globalGiftStripEvent,
        triggerGlobalGiftStrip,
        adminSaveStripsConfig,
        adminResetStripsConfig,
        adminUploadMediaFile,
        evaluateLuckyGiftWin,
        activeModal,
        setActiveModal,
        socialPosts,
        createSocialPost,
        toggleLikeSocialPost,
        commentSocialPost,
        dailyCheckInDays,
        lastCheckInDate,
        claimDailyCheckIn,
        viewingProfileUser,
        setViewingProfileUser,
        isRoomOwner,
        isRoomModerator,
        canManageRoom,
        joinRoom,
        isRoomMinimized,
        minimizeRoom,
        reopenMinimizedRoom,
        leaveRoom,
        deleteVoiceRoom,
        takeSeat,
        leaveSeat,
        toggleMic,
        toggleSeatLock,
        toggleAllSeatsLock,
        toggleSeatMuteByModerator,
        kickUserFromSeat,
        clearSeatHeartPoints,
        toggleRoomModerator,
        adminToggleRoomModerator,
        banUserFromRoom,
        unbanUserFromRoom,
        updateRoomPrivacySettings,
        sendRoomMessage,
        appendRoomMessage,
        sendGift,
        triggerFlyingGift,
        rechargeCoins,
        agentRechargeUser,
        purchaseVip,
        ownedStoreItems,
        isStoreItemOwned,
        purchaseStoreItem,
        equipInventoryItem,
        triggerEntranceEffect,
        clearEntranceBanner,
        convertDiamondsToCoins,
        requestWithdrawal,
        createVoiceRoom,
        updateUserProfile,
        adminAddBalance,
        adminToggleBan,
        adminToggleMute,
        adminSetVipLevel,
        adminSaveVipTiers,
        adminResetVipTiers,
        adminSaveHeroBanners,
        adminResetHeroBanners,
        adminCloseRoom,
        adminCreateRoomBackground,
        adminDeleteRoomBackground,
        adminCreateRoomEmote,
        adminSaveRoomEmotes,
        adminDeleteRoomEmote,
        adminCreateGift,
        adminUpdateGift,
        adminDeleteGift,
        adminCreateStoreItem,
        adminUpdateStoreItem,
        adminDeleteStoreItem,
        adminCreateAgent,
        adminTopupAgent,
        adminUpdateAgencyStatus,
        adminZeroUserAccount,
        adminDeleteUserAccount,
        adminClearAllMessages,
        adminResetMonthlyCharisma,
        adminResetAllBalances,
        adminResetEverything,
        bettingGames,
        adminCreateBettingGame,
        adminUpdateBettingGame,
        adminDeleteBettingGame,
        applyGameRoundResult,
        switchUserIdentity,
        triggerSoundboard,
        authUser,
        supabaseUser,
        supabaseStatus,
        refreshSupabaseConnection,
        syncAllDataToSupabase,
        resendSupabaseVerification,
        reloadSupabaseAuthStatus,
        authReady,
        authLoading,
        authError,
        clearAuthError,
        guestAccessBypass,
        enterAsGuestDemo,
        returnToAuthScreen,
        cloudMessage,
        registerWithEmailProfile,
        loginWithEmail,
        loginWithGoogle,
        publishRoomLiveEvent,
        subscribeRoomLiveEvents,
        signOutCloud,
        purgeMockCatalogs,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
