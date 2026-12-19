export type Language = 'ar' | 'en' | 'zh' | 'hi' | 'id' | 'fil';

export type ActiveScreenTab = 'home' | 'rooms' | 'room' | 'game' | 'moments' | 'chat' | 'messages' | 'me';

export type SoundEffectType =
  | 'chime'
  | 'fanfare'
  | 'magic'
  | 'roar'
  | 'applause'
  | 'laser'
  | 'slot'
  | 'dice'
  | 'oud'
  | 'coin'
  | 'custom'
  | 'none';

export type GiftCategory =
  | 'classic'
  | 'luxury'
  | 'vip'
  | 'lucky'
  | 'cp'
  | 'hot'
  | 'event'
  | 'special'
  | 'magic'
  | 'romantic'
  | 'bag';

export type GiftAnimationType =
  | 'svga'
  | 'particle'
  | 'video'
  | 'vap'
  | 'apng'
  | 'gif'
  | 'lollipop_matrix'
  | 'explosion'
  | 'luxury_banner'
  | 'float_sparkle'
  | 'full_screen'
  | 'banner';

export interface GiftItem {
  id: string;
  name: string;
  nameAr: string;
  category: GiftCategory;
  coinPrice: number;
  diamondReward: number;
  icon: string;
  imageUrl?: string;
  videoUrl?: string;
  soundUrl?: string;
  effectDurationSec?: number;
  accentColor: string;
  animationType: GiftAnimationType;
  soundEffect: SoundEffectType;
  vipMinLevel?: number;
  isLucky?: boolean;
  isStarterDefault?: boolean;
  descriptionAr?: string;
  updatedAt?: string;
}

export type StoreItemType =
  | 'frame'
  | 'entrance'
  | 'badge'
  | 'bubble'
  | 'profile_card';

export interface StoreItem {
  id: string;
  type: StoreItemType;
  nameAr: string;
  nameEn: string;
  priceCoins: number;
  durationDays: number;
  previewUrl: string;
  videoUrl?: string;
  effectDurationSec?: number;
  previewGradient: string;
  icon: string;
  vipLevelReq?: number;
  isVipExclusive?: boolean;
  vipTierLevel?: number;
  descriptionAr?: string;
  updatedAt?: string;
}

export interface UserInventoryItem {
  itemId: string;
  type: StoreItemType;
  nameAr: string;
  purchasedAt: string;
  expiresAt: string;
}

export interface User {
  id: string;
  userCode: string;
  username: string;
  displayName: string;
  avatar: string;
  coverImage: string;
  bio: string;
  age?: number;
  gender?: 'male' | 'female';
  level: number;
  vipLevel: number;
  coins: number;
  diamonds: number;
  country: string;
  countryFlag: string;
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  likesCount?: number;
  visitorsCount?: number;
  agencyId?: string;
  agencyName?: string;
  agencyRole?: 'none' | 'host' | 'owner' | 'agent';
  activeFrameId?: string;
  activeEntranceId?: string;
  activeBadgeId?: string;
  activeBadgeIds?: string[];
  activeBubbleId?: string;
  activeProfileCardId?: string;
  isMuted: boolean;
  isBanned: boolean;
  online: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RoomSeat {
  index: number;
  userId: string | null;
  userName?: string;
  userAvatar?: string;
  vipLevel?: number;
  level?: number;
  activeFrameId?: string;
  heartPoints?: number;
  isMuted: boolean;
  isLocked: boolean;
  isReserved?: boolean;
  reservedForName?: string;
  isSpeaking: boolean;
  audioLevel: number;
}

export interface RoomBackground {
  id: string;
  nameAr: string;
  imageUrl: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoomEmote {
  id: string;
  nameAr: string;
  url: string;
  category?: string;
  kind?: 'image' | 'animated_image' | 'svga' | 'video';
  durationSec?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface VoiceRoom {
  id: string;
  roomNo: string;
  title: string;
  description: string;
  coverImage: string;
  backgroundId?: string;
  backgroundUrl?: string;
  category: string;
  type: string;
  password?: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  seatCount: number;
  seats: RoomSeat[];
  moderators: string[];
  bannedUserIds: string[];
  onlineViewersCount: number;
  totalDiamondsEarned: number;
  tags: string[];
  currentMusicTrack?: string;
  isLocked?: boolean;
  announcement?: string;
  updatedAt?: string;
}

export interface RoomLiveEventGiftSnapshot {
  id: string;
  name: string;
  nameAr: string;
  category: GiftCategory;
  coinPrice: number;
  diamondReward: number;
  icon: string;
  imageUrl?: string;
  videoUrl?: string;
  soundUrl?: string;
  effectDurationSec?: number;
  accentColor: string;
  animationType: GiftAnimationType;
  soundEffect: SoundEffectType;
  isLucky?: boolean;
}

export interface RoomLiveEvent {
  id: string;
  roomId: string;
  kind:
    | 'gift'
    | 'gift_throw'
    | 'entrance'
    | 'chat_message'
    | 'emote'
    | 'seat_emoji'
    | 'seat_update'
    | 'lucky_win'
    | 'lucky_bag'
    | 'rocket_explosion'
    | 'cp_union'
    | 'system';
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  senderVipLevel?: number;
  senderLevel?: number;
  targetId?: string;
  targetIds?: string[];
  targetName?: string;
  targetNames?: string;
  targetAvatar?: string;
  targetAvatars?: string[];
  targetSeatIndex?: number;
  targetSeats?: number[];
  count?: number;
  comboHits?: number;
  isLucky?: boolean;
  luckyMultiplier?: number;
  luckyWinCoins?: number;
  isCpGift?: boolean;
  text?: string;
  isSystem?: boolean;
  timestamp?: string;
  seatIndex?: number;
  emoji?: string;
  emoteId?: string;
  emoteUrl?: string;
  emoteName?: string;
  gift?: RoomLiveEventGiftSnapshot;
  giftSnapshot?: RoomLiveEventGiftSnapshot;
  tierName?: string;
  totalCoinsPool?: number;
  rewardGifts?: Array<{ giftId: string; nameAr: string; icon: string; count: number }>;
  rocketLevel?: number;
  rocketNameAr?: string;
  rocketIcon?: string;
  rewardCoins?: number;
  entranceName?: string;
  entranceIcon?: string;
  entranceMediaUrl?: string;
  entrancePreviewUrl?: string;
  preferVideo?: boolean;
  durationMs?: number;
  hasExplicitDuration?: boolean;
  cpLevel?: number;
  cpPoints?: number;
  cpLeveledUp?: boolean;
  winCoins?: number;
  multiplier?: number;
  createdAt: number;
}

export interface RoomChatMessage {
  id: string;
  roomId?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  vipLevel: number;
  level: number;
  text?: string;
  isSystem?: boolean;
  giftData?: {
    giftId?: string;
    giftName: string;
    giftIcon: string;
    giftImageUrl?: string;
    count?: number;
    giftCount?: number;
    targetName?: string;
    targetUserName?: string;
    totalCoins?: number;
    accentColor?: string;
  };
  liveEvent?: RoomLiveEvent;
  timestamp: string;
  createdAtMs?: number;
}

export interface Agency {
  id: string;
  agencyNo: string;
  name: string;
  logo: string;
  ownerId: string;
  ownerName: string;
  hostCount: number;
  activeHostsCount: number;
  totalDiamondsEarned: number;
  netProfitsUSD: number;
  commissionRate: number;
  status: 'active' | 'pending' | 'suspended';
  targetDiamondsMonthly: number;
  createdAt: string;
}

export interface RechargeAgent {
  id: string;
  agentCode: string;
  name: string;
  phone: string;
  avatar: string;
  balanceCoins: number;
  totalRechargedCoins: number;
  totalOperations: number;
  commissionEarnedCoins: number;
  commissionRate: number;
  status: 'active' | 'suspended';
  ownerUserId?: string;
  ownerUserCode?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  username?: string;
  role:
    | 'super_admin'
    | 'moderator'
    | 'finance'
    | 'support'
    | 'Super Admin'
    | 'Room Manager'
    | 'Finance Manager'
    | 'Recharge Manager';
  avatar?: string;
  permissions: string[];
  status: 'active' | 'inactive';
  lastActive?: string;
  lastActiveAt?: string;
}

export interface Transaction {
  id: string;
  userId: string;
  userName: string;
  type:
    | 'recharge'
    | 'gift_sent'
    | 'gift_received'
    | 'vip_purchase'
    | 'store_purchase'
    | 'item_purchase'
    | 'exchange'
    | 'exchange_diamonds'
    | 'withdrawal'
    | 'game_bet'
    | 'game_win'
    | 'lucky_win'
    | 'agent_recharge'
    | 'agent_recharge_payout'
    | 'daily_reward'
    | 'admin_adjust'
    | 'admin_adjustment'
    | 'rocket_reward';
  coinsDelta: number;
  diamondsDelta: number;
  details: string;
  timestamp: string;
  status: 'completed' | 'pending' | 'failed';
  referenceId?: string;
  createdAtMs?: number;
}

export type VipNobleItemKind =
  | 'badge'
  | 'frame'
  | 'bubble'
  | 'entrance'
  | 'gift_effect'
  | 'profile_bg'
  | 'car'
  | 'mic_wave'
  | 'title_effect'
  | 'gift_tag'
  | 'home_cover'
  | 'custom';

export interface VipNobleItem {
  id: string;
  kind: VipNobleItemKind;
  titleAr: string;
  titleEn?: string;
  mediaUrl?: string;
  icon?: string;
  unlocked?: boolean;
  previewable?: boolean;
}

export interface VipExclusivePrivilege {
  id: string;
  titleAr: string;
  descAr?: string;
  icon: string;
  mediaUrl?: string;
  unlocked?: boolean;
  previewable?: boolean;
}

export interface VipTier {
  level: number;
  nameAr: string;
  nameEn: string;
  coinCostMonthly: number;
  badgeIcon: string;
  badgeUrl?: string;
  frameColor: string;
  frameUrl?: string;
  entranceName: string;
  entranceIcon: string;
  entranceVideoUrl?: string;
  bubbleName?: string;
  bubbleUrl?: string;
  emblemUrl?: string;
  profileBgUrl?: string;
  micWaveUrl?: string;
  homeCoverUrl?: string;
  carUrl?: string;
  promoNoteAr?: string;
  nobleItems?: VipNobleItem[];
  exclusivePrivileges?: VipExclusivePrivilege[];
  chatColor: string;
  perks: string[];
  enabled?: boolean;
}

export type BannerActionTarget =
  | 'none'
  | 'wallet'
  | 'vip'
  | 'store'
  | 'backpack'
  | 'games'
  | 'agency'
  | 'profile'
  | 'create_room'
  | 'messages'
  | 'leaderboard'
  | 'daily_checkin'
  | 'cp_center'
  | 'top_supporters';

export interface HeroBannerItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  actionModal: BannerActionTarget;
  enabled: boolean;
  order: number;
  updatedAt?: string;
}

export interface LuckyGiftConfig {
  winRatePercent: number;
  lowMultiplierWeight: number;
  midMultiplierWeight: number;
  highMultiplierWeight: number;
  megaComboThreshold: number;
  updatedAt?: string;
}

export interface AgoraVoiceConfig {
  provider: 'agora' | 'self_hosted';
  appId: string;
  rtcToken?: string;
  note?: string;
  updatedAt?: string;
}

export interface RocketLevelConfig {
  level: number;
  nameAr: string;
  icon: string;
  targetCoins: number;
  rewardCoins: number;
  accent: string;
}

export type BettingGameEngine =
  | 'fruit_wheel_77'
  | 'golden_food_wheel'
  | 'fish_hunter'
  | 'fruit_jackpot_arcade'
  | 'world_cup_arena'
  | 'lucky_fruit_wheel_77'
  | 'royal_roulette'
  | 'dynasty_clash';

export interface FoodWheelAdminSettings {
  bettingDurationSec: number;
  chips?: number[];
  specialEnabled?: boolean;
  pizzaWeight?: number;
  saladWeight?: number;
  multipliers?: {
    sausage: number;
    chicken: number;
    shrimp: number;
    steak: number;
    tomato: number;
    radish: number;
    mushroom: number;
    corn: number;
  };
}

export interface FruitJackpotAdminSettings {
  maxFruitSelections: number;
  bonusChance: number;
  roundDuration: number;
  jackpotBasePool: number;
}

export interface WorldCupAdminSettings {
  roundDuration: number;
  jackpotChance: number;
  jackpotBasePool: number;
  multipliers?: {
    es: number;
    br: number;
    pt: number;
    ma: number;
    fr: number;
    ar: number;
    de: number;
    sa: number;
  };
}

export interface Lucky77AdminSettings {
  bettingDurationSec: number;
  lucky77BonusChance: number;
  multipliers?: {
    watermelon: number;
    seven: number;
    plum: number;
  };
}

export interface RouletteAdminSettings {
  bettingDurationSec: number;
  zeroMultiplier: number;
  dozenMultiplier: number;
  evenMoneyMultiplier: number;
}

export interface DynastyClashAdminSettings {
  roundDurationSec: number;
  maxBetSlots: 1 | 2;
  multiplier: number;
  minBet: number;
  maxBet: number;
  distributionMode: 'direct_global' | 'split_three';
  commanderRates?: {
    cao_cao: number;
    liu_bei: number;
    sun_quan: number;
  };
}

export interface BettingGameConfig {
  id: string;
  nameAr: string;
  nameEn?: string;
  coverUrl?: string;
  winRatePercent: number;
  enabled: boolean;
  engine: BettingGameEngine;
  foodWheelConfig?: FoodWheelAdminSettings;
  fruitJackpotConfig?: FruitJackpotAdminSettings;
  worldCupConfig?: WorldCupAdminSettings;
  lucky77Config?: Lucky77AdminSettings;
  rouletteConfig?: RouletteAdminSettings;
  dynastyConfig?: DynastyClashAdminSettings;
  createdAt?: string;
  updatedAt?: string;
}

export interface GlobalJackpotBannerState {
  id: string;
  winnerId?: string;
  winnerName: string;
  winnerAvatar?: string;
  amountWon: number;
  comboTotalCoins?: number;
  winCoins?: number;
  multiplier?: number;
  giftName?: string;
  giftIcon?: string;
  giftImageUrl?: string;
  roomId?: string;
  roomTitle?: string;
  source?: 'lucky_gift' | 'game' | 'rocket' | 'admin';
  createdAt: number;
}

export interface CpBannerStripConfig {
  enabled: boolean;
  mediaUrl: string;
  displayMode: 'auto' | 'overlay_cards' | 'vap_masks_only';
  durationSec: number;
  textColor: string;
  accentColor: string;
  titleText: string;
  subtitleText: string;
  showDefaultFallback: boolean;
}

export interface GlobalGiftStripConfig {
  enabled: boolean;
  mediaUrl: string;
  displayMode: 'auto' | 'overlay_cards' | 'vap_masks_only';
  durationSec: number;
  minGiftCoins: number;
  scrollMotion: 'marquee' | 'float_top';
  textColor: string;
  accentColor: string;
  showRoomName: boolean;
}

export interface AppStripsConfig {
  cpBanner: CpBannerStripConfig;
  globalGiftStrip: GlobalGiftStripConfig;
  updatedAt?: string;
}

export interface GlobalGiftStripBroadcast {
  id: string;
  senderId?: string;
  senderName: string;
  senderAvatar?: string;
  senderVipLevel?: number;
  receiverId?: string;
  receiverName: string;
  receiverAvatar?: string;
  giftId?: string;
  giftName: string;
  giftIcon?: string;
  giftImageUrl?: string;
  giftCoins?: number;
  count: number;
  totalCoins?: number;
  roomId?: string;
  roomTitle?: string;
  stripConfig?: GlobalGiftStripConfig;
  createdAt: number;
}

export interface CpBond {
  id: string;
  user1Id: string;
  user1Name: string;
  user1Avatar: string;
  user2Id: string;
  user2Name: string;
  user2Avatar: string;
  giftId?: string;
  giftName?: string;
  giftIcon?: string;
  giftImageUrl?: string;
  roomTitle?: string;
  points: number;
  level: number;
  createdAt?: string;
  updatedAt: string;
}

export interface CpCenterConfig {
  designatedGiftId: string;
  updatedAt?: string;
}

export interface SocialPostComment {
  id: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  text: string;
  createdAt: string;
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorVipLevel: number;
  authorLevel: number;
  authorCountryFlag: string;
  authorGender: 'male' | 'female';
  authorAge?: number;
  text: string;
  imageUrl?: string;
  topic?: string;
  likes: string[];
  comments: SocialPostComment[];
  createdAt: string;
}
