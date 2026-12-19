import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  Users,
  Radio,
  Coins,
  Gift,
  Briefcase,
  CreditCard,
  Search,
  Plus,
  Trash2,
  CheckCircle,
  History,
  Video,
  Image as ImageIcon,
  Sliders,
  Sparkles,
  Edit3,
  X,
  ArrowRight,
  Play,
  Database,
  RefreshCw,
  LogOut,
  Wifi,
  ShoppingBag,
  Volume2,
  Square,
  ShieldCheck,
  UserPlus,
  Link2,
  Mic,
  Copy,
  Check,
  Mail,
  Lock,
  Upload,
  Gamepad2,
  Rocket,
  Crown,
  Megaphone,
  ArrowUp,
  ArrowDown,
  Eye,
  RotateCcw,
  Smile,
  Save,
} from 'lucide-react';
import {
  BannerActionTarget,
  BettingGameConfig,
  BettingGameEngine,
  GiftCategory,
  GiftItem,
  HeroBannerItem,
  RocketLevelConfig,
  SoundEffectType,
  StoreItem,
  VipExclusivePrivilege,
  VipNobleItem,
  VipTier,
} from '../types';
import {
  applyNobleItemPatchToTier,
  resolveTierNobleItems,
  resolveTierPrivileges,
} from '../utils/vipCatalogHelper';
import {
  CP_EXCLUSIVE_GIFT,
  CP_EXCLUSIVE_GIFT_ID,
  DEFAULT_ROCKET_LEVELS,
  STARTER_DEFAULT_GIFT_ID,
} from '../data/appDefaults';
import { processGiftImageFile } from '../utils/giftImageUpload';
import { FoodWheelAdminPanel } from './foodWheel/FoodWheelAdminPanel';
import { BettingGameAdminControls } from './games/BettingGameAdminControls';
import { SmartMediaView } from './SmartMediaView';
import {
  clampEffectDurationSec,
  getMediaFormatLabel,
  resolveEntranceStageMedia,
} from '../utils/mediaFormats';
import { ApngInfo, inspectApngUrl } from '../utils/apngEngine';
import { sound } from '../utils/audio';
import {
  agoraVoice,
  fetchServerAgoraStatus,
  fetchVoiceServerStatus,
  formatAgoraChannelName,
  isValidAgoraAppId,
  parseAgoraTokenInfo,
  ParsedAgoraTokenInfo,
  saveServerAgoraCertificate,
  ServerAgoraStatus,
  VoiceServerStatusSnapshot,
} from '../utils/agoraVoice';

function parseOptionalDurationSec(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 1) return undefined;
  return clampEffectDurationSec(num, 5);
}

function sanitizeDigitsOnly(raw: string): string {
  // Support both Latin (0-9) and Arabic-Indic (٠-٩) digits freely
  const normalized = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  return normalized.replace(/[^0-9]/g, '');
}

function parseFreeNonNegativeNumber(raw: string): number {
  const digits = sanitizeDigitsOnly(raw);
  if (!digits) return 0;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(9007199254740991, Math.floor(parsed));
}

export const AdminDashboard: React.FC = () => {
  const {
    users,
    rooms,
    roomBackgrounds,
    roomEmotes,
    gifts,
    vipTiers,
    heroBanners,
    cpConfig,
    setDesignatedCpGift,
    agencies,
    agents,
    staff,
    transactions,
    storeItems,
    luckyConfig,
    updateLuckyConfig,
    rocketLevels,
    updateRocketLevels,
    agoraConfig,
    updateAgoraConfig,
    triggerGlobalJackpotBanner,
    currentUser,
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
    adminToggleRoomModerator,
    adminCreateGift,
    adminUpdateGift,
    adminDeleteGift,
    adminCreateStoreItem,
    adminUpdateStoreItem,
    adminDeleteStoreItem,
    equipInventoryItem,
    triggerEntranceEffect,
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
    setCurrentView,
    adminSession,
    adminEmail,
    adminUserIds,
    adminGrantFullAdmin,
    adminRevokeFullAdmin,
    adminAuthStatus,
    serverAdminSessionValid,
    claimAdminEmailAccount,
    loginAdminEmailAccount,
    loginWithGoogle,
    updateAdminEmailCredentials,
    supabaseUser,
    supabaseStatus,
    refreshSupabaseConnection,
    syncAllDataToSupabase,
    resendSupabaseVerification,
    reloadSupabaseAuthStatus,
    cloudMessage,
    signOutCloud,
    purgeMockCatalogs,
  } = useApp();

  const [reauthEmail, setReauthEmail] = useState(
    adminSession?.email || adminAuthStatus?.emailHint || adminEmail || ''
  );
  const [reauthPassword, setReauthPassword] = useState('');
  const [isReauthing, setIsReauthing] = useState(false);
  const [reauthFeedback, setReauthFeedback] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    | 'kpi'
    | 'users'
    | 'rooms'
    | 'emotes'
    | 'gifts'
    | 'store'
    | 'vip'
    | 'banners'
    | 'games'
    | 'agents'
    | 'agencies'
    | 'staff'
    | 'ledger'
    | 'agora'
    | 'server'
  >('kpi');

  const [pendingResetAction, setPendingResetAction] = useState<
    'full' | 'charisma' | 'messages' | 'balances' | null
  >(null);

  // Full Store Management State (Frames, Entrances, Badges, Bubbles)
  const [storeFilter, setStoreFilter] = useState<'all' | StoreItem['type']>('all');
  const [newStoreType, setNewStoreType] = useState<StoreItem['type']>('entrance');
  const [newStoreName, setNewStoreName] = useState('');
  const [newStorePrice, setNewStorePrice] = useState(50000);
  const [newStoreDays, setNewStoreDays] = useState(30);
  const [newStoreIcon, setNewStoreIcon] = useState('🚘');
  const [newStorePreviewUrl, setNewStorePreviewUrl] = useState('');
  const [newStoreVideoUrl, setNewStoreVideoUrl] = useState('');
  const [newStoreEffectSec, setNewStoreEffectSec] = useState('');
  const [newStoreDesc, setNewStoreDesc] = useState('');
  const [previewingEntrance, setPreviewingEntrance] = useState<StoreItem | null>(null);
  const [uploadingStoreImageTarget, setUploadingStoreImageTarget] = useState<'new' | string | null>(null);
  const [storeImageFeedback, setStoreImageFeedback] = useState<{
    target: 'new' | string;
    ok: boolean;
    text: string;
  } | null>(null);

  type StoreDraft = {
    nameAr: string;
    previewUrl: string;
    videoUrl: string;
    priceCoins: number;
    durationDays: number;
    effectDurationSec: string;
  };
  const [storeDrafts, setStoreDrafts] = useState<Record<string, StoreDraft>>({});

  const getStoreDraft = (item: StoreItem): StoreDraft =>
    storeDrafts[item.id] || {
      nameAr: item.nameAr,
      previewUrl: item.previewUrl || '',
      videoUrl: item.videoUrl || '',
      priceCoins: item.priceCoins,
      durationDays: item.durationDays,
      effectDurationSec:
        typeof item.effectDurationSec === 'number' ? String(item.effectDurationSec) : '',
    };

  const setStoreField = (item: StoreItem, patch: Partial<StoreDraft>) => {
    setStoreDrafts((prev) => ({
      ...prev,
      [item.id]: {
        ...(prev[item.id] || {
          nameAr: item.nameAr,
          previewUrl: item.previewUrl || '',
          videoUrl: item.videoUrl || '',
          priceCoins: item.priceCoins,
          durationDays: item.durationDays,
          effectDurationSec:
            typeof item.effectDurationSec === 'number' ? String(item.effectDurationSec) : '',
        }),
        ...patch,
      },
    }));
  };

  // User Search & Balance Adjustment
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.id || '');
  const [adjustCoins, setAdjustCoins] = useState<number>(100000);
  const [adjustDiamonds, setAdjustDiamonds] = useState<number>(0);
  const [adjustNote, setAdjustNote] = useState('مكافأة داعم / تعويض إداري');

  // New Gift Creation Form (supports ANY Price, Device Image Upload, Image/APNG/GIF/WebP/MP4/WebM URL + Custom Sound URL)
  const [newGiftName, setNewGiftName] = useState('');
  const [newGiftPriceInput, setNewGiftPriceInput] = useState('1000');
  const [newGiftDiamondsInput, setNewGiftDiamondsInput] = useState('500');
  const [newGiftIcon, setNewGiftIcon] = useState('🌟');
  const [newGiftImageUrl, setNewGiftImageUrl] = useState('');
  const [newGiftVideoUrl, setNewGiftVideoUrl] = useState('');
  const [newGiftSoundUrl, setNewGiftSoundUrl] = useState('');
  const [newGiftDurationSec, setNewGiftDurationSec] = useState('');
  const [newGiftIsLucky, setNewGiftIsLucky] = useState(false);
  const [newGiftCat, setNewGiftCat] = useState<GiftCategory>('luxury');
  const [newGiftSound, setNewGiftSound] = useState<SoundEffectType>('fanfare');
  const [previewingAudioTarget, setPreviewingAudioTarget] = useState<'new' | 'edit' | null>(null);
  const [uploadingImageTarget, setUploadingImageTarget] = useState<'new' | 'edit' | null>(null);
  const [imageUploadFeedback, setImageUploadFeedback] = useState<{
    target: 'new' | 'edit';
    ok: boolean;
    text: string;
  } | null>(null);

  // Live APNG natural duration detection for pasted URLs
  const [newGiftApngInfo, setNewGiftApngInfo] = useState<ApngInfo | null>(null);
  const [editGiftApngInfo, setEditGiftApngInfo] = useState<ApngInfo | null>(null);
  const [newStoreApngInfo, setNewStoreApngInfo] = useState<ApngInfo | null>(null);

  // Edit Existing Gift Modal
  const [editingGift, setEditingGift] = useState<GiftItem | null>(null);
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editSoundUrl, setEditSoundUrl] = useState('');
  const [editDurationSec, setEditDurationSec] = useState('');
  const [editPriceInput, setEditPriceInput] = useState('0');
  const [editCat, setEditCat] = useState<GiftCategory>('luxury');
  const [editIsLucky, setEditIsLucky] = useState(false);

  // New Agent Form (ID-based Recharge Agency Assignment)
  const [newAgentUserCode, setNewAgentUserCode] = useState('');
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentBalance, setNewAgentBalance] = useState(2000000);
  const [newAgentRate, setNewAgentRate] = useState(5);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  // Per-Level Rocket Explosion Threshold Drafts
  const [rocketDrafts, setRocketDrafts] = useState<
    Record<number, { targetCoins: string; rewardCoins: string }>
  >({});

  useEffect(() => {
    const nextDrafts: Record<number, { targetCoins: string; rewardCoins: string }> = {};
    rocketLevels.forEach((lvl) => {
      nextDrafts[lvl.level] = {
        targetCoins: String(lvl.targetCoins),
        rewardCoins: String(lvl.rewardCoins),
      };
    });
    setRocketDrafts(nextDrafts);
  }, [rocketLevels]);

  const handleSaveRocketLevels = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: RocketLevelConfig[] = rocketLevels.map((lvl) => {
      const d = rocketDrafts[lvl.level];
      const parsedTarget = parseFreeNonNegativeNumber(d?.targetCoins ?? String(lvl.targetCoins));
      const parsedReward = parseFreeNonNegativeNumber(d?.rewardCoins ?? String(lvl.rewardCoins));
      return {
        ...lvl,
        targetCoins: Math.max(100, parsedTarget),
        rewardCoins: Math.max(0, parsedReward),
      };
    });
    updateRocketLevels(updated);
    showAdminNotice('تم حفظ حدود انفجار كل مستويات الصاروخ وتطبيقها في الغرف.');
  };

  // User Zero / Permanent Delete Confirmation Modal State
  const [pendingUserAction, setPendingUserAction] = useState<{
    type: 'zero' | 'delete';
    userId: string;
    displayName: string;
    userCode: string;
  } | null>(null);

  // Betting Games Management State (Single 0-100% Win-Rate Slider + Cover Upload)
  const [newGameNameAr, setNewGameNameAr] = useState('');
  const [newGameCoverUrl, setNewGameCoverUrl] = useState('');
  const [newGameWinRate, setNewGameWinRate] = useState(35);
  const [newGameEngine, setNewGameEngine] = useState<BettingGameEngine>('fish_hunter');
  const [uploadingGameCoverTarget, setUploadingGameCoverTarget] = useState<'new' | string | null>(null);
  const [gameCoverFeedback, setGameCoverFeedback] = useState<{
    target: 'new' | string;
    ok: boolean;
    text: string;
  } | null>(null);

  // Room Backgrounds URL Uploader & Room Moderator Controls
  const [newBgName, setNewBgName] = useState('');
  const [newBgUrl, setNewBgUrl] = useState('');
  const [roomModTargetUserByRoom, setRoomModTargetUserByRoom] = useState<Record<string, string>>({});

  // Room Emotes Uploader & Management
  const [newEmoteName, setNewEmoteName] = useState('');
  const [newEmoteUrl, setNewEmoteUrl] = useState('');
  const [newEmoteCategory, setNewEmoteCategory] = useState('متحرك');
  const [uploadingEmoteFile, setUploadingEmoteFile] = useState(false);
  const [isSavingEmotes, setIsSavingEmotes] = useState(false);
  const [emoteUploadFeedback, setEmoteUploadFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleEmoteFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingEmoteFile(true);
    setEmoteUploadFeedback(null);
    try {
      const result = await processGiftImageFile(file, { maxDim: 256 });
      if (result.ok && result.dataUrl) {
        setNewEmoteUrl(result.dataUrl);
        if (!newEmoteName.trim()) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 30).trim();
          if (cleanName) setNewEmoteName(cleanName);
        }
        setEmoteUploadFeedback({
          ok: true,
          text: `تم تجهيز ملف الإيموشن (${result.formatLabel || 'IMG'}) — اضغط زر "حفظ" بالأسفل لتثبيته وعدم ضياعه.`,
        });
      } else {
        setEmoteUploadFeedback({
          ok: false,
          text: result.error || 'تعذر قراءة ملف الإيموشن.',
        });
      }
    } finally {
      setUploadingEmoteFile(false);
    }
  };

  // Full Admin Grant Search & Account Picker
  const [adminGrantSearch, setAdminGrantSearch] = useState('');
  const [selectedGrantUserId, setSelectedGrantUserId] = useState('');

  // VIP Tiers Management State
  const [vipDrafts, setVipDrafts] = useState<VipTier[]>(vipTiers);
  const [selectedVipEditLevel, setSelectedVipEditLevel] = useState<number>(vipTiers[0]?.level || 1);
  const [vipPreviewStageUrl, setVipPreviewStageUrl] = useState<string | null>(null);
  const [vipAssignUserQuery, setVipAssignUserQuery] = useState('');
  const [vipAssignLevel, setVipAssignLevel] = useState<number>(1);
  const [vipVisibleCountInput, setVipVisibleCountInput] = useState<number>(() => {
    const enabled = vipTiers.filter((t) => t.enabled !== false).length;
    return enabled > 0 ? enabled : vipTiers.length;
  });

  useEffect(() => {
    setVipDrafts(vipTiers);
    const enabledCount = vipTiers.filter((t) => t.enabled !== false).length;
    setVipVisibleCountInput(enabledCount > 0 ? enabledCount : vipTiers.length);
    if (vipTiers.length > 0 && !vipTiers.some((t) => t.level === selectedVipEditLevel)) {
      setSelectedVipEditLevel(vipTiers[0].level);
    }
  }, [vipTiers]);

  // Hero Banners & Global Announcements Management State
  const [bannerDrafts, setBannerDrafts] = useState<HeroBannerItem[]>(heroBanners);
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSubtitle, setNewBannerSubtitle] = useState('');
  const [newBannerBadge, setNewBannerBadge] = useState('');
  const [newBannerImageUrl, setNewBannerImageUrl] = useState('');
  const [newBannerAction, setNewBannerAction] = useState<BannerActionTarget>('none');
  const [jackpotGiftName, setJackpotGiftName] = useState('هدية العشاق الملكية CP');
  const [jackpotWinnerName, setJackpotWinnerName] = useState(currentUser.displayName || 'الإدارة');
  const [jackpotWinCoins, setJackpotWinCoins] = useState('5000000');

  useEffect(() => {
    setBannerDrafts(heroBanners);
  }, [heroBanners]);

  // Self-Hosted Voice Server + Optional Agora Live Voice Settings & Hardware Diagnostics
  const [voiceServerSnapshot, setVoiceServerSnapshot] = useState<VoiceServerStatusSnapshot | null>(null);
  const [isRefreshingVoiceServer, setIsRefreshingVoiceServer] = useState(false);
  const [serverAgoraStatus, setServerAgoraStatus] = useState<ServerAgoraStatus | null>(null);
  const [agoraCertInput, setAgoraCertInput] = useState('');
  const [isSavingCert, setIsSavingCert] = useState(false);
  const [isPurgingMocks, setIsPurgingMocks] = useState(false);
  const [agoraAppIdInput, setAgoraAppIdInput] = useState(agoraConfig.appId);
  const [agoraTokenInput, setAgoraTokenInput] = useState(agoraConfig.rtcToken || '');
  const [agoraTokenInspectorInput, setAgoraTokenInspectorInput] = useState('');
  const [parsedAgoraToken, setParsedAgoraToken] = useState<ParsedAgoraTokenInfo | null>(null);
  const [agoraTestStatus, setAgoraTestStatus] = useState<{
    ok: boolean;
    message: string;
    requiresToken?: boolean;
  } | null>(null);
  const [copiedAgoraChannel, setCopiedAgoraChannel] = useState<string | null>(null);
  const [isTestingAgora, setIsTestingAgora] = useState(false);
  const [isMicProbing, setIsMicProbing] = useState(false);
  const [micProbeLevel, setMicProbeLevel] = useState(0);
  const [micProbeMsg, setMicProbeMsg] = useState<string | null>(null);

  // Clean Admin Dashboard Email + Password Account Management
  const [newAdminEmailInput, setNewAdminEmailInput] = useState(
    adminSession?.email || adminAuthStatus?.emailHint || adminEmail || ''
  );
  const [newAdminDisplayNameInput, setNewAdminDisplayNameInput] = useState(
    adminSession?.displayName || 'مدير التطبيق'
  );
  const [newAdminPasswordInput, setNewAdminPasswordInput] = useState('');
  const [newAdminPasswordConfirm, setNewAdminPasswordConfirm] = useState('');
  const [isUpdatingAdminCreds, setIsUpdatingAdminCreds] = useState(false);
  const [isSyncingSupabaseAll, setIsSyncingSupabaseAll] = useState(false);
  const [adminCredsFeedback, setAdminCredsFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  useEffect(() => {
    const activeEmail = adminSession?.email || adminAuthStatus?.emailHint || adminEmail;
    if (activeEmail && !newAdminEmailInput) {
      setNewAdminEmailInput(activeEmail);
    }
    if (adminSession?.displayName) {
      setNewAdminDisplayNameInput(adminSession.displayName);
    }
  }, [adminSession?.email, adminSession?.displayName, adminAuthStatus?.emailHint, adminEmail]);

  const refreshVoiceDiagnostics = async () => {
    setIsRefreshingVoiceServer(true);
    try {
      const [vs, ag] = await Promise.all([
        fetchVoiceServerStatus(),
        fetchServerAgoraStatus(),
      ]);
      setVoiceServerSnapshot(vs);
      setServerAgoraStatus(ag);
    } finally {
      setIsRefreshingVoiceServer(false);
    }
  };

  useEffect(() => {
    setAgoraAppIdInput(agoraConfig.appId);
    setAgoraTokenInput(agoraConfig.rtcToken || '');
  }, [agoraConfig.appId, agoraConfig.rtcToken]);

  useEffect(() => {
    if (activeTab === 'agora') {
      void refreshVoiceDiagnostics();
    }
  }, [activeTab]);

  useEffect(() => {
    const trimmed = agoraTokenInspectorInput.trim();
    if (!trimmed) {
      setParsedAgoraToken(null);
      return;
    }
    let cancelled = false;
    void parseAgoraTokenInfo(trimmed).then((info) => {
      if (cancelled) return;
      setParsedAgoraToken(info);
      if (info.valid && info.appId) {
        setAgoraAppIdInput(info.appId);
      }
      if (info.valid && info.isRtcToken) {
        setAgoraTokenInput(trimmed);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [agoraTokenInspectorInput]);

  useEffect(() => {
    return () => {
      agoraVoice.stopMicProbe();
    };
  }, []);

  useEffect(() => {
    const probeUrl = (newGiftVideoUrl || newGiftImageUrl).trim();
    if (!probeUrl) {
      setNewGiftApngInfo(null);
      return;
    }
    let cancelled = false;
    void inspectApngUrl(probeUrl).then((info) => {
      if (!cancelled) setNewGiftApngInfo(info?.isApng ? info : null);
    });
    return () => {
      cancelled = true;
    };
  }, [newGiftVideoUrl, newGiftImageUrl]);

  useEffect(() => {
    const probeUrl = (editVideoUrl || editImageUrl).trim();
    if (!probeUrl) {
      setEditGiftApngInfo(null);
      return;
    }
    let cancelled = false;
    void inspectApngUrl(probeUrl).then((info) => {
      if (!cancelled) setEditGiftApngInfo(info?.isApng ? info : null);
    });
    return () => {
      cancelled = true;
    };
  }, [editVideoUrl, editImageUrl]);

  useEffect(() => {
    const probeUrl = (newStoreVideoUrl || newStorePreviewUrl).trim();
    if (!probeUrl) {
      setNewStoreApngInfo(null);
      return;
    }
    let cancelled = false;
    void inspectApngUrl(probeUrl).then((info) => {
      if (!cancelled) setNewStoreApngInfo(info?.isApng ? info : null);
    });
    return () => {
      cancelled = true;
    };
  }, [newStoreVideoUrl, newStorePreviewUrl]);

  const showAdminNotice = (msg: string) => {
    setAdminNotice(msg);
    setTimeout(() => setAdminNotice(null), 3500);
  };

  const selectedUser = users.find((u) => u.id === selectedUserId) || users[0];

  const filteredUsers = users.filter(
    (u) =>
      u.displayName.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.userCode.includes(userSearch) ||
      u.username.toLowerCase().includes(userSearch.toLowerCase())
  );

  const handleAdjustBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    adminAddBalance(selectedUser.id, adjustCoins, adjustDiamonds, adjustNote);
    showAdminNotice(`تم تعديل رصيد ${selectedUser.displayName} بنجاح.`);
  };

  const handleGiftImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImageTarget(target);
    setImageUploadFeedback(null);
    try {
      const result = await processGiftImageFile(file);
      if (result.ok && result.dataUrl) {
        if (target === 'new') {
          setNewGiftImageUrl(result.dataUrl);
        } else {
          setEditImageUrl(result.dataUrl);
        }
        const kb = result.sizeBytes ? `${Math.max(1, Math.round(result.sizeBytes / 1024))} KB` : '';
        setImageUploadFeedback({
          target,
          ok: true,
          text: `تم رفع صورة الهدية بنجاح (${result.formatLabel || 'IMG'}${kb ? ` · ${kb}` : ''}) وستظهر فوراً في صندوق الهدايا وداخل الغرفة.`,
        });
      } else {
        setImageUploadFeedback({
          target,
          ok: false,
          text: result.error || 'تعذر رفع الصورة.',
        });
      }
    } finally {
      setUploadingImageTarget(null);
    }
  };

  const handleCreateGift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGiftName.trim()) return;

    const cleanImg = newGiftImageUrl.trim();
    const cleanVid = newGiftVideoUrl.trim();
    const cleanSnd = newGiftSoundUrl.trim();
    const isLucky = newGiftIsLucky || newGiftCat === 'lucky';
    const parsedPrice = parseFreeNonNegativeNumber(newGiftPriceInput);
    const parsedDiamonds = parseFreeNonNegativeNumber(newGiftDiamondsInput);

    const gift: GiftItem = {
      id: `gift_custom_${Date.now()}`,
      name: newGiftName.trim(),
      nameAr: newGiftName.trim(),
      category: isLucky && newGiftCat !== 'lucky' ? 'lucky' : newGiftCat,
      coinPrice: parsedPrice,
      diamondReward: parsedDiamonds,
      icon: newGiftIcon.trim() || (isLucky ? '🍀' : '🎁'),
      imageUrl: cleanImg || undefined,
      videoUrl: cleanVid || undefined,
      soundUrl: cleanSnd || undefined,
      effectDurationSec: parseOptionalDurationSec(newGiftDurationSec),
      accentColor: isLucky ? '#ec4899' : '#f59e0b',
      animationType: isLucky
        ? 'lollipop_matrix'
        : newGiftCat === 'magic'
        ? 'explosion'
        : 'luxury_banner',
      soundEffect: newGiftSound,
      isLucky,
      descriptionAr: isLucky
        ? 'هدية حظ مخصصة بصورة ومضاعفات فورية من لوحة التحكم'
        : cleanVid || cleanImg
        ? 'هدية عرض كامل الغرفة بمؤثرات مخصصة من لوحة التحكم'
        : 'هدية حصرية مضافة حديثاً عبر لوحة التحكم',
    };

    adminCreateGift(gift);
    sound.stopPreviewAudio();
    setPreviewingAudioTarget(null);
    setImageUploadFeedback(null);
    showAdminNotice('تمت إضافة الهدية إلى المتجر والغرف وتحديثها لجميع المستخدمين فوراً.');
    setNewGiftName('');
    setNewGiftImageUrl('');
    setNewGiftVideoUrl('');
    setNewGiftSoundUrl('');
    setNewGiftDurationSec('');
    setNewGiftIsLucky(false);
  };

  const openEditGiftModal = (g: GiftItem) => {
    setEditingGift(g);
    setEditImageUrl(g.imageUrl || '');
    setEditVideoUrl(g.videoUrl || '');
    setEditSoundUrl(g.soundUrl || '');
    setEditDurationSec(typeof g.effectDurationSec === 'number' ? String(g.effectDurationSec) : '');
    setEditPriceInput(String(g.coinPrice ?? 0));
    setEditCat(g.category || 'luxury');
    setEditIsLucky(Boolean(g.isLucky || g.category === 'lucky'));
    setImageUploadFeedback(null);
  };

  const handleSaveGiftEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGift) return;
    const parsedEditPrice = parseFreeNonNegativeNumber(editPriceInput);
    adminUpdateGift(editingGift.id, {
      imageUrl: editImageUrl.trim() || undefined,
      videoUrl: editVideoUrl.trim() || undefined,
      soundUrl: editSoundUrl.trim() || undefined,
      effectDurationSec: parseOptionalDurationSec(editDurationSec),
      coinPrice: parsedEditPrice,
      isLucky: editIsLucky,
      category: editIsLucky ? 'lucky' : editCat === 'lucky' ? 'classic' : editCat,
    });
    sound.stopPreviewAudio();
    setPreviewingAudioTarget(null);
    setImageUploadFeedback(null);
    showAdminNotice(`تم تحديث بيانات الهدية (${editingGift.nameAr}) ومزامنتها لجميع المستخدمين.`);
    setEditingGift(null);
  };

  const matchedAgentOwnerUser = newAgentUserCode.trim()
    ? users.find(
        (u) =>
          u.userCode.trim() === newAgentUserCode.trim() ||
          u.id.trim() === newAgentUserCode.trim()
      ) || null
    : null;

  const handleCreateAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedAgentOwnerUser) {
      showAdminNotice('يرجى إدخال ID مستخدم صحيح موجود داخل التطبيق لفتح وكالة الشحن على حسابه.');
      return;
    }

    const cleanBalance = Math.max(0, Number(newAgentBalance) || 0);
    adminCreateAgent({
      name: newAgentName.trim() || `وكالة ${matchedAgentOwnerUser.displayName}`,
      ownerUserId: matchedAgentOwnerUser.id,
      ownerUserCode: matchedAgentOwnerUser.userCode,
      avatar: matchedAgentOwnerUser.avatar,
      balanceCoins: cleanBalance,
      commissionRate: Math.max(0, Number(newAgentRate) || 0),
    });

    showAdminNotice(
      `تم تنزيل وكالة شحن برصيد ${cleanBalance.toLocaleString('en-US')} عملة على حساب ${matchedAgentOwnerUser.displayName} (ID: ${matchedAgentOwnerUser.userCode}).`
    );
    setNewAgentUserCode('');
    setNewAgentName('');
  };

  const handleGameCoverFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingGameCoverTarget(target);
    setGameCoverFeedback(null);
    try {
      const result = await processGiftImageFile(file);
      if (result.ok && result.dataUrl) {
        if (target === 'new') {
          setNewGameCoverUrl(result.dataUrl);
        } else {
          adminUpdateBettingGame(target, { coverUrl: result.dataUrl });
        }
        setGameCoverFeedback({
          target,
          ok: true,
          text: 'تم رفع غلاف اللعبة بنجاح ومزامنته مع مركز الألعاب.',
        });
      } else {
        setGameCoverFeedback({
          target,
          ok: false,
          text: result.error || 'تعذر قراءة صورة الغلاف.',
        });
      }
    } finally {
      setUploadingGameCoverTarget(null);
    }
  };

  const handleCreateBettingGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGameNameAr.trim()) return;
    const created = adminCreateBettingGame({
      nameAr: newGameNameAr.trim(),
      coverUrl: newGameCoverUrl.trim(),
      winRatePercent: newGameWinRate,
      enabled: true,
      engine: newGameEngine,
    });
    showAdminNotice(
      `تمت إضافة لعبة (${created.nameAr}) بنسبة ربح ${created.winRatePercent}% إلى قسم الألعاب.`
    );
    setNewGameNameAr('');
    setNewGameCoverUrl('');
    setNewGameWinRate(newGameEngine === 'fish_hunter' ? 15 : 35);
    setGameCoverFeedback(null);
  };

  const handleStoreImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | StoreItem
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const targetKey = target === 'new' ? 'new' : target.id;
    const itemType: StoreItem['type'] = target === 'new' ? newStoreType : target.type;
    setUploadingStoreImageTarget(targetKey);
    setStoreImageFeedback(null);

    // Multi-file batch upload when admin selects multiple medals at once
    if (target === 'new' && itemType === 'badge' && files.length > 1) {
      let createdCount = 0;
      try {
        const baseName = newStoreName.trim();
        const price = Math.max(0, Number(newStorePrice) || 0);
        const days = Math.max(1, Number(newStoreDays) || 30);
        const stamp = Date.now();
        for (let idx = 0; idx < files.length; idx++) {
          const f = files[idx];
          const res = await processGiftImageFile(f, { maxDim: 280 });
          if (res.ok && res.dataUrl) {
            const cleanFileName = f.name.replace(/\.[^.]+$/, '').slice(0, 40).trim();
            const badgeName = baseName
              ? `${baseName} ${idx + 1}`
              : cleanFileName || `وسام ملكي ${idx + 1}`;
            adminCreateStoreItem({
              id: `badge_${stamp}_${idx}`,
              type: 'badge',
              nameAr: badgeName,
              nameEn: badgeName,
              priceCoins: price,
              durationDays: days,
              previewUrl: res.dataUrl,
              previewGradient: 'from-amber-400 via-yellow-500 to-orange-600',
              icon: newStoreIcon.trim() || '🎖️',
              descriptionAr: newStoreDesc.trim() || 'وسام شرف ملكي يظهر على بطاقة الملف الشخصي',
            });
            createdCount++;
          }
        }
        if (createdCount > 0) {
          setNewStoreName('');
          setNewStorePreviewUrl('');
          setStoreImageFeedback({
            target: 'new',
            ok: true,
            text: `تم رفع ونشر ${createdCount} وسام دفعة واحدة إلى المتجر بنجاح!`,
          });
          showAdminNotice(`تم رفع ${createdCount} وسام دفعة واحدة وتحديث المتجر لدى جميع المستخدمين.`);
        } else {
          setStoreImageFeedback({
            target: 'new',
            ok: false,
            text: 'تعذر معالجة ملفات الأوسمة المختارة.',
          });
        }
      } finally {
        setUploadingStoreImageTarget(null);
      }
      return;
    }

    const file = files[0];
    try {
      const result = await processGiftImageFile(file, {
        maxDim: itemType === 'profile_card' || itemType === 'entrance' ? 640 : 320,
      });
      if (result.ok && result.dataUrl) {
        if (target === 'new') {
          setNewStorePreviewUrl(result.dataUrl);
          if (!newStoreName.trim()) {
            const cleanFileName = file.name.replace(/\.[^.]+$/, '').slice(0, 40).trim();
            if (cleanFileName) setNewStoreName(cleanFileName);
          }
        } else {
          setStoreField(target, { previewUrl: result.dataUrl });
          adminUpdateStoreItem(target.id, { previewUrl: result.dataUrl });
          showAdminNotice(`تم تحديث صورة (${target.nameAr}) ومزامنتها فوراً.`);
        }
        setStoreImageFeedback({
          target: targetKey,
          ok: true,
          text: `تم رفع الصورة بنجاح (${result.formatLabel || 'IMG'} · ${Math.max(1, Math.round((result.sizeBytes || 0) / 1024))}KB).`,
        });
      } else {
        setStoreImageFeedback({
          target: targetKey,
          ok: false,
          text: result.error || 'تعذر قراءة ملف الصورة.',
        });
      }
    } finally {
      setUploadingStoreImageTarget(null);
    }
  };

  const handleCreateStoreItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;

    const gradientByType: Record<StoreItem['type'], string> = {
      frame: 'from-amber-400 via-yellow-300 to-amber-600',
      entrance: 'from-cyan-500 via-indigo-500 to-purple-600',
      badge: 'from-yellow-400 via-amber-500 to-orange-600',
      bubble: 'from-fuchsia-500 via-purple-500 to-indigo-600',
      profile_card: 'from-amber-500 via-yellow-400 to-amber-700',
    };

    const defaultIconByType: Record<StoreItem['type'], string> = {
      frame: '🪽',
      entrance: '🚘',
      badge: '🎖️',
      bubble: '💬',
      profile_card: '🪪',
    };

    const newItem: StoreItem = {
      id: `${newStoreType}_custom_${Date.now()}`,
      type: newStoreType,
      nameAr: newStoreName.trim(),
      nameEn: newStoreName.trim(),
      priceCoins: Math.max(0, newStorePrice),
      durationDays: Math.max(1, newStoreDays || 30),
      previewUrl: newStorePreviewUrl.trim(),
      videoUrl: newStoreType === 'entrance' && newStoreVideoUrl.trim() ? newStoreVideoUrl.trim() : undefined,
      effectDurationSec:
        newStoreType === 'entrance' ? parseOptionalDurationSec(newStoreEffectSec) : undefined,
      previewGradient: gradientByType[newStoreType],
      icon: newStoreIcon.trim() || defaultIconByType[newStoreType],
      descriptionAr:
        newStoreDesc.trim() ||
        (newStoreType === 'entrance'
          ? 'تأثير دخولية فاخر يظهر عند دخولك إلى الغرف الصوتية'
          : newStoreType === 'frame'
          ? 'إطار فاخر يحيط بصورتك على المايك وفي الملف الشخصي'
          : newStoreType === 'badge'
          ? 'وسام شرف مميز يظهر بجانب اسمك وفي بطاقة الملف الشخصي'
          : newStoreType === 'profile_card'
          ? 'خلفية ورق ملف شخصي ملكي تظهر عند فتح بطاقتك داخل الغرف والتطبيق'
          : 'فقاعة دردشة مخصصة لرسائلك داخل الغرف'),
    };

    adminCreateStoreItem(newItem);
    showAdminNotice(`تم رفع (${newItem.nameAr}) إلى المتجر بنجاح! يظهر الآن في المتجر والحقيبة.`);
    setNewStoreName('');
    setNewStorePreviewUrl('');
    setNewStoreVideoUrl('');
    setNewStoreEffectSec('');
    setNewStoreDesc('');
    setStoreImageFeedback(null);
  };

  // Aggregated KPIs
  const totalCoinsInCirculation = users.reduce((acc, u) => acc + u.coins, 0);
  const totalRechargeVolume = agents.reduce((acc, a) => acc + a.totalRechargedCoins, 0);

  const navTabs: { id: typeof activeTab; label: string; icon: React.ReactNode }[] = [
    { id: 'kpi', label: 'الإحصائيات والحظ', icon: <Sliders className="w-4 h-4" /> },
    { id: 'gifts', label: 'الهدايا و SVGA/MP4', icon: <Gift className="w-4 h-4" /> },
    { id: 'store', label: 'المتجر والدخوليات والإطارات', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'vip', label: 'إدارة VIP (إطار · دخولية · فقاعة)', icon: <Crown className="w-4 h-4" /> },
    { id: 'banners', label: 'البنرات والإعلانات', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'games', label: 'ألعاب الرهان', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'users', label: 'المستخدمون', icon: <Users className="w-4 h-4" /> },
    { id: 'rooms', label: 'الغرف والخلفيات', icon: <Radio className="w-4 h-4" /> },
    { id: 'emotes', label: 'إيموشنات الغرف', icon: <Smile className="w-4 h-4" /> },
    { id: 'agents', label: 'وكلاء الشحن', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'agencies', label: 'الوكالات', icon: <Briefcase className="w-4 h-4" /> },
    { id: 'staff', label: 'الصلاحيات', icon: <Shield className="w-4 h-4" /> },
    { id: 'ledger', label: 'السجل المالي', icon: <History className="w-4 h-4" /> },
    { id: 'agora', label: 'السيرفر الصوتي الخاص', icon: <Mic className="w-4 h-4" /> },
    { id: 'server', label: 'إعدادات الخادم', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-clip pb-16">
      {/* Top Banner — Full Mobile Support */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-5 rounded-3xl bg-gradient-to-l from-[#14192c] via-[#101424] to-[#0b0e18] border border-white/10 shadow-xl">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-black text-white truncate">
                لوحة التحكم الإدارية
              </h1>
              <span className="text-[11px] font-mono text-amber-300">Super Admin · 360°</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
              إدارة شاملة للمستخدمين، الغرف، الهدايا SVGA/MP4، المتجر، امتيازات VIP، البنرات والإعلانات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setCurrentView('agent_portal')}
            className="flex-1 sm:flex-none min-h-[42px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-bold transition-colors"
          >
            بوابة الوكلاء
          </button>
          <button
            onClick={() => setCurrentView('user_app')}
            className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للتطبيق</span>
          </button>
        </div>
      </div>

      {!serverAdminSessionValid && (
        <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-400/40 text-amber-100 text-xs space-y-3 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-black text-amber-300">
                ⚠️ يلزم تأكيد جلسة المدير لمزامنة الإيموشنات والهدايا على السيرفر لجميع المستخدمين
              </div>
              <p className="text-[11px] text-amber-100/80 mt-0.5">
                {adminAuthStatus?.configured
                  ? 'انتهت صلاحية توكن السيرفر المحلي — أدخل بريد وكلمة مرور المدير أو سجل الدخول عبر Google لتفعيل الحفظ على السيرفر.'
                  : 'السيرفر في انتظار ربط حساب المدير — أدخل البريد الإلكتروني وكلمة المرور (6 أحرف+) أو سجل عبر Google لتفعيل الحفظ لجميع المستخدمين.'}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setIsReauthing(true);
                setReauthFeedback(null);
                try {
                  const ok = await loginWithGoogle();
                  if (!ok) {
                    setReauthFeedback('تعذر التحقق عبر Google — يمكنك استخدام البريد وكلمة المرور.');
                  }
                } finally {
                  setIsReauthing(false);
                }
              }}
              disabled={isReauthing}
              className="px-3.5 py-2 rounded-xl bg-white text-slate-900 font-black text-[11px] hover:bg-slate-100 disabled:opacity-60 shrink-0"
            >
              تأكيد عبر Google
            </button>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reauthEmail.trim() || !reauthPassword) return;
              setIsReauthing(true);
              setReauthFeedback(null);
              try {
                const ok = adminAuthStatus?.configured
                  ? await loginAdminEmailAccount(reauthEmail.trim(), reauthPassword)
                  : await claimAdminEmailAccount({
                      email: reauthEmail.trim(),
                      password: reauthPassword,
                      displayName: adminSession?.displayName || 'مدير التطبيق',
                    });
                if (ok) {
                  setReauthPassword('');
                  showAdminNotice('تم تفعيل جلسة السيرفر بنجاح! كل تعديل يُحفظ الآن لجميع المستخدمين.');
                } else {
                  setReauthFeedback('بيانات الدخول غير صحيحة أو تعذر التحقق مع السيرفر.');
                }
              } finally {
                setIsReauthing(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="email"
              dir="ltr"
              required
              value={reauthEmail}
              onChange={(e) => setReauthEmail(e.target.value)}
              placeholder={adminAuthStatus?.emailHint || 'admin@email.com'}
              className="sm:col-span-5 min-h-[38px] bg-slate-950/90 border border-white/15 rounded-xl px-3 text-white text-left"
            />
            <input
              type="password"
              dir="ltr"
              required
              minLength={6}
              value={reauthPassword}
              onChange={(e) => setReauthPassword(e.target.value)}
              placeholder="كلمة مرور المدير (6 أحرف+)"
              className="sm:col-span-4 min-h-[38px] bg-slate-950/90 border border-white/15 rounded-xl px-3 text-white text-left"
            />
            <button
              type="submit"
              disabled={isReauthing}
              className="sm:col-span-3 min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black"
            >
              {isReauthing ? 'جاري التأكيد...' : 'تأكيد وحفظ الجلسة'}
            </button>
          </form>
          {reauthFeedback && <p className="text-[11px] font-bold text-rose-300">{reauthFeedback}</p>}
        </div>
      )}

      {adminNotice && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold text-right flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{adminNotice}</span>
        </div>
      )}

      {/* Full Responsive Multi-Row Admin Navigation (All 14 Tabs Fully Visible Without Clipping) */}
      <nav
        aria-label="أقسام لوحة التحكم"
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2"
      >
        {navTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] px-3 py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all border ${
              activeTab === tab.id
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/15'
                : 'bg-[#101524] text-slate-300 border-white/8 hover:bg-white/[0.06]'
            }`}
          >
            {tab.icon}
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* TAB 1: KPI OVERVIEW + LIVE LUCKY GIFT WIN-RATE CONTROLLER */}
      {activeTab === 'kpi' && (
        <div className="space-y-5">
          {/* Top 4 Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-[#101524] border border-white/8">
              <span className="text-xs text-slate-400 font-medium">إجمالي المستخدمين</span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1">
                {users.length.toLocaleString()}
              </div>
              <span className="text-[11px] text-emerald-400 font-semibold">حسابات نشطة</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#101524] border border-white/8">
              <span className="text-xs text-slate-400 font-medium">الغرف الصوتية</span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-amber-300 mt-1">
                {rooms.length}
              </div>
              <span className="text-[11px] text-slate-400">بث مباشر 8 مايكات</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#101524] border border-white/8">
              <span className="text-xs text-slate-400 font-medium">العملات المتداولة</span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-cyan-300 mt-1">
                {(totalCoinsInCirculation / 1000000).toFixed(2)}M
              </div>
              <span className="text-[11px] text-slate-400">في محافظ الأعضاء</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#101524] border border-white/8">
              <span className="text-xs text-slate-400 font-medium">شحن الوكلاء</span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-rose-300 mt-1">
                {(totalRechargeVolume / 1000000).toFixed(1)}M
              </div>
              <span className="text-[11px] text-slate-400">عمليات معتمدة</span>
            </div>
          </div>

          {/* LIVE LUCKY GIFT WIN-RATE & MULTIPLIERS CONTROL CENTER */}
          <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-[#1b1427] via-[#121728] to-[#1a130b] border border-amber-400/35 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-2xl shrink-0">
                  🍭
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-amber-300">
                    التحكم المباشر في نسبة هدايا الحظ والمضاعفات
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    يُطبّق فوراً على جميع هدايا الحظ في الغرف والحقيبة، ويطلق الشريط العام وصوت الطشة عند تجاوز المليون
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerGlobalJackpotBanner({
                    winnerName: currentUser.displayName,
                    winnerAvatar: currentUser.avatar,
                    roomTitle: rooms[0]?.title || 'بيت العائلة 👑',
                    giftName: gifts[0]?.nameAr || 'هدية الترحيب',
                    giftIcon: gifts[0]?.icon || '🎁',
                    amountWon: 1250000,
                    comboTotalCoins: 1250000,
                    multiplier: 188,
                  });
                  showAdminNotice('تم إطلاق تجربة الشريط العام وصوت الطشة لمدة 3 ثوانٍ!');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>تجربة الشريط + صوت الطشة (3ث)</span>
              </button>
            </div>

            {/* Primary Win Rate Slider */}
            <div className="p-4 rounded-2xl bg-black/35 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs sm:text-sm font-bold text-white">
                  نسبة احتمالية الفوز في هدايا الحظ (Win Rate %)
                </label>
                <span className="font-mono tabular-nums text-lg font-black text-emerald-400">
                  {luckyConfig.winRatePercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={luckyConfig.winRatePercent}
                onChange={(e) => {
                  updateLuckyConfig({ winRatePercent: Number(e.target.value) });
                }}
                className="w-full accent-amber-400 h-2.5 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>0% (بدون ربح)</span>
                <span>50% (متوازن)</span>
                <span>100% (ربح مضمون كل رمية)</span>
              </div>
            </div>

            {/* Multiplier Weights & Jackpot Threshold */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">وزن 8X – 25X</span>
                  <span className="font-mono tabular-nums font-black text-amber-300">
                    {luckyConfig.lowMultiplierWeight}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={luckyConfig.lowMultiplierWeight}
                  onChange={(e) =>
                    updateLuckyConfig({ lowMultiplierWeight: Number(e.target.value) })
                  }
                  className="w-full accent-amber-400"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">وزن 66X – 88X</span>
                  <span className="font-mono tabular-nums font-black text-pink-400">
                    {luckyConfig.midMultiplierWeight}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={luckyConfig.midMultiplierWeight}
                  onChange={(e) =>
                    updateLuckyConfig({ midMultiplierWeight: Number(e.target.value) })
                  }
                  className="w-full accent-pink-400"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">وزن 188X – 250X</span>
                  <span className="font-mono tabular-nums font-black text-cyan-300">
                    {luckyConfig.highMultiplierWeight}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={luckyConfig.highMultiplierWeight}
                  onChange={(e) =>
                    updateLuckyConfig({ highMultiplierWeight: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10 space-y-1.5">
                <label className="block text-xs text-slate-300 font-semibold">
                  حد الشريط العام وصوت الطشة (عملة)
                </label>
                <input
                  type="number"
                  min={100000}
                  step={100000}
                  value={luckyConfig.megaComboThreshold}
                  onChange={(e) =>
                    updateLuckyConfig({
                      megaComboThreshold: Math.max(100000, Number(e.target.value) || 1000000),
                    })
                  }
                  className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-white/15 px-3 text-xs font-mono tabular-nums font-bold text-emerald-300 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Per-Level Rocket Explosion Targets Control */}
          <form
            onSubmit={handleSaveRocketLevels}
            className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-sky-950/35 via-[#101524] to-amber-950/25 border border-sky-400/25 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-sm text-white flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-amber-400" />
                  <span>التحكم في مستويات الصاروخ (كل مستوى ينفجر على كام)</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  حدد عدد الكوينز المطلوب لانفجار كل مستوى صاروخ داخل الغرف الصوتية (من المستوى 1 إلى 5).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateRocketLevels(DEFAULT_ROCKET_LEVELS);
                    showAdminNotice('تمت استعادة القيم الافتراضية لمستويات الصاروخ.');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-slate-300 text-xs font-bold transition-colors"
                >
                  استعادة الافتراضي
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors"
                >
                  حفظ إعدادات الصاروخ
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {rocketLevels.map((lvl) => {
                const draft = rocketDrafts[lvl.level] || {
                  targetCoins: String(lvl.targetCoins),
                  rewardCoins: String(lvl.rewardCoins),
                };
                return (
                  <div
                    key={lvl.level}
                    className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-lg">{lvl.icon}</span>
                        <div>
                          <div className="text-xs font-black text-white">Lv.{lvl.level}</div>
                          <div className="text-[10px] text-slate-400">{lvl.nameAr}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded-lg">
                        {lvl.targetCoins.toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-300 mb-1 font-semibold">
                        ينفجر على (كوينز):
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={draft.targetCoins}
                        onChange={(e) => {
                          const clean = sanitizeDigitsOnly(e.target.value);
                          setRocketDrafts((prev) => ({
                            ...prev,
                            [lvl.level]: {
                              ...(prev[lvl.level] || {
                                targetCoins: String(lvl.targetCoins),
                                rewardCoins: String(lvl.rewardCoins),
                              }),
                              targetCoins: clean,
                            },
                          }));
                        }}
                        className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-white/15 px-2.5 text-xs font-mono tabular-nums font-bold text-amber-300 text-left focus:outline-none focus:border-amber-400"
                        placeholder="10000"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        مكافأة الانفجار (كوينز):
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={draft.rewardCoins}
                        onChange={(e) => {
                          const clean = sanitizeDigitsOnly(e.target.value);
                          setRocketDrafts((prev) => ({
                            ...prev,
                            [lvl.level]: {
                              ...(prev[lvl.level] || {
                                targetCoins: String(lvl.targetCoins),
                                rewardCoins: String(lvl.rewardCoins),
                              }),
                              rewardCoins: clean,
                            },
                          }));
                        }}
                        className="w-full min-h-[36px] rounded-xl bg-slate-950 border border-white/10 px-2.5 text-xs font-mono tabular-nums text-emerald-300 text-left focus:outline-none focus:border-emerald-400"
                        placeholder="5000"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </form>

          {/* Quick Shortcuts Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#101524] border border-white/8 space-y-2">
              <h3 className="font-bold text-sm text-white">كتالوج الهدايا وروابط MP4</h3>
              <p className="text-xs text-slate-400">
                {gifts.length} هدية نشطة — يمكنك رفع صورة الهدية وفيديو MP4 عبر الرابط مباشرة.
              </p>
              <button
                onClick={() => setActiveTab('gifts')}
                className="text-xs font-bold text-amber-400 hover:underline"
              >
                إدارة الهدايا والروابط ←
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#101524] border border-amber-400/20 space-y-2">
              <h3 className="font-bold text-sm text-white">قسم المتجر والدخوليات والإطارات</h3>
              <p className="text-xs text-slate-400">
                {storeItems.length} عنصر بالمتجر — ارفع إطارات الصور، تأثيرات الدخول (رابط/MP4)، الأوسمة والفقاعات.
              </p>
              <button
                onClick={() => setActiveTab('store')}
                className="text-xs font-bold text-amber-300 hover:underline"
              >
                إدارة المتجر والدخوليات ←
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#101524] border border-white/8 space-y-2">
              <h3 className="font-bold text-sm text-white">الوكالات والمضيفين</h3>
              <p className="text-xs text-slate-400">
                {agencies.length} وكالات معتمدة تتابع أداء المضيفين والأرباح اليومية.
              </p>
              <button
                onClick={() => setActiveTab('agencies')}
                className="text-xs font-bold text-sky-400 hover:underline"
              >
                إدارة الوكالات ←
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#101524] border border-white/8 space-y-2">
              <h3 className="font-bold text-sm text-white">السجل المالي والمراقبة</h3>
              <p className="text-xs text-slate-400">
                {transactions.length} معاملة مسجلة تشمل الشحن، الهدايا، وأرباح الحظ.
              </p>
              <button
                onClick={() => setActiveTab('ledger')}
                className="text-xs font-bold text-emerald-400 hover:underline"
              >
                عرض السجل المالي ←
              </button>
            </div>
          </div>

          {/* Quick Global Reset Bar on Dashboard Home */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-rose-950/55 via-[#14151d] to-[#101524] border border-rose-500/35 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-300 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-white">التصفير الشامل للتطبيق</h3>
                  <p className="text-xs text-slate-300">
                    صفّر الكاريزما، المتصدرين، الرسائل، الكوينزات، الألماس والحقائب بضغطة واحدة مع الاحتفاظ بالهدايا والمتجر وإعدادات الـ VIP.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingResetAction('full')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50 shrink-0 cursor-pointer transition"
              >
                <Trash2 className="w-4 h-4" />
                <span>تصفير شامل لكل شيء</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPendingResetAction('charisma')}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                <span>تصفير الكاريزما والمتصدرين</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingResetAction('messages')}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                <span>تصفير جميع الرسائل</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingResetAction('balances')}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Coins className="w-3.5 h-3.5 text-cyan-300" />
                <span>تصفير الكوينزات والألماس</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GIFTS & STORE MANAGEMENT (MP4 URL + IMAGE URL + LUCKY TOGGLE) */}
      {activeTab === 'gifts' && (
        <div className="space-y-5">
          {/* Quick Lucky Rate Strip inside Gifts Tab too */}
          <div className="p-4 rounded-2xl bg-[#101524] border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-white">نسبة فوز هدايا الحظ الحالية: </span>
                <span className="font-mono tabular-nums font-black text-emerald-400">
                  {luckyConfig.winRatePercent}%
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-64">
              <input
                type="range"
                min={0}
                max={100}
                value={luckyConfig.winRatePercent}
                onChange={(e) => updateLuckyConfig({ winRatePercent: Number(e.target.value) })}
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setActiveTab('kpi')}
                className="text-[11px] font-bold text-amber-300 hover:underline shrink-0"
              >
                ضبط متقدم
              </button>
            </div>
          </div>

          {/* Dedicated CP Exclusive SVGA Gift Shortcut + Official CP Trigger Selector */}
          <div className="p-4 rounded-2xl bg-gradient-to-l from-pink-950/60 via-[#191224] to-[#101524] border border-pink-500/35 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-pink-500/20 border border-pink-400/40 flex items-center justify-center overflow-hidden shrink-0">
                  <SmartMediaView
                    mode="thumbnail"
                    url={
                      gifts.find((g) => g.id === cpConfig.designatedGiftId)?.imageUrl ||
                      gifts.find((g) => g.id === CP_EXCLUSIVE_GIFT_ID)?.imageUrl ||
                      CP_EXCLUSIVE_GIFT.imageUrl
                    }
                    alt="هدية CP"
                    className="w-10 h-10 object-contain"
                    fallback={<span className="text-2xl">💑</span>}
                  />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="font-black text-pink-200">تخصيص هدية السي بي المعتمدة (إنشاء CP تلقائي عند الإرسال)</div>
                  <div className="text-[11px] text-slate-300 font-mono truncate max-w-[260px] sm:max-w-md" dir="ltr">
                    {gifts.find((g) => g.id === cpConfig.designatedGiftId)?.videoUrl ||
                      gifts.find((g) => g.id === cpConfig.designatedGiftId)?.imageUrl ||
                      gifts.find((g) => g.id === CP_EXCLUSIVE_GIFT_ID)?.videoUrl ||
                      CP_EXCLUSIVE_GIFT.videoUrl}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const targetCpGift =
                    gifts.find((g) => g.id === cpConfig.designatedGiftId) ||
                    gifts.find((g) => g.id === CP_EXCLUSIVE_GIFT_ID);
                  if (targetCpGift) {
                    openEditGiftModal(targetCpGift);
                  } else {
                    setNewGiftName(CP_EXCLUSIVE_GIFT.nameAr);
                    setNewGiftPriceInput(String(CP_EXCLUSIVE_GIFT.coinPrice));
                    setNewGiftDiamondsInput(String(CP_EXCLUSIVE_GIFT.diamondReward));
                    setNewGiftIcon('💑');
                    setNewGiftCat('cp');
                    setNewGiftImageUrl(CP_EXCLUSIVE_GIFT.imageUrl || '');
                    setNewGiftVideoUrl(CP_EXCLUSIVE_GIFT.videoUrl || '');
                    setNewGiftDurationSec(String(CP_EXCLUSIVE_GIFT.effectDurationSec || 8));
                    showAdminNotice('تم تعبئة بيانات هدية CP الملكية (SVGA) في النموذج — اضغط إضافة لحفظها.');
                  }
                }}
                className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:opacity-95 text-white font-black text-xs shrink-0"
              >
                {gifts.some((g) => g.id === cpConfig.designatedGiftId || g.id === CP_EXCLUSIVE_GIFT_ID)
                  ? 'تخصيص وتعديل هدية CP'
                  : 'استعادة / إضافة هدية CP'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-pink-500/20 text-xs">
              <span className="font-bold text-pink-200 shrink-0">
                تحديد هدية السي بي من صندوق الهدايا:
              </span>
              <select
                value={cpConfig.designatedGiftId}
                onChange={(e) => {
                  setDesignatedCpGift(e.target.value);
                  showAdminNotice('تم تحديد هدية السي بي المعتمدة — عند رميها سيتم إنشاء علاقة CP وظهور صور الطرفين.');
                }}
                className="flex-1 min-h-[38px] rounded-xl bg-slate-950/90 border border-pink-400/35 px-3 text-white font-bold focus:outline-none focus:border-pink-400"
              >
                {gifts.map((g) => (
                  <option key={g.id} value={g.id} className="bg-slate-950 text-white">
                    {g.id === cpConfig.designatedGiftId ? '💑 [معتمدة حالياً] ' : ''}
                    {g.nameAr || g.name} ({g.coinPrice.toLocaleString()} كوينز)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Create Gift Form with Image URL + SVGA/MP4 Video URL */}
            <div className="lg:col-span-5 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-400" />
                <span>إضافة هدية جديدة (SVGA / MP4 / صور + صوت مخصص)</span>
              </h3>

              <form onSubmit={handleCreateGift} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">اسم الهدية:</label>
                  <input
                    type="text"
                    required
                    value={newGiftName}
                    onChange={(e) => setNewGiftName(e.target.value)}
                    placeholder="مثال: أسد الذهب الملكي"
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Any Image / SVGA / GIF / WebP / PNG URL + Direct Device Upload */}
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-slate-300 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        {newGiftIsLucky || newGiftCat === 'lucky'
                          ? 'صورة هدية الحظ (رفع من الجهاز أو رابط مباشر):'
                          : 'ملف / صورة الهدية (SVGA / PNG / GIF / WebP / APNG):'}
                      </span>
                    </span>
                    {newGiftImageUrl.trim() && (
                      <span className="font-mono text-[10px] text-sky-300">
                        {newGiftApngInfo && !newGiftVideoUrl.trim()
                          ? `APNG • ${(newGiftApngInfo.totalDurationMs / 1000).toFixed(1)}ث (${newGiftApngInfo.numFrames} إطار)`
                          : getMediaFormatLabel(newGiftImageUrl)}
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="min-h-[42px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingImageTarget === 'new' ? 'جاري الرفع...' : 'رفع صورة / SVGA'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,.apng,.svga,application/x-svga"
                        onChange={(e) => void handleGiftImageFileSelect(e, 'new')}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={newGiftImageUrl.startsWith('data:') ? '' : newGiftImageUrl}
                      onChange={(e) => {
                        setImageUploadFeedback(null);
                        setNewGiftImageUrl(e.target.value);
                      }}
                      placeholder={
                        newGiftImageUrl.startsWith('data:')
                          ? 'تم رفع الملف من الجهاز ✓ (أو الصق رابطاً بديلاً)'
                          : 'https://files.catbox.moe/....svga أو .png أو .gif'
                      }
                      dir="ltr"
                      className="flex-1 min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-sky-400"
                    />
                    {newGiftImageUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewGiftImageUrl('');
                          setImageUploadFeedback(null);
                        }}
                        title="مسح الصورة"
                        className="min-h-[42px] px-2.5 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {imageUploadFeedback?.target === 'new' && (
                    <div
                      className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                        imageUploadFeedback.ok
                          ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                          : 'bg-rose-500/12 border-rose-400/35 text-rose-200'
                      }`}
                    >
                      {imageUploadFeedback.text}
                    </div>
                  )}
                </div>

                {/* Animation / SVGA / Video URL Input */}
                <div>
                  <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-rose-400" />
                      <span>رابط حركة الهدية (SVGA / VAP / MP4 / WebM / APNG / GIF):</span>
                    </span>
                    {newGiftVideoUrl.trim() && (
                      <span className="font-mono text-[10px] text-rose-300">
                        {newGiftApngInfo
                          ? `APNG • ${(newGiftApngInfo.totalDurationMs / 1000).toFixed(1)}ث (${newGiftApngInfo.numFrames} إطار)`
                          : getMediaFormatLabel(newGiftVideoUrl)}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={newGiftVideoUrl}
                    onChange={(e) => setNewGiftVideoUrl(e.target.value)}
                    placeholder="https://files.catbox.moe/....svga أو .mp4 أو .vap أو .apng"
                    dir="ltr"
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-rose-300 font-mono text-left focus:outline-none focus:border-rose-400"
                  />
                </div>

                {/* Custom Gift Hit Sound URL + Live Test Button */}
                <div>
                  <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>رابط صوت الهدية عند الرمي (MP3 / WAV / OGG / M4A):</span>
                    </span>
                    {newGiftSoundUrl.trim() && (
                      <span className="font-mono text-[10px] text-emerald-300">
                        {getMediaFormatLabel(newGiftSoundUrl)}
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newGiftSoundUrl}
                      onChange={(e) => setNewGiftSoundUrl(e.target.value)}
                      placeholder="https://example.com/gift-sound.mp3"
                      dir="ltr"
                      className="flex-1 min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono text-left focus:outline-none focus:border-emerald-400"
                    />
                    {newGiftSoundUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          if (previewingAudioTarget === 'new') {
                            sound.stopPreviewAudio();
                            setPreviewingAudioTarget(null);
                          } else {
                            setPreviewingAudioTarget('new');
                            sound.previewAudioUrl(newGiftSoundUrl, () =>
                              setPreviewingAudioTarget(null)
                            );
                          }
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center gap-1 shrink-0"
                        title="تجربة الصوت"
                      >
                        {previewingAudioTarget === 'new' ? (
                          <Square className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{previewingAudioTarget === 'new' ? 'إيقاف' : 'تجربة'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Preview for uploaded Image / GIF / WebP / Video URL */}
                {(newGiftImageUrl.trim() || newGiftVideoUrl.trim()) && (
                  <div className="p-3 rounded-2xl bg-slate-950 border border-white/10 flex items-center gap-3">
                    {newGiftImageUrl.trim() && (
                      <SmartMediaView
                        mode="thumbnail"
                        url={newGiftImageUrl.trim()}
                        alt="معاينة الصورة"
                        className="w-14 h-14 rounded-xl object-contain bg-black border border-white/15 shrink-0"
                      />
                    )}
                    {newGiftVideoUrl.trim() && (
                      <SmartMediaView
                        mode="thumbnail"
                        url={newGiftVideoUrl.trim()}
                        preferVideo
                        alt="معاينة الحركة"
                        className="w-24 h-14 rounded-xl object-contain bg-black border border-rose-400/40 shrink-0"
                      />
                    )}
                    <div className="text-[11px] text-slate-400 leading-relaxed">
                      معاينة مباشرة — تُعرض الهدية بمقاس الغرفة بالكامل عند الرمي
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">الأيقونة البديلة:</label>
                    <input
                      type="text"
                      required
                      value={newGiftIcon}
                      onChange={(e) => setNewGiftIcon(e.target.value)}
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-center text-lg focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">التصنيف:</label>
                    <select
                      value={newGiftCat}
                      onChange={(e) => {
                        const val = e.target.value as GiftCategory;
                        setNewGiftCat(val);
                        if (val === 'lucky') setNewGiftIsLucky(true);
                      }}
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="luxury">فاخرة 🏎️</option>
                      <option value="cp">هدايا السي بي CP 💑</option>
                      <option value="lucky">هدايا الحظ 🍭</option>
                      <option value="classic">كلاسيكية 🌹</option>
                      <option value="romantic">رومانسية 💖</option>
                      <option value="magic">سحرية SVGA 🏰</option>
                      <option value="vip">VIP حصري 👑</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">
                      سعر العملات (حر بالكامل - أي سعر):
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={newGiftPriceInput}
                      onChange={(e) => setNewGiftPriceInput(sanitizeDigitsOnly(e.target.value))}
                      placeholder="0 أو أي سعر تريده"
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-mono tabular-nums font-bold text-left focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">عائد الألماس:</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={newGiftDiamondsInput}
                      onChange={(e) => setNewGiftDiamondsInput(sanitizeDigitsOnly(e.target.value))}
                      placeholder="0 أو أي قيمة"
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono tabular-nums font-bold text-left focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">
                      المؤثر الصوتي البديل:
                    </label>
                    <select
                      value={newGiftSound}
                      onChange={(e) => setNewGiftSound(e.target.value as SoundEffectType)}
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="fanfare">أبواق النصر الملكية</option>
                      <option value="roar">زئير التنين الأسطوري</option>
                      <option value="magic">سحر الفضاء والنجوم</option>
                      <option value="chime">رنين الأجراس الذهبية</option>
                      <option value="laser">صاروخ المجرة</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">
                      مدة العرض (ث - اتركه فارغاً للتلقائي):
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={newGiftDurationSec}
                      onChange={(e) => setNewGiftDurationSec(e.target.value)}
                      placeholder="تلقائي (كامل APNG/الفيديو)"
                      title="عند ترك الحقل فارغاً يعمل الفيديو و APNG بكامل مدتهما الطبيعية تلقائياً"
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-cyan-400 placeholder:text-[11px] placeholder:font-sans placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-white/10 cursor-pointer">
                  <span className="font-semibold text-pink-300">
                    تفعيل كهدية حظ (تربح مضاعفات عشوائية داخل الغرفة)
                  </span>
                  <input
                    type="checkbox"
                    checked={newGiftIsLucky || newGiftCat === 'lucky'}
                    onChange={(e) => setNewGiftIsLucky(e.target.checked)}
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md transition-colors"
                >
                  نشر الهدية في المتجر والغرف فوراً
                </button>
              </form>
            </div>

            {/* Active Gifts Catalog */}
            <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-white">
                    هدايا السيرفر المفعلة ({gifts.filter((g) => !g.isStarterDefault && g.id !== STARTER_DEFAULT_GIFT_ID).length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    اضغط تعديل لإضافة رابط MP4 أو صورة ·{' '}
                    <span className="text-emerald-300 font-semibold">
                      تحديث فوري لجميع المستخدمين عبر السيرفر
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isPurgingMocks}
                  onClick={async () => {
                    setIsPurgingMocks(true);
                    try {
                      const msg = await purgeMockCatalogs();
                      showAdminNotice(msg);
                    } catch (err: any) {
                      showAdminNotice(err?.message || 'تعذر تنظيف العناصر الوهمية');
                    } finally {
                      setIsPurgingMocks(false);
                    }
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors disabled:opacity-60"
                >
                  {isPurgingMocks ? 'جاري التنظيف...' : 'تنظيف السيرفر من الوهميات'}
                </button>
              </div>

              {gifts.some((g) => g.isStarterDefault || g.id === STARTER_DEFAULT_GIFT_ID) && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs leading-relaxed">
                  تظهر <strong className="text-amber-300">هدية ترحيب افتراضية واحدة</strong> في الغرف مؤقتاً حتى ترفع أول هدية فعلية من هنا — وتختفي تلقائياً بمجرد الرفع.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-0.5">
                {gifts.map((g) => {
                  const isStarter = Boolean(g.isStarterDefault || g.id === STARTER_DEFAULT_GIFT_ID);
                  return (
                  <div
                    key={g.id}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-between text-center text-xs space-y-2 ${
                      isStarter ? 'bg-amber-500/8 border-amber-400/35' : 'bg-slate-950/90 border-white/8'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[10px]">
                      <span className="font-mono text-pink-300">
                        {isStarter ? 'افتراضية مؤقتة' : g.isLucky || g.category === 'lucky' ? 'حظ 🍭' : ''}
                      </span>
                      <span className="font-mono text-rose-300 flex items-center gap-1">
                        {g.soundUrl && <span className="text-emerald-300">🔊</span>}
                        {g.videoUrl || g.imageUrl
                          ? getMediaFormatLabel(g.videoUrl || g.imageUrl)
                          : ''}
                      </span>
                    </div>

                    {g.imageUrl || g.videoUrl ? (
                      <SmartMediaView
                        mode="thumbnail"
                        url={g.imageUrl || g.videoUrl}
                        preferVideo={!g.imageUrl && Boolean(g.videoUrl)}
                        alt={g.nameAr}
                        className="w-12 h-12 rounded-xl object-contain bg-black border border-white/15"
                        fallback={<span className="text-3xl leading-none my-1">{g.icon}</span>}
                      />
                    ) : (
                      <span className="text-3xl leading-none my-1">{g.icon}</span>
                    )}

                    <div className="w-full">
                      <div className="font-bold text-white truncate">{g.nameAr}</div>
                      <div className="font-mono tabular-nums text-amber-300 font-bold mt-0.5">
                        {g.coinPrice.toLocaleString()} عملة
                      </div>
                    </div>

                    {!isStarter && (
                      <div className="flex items-center gap-1.5 w-full pt-1">
                        <button
                          type="button"
                          onClick={() => openEditGiftModal(g)}
                          className="flex-1 min-h-[34px] rounded-lg bg-white/8 hover:bg-white/14 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>روابط/تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            adminDeleteGift(g.id);
                            showAdminNotice(`تم حذف الهدية (${g.nameAr}).`);
                          }}
                          className="w-8 min-h-[34px] rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                          title="حذف الهدية"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2B: COMPREHENSIVE STORE MANAGEMENT (FRAMES, ENTRANCES, BADGES, BUBBLES) */}
      {activeTab === 'store' && (
        <div className="space-y-5">
          {/* Upload / Create New Store Item Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateStoreItem}
              className="lg:col-span-5 bg-[#101524] border border-amber-400/25 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-black text-sm sm:text-base text-amber-300 flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  <span>رفع عنصر جديد للمتجر بالرابط</span>
                </h2>
                <span className="text-[11px] text-emerald-300 font-bold">يظهر فوراً بالمتجر</span>
              </div>

              {/* Type Selector Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                {[
                  { id: 'profile_card', label: 'ورق البروفايل', emoji: '🪪' },
                  { id: 'badge', label: 'وسام / شارة', emoji: '🎖️' },
                  { id: 'frame', label: 'إطار صورة/مايك', emoji: '🪽' },
                  { id: 'entrance', label: 'تأثير دخولية', emoji: '🚘' },
                  { id: 'bubble', label: 'فقاعة دردشة', emoji: '💬' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const nextType = opt.id as StoreItem['type'];
                      setNewStoreType(nextType);
                      setNewStoreIcon(opt.emoji);
                    }}
                    className={`min-h-[38px] px-2 rounded-xl border font-bold flex items-center justify-center gap-1 transition-all ${
                      newStoreType === opt.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950 text-slate-300 border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 mb-1 font-semibold">اسم العنصر:</label>
                  <input
                    type="text"
                    required
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder={
                      newStoreType === 'profile_card'
                        ? 'مثال: ورق بروفايل التنين الذهبي الملكي'
                        : newStoreType === 'badge'
                        ? 'مثال: وسام القائد الذهبي VIP'
                        : newStoreType === 'entrance'
                        ? 'مثال: دخولية الأسد الذهبي VIP'
                        : newStoreType === 'frame'
                        ? 'مثال: إطار التاج الإمبراطوري'
                        : 'اسم العنصر في المتجر'
                    }
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">الأيقونة:</label>
                  <input
                    type="text"
                    value={newStoreIcon}
                    onChange={(e) => setNewStoreIcon(e.target.value)}
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-2 text-center text-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">السعر (عملة):</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={newStorePrice}
                    onChange={(e) => setNewStorePrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-mono tabular-nums font-bold focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">المدة (بالأيام):</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={newStoreDays}
                    onChange={(e) => setNewStoreDays(Math.max(1, Number(e.target.value) || 30))}
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="space-y-1.5">
                  <label className="block text-slate-300 font-semibold flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        {newStoreType === 'profile_card'
                          ? 'خلفية ورق الملف الشخصي (رفع من الجهاز أو رابط PNG/GIF/WebP):'
                          : newStoreType === 'badge'
                          ? 'صورة الوسام (رفع من الجهاز أو رابط PNG/GIF/WebP):'
                          : newStoreType === 'frame'
                          ? 'رابط أو رفع صورة الإطار (PNG / GIF / WebP):'
                          : newStoreType === 'entrance'
                          ? 'رابط صورة أو GIF / WebP الدخولية:'
                          : 'صورة العنصر (رفع من الجهاز أو رابط PNG / GIF / WebP):'}
                      </span>
                    </span>
                    {newStorePreviewUrl.trim() && (
                      <span className="font-mono text-[10px] text-sky-300">
                        {getMediaFormatLabel(newStorePreviewUrl)}
                      </span>
                    )}
                  </label>
                  <label className="w-full min-h-[40px] px-3 rounded-xl bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 text-amber-200 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingStoreImageTarget === 'new'
                        ? 'جاري تجهيز الصور...'
                        : newStoreType === 'profile_card'
                        ? 'رفع خلفية ورق البروفايل من الجهاز'
                        : newStoreType === 'entrance'
                        ? 'رفع صورة غلاف الدخولية من الجهاز'
                        : newStoreType === 'badge'
                        ? 'رفع وسام أو عدة أوسمة دفعة واحدة من الجهاز'
                        : 'رفع صورة من الجهاز'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.svga,application/x-svga"
                      multiple={newStoreType === 'badge'}
                      className="hidden"
                      onChange={(e) => void handleStoreImageFileSelect(e, 'new')}
                    />
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newStorePreviewUrl}
                    onChange={(e) => setNewStorePreviewUrl(e.target.value)}
                    placeholder="أو الصق رابط مباشر: https://files.catbox.moe/....svga أو .png أو .gif أو .webp"
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-sky-400"
                  />
                  {storeImageFeedback?.target === 'new' && (
                    <p
                      className={`text-[11px] font-semibold ${
                        storeImageFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {storeImageFeedback.text}
                    </p>
                  )}
                </div>

                {newStoreType === 'entrance' && (
                  <>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-purple-400" />
                          <span>رابط حركة الدخولية (SVGA / VAP / MP4 / WebM / APNG / GIF):</span>
                        </span>
                        {newStoreType === 'entrance' && (
                          <span className="font-mono text-[10px] text-purple-300">
                            {newStoreApngInfo && newStoreVideoUrl.trim()
                              ? `APNG • ${(newStoreApngInfo.totalDurationMs / 1000).toFixed(1)}ث`
                              : newStoreVideoUrl.trim()
                              ? getMediaFormatLabel(newStoreVideoUrl)
                              : ''}
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newStoreVideoUrl}
                        onChange={(e) => setNewStoreVideoUrl(e.target.value)}
                        placeholder="https://files.catbox.moe/....svga أو .mp4 أو .vap أو .apng"
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-purple-300 font-mono text-left focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">
                        مدة التشغيل بالثواني (اتركه فارغاً لكامل APNG/الفيديو):
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={newStoreEffectSec}
                        onChange={(e) => setNewStoreEffectSec(e.target.value)}
                        placeholder="تلقائي (كامل APNG/الفيديو)"
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-cyan-400 placeholder:text-[11px] placeholder:font-sans placeholder:text-slate-500"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">الوصف:</label>
                  <input
                    type="text"
                    value={newStoreDesc}
                    onChange={(e) => setNewStoreDesc(e.target.value)}
                    placeholder="وصف مختصر يظهر في المتجر..."
                    className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Live Visual Preview */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 flex items-center justify-center min-h-[112px]">
                {newStoreType === 'frame' ? (
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <img
                      src={currentUser.avatar}
                      alt="معاينة الإطار"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover"
                    />
                    {newStorePreviewUrl.trim() ? (
                      <SmartMediaView
                        mode="thumbnail"
                        url={newStorePreviewUrl.trim()}
                        alt="الإطار"
                        className="pointer-events-none absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] object-contain z-20"
                        fallback={null}
                      />
                    ) : (
                      <span className="text-xs text-slate-400 mr-3">معاينة الإطار</span>
                    )}
                  </div>
                ) : newStoreType === 'entrance' && (newStorePreviewUrl.trim() || newStoreVideoUrl.trim()) ? (
                  newStorePreviewUrl.trim() ? (
                    <SmartMediaView
                      mode="thumbnail"
                      url={newStorePreviewUrl.trim()}
                      alt="غلاف الدخولية"
                      className="w-full max-h-36 rounded-xl object-cover"
                      fallback={<span className="text-3xl">{newStoreIcon}</span>}
                    />
                  ) : (
                    <SmartMediaView
                      mode="thumbnail"
                      url={newStoreVideoUrl.trim()}
                      preferVideo
                      alt="معاينة الدخولية"
                      className="w-full max-h-32 rounded-xl object-contain"
                      fallback={<span className="text-3xl">{newStoreIcon}</span>}
                    />
                  )
                ) : newStorePreviewUrl.trim() ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={newStorePreviewUrl.trim()}
                    alt="معاينة"
                    className="max-h-24 object-contain rounded-xl"
                    fallback={<span className="text-3xl">{newStoreIcon}</span>}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-400 text-xs">
                    <span className="text-3xl">{newStoreIcon}</span>
                    <span>معاينة حية للعنصر عند إضافة الرابط</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors shadow-lg shadow-amber-500/15"
              >
                رفع وإضافة إلى المتجر فوراً
              </button>
            </form>

            {/* Existing Store Items Catalog */}
            <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-bold text-sm text-white">
                  كتالوج المتجر الشامل ({storeItems.length} عنصر)
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isPurgingMocks}
                    onClick={async () => {
                      setIsPurgingMocks(true);
                      try {
                        const msg = await purgeMockCatalogs();
                        showAdminNotice(msg);
                      } catch (err: any) {
                        showAdminNotice(err?.message || 'تعذر تنظيف العناصر الوهمية');
                      } finally {
                        setIsPurgingMocks(false);
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors disabled:opacity-60"
                  >
                    {isPurgingMocks ? 'جاري التنظيف...' : 'تنظيف السيرفر من الوهميات'}
                  </button>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
                  {[
                    { id: 'all', label: `الكل (${storeItems.filter((i) => !i.isVipExclusive).length})` },
                    { id: 'profile_card', label: `ورق البروفايل (${storeItems.filter((i) => !i.isVipExclusive && i.type === 'profile_card').length})` },
                    { id: 'badge', label: `الأوسمة (${storeItems.filter((i) => !i.isVipExclusive && i.type === 'badge').length})` },
                    { id: 'frame', label: `الإطارات (${storeItems.filter((i) => !i.isVipExclusive && i.type === 'frame').length})` },
                    { id: 'entrance', label: `الدخوليات (${storeItems.filter((i) => !i.isVipExclusive && i.type === 'entrance').length})` },
                    { id: 'bubble', label: `الفقاعات (${storeItems.filter((i) => !i.isVipExclusive && i.type === 'bubble').length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStoreFilter(tab.id as typeof storeFilter)}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
                        storeFilter === tab.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-950 text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                </div>
              </div>

              {storeItems.filter((item) => !item.isVipExclusive && (storeFilter === 'all' || item.type === storeFilter)).length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-950/60 border border-white/8 text-center text-xs text-slate-400 space-y-2">
                  <div className="text-3xl">🛍️</div>
                  <div>لا توجد عناصر متجر مرفوعة حالياً — استخدم النموذج الجانبي لإضافة ورق بروفايل أو أوسمة أو إطارات أو دخوليات.</div>
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[700px] overflow-y-auto pr-1">
                {storeItems
                  .filter((item) => !item.isVipExclusive && (storeFilter === 'all' || item.type === storeFilter))
                  .map((item) => {
                    const draft = getStoreDraft(item);
                    const isEquipped =
                      (item.type === 'frame' && currentUser.activeFrameId === item.id) ||
                      (item.type === 'entrance' && currentUser.activeEntranceId === item.id) ||
                      (item.type === 'badge' &&
                        (currentUser.activeBadgeId === item.id ||
                          (Array.isArray(currentUser.activeBadgeIds) &&
                            currentUser.activeBadgeIds.includes(item.id)))) ||
                      (item.type === 'bubble' && currentUser.activeBubbleId === item.id) ||
                      (item.type === 'profile_card' && currentUser.activeProfileCardId === item.id);
                    const typeLabel: Record<StoreItem['type'], string> = {
                      frame: 'إطار',
                      entrance: 'دخولية',
                      badge: 'وسام',
                      bubble: 'فقاعة',
                      profile_card: 'ورق بروفايل',
                    };

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border flex flex-col justify-between space-y-3 ${
                          isEquipped
                            ? 'bg-[#141b30] border-amber-400/60 shadow-lg'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="px-2 py-0.5 rounded-lg bg-white/8 text-amber-300 font-bold">
                              {typeLabel[item.type]}
                            </span>
                            {isEquipped && (
                              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold">
                                مفعل على حسابك
                              </span>
                            )}
                          </div>

                          {/* Preview */}
                          <div className="flex items-center justify-center py-2.5 bg-[#0a0e1a] rounded-xl border border-white/8 min-h-[96px]">
                            {item.type === 'frame' ? (
                              <div className="relative w-20 h-20 flex items-center justify-center">
                                <img
                                  src={currentUser.avatar}
                                  alt={draft.nameAr}
                                  referrerPolicy="no-referrer"
                                  className="w-14 h-14 rounded-full object-cover"
                                />
                                {draft.previewUrl.trim() ? (
                                  <SmartMediaView
                                    mode="thumbnail"
                                    url={draft.previewUrl.trim()}
                                    alt={draft.nameAr}
                                    className="pointer-events-none absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] object-contain z-20"
                                    fallback={<span className="absolute -top-2 -left-1 text-2xl">{item.icon}</span>}
                                  />
                                ) : (
                                  <span className="absolute -top-2 -left-1 text-2xl">{item.icon}</span>
                                )}
                              </div>
                            ) : item.type === 'entrance' && (draft.previewUrl.trim() || draft.videoUrl.trim()) ? (
                              draft.previewUrl.trim() ? (
                                <SmartMediaView
                                  mode="thumbnail"
                                  url={draft.previewUrl.trim()}
                                  alt={draft.nameAr}
                                  className="w-full h-28 rounded-lg object-cover"
                                  fallback={<span className="text-4xl">{item.icon}</span>}
                                />
                              ) : (
                                <SmartMediaView
                                  mode="thumbnail"
                                  url={draft.videoUrl.trim()}
                                  preferVideo
                                  alt={draft.nameAr}
                                  className="w-full h-24 rounded-lg object-contain"
                                  fallback={<span className="text-4xl">{item.icon}</span>}
                                />
                              )
                            ) : draft.previewUrl.trim() ? (
                              <SmartMediaView
                                mode="thumbnail"
                                url={draft.previewUrl.trim()}
                                alt={draft.nameAr}
                                className="h-20 object-contain rounded-lg"
                                fallback={<span className="text-4xl">{item.icon}</span>}
                              />
                            ) : (
                              <span className="text-4xl">{item.icon}</span>
                            )}
                          </div>

                          <div className="space-y-2 text-xs">
                            <input
                              type="text"
                              value={draft.nameAr}
                              onChange={(e) => setStoreField(item, { nameAr: e.target.value })}
                              className="w-full min-h-[36px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-white font-bold focus:outline-none focus:border-amber-400"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                dir="ltr"
                                value={draft.previewUrl}
                                onChange={(e) => setStoreField(item, { previewUrl: e.target.value })}
                                placeholder="رابط الصورة / GIF / WebP / PNG"
                                className="flex-1 min-w-0 min-h-[36px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-sky-300 font-mono text-left text-[11px] focus:outline-none focus:border-sky-400"
                              />
                              <label
                                className="min-h-[36px] px-2.5 rounded-xl bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                                title="رفع صورة من الجهاز"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>{uploadingStoreImageTarget === item.id ? '...' : 'رفع'}</span>
                                <input
                                  type="file"
                                  accept="image/*,.svga,application/x-svga"
                                  className="hidden"
                                  onChange={(e) => void handleStoreImageFileSelect(e, item)}
                                />
                              </label>
                            </div>
                            {item.type === 'entrance' && (
                              <>
                                <div className="text-[10px] font-bold text-purple-300">
                                  رابط حركة الدخولية (دخولية الغرفة — SVGA / MP4 / VAP / GIF):
                                </div>
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={draft.videoUrl}
                                  onChange={(e) => setStoreField(item, { videoUrl: e.target.value })}
                                  placeholder="رابط الدخولية (SVGA / MP4 / WebM / GIF / WebP)"
                                  className="w-full min-h-[36px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-purple-300 font-mono text-left text-[11px] focus:outline-none focus:border-purple-400"
                                />
                                <div className="flex items-center justify-between gap-2 bg-slate-900 border border-white/10 rounded-xl px-2.5 min-h-[34px]">
                                  <span className="text-[10px] text-slate-400">
                                    المدة (ث / تلقائي):
                                  </span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={120}
                                    value={draft.effectDurationSec}
                                    onChange={(e) =>
                                      setStoreField(item, {
                                        effectDurationSec: e.target.value,
                                      })
                                    }
                                    placeholder="تلقائي"
                                    title="اتركه فارغاً لتعمل الدخولية (APNG / فيديو) بكامل مدتها"
                                    className="w-16 bg-transparent text-left text-cyan-300 font-mono tabular-nums font-bold focus:outline-none placeholder:text-[10px] placeholder:font-sans placeholder:text-slate-500"
                                  />
                                </div>
                              </>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                min={0}
                                step={500}
                                value={draft.priceCoins}
                                onChange={(e) =>
                                  setStoreField(item, {
                                    priceCoins: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                title="السعر"
                                className="w-full min-h-[36px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-amber-300 font-mono tabular-nums font-bold focus:outline-none focus:border-amber-400"
                              />
                              <input
                                type="number"
                                min={1}
                                value={draft.durationDays}
                                onChange={(e) =>
                                  setStoreField(item, {
                                    durationDays: Math.max(1, Number(e.target.value) || 30),
                                  })
                                }
                                title="المدة بالأيام"
                                className="w-full min-h-[36px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-cyan-400"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-white/10">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                adminUpdateStoreItem(item.id, {
                                  nameAr: draft.nameAr.trim() || item.nameAr,
                                  previewUrl: draft.previewUrl.trim(),
                                  videoUrl:
                                    item.type === 'entrance'
                                      ? draft.videoUrl.trim() || undefined
                                      : undefined,
                                  effectDurationSec:
                                    item.type === 'entrance'
                                      ? parseOptionalDurationSec(draft.effectDurationSec)
                                      : undefined,
                                  priceCoins: Math.max(0, draft.priceCoins),
                                  durationDays: Math.max(1, draft.durationDays),
                                });
                                showAdminNotice(`تم حفظ (${draft.nameAr}) وتحديثه في المتجر فوراً.`);
                              }}
                              className="flex-1 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/16 text-white font-bold text-[11px] transition-colors"
                            >
                              حفظ
                            </button>
                            {item.type === 'entrance' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const previewItem: StoreItem = {
                                    ...item,
                                    nameAr: draft.nameAr.trim() || item.nameAr,
                                    previewUrl: draft.previewUrl.trim(),
                                    videoUrl: draft.videoUrl.trim() || undefined,
                                    effectDurationSec: parseOptionalDurationSec(
                                      draft.effectDurationSec
                                    ),
                                  };
                                  setPreviewingEntrance(previewItem);
                                  triggerEntranceEffect(previewItem);
                                }}
                                className="min-h-[36px] px-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 font-bold text-[11px] flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" />
                                <span>معاينة</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                adminDeleteStoreItem(item.id);
                                showAdminNotice(`تم حذف (${item.nameAr}) من المتجر.`);
                              }}
                              className="w-9 min-h-[36px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center shrink-0"
                              title="حذف من المتجر"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const updatedPayload: Partial<StoreItem> = {
                                nameAr: draft.nameAr.trim() || item.nameAr,
                                previewUrl: draft.previewUrl.trim(),
                                videoUrl:
                                  item.type === 'entrance'
                                    ? draft.videoUrl.trim() || undefined
                                    : undefined,
                                effectDurationSec:
                                  item.type === 'entrance'
                                    ? parseOptionalDurationSec(draft.effectDurationSec)
                                    : undefined,
                                priceCoins: Math.max(0, draft.priceCoins),
                                durationDays: Math.max(1, draft.durationDays),
                              };
                              adminUpdateStoreItem(item.id, updatedPayload);
                              equipInventoryItem(item.type, item.id, true);
                              showAdminNotice(`تم حفظ وتفعيل (${draft.nameAr}) على حسابك الآن!`);
                            }}
                            className="w-full min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] transition-colors"
                          >
                            حفظ وتفعيل الآن
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
              )}
            </div>
          </div>

          {/* Live Entrance Preview Modal inside Admin */}
          {previewingEntrance && (
            <div
              className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
              onClick={() => setPreviewingEntrance(null)}
            >
              <div
                className="relative w-full max-w-md aspect-[9/16] max-h-[82dvh] rounded-3xl overflow-hidden bg-[#0a0e1a] border border-amber-400/40 shadow-2xl flex flex-col items-center justify-center"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setPreviewingEntrance(null)}
                  className="absolute top-3 left-3 z-30 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
                {(() => {
                  const resolved = resolveEntranceStageMedia(previewingEntrance);
                  if (resolved.primaryUrl) {
                    return (
                      <SmartMediaView
                        mode="stage"
                        url={resolved.primaryUrl}
                        fallbackUrl={previewingEntrance.previewUrl}
                        preferVideo={resolved.preferVideo}
                        alt={previewingEntrance.nameAr}
                        vapUser={{
                          avatarUrl: currentUser.avatar,
                          displayName: currentUser.displayName,
                        }}
                        loop
                      />
                    );
                  }
                  return <span className="text-7xl animate-bounce">{previewingEntrance.icon}</span>;
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: USERS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* User List & Search */}
          <div className="lg:col-span-5 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="بحث برقم ID أو الاسم..."
                className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-2xl pr-9 pl-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredUsers.map((u) => {
                const isSelected = selectedUserId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUserId(u.id)}
                    className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs text-right transition-all ${
                      isSelected
                        ? 'bg-amber-400/15 border-amber-400/60 text-white'
                        : 'bg-slate-950/70 border-white/8 text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={u.avatar}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{u.displayName}</span>
                          <span className="text-amber-300 shrink-0">· VIP {u.vipLevel}</span>
                          {adminUserIds.includes(u.id) && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black shrink-0">
                              أدمن كامل
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">ID: {u.userCode}</div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="font-mono tabular-nums font-bold text-amber-300">
                        {u.coins.toLocaleString()}
                      </div>
                      <span className="text-[10px] text-slate-500">عملة</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* User Operations Panel */}
          <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl space-y-5">
            {selectedUser ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={selectedUser.avatar}
                      alt={selectedUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-amber-400 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-base text-white truncate">
                          {selectedUser.displayName}
                        </h3>
                        {adminUserIds.includes(selectedUser.id) && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[10px] font-black">
                            أدمن كامل في لوحة التحكم
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-amber-300 font-mono truncate">
                        ID: {selectedUser.userCode} · المستوى {selectedUser.level} · VIP{' '}
                        {selectedUser.vipLevel}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const isPromoted = adminUserIds.includes(selectedUser.id);
                        const res = isPromoted
                          ? adminRevokeFullAdmin(selectedUser.id)
                          : adminGrantFullAdmin(selectedUser.id);
                        showAdminNotice(res.message);
                      }}
                      className={`flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                        adminUserIds.includes(selectedUser.id)
                          ? 'bg-emerald-500/20 hover:bg-rose-500/20 border-emerald-400/50 hover:border-rose-400/50 text-emerald-200 hover:text-rose-200'
                          : 'bg-indigo-500/20 hover:bg-indigo-500/35 border-indigo-400/45 text-indigo-200'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {adminUserIds.includes(selectedUser.id)
                          ? 'سحب الأدمن الكامل'
                          : 'منح أدمن كامل'}
                      </span>
                    </button>

                    <button
                      onClick={() => adminToggleMute(selectedUser.id)}
                      className={`flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        selectedUser.isMuted
                          ? 'bg-rose-600 text-white'
                          : 'bg-white/8 text-slate-200 hover:bg-white/14'
                      }`}
                    >
                      {selectedUser.isMuted ? 'إلغاء الكتم' : 'كتم'}
                    </button>

                    <button
                      onClick={() => adminToggleBan(selectedUser.id)}
                      className={`flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        selectedUser.isBanned
                          ? 'bg-rose-600 text-white'
                          : 'bg-white/8 text-slate-200 hover:text-rose-300'
                      }`}
                    >
                      {selectedUser.isBanned ? 'فك الحظر' : 'حظر'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingUserAction({
                          type: 'zero',
                          userId: selectedUser.id,
                          displayName: selectedUser.displayName,
                          userCode: selectedUser.userCode,
                        })
                      }
                      className="flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/35 text-amber-300 transition-colors"
                    >
                      تصفير الحساب
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingUserAction({
                          type: 'delete',
                          userId: selectedUser.id,
                          displayName: selectedUser.displayName,
                          userCode: selectedUser.userCode,
                        })
                      }
                      className="flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 transition-colors flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف الحساب نهائياً</span>
                    </button>
                  </div>
                </div>

                {/* VIP Level Override */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    تعيين رتبة VIP فورياً:
                  </label>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                    {[0, 1, 3, 5, 7, 10, 12, 15].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => adminSetVipLevel(selectedUser.id, lvl)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                          selectedUser.vipLevel === lvl
                            ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                            : 'bg-slate-950 border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        VIP {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Balance Modification Form */}
                <form onSubmit={handleAdjustBalance} className="space-y-4 pt-3 border-t border-white/10">
                  <h4 className="font-bold text-xs text-white">تعديل رصيد المحفظة:</h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        العملات الذهبية (+ أو -):
                      </label>
                      <input
                        type="number"
                        step="10000"
                        value={adjustCoins}
                        onChange={(e) => setAdjustCoins(Number(e.target.value))}
                        className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-amber-300 font-mono tabular-nums font-bold focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        الألماس (+ أو -):
                      </label>
                      <input
                        type="number"
                        step="5000"
                        value={adjustDiamonds}
                        onChange={(e) => setAdjustDiamonds(Number(e.target.value))}
                        className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      سبب التعديل:
                    </label>
                    <input
                      type="text"
                      required
                      value={adjustNote}
                      onChange={(e) => setAdjustNote(e.target.value)}
                      className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg transition-colors"
                  >
                    تطبيق التعديل المالي في المحفظة
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                اختر مستخدماً من القائمة
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ROOMS MANAGEMENT, MODERATORS & CUSTOM BACKGROUNDS BY URL */}
      {activeTab === 'rooms' && (
        <div className="space-y-6">
          {/* Room Backgrounds URL Uploader + Gallery */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newBgUrl.trim()) return;
                const created = adminCreateRoomBackground({
                  nameAr: newBgName.trim() || `خلفية غرفة #${roomBackgrounds.length + 1}`,
                  imageUrl: newBgUrl.trim(),
                });
                setNewBgName('');
                setNewBgUrl('');
                showAdminNotice(`تم رفع الخلفية (${created.nameAr}) وتظهر الآن للمستخدمين داخل الغرف!`);
              }}
              className="lg:col-span-5 bg-[#101524] border border-amber-400/25 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-black text-sm sm:text-base text-amber-300 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  <span>رفع خلفية غرفة جديدة بالرابط</span>
                </h3>
                <span className="text-[11px] text-emerald-300 font-bold">تظهر فوراً بالغرف</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">اسم الخلفية:</label>
                  <input
                    type="text"
                    required
                    value={newBgName}
                    onChange={(e) => setNewBgName(e.target.value)}
                    placeholder="مثال: قاعة القصر الذهبي / سهرة النيون"
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>رابط صورة الخلفية (PNG / JPG / GIF / WebP):</span>
                    </span>
                  </label>
                  <input
                    type="url"
                    required
                    dir="ltr"
                    value={newBgUrl}
                    onChange={(e) => setNewBgUrl(e.target.value)}
                    placeholder="https://example.com/room-wallpaper.jpg"
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-sky-400"
                  />
                </div>

                {newBgUrl.trim() && (
                  <div className="relative h-32 rounded-2xl overflow-hidden border border-white/12 bg-slate-950">
                    <img
                      src={newBgUrl.trim()}
                      alt={newBgName || 'معاينة الخلفية'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-3 py-1.5 bg-black/70 text-[11px] font-bold text-white flex items-center justify-between">
                      <span className="truncate">{newBgName.trim() || 'معاينة مباشرة'}</span>
                      <span className="text-emerald-300 font-mono text-[10px]">PREVIEW</span>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة الخلفية للغرف فوراً</span>
                </button>
              </div>
            </form>

            {/* Uploaded Room Backgrounds Gallery */}
            <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-white">
                  خلفيات الغرف المرفوعة بالروابط ({roomBackgrounds.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  تظهر للمالك والمشرفين في إعدادات الغرفة للاختيار منها
                </span>
              </div>

              {roomBackgrounds.length === 0 ? (
                <div className="py-10 rounded-2xl bg-slate-950/70 border border-white/8 text-center space-y-2">
                  <div className="text-3xl opacity-80">🖼️</div>
                  <p className="text-xs text-slate-400">
                    لم يتم رفع خلفيات مخصصة بعد — أضف رابط صورة من النموذج وسيظهر فوراً في جميع الغرف.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-0.5">
                  {roomBackgrounds.map((bg) => (
                    <div
                      key={bg.id}
                      className="group relative rounded-2xl overflow-hidden border border-white/12 bg-slate-950 flex flex-col"
                    >
                      <div className="relative h-28 w-full overflow-hidden">
                        <img
                          src={bg.imageUrl}
                          alt={bg.nameAr}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminDeleteRoomBackground(bg.id);
                            showAdminNotice(`تم حذف الخلفية (${bg.nameAr}).`);
                          }}
                          className="absolute top-2 left-2 w-8 h-8 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-colors"
                          title="حذف الخلفية"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 text-right space-y-0.5">
                        <div className="text-xs font-bold text-white truncate">{bg.nameAr}</div>
                        <div className="text-[10px] font-mono text-sky-300/80 truncate" dir="ltr">
                          {bg.imageUrl}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active Rooms + Room Moderator Assignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => {
              const roomMods = (room.moderators || []).filter((id) => id !== room.ownerId);
              const candidateUsers = users.filter((u) => u.id !== room.ownerId);
              const selectedTargetId =
                roomModTargetUserByRoom[room.id] || candidateUsers[0]?.id || '';

              return (
                <div
                  key={room.id}
                  className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-white/10 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-mono text-amber-300">ID: {room.roomNo}</span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          room.isLocked
                            ? 'bg-rose-500/20 text-rose-300'
                            : room.type === 'password'
                            ? 'bg-amber-500/20 text-amber-300'
                            : room.type === 'vip'
                            ? 'bg-purple-500/20 text-purple-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {room.isLocked
                          ? '🔒 مقفلة'
                          : room.type === 'password'
                          ? '🔑 برمز مرور'
                          : room.type === 'vip'
                          ? '👑 VIP'
                          : 'عامة'}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-white">{room.title}</h4>
                    <div className="text-xs text-slate-400">المالك: {room.ownerName}</div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-cyan-300 font-mono">
                        المتواجدين: {room.onlineViewersCount}
                      </span>
                      <span className="text-amber-300/90 font-semibold">
                        المشرفون: {roomMods.length}
                      </span>
                    </div>

                    {/* Assign / Remove Room Moderator from Admin Dashboard */}
                    <div className="pt-2 border-t border-white/8 space-y-2">
                      <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                        <span>منح / سحب إشراف الغرفة:</span>
                      </div>

                      {candidateUsers.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedTargetId}
                            onChange={(e) =>
                              setRoomModTargetUserByRoom((prev) => ({
                                ...prev,
                                [room.id]: e.target.value,
                              }))
                            }
                            className="flex-1 min-w-0 h-9 rounded-xl bg-slate-950 border border-white/12 px-2 text-[11px] text-white focus:outline-none focus:border-amber-400"
                          >
                            {candidateUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.displayName} ({u.userCode})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              if (!selectedTargetId) return;
                              const res = adminToggleRoomModerator(room.id, selectedTargetId);
                              showAdminNotice(res.message);
                            }}
                            className="h-9 px-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 text-[11px] font-bold shrink-0 flex items-center gap-1"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>
                              {roomMods.includes(selectedTargetId) ? 'سحب' : 'منح إشراف'}
                            </span>
                          </button>
                        </div>
                      )}

                      {roomMods.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {roomMods.map((modId) => {
                            const modUser = users.find((u) => u.id === modId);
                            return (
                              <button
                                key={modId}
                                type="button"
                                onClick={() => {
                                  const res = adminToggleRoomModerator(room.id, modId);
                                  showAdminNotice(res.message);
                                }}
                                className="px-2 py-0.5 rounded-lg bg-indigo-500/20 hover:bg-rose-500/25 border border-indigo-400/30 text-[10px] text-indigo-200 flex items-center gap-1"
                                title="اضغط لسحب الإشراف"
                              >
                                <span>🛡️ {modUser?.displayName || modId}</span>
                                <X className="w-2.5 h-2.5" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      الألماس: {(room.totalDiamondsEarned / 1000).toFixed(0)}K
                    </span>
                    <button
                      onClick={() => {
                        adminCloseRoom(room.id);
                        showAdminNotice(`تم حذف الغرفة (${room.title}) وإزالتها نهائياً من الواجهة.`);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف الغرفة نهائياً</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4B: ANIMATED & CUSTOM ROOM EMOTES MANAGEMENT */}
      {activeTab === 'emotes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newEmoteUrl.trim() || isSavingEmotes) return;
              setIsSavingEmotes(true);
              setEmoteUploadFeedback(null);
              try {
                const created = adminCreateRoomEmote(
                  {
                    nameAr: newEmoteName.trim() || `إيموشن #${roomEmotes.length + 1}`,
                    url: newEmoteUrl.trim(),
                    category: newEmoteCategory,
                  },
                  { deferServerSync: true }
                );
                const updatedList = [created, ...roomEmotes.filter((em) => em.id !== created.id)];
                const saveRes = await adminSaveRoomEmotes(updatedList);
                if (saveRes.ok) {
                  setNewEmoteName('');
                  setNewEmoteUrl('');
                  setEmoteUploadFeedback({
                    ok: true,
                    text: `تم حفظ الإيموشن (${created.nameAr}) على السيرفر ويظهر الآن لدى جميع المستخدمين ✅`,
                  });
                  showAdminNotice(`تم حفظ الإيموشن (${created.nameAr}) على السيرفر ويظهر الآن داخل جميع الغرف الصوتية!`);
                } else {
                  setEmoteUploadFeedback({
                    ok: false,
                    text:
                      saveRes.error ||
                      'تعذر حفظ الإيموشن على السيرفر — يرجى تأكيد جلسة المدير من الشريط بالأعلى.',
                  });
                }
              } finally {
                setIsSavingEmotes(false);
              }
            }}
            className="lg:col-span-5 bg-[#101524] border border-amber-400/25 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm sm:text-base text-amber-300 flex items-center gap-2">
                <Smile className="w-4 h-4" />
                <span>إضافة وحفظ إيموشن للغرف</span>
              </h3>
              <span className="text-[11px] text-emerald-300 font-bold">SVGA · GIF · APNG · PNG</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">اسم الإيموشن:</label>
                  <input
                    type="text"
                    required
                    value={newEmoteName}
                    onChange={(e) => setNewEmoteName(e.target.value)}
                    placeholder="مثال: ضحكة / قلب / تصفيق"
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">الفئة:</label>
                  <select
                    value={newEmoteCategory}
                    onChange={(e) => setNewEmoteCategory(e.target.value)}
                    className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="متحرك">متحرك</option>
                    <option value="تعابير">تعابير</option>
                    <option value="تفاعل">تفاعل</option>
                    <option value="مشاعر">مشاعر</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>رابط الإيموشن أو ارفع ملف من جهازك:</span>
                  </span>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 cursor-pointer text-[11px] font-bold">
                    <Upload className="w-3 h-3" />
                    <span>{uploadingEmoteFile ? 'جاري الرفع...' : 'رفع ملف'}</span>
                    <input
                      type="file"
                      accept="image/*,.svga,.apng,.gif,.webp,.png"
                      className="hidden"
                      onChange={handleEmoteFileSelect}
                    />
                  </label>
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newEmoteUrl}
                  onChange={(e) => setNewEmoteUrl(e.target.value)}
                  placeholder="https://example.com/emote.svga أو gif/png"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-sky-400"
                />
              </div>

              {emoteUploadFeedback && (
                <div
                  className={`px-3 py-2 rounded-xl text-[11px] font-bold border ${
                    emoteUploadFeedback.ok
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                  }`}
                >
                  {emoteUploadFeedback.text}
                </div>
              )}

              {newEmoteUrl.trim() && (
                <div className="p-3 rounded-2xl border border-white/12 bg-slate-950 flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                    <SmartMediaView
                      mode="thumbnail"
                      url={newEmoteUrl.trim()}
                      alt={newEmoteName || 'معاينة'}
                      className="w-14 h-14 object-contain"
                      fallback={<span className="text-2xl">✨</span>}
                    />
                  </div>
                  <div className="min-w-0 text-right flex-1">
                    <div className="text-xs font-bold text-white truncate">
                      {newEmoteName.trim() || 'معاينة الإيموشن'}
                    </div>
                    <div className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                      اضغط "حفظ" لتثبيته في جميع الغرف
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingEmotes || !newEmoteUrl.trim()}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingEmotes ? 'جاري الحفظ...' : 'حفظ الإيموشن'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-white">
                  إيموشنات الغرف المحفوظة ({roomEmotes.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  تظهر مباشرة في قائمة الإيموشنات داخل كل غرفة
                </span>
              </div>
              <button
                type="button"
                disabled={isSavingEmotes}
                onClick={async () => {
                  setIsSavingEmotes(true);
                  setEmoteUploadFeedback(null);
                  try {
                    const saveRes = await adminSaveRoomEmotes();
                    if (saveRes.ok) {
                      setEmoteUploadFeedback({
                        ok: true,
                        text: `تم حفظ جميع الإيموشنات (${roomEmotes.length}) على السيرفر ومزامنتها لجميع المستخدمين ✅`,
                      });
                      showAdminNotice(
                        `تم حفظ جميع الإيموشنات (${roomEmotes.length}) ومزامنتها في الخادم بنجاح!`
                      );
                    } else {
                      setEmoteUploadFeedback({
                        ok: false,
                        text:
                          saveRes.error ||
                          'تعذر حفظ الإيموشنات على السيرفر — يرجى تأكيد جلسة المدير من الشريط بالأعلى.',
                      });
                    }
                  } finally {
                    setIsSavingEmotes(false);
                  }
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingEmotes ? 'جاري الحفظ...' : 'حفظ'}</span>
              </button>
            </div>

            {roomEmotes.length === 0 ? (
              <div className="py-12 rounded-2xl bg-slate-950/70 border border-white/8 text-center space-y-2">
                <div className="text-3xl opacity-80">🎭</div>
                <p className="text-xs text-slate-400">
                  لم تتم إضافة إيموشنات مخصصة بعد — أضف رابط أو ملف إيموشن متحرك ليظهر فوراً في الغرف.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[380px] overflow-y-auto pr-0.5">
                {roomEmotes.map((em) => (
                  <div
                    key={em.id}
                    className="relative rounded-2xl border border-white/12 bg-slate-950 p-3 flex flex-col items-center gap-2 text-center"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        adminDeleteRoomEmote(em.id);
                        showAdminNotice(`تم حذف الإيموشن (${em.nameAr}).`);
                      }}
                      className="absolute top-2 left-2 w-7 h-7 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white flex items-center justify-center shadow transition-colors"
                      title="حذف الإيموشن"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/8 flex items-center justify-center overflow-hidden mt-1">
                      <SmartMediaView
                        mode="thumbnail"
                        url={em.url}
                        alt={em.nameAr}
                        className="w-12 h-12 object-contain"
                        fallback={<span className="text-2xl">✨</span>}
                      />
                    </div>
                    <div className="w-full">
                      <div className="text-xs font-bold text-white truncate">{em.nameAr}</div>
                      <div className="text-[10px] text-amber-300/80">{em.category || 'متحرك'}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: RECHARGE AGENTS MANAGEMENT (ID-Based Assignment) */}
      {activeTab === 'agents' && (
        <div className="space-y-5">
          <div className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-white/10 space-y-4">
            <div>
              <h3 className="font-bold text-sm text-white">
                تنزيل وكالة شحن على حساب مستخدم برقم الـ ID:
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                أدخل ID المستخدم داخل التطبيق وحدد مبلغ وكالة الشحن ليظهر له قسم وكالة الشحن فوراً داخل محفظته.
              </p>
            </div>

            <form onSubmit={handleCreateAgent} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">ID المستخدم (مطلوب):</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newAgentUserCode}
                  onChange={(e) => setNewAgentUserCode(e.target.value)}
                  placeholder="مثال: 700100"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-teal-300 font-mono text-left focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">مبلغ وكالة الشحن (كوينز):</label>
                <input
                  type="number"
                  min={0}
                  step="10000"
                  required
                  value={newAgentBalance}
                  onChange={(e) => setNewAgentBalance(Math.max(0, Number(e.target.value)))}
                  placeholder="مبلغ وكالة الشحن"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-amber-300 font-mono focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">اسم الوكالة (اختياري):</label>
                <input
                  type="text"
                  value={newAgentName}
                  onChange={(e) => setNewAgentName(e.target.value)}
                  placeholder="يُملأ تلقائياً باسم المستخدم"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نسبة العمولة %:</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={newAgentRate}
                  onChange={(e) => setNewAgentRate(Math.max(0, Number(e.target.value)))}
                  placeholder="نسبة العمولة %"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-xs text-emerald-300 font-mono focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={!matchedAgentOwnerUser}
                  className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-xs shadow-md transition-colors"
                >
                  تنزيل وكالة الشحن
                </button>
              </div>
            </form>

            {newAgentUserCode.trim() && (
              <div className="pt-1">
                {matchedAgentOwnerUser ? (
                  <div className="inline-flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-emerald-500/12 border border-emerald-400/30 text-xs">
                    <img
                      src={matchedAgentOwnerUser.avatar}
                      alt={matchedAgentOwnerUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-emerald-400"
                    />
                    <span className="font-bold text-white">{matchedAgentOwnerUser.displayName}</span>
                    <span className="font-mono text-[11px] text-emerald-300">
                      ID: {matchedAgentOwnerUser.userCode}
                    </span>
                    <span className="text-[10px] text-emerald-200">✓ جاهز لتنزيل الوكالة</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs text-rose-300 font-semibold">
                    لم يتم العثور على مستخدم بهذا الـ ID داخل التطبيق
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map((ag) => (
              <div
                key={ag.id}
                className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-white/10 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-sm text-white truncate block">{ag.name}</span>
                      {ag.ownerUserCode && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg bg-teal-500/15 border border-teal-400/25 text-[10px] font-mono text-teal-300">
                          مالك الوكالة: ID {ag.ownerUserCode}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-teal-400 shrink-0">{ag.agentCode}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 my-3 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-950">
                      <span className="text-[10px] text-slate-400 block">الرصيد المتاح</span>
                      <div className="font-mono tabular-nums font-bold text-amber-300 mt-0.5 truncate">
                        {ag.balanceCoins.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950">
                      <span className="text-[10px] text-slate-400 block">إجمالي الشحن</span>
                      <div className="font-mono tabular-nums font-bold text-slate-200 mt-0.5 truncate">
                        {ag.totalRechargedCoins.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950">
                      <span className="text-[10px] text-slate-400 block">العمولة</span>
                      <div className="font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
                        {ag.commissionRate}%
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    adminTopupAgent(ag.id, 1000000);
                    showAdminNotice(`تمت إضافة 1,000,000 عملة لرصيد الوكيل ${ag.name}.`);
                  }}
                  className="w-full min-h-[42px] py-2 rounded-xl bg-white/8 hover:bg-white/14 text-teal-300 text-xs font-bold transition-colors"
                >
                  + شحن 1,000,000 عملة إضافية للوكيل
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: BETTING GAMES MANAGEMENT (Single 0-100% Win-Rate Slider + Cover Image Upload) */}
      {activeTab === 'games' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Add New Betting Game Form */}
          <form
            onSubmit={handleCreateBettingGame}
            className="lg:col-span-5 p-4 sm:p-5 rounded-3xl bg-[#101524] border border-purple-400/25 space-y-4 shadow-xl h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm sm:text-base text-purple-300 flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-amber-400" />
                <span>إضافة لعبة رهان جديدة</span>
              </h3>
              <span className="text-[11px] font-mono text-amber-300">
                نسبة الربح: {newGameWinRate}%
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">نوع محرك اللعبة:</label>
                <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'fish_hunter' as const, label: '🐠 صائد الأسماك', rate: 15, activeCls: 'bg-sky-500/20 border-sky-400 text-sky-200' },
                    { id: 'fruit_wheel_77' as const, label: '🎰 عجلة الفواكه 77', rate: 35, activeCls: 'bg-purple-500/20 border-purple-400 text-purple-200' },
                    { id: 'golden_food_wheel' as const, label: '🍗 عجلة الأطعمة', rate: 35, activeCls: 'bg-emerald-500/20 border-emerald-400 text-emerald-200' },
                    { id: 'fruit_jackpot_arcade' as const, label: '🍒 جاكبوت الفواكه', rate: 35, activeCls: 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200' },
                    { id: 'world_cup_arena' as const, label: '🏆 كأس العالم', rate: 35, activeCls: 'bg-teal-500/20 border-teal-400 text-teal-200' },
                    { id: 'lucky_fruit_wheel_77' as const, label: '👑 عجلة الحظ 77 HD', rate: 35, activeCls: 'bg-violet-500/20 border-violet-400 text-violet-200' },
                    { id: 'royal_roulette' as const, label: '🎡 الروليت الملكي', rate: 35, activeCls: 'bg-amber-500/20 border-amber-400 text-amber-200' },
                    { id: 'dynasty_clash' as const, label: '⚔️ صراع الممالك', rate: 35, activeCls: 'bg-rose-500/20 border-rose-400 text-rose-200' },
                  ].map((eng) => (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => {
                        setNewGameEngine(eng.id);
                        setNewGameWinRate(eng.rate);
                      }}
                      className={`min-h-[40px] rounded-xl px-2.5 font-bold border text-xs transition-colors ${
                        newGameEngine === eng.id
                          ? eng.activeCls
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {eng.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">اسم اللعبة:</label>
                <input
                  type="text"
                  required
                  value={newGameNameAr}
                  onChange={(e) => setNewGameNameAr(e.target.value)}
                  placeholder={
                    newGameEngine === 'fish_hunter'
                      ? 'مثال: صائد الأسماك الملكي'
                      : newGameEngine === 'golden_food_wheel'
                      ? 'مثال: عجلة الأطعمة الذهبية'
                      : newGameEngine === 'fruit_jackpot_arcade'
                      ? 'مثال: جاكبوت الفواكه'
                      : newGameEngine === 'world_cup_arena'
                      ? 'مثال: بطولة كأس العالم'
                      : newGameEngine === 'lucky_fruit_wheel_77'
                      ? 'مثال: عجلة الحظ 77 الملكية'
                      : newGameEngine === 'royal_roulette'
                      ? 'مثال: الروليت الملكي'
                      : newGameEngine === 'dynasty_clash'
                      ? 'مثال: صراع الممالك'
                      : 'مثال: عجلة الفواكه 77 الملكية'
                  }
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              {/* Single 0-100% Win-Rate Slider */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">نسبة الربح في اللعبة:</span>
                  <span className="font-mono font-black text-sm text-amber-300 tabular-nums">
                    {newGameWinRate}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={newGameWinRate}
                  onChange={(e) => setNewGameWinRate(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Cover Upload + Optional URL */}
              <div className="space-y-2">
                <label className="block text-slate-300 font-semibold">غلاف شكل اللعبة:</label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex-1 min-h-[42px] px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-purple-200 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingGameCoverTarget === 'new'
                        ? 'جاري رفع الغلاف...'
                        : 'رفع صورة غلاف من الجهاز'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleGameCoverFileSelect(e, 'new')}
                    />
                  </label>
                </div>

                <input
                  type="url"
                  dir="ltr"
                  value={newGameCoverUrl}
                  onChange={(e) => setNewGameCoverUrl(e.target.value)}
                  placeholder="أو ضع رابط غلاف اللعبة (اختياري)"
                  className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-purple-400"
                />

                {gameCoverFeedback?.target === 'new' && (
                  <p
                    className={`text-[11px] font-semibold ${
                      gameCoverFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {gameCoverFeedback.text}
                  </p>
                )}

                {newGameCoverUrl.trim() && (
                  <div className="relative h-32 rounded-2xl overflow-hidden border border-amber-400/30 bg-slate-950">
                    <img
                      src={newGameCoverUrl.trim()}
                      alt={newGameNameAr || 'معاينة غلاف اللعبة'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة اللعبة لمركز الألعاب</span>
              </button>
            </div>
          </form>

          {/* Existing Betting Games List */}
          <div className="lg:col-span-7 space-y-3">
            <div className="p-4 rounded-3xl bg-[#101524] border border-white/10 flex items-center justify-between">
              <h3 className="font-bold text-sm text-white">
                ألعاب الرهان المفعلة ({bettingGames.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                كل لعبة لها شريط تحكم واحد في نسبة الربح (0% - 100%) وغلاف مخصص
              </span>
            </div>

            {bettingGames.map((game: BettingGameConfig) => (
              <div
                key={game.id}
                className="p-4 rounded-3xl bg-[#101524] border border-white/10 space-y-3.5 shadow-lg"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden border border-amber-400/40 bg-gradient-to-br from-purple-900 via-indigo-950 to-slate-950 flex items-center justify-center shrink-0">
                      {game.coverUrl ? (
                        <img
                          src={game.coverUrl}
                          alt={game.nameAr}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : game.engine === 'golden_food_wheel' ? (
                        <div className="w-full h-full fw-canvas-bg flex items-center justify-center p-2">
                          <img
                            src="/assets/food-wheel/icons/pizza.png"
                            alt={game.nameAr}
                            className="w-full h-full object-contain drop-shadow-sm"
                          />
                        </div>
                      ) : game.engine === 'fruit_jackpot_arcade' ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#4a0d6e] to-[#1a0433] flex items-center justify-center p-2">
                          <img
                            src="/assets/games/fruit-jackpot/sprites/fruit_cherry.png"
                            alt={game.nameAr}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : game.engine === 'world_cup_arena' ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#064e3b] to-[#022c22] flex items-center justify-center p-2">
                          <img
                            src="/assets/games/world-cup/trophy.png"
                            alt={game.nameAr}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : game.engine === 'lucky_fruit_wheel_77' ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#581c87] to-[#15042d] flex items-center justify-center p-2">
                          <img
                            src="/assets/games/lucky-77/icon_77_large.png"
                            alt={game.nameAr}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : game.engine === 'royal_roulette' ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#064e2b] to-[#051e12] flex items-center justify-center p-1.5">
                          <img
                            src="/assets/games/royal-roulette/wheel_outer.png"
                            alt={game.nameAr}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : game.engine === 'dynasty_clash' ? (
                        <img
                          src="/assets/games/dynasty-clash/commander_cao_cao_1797602665313.jpg"
                          alt={game.nameAr}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="text-2xl">
                          {game.engine === 'fish_hunter' ? '🐠' : '🎰'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-sm text-white truncate">{game.nameAr}</div>
                      <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                        {game.engine === 'fish_hunter'
                          ? 'صائد الأسماك'
                          : game.engine === 'golden_food_wheel'
                          ? 'عجلة الأطعمة الذهبية'
                          : game.engine === 'fruit_jackpot_arcade'
                          ? 'جاكبوت الفواكه'
                          : game.engine === 'world_cup_arena'
                          ? 'بطولة كأس العالم'
                          : game.engine === 'lucky_fruit_wheel_77'
                          ? 'عجلة الحظ 77 الملكية'
                          : game.engine === 'royal_roulette'
                          ? 'الروليت الملكي'
                          : game.engine === 'dynasty_clash'
                          ? 'صراع الممالك'
                          : 'عجلة الفواكه 77'}{' '}
                        · نسبة الربح: {game.winRatePercent}%
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label className="min-h-[36px] px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingGameCoverTarget === game.id ? 'جاري الرفع...' : 'رفع غلاف'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleGameCoverFileSelect(e, game.id)}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        adminUpdateBettingGame(game.id, { enabled: !game.enabled })
                      }
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-colors ${
                        game.enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-white/8 text-slate-400 border border-white/10'
                      }`}
                    >
                      {game.enabled ? 'مفعلة' : 'معطلة'}
                    </button>

                    {bettingGames.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          adminDeleteBettingGame(game.id);
                          showAdminNotice(`تم حذف اللعبة (${game.nameAr}).`);
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center justify-center"
                        title="حذف اللعبة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {gameCoverFeedback?.target === game.id && (
                  <p
                    className={`text-[11px] font-semibold ${
                      gameCoverFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {gameCoverFeedback.text}
                  </p>
                )}

                {/* Single 0-100% Win-Rate Slider */}
                <div className="p-3 rounded-2xl bg-slate-950 border border-white/8 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-semibold">شريط التحكم في نسبة الربح:</span>
                    <span className="font-mono font-black text-amber-300 tabular-nums">
                      {game.winRatePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={game.winRatePercent}
                    onChange={(e) =>
                      adminUpdateBettingGame(game.id, {
                        winRatePercent: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>0% (أصعب ربح)</span>
                    <span>50%</span>
                    <span>100% (ربح دائم)</span>
                  </div>
                </div>

                {game.engine === 'golden_food_wheel' && (
                  <FoodWheelAdminPanel
                    game={game}
                    onUpdate={(updates) => adminUpdateBettingGame(game.id, updates)}
                    onNotice={showAdminNotice}
                  />
                )}

                {(game.engine === 'fruit_jackpot_arcade' ||
                  game.engine === 'world_cup_arena' ||
                  game.engine === 'lucky_fruit_wheel_77' ||
                  game.engine === 'royal_roulette' ||
                  game.engine === 'dynasty_clash') && (
                  <BettingGameAdminControls
                    game={game}
                    onUpdate={(updates) => adminUpdateBettingGame(game.id, updates)}
                    onNotice={showAdminNotice}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: AGENCIES MANAGEMENT */}
      {activeTab === 'agencies' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agencies.map((agency) => (
            <div
              key={agency.id}
              className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-white/10 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-2xl shrink-0">{agency.logo}</span>
                    <h4 className="font-bold text-sm text-white truncate">{agency.name}</h4>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      agency.status === 'active' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {agency.status === 'active' ? 'نشطة' : 'معلقة'}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-2">
                  المالك: {agency.ownerName} · العمولة:{' '}
                  <span className="text-amber-300 font-mono">{agency.commissionRate}%</span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-300 font-mono">المضيفين: {agency.hostCount}</span>
                <button
                  onClick={() => {
                    const nextStatus = agency.status === 'active' ? 'suspended' : 'active';
                    adminUpdateAgencyStatus(agency.id, nextStatus);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-slate-200 font-bold"
                >
                  {agency.status === 'active' ? 'إيقاف مؤقت' : 'تفعيل الوكالة'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: STAFF ROLES & FULL ADMIN PERMISSIONS */}
      {activeTab === 'staff' && (() => {
        const cleanQuery = adminGrantSearch.trim().toLowerCase();
        const candidateUsers = users.filter((u) => {
          if (!cleanQuery) return true;
          return (
            u.displayName.toLowerCase().includes(cleanQuery) ||
            u.username.toLowerCase().includes(cleanQuery) ||
            u.userCode.toLowerCase().includes(cleanQuery) ||
            u.id.toLowerCase().includes(cleanQuery)
          );
        });
        const effectiveSelectedGrantId =
          selectedGrantUserId && candidateUsers.some((u) => u.id === selectedGrantUserId)
            ? selectedGrantUserId
            : candidateUsers[0]?.id || '';
        const promotedAdminUsers = adminUserIds
          .map((id) => users.find((u) => u.id === id))
          .filter((u): u is NonNullable<typeof u> => Boolean(u));

        return (
          <div className="space-y-5">
            {/* Full Admin Dashboard Grant Panel */}
            <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-[#131c33] via-[#101524] to-[#0c111f] border border-emerald-400/35 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      منح أدمن كامل في لوحة التحكم لأي حساب
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      اختر أي حساب من المستخدمين المسجلين لإعطائه دخولاً وصلاحيات كاملة 100% لجميع أقسام لوحة التحكم.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-black self-start sm:self-auto">
                  {promotedAdminUsers.length} حساب بصلاحية أدمن كامل
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
                <div className="md:col-span-4 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={adminGrantSearch}
                    onChange={(e) => setAdminGrantSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو ID الحساب..."
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl pr-9 pl-3 text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="md:col-span-5">
                  <select
                    value={effectiveSelectedGrantId}
                    onChange={(e) => setSelectedGrantUserId(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white font-semibold focus:outline-none focus:border-emerald-400"
                  >
                    {candidateUsers.length === 0 ? (
                      <option value="">لا توجد حسابات مطابقة للبحث</option>
                    ) : (
                      candidateUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName} (ID: {u.userCode})
                          {adminUserIds.includes(u.id) ? ' ✓ أدمن كامل' : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={!effectiveSelectedGrantId}
                    onClick={() => {
                      if (!effectiveSelectedGrantId) return;
                      const res = adminGrantFullAdmin(effectiveSelectedGrantId);
                      showAdminNotice(res.message);
                    }}
                    className="w-full min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>منح أدمن كامل</span>
                  </button>
                </div>
              </div>

              {/* Active Master + Promoted Full Admins List */}
              <div className="space-y-2.5 pt-2">
                <div className="text-xs font-bold text-slate-300">
                  الحسابات التي تمتلك صلاحية الأدمن الكامل حالياً:
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-amber-200 truncate">
                        حساب المالك الأساسي (Super Admin)
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono truncate" dir="ltr">
                        {adminSession?.email || adminAuthStatus?.emailHint || adminEmail}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[10px] font-black self-start sm:self-auto">
                    صلاحية أساسية دائمة
                  </span>
                </div>

                {promotedAdminUsers.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/8 text-xs text-slate-400 text-center">
                    لم يتم ترقية أي حساب مستخدم إضافي للأدمن الكامل بعد — اختر حساباً من الأعلى واضغط «منح أدمن كامل».
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {promotedAdminUsers.map((adminUser) => {
                      const isSelfActive = adminUser.id === currentUser.id;
                      return (
                        <div
                          key={adminUser.id}
                          className="p-3.5 rounded-2xl bg-slate-950/85 border border-emerald-400/25 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={adminUser.avatar}
                              alt={adminUser.displayName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-400/60 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{adminUser.displayName}</span>
                                {isSelfActive && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-bold shrink-0">
                                    أنت
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono truncate">
                                ID: {adminUser.userCode} · VIP {adminUser.vipLevel}
                              </div>
                              <div className="text-[10px] text-emerald-300 font-bold mt-0.5">
                                صلاحية كاملة لجميع أقسام لوحة التحكم (100%)
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const res = adminRevokeFullAdmin(adminUser.id);
                              showAdminNotice(res.message);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 font-bold shrink-0 transition-colors cursor-pointer"
                          >
                            سحب الأدمن
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-400/25 text-xs text-indigo-200">
              نظام الصلاحيات الموزعة (RBAC): لكل مشرف وموظف صلاحيات واضحة ومستقلة.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {staff.map((member) => (
                <div
                  key={member.id}
                  className="p-4 rounded-2xl bg-[#101524] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/8 flex items-center justify-center font-bold text-amber-400 shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{member.name}</div>
                      <div className="text-slate-400 truncate">
                        @{member.username} · {member.lastActive}
                      </div>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-indigo-300 shrink-0">{member.role}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* TAB 8: FINANCIAL LEDGER */}
      {activeTab === 'ledger' && (
        <div className="bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-400" />
            <span>السجل المالي العام للعمليات ({transactions.length})</span>
          </h3>

          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3 rounded-2xl bg-slate-950/90 border border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white break-words">{tx.details}</div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {tx.userName} · {tx.timestamp}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-0.5 shrink-0">
                  {tx.coinsDelta !== 0 && (
                    <div
                      className={`font-mono tabular-nums font-bold ${
                        tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.coinsDelta > 0
                        ? `+${tx.coinsDelta.toLocaleString()}`
                        : tx.coinsDelta.toLocaleString()}{' '}
                      عملة
                    </div>
                  )}
                  {tx.diamondsDelta !== 0 && (
                    <div className="font-mono tabular-nums font-bold text-cyan-300">
                      {tx.diamondsDelta > 0
                        ? `+${tx.diamondsDelta.toLocaleString()}`
                        : tx.diamondsDelta.toLocaleString()}{' '}
                      ألماس
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 9: SERVER STORAGE & ADMIN CREDENTIALS */}
      {activeTab === 'server' && (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#10192b] via-[#0e1524] to-[#0b101d] border border-emerald-500/30 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white">حالة الخادم والتخزين</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-400/40">
                      ● يعمل مباشرة
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono" dir="ltr">
                    Express REST + SSE + WebSocket (/ws/voice) · Local Browser Persistence
                  </p>
                </div>
              </div>
            </div>

            {cloudMessage && (
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 text-xs text-emerald-300 font-semibold">
                {cloudMessage}
              </div>
            )}

            {/* Active Data Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/8">
                <div className="text-slate-400 text-[11px]">المستخدمون</div>
                <div className="text-white font-black text-base mt-1">{users.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/8">
                <div className="text-slate-400 text-[11px]">الغرف الصوتية</div>
                <div className="text-amber-300 font-black text-base mt-1">{rooms.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/8">
                <div className="text-slate-400 text-[11px]">الهدايا</div>
                <div className="text-pink-300 font-black text-base mt-1">{gifts.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/8">
                <div className="text-slate-400 text-[11px]">المعاملات</div>
                <div className="text-cyan-300 font-black text-base mt-1">{transactions.length}</div>
              </div>
            </div>
          </div>

          {/* Supabase PostgreSQL Integration Card (Project rujxqwdeedpktdtqkapn) */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#0e1f1c] via-[#101628] to-[#0b101d] border border-emerald-500/35 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white">قاعدة بيانات Supabase</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        supabaseStatus.state === 'connected'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                          : supabaseStatus.state === 'permission_denied' || supabaseStatus.state === 'not_configured'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                          : supabaseStatus.state === 'checking'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-400/40'
                          : 'bg-rose-500/15 text-rose-300 border-rose-400/40'
                      }`}
                    >
                      {supabaseStatus.state === 'connected'
                        ? '● متصل بـ Supabase'
                        : supabaseStatus.state === 'permission_denied'
                        ? '⚠ يتطلب تنفيذ schema.sql'
                        : supabaseStatus.state === 'not_configured'
                        ? '⚠ بانتظار مفتاح ANON KEY'
                        : supabaseStatus.state === 'checking'
                        ? 'جاري الفحص...'
                        : '● غير متصل'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono" dir="ltr">
                    Project: {supabaseStatus.projectId} · DB: {supabaseStatus.databaseId}
                    {supabaseUser?.email ? ` · Auth: ${supabaseUser.email}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshSupabaseConnection()}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>فحص الاتصال</span>
                </button>
                <button
                  type="button"
                  disabled={isSyncingSupabaseAll}
                  onClick={async () => {
                    setIsSyncingSupabaseAll(true);
                    try {
                      const res = await syncAllDataToSupabase();
                      showAdminNotice(res.message);
                    } finally {
                      setIsSyncingSupabaseAll(false);
                    }
                  }}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-105 disabled:opacity-60 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isSyncingSupabaseAll
                      ? 'جاري الرفع إلى Supabase...'
                      : 'مزامنة كل الهدايا والبيانات إلى Supabase الآن'}
                  </span>
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/80 border border-white/10 text-xs text-slate-200 leading-relaxed space-y-2.5">
              <div>{supabaseStatus.message}</div>
              {supabaseUser && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="text-[11px] font-semibold">
                    حالة توثيق بريد المدير في Supabase:{' '}
                    {supabaseUser.emailVerified ? (
                      <span className="text-emerald-300 font-bold">موثّق ومفعّل ✓</span>
                    ) : (
                      <span className="text-amber-300 font-bold">
                        بانتظار تأكيد البريد الإلكتروني ({supabaseUser.email})
                      </span>
                    )}
                  </span>
                  {!supabaseUser.emailVerified && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await resendSupabaseVerification();
                          showAdminNotice(res.message);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer"
                      >
                        إرسال رابط التفعيل
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const verified = await reloadSupabaseAuthStatus();
                          showAdminNotice(
                            verified
                              ? 'تم تأكيد البريد بنجاح! المزامنة الفورية مع Supabase مفعّلة الآن.'
                              : 'لم يتم تأكيد الرابط بعد — افتح بريدك واضغط رابط التفعيل ثم أعد المحاولة.'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold cursor-pointer"
                      >
                        تحديث الحالة
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Admin Cleanup / Reset Actions */}
            <div className="rounded-3xl bg-[#141518] border border-rose-500/35 p-5 space-y-4 shadow-xl">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-black">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">إجراءات الحذف والتصفير الشامل</h3>
                  <p className="text-xs text-zinc-400">
                    تصفير الكاريزما، المتصدرين، الرسائل، الكوينزات، الألماس، الحقائب والمنشورات لجميع المستخدمين وعلى السيرفر فوراً
                  </p>
                </div>
              </div>

              {/* Primary Full Reset Button */}
              <button
                type="button"
                onClick={() => setPendingResetAction('full')}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 border border-rose-400/50 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-950/60 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>تصفير شامل لكل شيء في التطبيق (كاريزما · متصدرين · رسائل · كوينزات · ألماس · حقائب)</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingResetAction('charisma')}
                  className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-amber-400" />
                  <span>تصفير الكاريزما والمتصدرين</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPendingResetAction('messages')}
                  className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                  <span>حذف وتصفير جميع الرسائل</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPendingResetAction('balances')}
                  className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Coins className="w-4 h-4 text-cyan-300" />
                  <span>تصفير الكوينزات والألماس</span>
                </button>
              </div>
            </div>
          </div>

          {/* Clean Single Admin Email + Password Account Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#13192b] via-[#101524] to-[#0b101d] border border-amber-400/25 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    حساب لوحة التحكم (البريد الإلكتروني وكلمة السر)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    البريد النشط حالياً:{' '}
                    <span className="font-mono text-amber-300" dir="ltr">
                      {adminSession?.email || adminAuthStatus?.emailHint || adminEmail}
                    </span>
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold self-start sm:self-auto">
                حساب إدارة واحد نظيف
              </span>
            </div>

            {adminSession && (
              <div className="p-3 rounded-2xl bg-indigo-500/12 border border-indigo-400/30 text-xs text-indigo-200 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                <span>أنت مسجّل الآن بحساب البريد الإلكتروني وكلمة السر وتُحدَّث الهدايا والمتجر فوراً لجميع متصلي السيرفر.</span>
                <button
                  type="button"
                  onClick={() => void signOutCloud()}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            )}

            {adminCredsFeedback && (
              <div
                className={`p-3 rounded-2xl border text-xs font-bold ${
                  adminCredsFeedback.ok
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                }`}
              >
                {adminCredsFeedback.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminCredsFeedback(null);
                const cleanEmail = newAdminEmailInput.trim();
                if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                  setAdminCredsFeedback({
                    ok: false,
                    text: 'يرجى إدخال بريد إلكتروني صحيح.',
                  });
                  return;
                }
                if (newAdminPasswordInput.length < 6) {
                  setAdminCredsFeedback({
                    ok: false,
                    text: 'كلمة السر يجب أن تكون 6 أحرف على الأقل.',
                  });
                  return;
                }
                if (newAdminPasswordInput !== newAdminPasswordConfirm) {
                  setAdminCredsFeedback({
                    ok: false,
                    text: 'كلمتا المرور غير متطابقتين.',
                  });
                  return;
                }
                setIsUpdatingAdminCreds(true);
                try {
                  const res = await updateAdminEmailCredentials({
                    email: cleanEmail,
                    password: newAdminPasswordInput,
                    displayName: newAdminDisplayNameInput.trim() || 'مدير التطبيق',
                  });
                  setAdminCredsFeedback({ ok: res.ok, text: res.message });
                  if (res.ok) {
                    setNewAdminPasswordInput('');
                    setNewAdminPasswordConfirm('');
                    showAdminNotice(res.message);
                  }
                } finally {
                  setIsUpdatingAdminCreds(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
            >
              <div>
                <label className="block text-slate-300 font-semibold mb-1">اسم المدير:</label>
                <input
                  type="text"
                  value={newAdminDisplayNameInput}
                  onChange={(e) => setNewAdminDisplayNameInput(e.target.value)}
                  placeholder="مدير التطبيق"
                  required
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
                  <Mail className="w-3.5 h-3.5 text-amber-400" />
                  <span>البريد الإلكتروني الجديد للمدير:</span>
                </label>
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={newAdminEmailInput}
                  onChange={(e) => setNewAdminEmailInput(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-mono text-left focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>كلمة السر الجديدة (6 أحرف على الأقل):</span>
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  value={newAdminPasswordInput}
                  onChange={(e) => setNewAdminPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono text-left focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>تأكيد كلمة السر الجديدة:</span>
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  value={newAdminPasswordConfirm}
                  onChange={(e) => setNewAdminPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono text-left focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isUpdatingAdminCreds}
                  className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-xs transition-colors"
                >
                  {isUpdatingAdminCreds ? 'جاري التحديث...' : 'حفظ البريد وكلمة السر لحساب المدير'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 10: SELF-HOSTED VOICE SERVER & OPTIONAL AGORA CLOUD */}
      {activeTab === 'agora' && (() => {
        const activeProvider = agoraConfig.provider || 'self_hosted';
        const isSelfHostedActive = activeProvider !== 'agora';

        return (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#10192b] via-[#0e1524] to-[#0b101d] border border-cyan-500/30 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
                  <Mic className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white">
                      {isSelfHostedActive
                        ? 'السيرفر الصوتي الخاص (WebRTC + WebSocket)'
                        : 'حساب Agora السحابي (اختياري)'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-400/40">
                      {isSelfHostedActive
                        ? voiceServerSnapshot?.status === 'online'
                          ? '● متصل ويعمل مباشرة'
                          : '● مفعّل · السيرفر الخاص'
                        : '● وضع Agora مفعّل'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono" dir="ltr">
                    {isSelfHostedActive
                      ? `Self-Hosted Signaling: /ws/voice · Media: WebRTC Full-Duplex`
                      : `Active App ID: ${agoraConfig.appId}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isRefreshingVoiceServer}
                  onClick={() => void refreshVoiceDiagnostics()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshingVoiceServer ? 'animate-spin' : ''}`} />
                  <span>تحديث الحالة</span>
                </button>

                <button
                  type="button"
                  disabled={isTestingAgora}
                  onClick={async () => {
                    setIsTestingAgora(true);
                    setAgoraTestStatus(null);
                    const testRoomId = rooms[0]?.id || 'room_tyy';
                    const res = await agoraVoice.testConnection(testRoomId);
                    setAgoraTestStatus({
                      ok: res.ok,
                      message: res.message,
                      requiresToken: res.requiresToken,
                    });
                    await refreshVoiceDiagnostics();
                    setIsTestingAgora(false);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Wifi className="w-4 h-4" />
                  <span>
                    {isTestingAgora
                      ? 'جاري الاختبار...'
                      : isSelfHostedActive
                      ? 'اختبار اتصال السيرفر الصوتي'
                      : 'اختبار اتصال Agora المباشر'}
                  </span>
                </button>
              </div>
            </div>

            {/* Engine Provider Switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  updateAgoraConfig({ provider: 'self_hosted' });
                  setAgoraTestStatus(null);
                  showAdminNotice('تم تفعيل السيرفر الصوتي الخاص (WebRTC + WebSocket) بدون الحاجة لأي توكن خارجي.');
                }}
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer ${
                  isSelfHostedActive
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                    : 'bg-slate-950/70 border-white/10 text-slate-300 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span>السيرفر الصوتي الخاص (مفعّل تلقائياً)</span>
                  <span className="text-emerald-300">{isSelfHostedActive ? '✓ نشط' : 'تفعيل'}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  بث صوتي مباشر بين المايكات عبر WebSocket (/ws/voice) و WebRTC دون قيود شهادات خارجية.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  updateAgoraConfig({ provider: 'agora' });
                  setAgoraTestStatus(null);
                  showAdminNotice('تم التحويل إلى محرك Agora Cloud.');
                }}
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer ${
                  !isSelfHostedActive
                    ? 'bg-amber-500/15 border-amber-400/60 text-white'
                    : 'bg-slate-950/70 border-white/10 text-slate-300 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span>Agora Cloud (اختياري)</span>
                  <span className="text-amber-300">{!isSelfHostedActive ? '✓ نشط' : 'تبديل'}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  استخدم Agora RTC مع App ID وشهادة App Certificate أو Temp Token.
                </p>
              </button>
            </div>

            {agoraTestStatus && (
              <div
                className={`p-3.5 rounded-2xl border text-xs font-bold space-y-2 ${
                  agoraTestStatus.ok
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                }`}
              >
                <div>{agoraTestStatus.message}</div>
                {agoraTestStatus.requiresToken && (
                  <div className="p-2.5 rounded-xl bg-black/30 border border-amber-400/30 text-amber-200 font-normal leading-relaxed space-y-1">
                    <div className="font-black text-amber-300">يمكنك التبديل للسيرفر الصوتي الخاص أعلاه فوراً أو تفعيل شهادة Agora من الأسفل.</div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left: Self-Hosted Voice Server Live Telemetry OR Agora Config */}
              {isSelfHostedActive ? (
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="font-black text-sm text-emerald-300">
                      مراقبة السيرفر الصوتي الخاص المباشر
                    </div>
                    <span className="font-mono text-[11px] text-slate-400" dir="ltr">
                      {voiceServerSnapshot?.wsPath || '/ws/voice'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-white/8">
                      <div className="text-slate-400 text-[11px]">حالة السيرفر</div>
                      <div className="text-emerald-300 font-black text-base mt-1">
                        {isRefreshingVoiceServer
                          ? 'جاري الفحص...'
                          : voiceServerSnapshot?.status === 'online'
                          ? 'متصل Online'
                          : 'جاري التحقق'}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-white/8">
                      <div className="text-slate-400 text-[11px]">الغرف الصوتية النشطة</div>
                      <div className="text-amber-300 font-mono tabular-nums font-black text-base mt-1">
                        {voiceServerSnapshot?.activeRoomsCount ?? 0}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-white/8">
                      <div className="text-slate-400 text-[11px]">المستخدمون المتصلون</div>
                      <div className="text-cyan-300 font-mono tabular-nums font-black text-base mt-1">
                        {voiceServerSnapshot?.activePeersCount ?? 0}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-white/8">
                      <div className="text-slate-400 text-[11px]">المتحدثون على المايك</div>
                      <div className="text-pink-300 font-mono tabular-nums font-black text-base mt-1">
                        {voiceServerSnapshot?.activeSpeakersCount ?? 0}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-900/80 border border-white/8 space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                    <div className="font-bold text-white">كيف يعمل السيرفر الصوتي الخاص بك؟</div>
                    <div>• يعمل خادم الإشارات WebSocket مباشرة على منفذ التطبيق (<span className="font-mono text-cyan-300">/ws/voice</span>).</div>
                    <div>• بمجرد جلوس المستخدم على أي مايك داخل الغرفة يتم التقاط الصوت وإرساله عبر WebRTC Full-Duplex لجميع المستمعين والمتحدثين الآخرين.</div>
                    <div>• يدعم الكتم الفوري، إلغاء الصدى والضوضاء التلقائي، وإعادة الربط التلقائي عند ضعف الشبكة.</div>
                  </div>
                </div>
              ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!isValidAgoraAppId(agoraAppIdInput)) {
                    showAdminNotice('يرجى إدخال Agora App ID صحيح مكون من 32 حرف/رقم.');
                    return;
                  }
                  let tokenToSave = agoraTokenInput.trim() || undefined;
                  let extractedAppId = agoraAppIdInput.trim();
                  if (tokenToSave && tokenToSave.startsWith('007')) {
                    const info = await parseAgoraTokenInfo(tokenToSave);
                    if (info.valid && info.appId) {
                      extractedAppId = info.appId;
                      setAgoraAppIdInput(info.appId);
                    }
                    if (info.valid && !info.isRtcToken) {
                      tokenToSave = undefined;
                      setAgoraTokenInput('');
                      updateAgoraConfig({ provider: 'agora', appId: extractedAppId, rtcToken: undefined });
                      showAdminNotice(
                        `تم تفعيل App ID (${extractedAppId}). التوكن المُدخل (${info.serviceLabel}) مخصص للشات وليس RTC Voice Token.`
                      );
                      return;
                    }
                  }
                  updateAgoraConfig({
                    provider: 'agora',
                    appId: extractedAppId,
                    rtcToken: tokenToSave,
                  });
                  showAdminNotice('تم حفظ وتفعيل إعدادات Agora للصوت المباشر.');
                }}
                className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-3.5 text-xs"
              >
                <div className="font-black text-sm text-amber-300">
                  إعدادات مشروع Agora (App ID / Certificate / Token)
                </div>

                {/* Server-side App Certificate Setter */}
                <div className="p-3 rounded-xl bg-slate-900/80 border border-cyan-400/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-200">توليد التوكن تلقائياً بالسيرفر (App Certificate)</span>
                    <span className="font-mono text-[10px] text-emerald-300">
                      {serverAgoraStatus?.hasCertificate ? `مفعّل (${serverAgoraStatus.certificateSource})` : 'غير مضبوط'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      dir="ltr"
                      value={agoraCertInput}
                      onChange={(e) => setAgoraCertInput(e.target.value)}
                      placeholder="32-char Primary App Certificate"
                      className="flex-1 min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-200 font-mono text-left focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      disabled={isSavingCert || !agoraCertInput.trim()}
                      onClick={async () => {
                        if (!adminSession) {
                          showAdminNotice('يرجى تسجيل الدخول بحساب المسؤول أولاً لحفظ شهادة الخادم.');
                          return;
                        }
                        setIsSavingCert(true);
                        try {
                          const res = await saveServerAgoraCertificate(
                            adminSession.token,
                            agoraCertInput,
                            agoraAppIdInput
                          );
                          if (res.ok) {
                            showAdminNotice('تم حفظ وتفعيل شهادة Agora على الخادم بنجاح.');
                            setAgoraCertInput('');
                            await refreshVoiceDiagnostics();
                          } else {
                            showAdminNotice(res.error || 'تعذر حفظ شهادة Agora على الخادم.');
                          }
                        } finally {
                          setIsSavingCert(false);
                        }
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black disabled:opacity-50"
                    >
                      {isSavingCert ? 'حفظ...' : 'حفظ الشهادة'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    لصق توكن Agora (007...) لاستخراج App ID وفحصه تلقائياً:
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={agoraTokenInspectorInput}
                    onChange={(e) => setAgoraTokenInspectorInput(e.target.value)}
                    placeholder="007eJxTY..."
                    className="w-full bg-slate-900 border border-white/12 rounded-xl p-2.5 text-cyan-300 font-mono text-[11px] focus:outline-none focus:border-cyan-400"
                  />
                  {parsedAgoraToken && (
                    <div
                      className={`mt-2 p-2.5 rounded-xl border text-[11px] space-y-1 ${
                        parsedAgoraToken.valid
                          ? 'bg-slate-900/90 border-cyan-400/30 text-slate-200'
                          : 'bg-rose-950/60 border-rose-400/30 text-rose-200'
                      }`}
                    >
                      {parsedAgoraToken.valid ? (
                        <>
                          <div>
                            <span className="text-slate-400">App ID المستخرج: </span>
                            <span className="font-mono text-emerald-300 font-bold" dir="ltr">
                              {parsedAgoraToken.appId}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">نوع التوكن: </span>
                            <span className="font-bold text-amber-300">
                              {parsedAgoraToken.serviceLabel}
                            </span>
                          </div>
                          {parsedAgoraToken.channelName && (
                            <div dir="ltr" className="text-slate-300 font-mono">
                              Channel: {parsedAgoraToken.channelName}
                            </div>
                          )}
                        </>
                      ) : (
                        <div>{parsedAgoraToken.error || 'تعذر قراءة التوكن'}</div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Agora App ID (32-char hex):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={agoraAppIdInput}
                    onChange={(e) => setAgoraAppIdInput(e.target.value)}
                    placeholder="d5c272d82b094c2f86ccc75df0819dfe"
                    className="w-full min-h-[42px] bg-slate-900 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/8 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-300">
                    أسماء قنوات الغرف النشطة:
                  </div>
                  <div className="flex flex-wrap gap-1.5" dir="ltr">
                    {rooms.slice(0, 4).map((r) => {
                      const ch = formatAgoraChannelName(r.id);
                      const isCopied = copiedAgoraChannel === ch;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(ch);
                            setCopiedAgoraChannel(ch);
                            setTimeout(() => setCopiedAgoraChannel(null), 1800);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[10px] font-mono text-cyan-200 flex items-center gap-1 cursor-pointer"
                          title={`نسخ قناة غرفة ${r.title}`}
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                          <span>{ch}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    RTC Temp Token (اختياري):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={agoraTokenInput}
                    onChange={(e) => setAgoraTokenInput(e.target.value)}
                    placeholder="اختياري في حال عدم ضبط App Certificate بالسيرفر"
                    className="w-full min-h-[42px] bg-slate-900 border border-white/12 rounded-xl px-3 text-amber-200 font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
                  >
                    حفظ وتفعيل حساب Agora
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = updateAgoraConfig({}, true);
                      setAgoraAppIdInput(reset.appId);
                      setAgoraTokenInput('');
                      showAdminNotice('تمت إعادة تعيين إعدادات الصوت للافتراضي (السيرفر الصوتي الخاص).');
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-white/8 hover:bg-white/12 text-slate-300 font-bold cursor-pointer"
                  >
                    استعادة الافتراضي
                  </button>
                </div>
              </form>
              )}

              {/* Right: Live Microphone & Browser Audio Tester */}
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-4 text-xs flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="font-black text-sm text-emerald-300">
                    فحص وتفعيل الميكروفون والصوت في المتصفح
                  </div>
                  <p className="text-slate-400 leading-relaxed">
                    استخدم هذا الفحص للتأكد من منح المتصفح صلاحية الميكروفون وأن الصوت المباشر جاهز قبل دخول الغرف الصوتية.
                  </p>

                  <div className="p-3 rounded-xl bg-slate-900/90 border border-white/8 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300 font-semibold">مؤشر التقاط الميكروفون المباشر</span>
                      <span className="font-mono text-emerald-300 font-bold">{micProbeLevel}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-100"
                        style={{ width: `${micProbeLevel}%` }}
                      />
                    </div>
                  </div>

                  {micProbeMsg && (
                    <div className="p-3 rounded-xl bg-slate-900 border border-white/10 text-slate-200 font-semibold">
                      {micProbeMsg}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isMicProbing ? (
                    <button
                      type="button"
                      onClick={async () => {
                        sound.unlockAudio();
                        setIsMicProbing(true);
                        const res = await agoraVoice.startMicProbe((lvl) => setMicProbeLevel(lvl));
                        setMicProbeMsg(res.message);
                        if (!res.ok) {
                          setIsMicProbing(false);
                          setMicProbeLevel(0);
                        }
                      }}
                      className="flex-1 min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      <span>تشغيل وفحص الميكروفون الآن</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        agoraVoice.stopMicProbe();
                        setIsMicProbing(false);
                        setMicProbeLevel(0);
                        setMicProbeMsg('تم إيقاف فحص الميكروفون.');
                      }}
                      className="flex-1 min-h-[42px] px-4 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 font-black flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Square className="w-4 h-4" />
                      <span>إيقاف الفحص</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.playWinChime();
                      agoraVoice.resumeRemoteAudio(true);
                      setMicProbeMsg('تم تفعيل سماعة المتصفح وتشغيل نغمة الاختبار بنجاح 🔊');
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>تفعيل السماعة</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* TAB: VIP MANAGEMENT (Levels 1..20, Delete Tiers, Visible Count, Noble Appearance & Privileges Uploads) */}
      {activeTab === 'vip' && (() => {
        const sortedDrafts = [...vipDrafts].sort((a, b) => a.level - b.level);
        const activeVip =
          sortedDrafts.find((t) => t.level === selectedVipEditLevel) || sortedDrafts[0];
        const enabledDraftsCount = sortedDrafts.filter((t) => t.enabled !== false).length;

        const saveAndNotifyVip = async (nextList: VipTier[], successMsg: string) => {
          const ordered = [...nextList].sort((a, b) => a.level - b.level);
          setVipDrafts(ordered);
          const res = await adminSaveVipTiers(ordered);
          if (res?.error) {
            showAdminNotice(res.error);
          } else {
            showAdminNotice(successMsg);
          }
        };

        const updateVipDraftField = (level: number, patch: Partial<VipTier>) => {
          setVipDrafts((prev) =>
            prev.map((t) => {
              if (t.level !== level) return t;
              const merged: VipTier = { ...t, ...patch };
              // Sync direct media fields into nobleItems if present
              if (
                Array.isArray(merged.nobleItems) &&
                ('badgeUrl' in patch ||
                  'frameUrl' in patch ||
                  'bubbleUrl' in patch ||
                  'entranceVideoUrl' in patch ||
                  'profileBgUrl' in patch ||
                  'carUrl' in patch ||
                  'micWaveUrl' in patch ||
                  'homeCoverUrl' in patch)
              ) {
                merged.nobleItems = merged.nobleItems.map((it) => {
                  if (it.kind === 'badge' && 'badgeUrl' in patch) return { ...it, mediaUrl: patch.badgeUrl };
                  if (it.kind === 'frame' && 'frameUrl' in patch) return { ...it, mediaUrl: patch.frameUrl };
                  if (it.kind === 'bubble' && 'bubbleUrl' in patch) return { ...it, mediaUrl: patch.bubbleUrl };
                  if (it.kind === 'entrance' && 'entranceVideoUrl' in patch)
                    return { ...it, mediaUrl: patch.entranceVideoUrl };
                  if (it.kind === 'profile_bg' && 'profileBgUrl' in patch)
                    return { ...it, mediaUrl: patch.profileBgUrl };
                  if (it.kind === 'car' && 'carUrl' in patch) return { ...it, mediaUrl: patch.carUrl };
                  if (it.kind === 'mic_wave' && 'micWaveUrl' in patch) return { ...it, mediaUrl: patch.micWaveUrl };
                  if (it.kind === 'home_cover' && 'homeCoverUrl' in patch)
                    return { ...it, mediaUrl: patch.homeCoverUrl };
                  return it;
                });
              }
              return merged;
            })
          );
        };

        const handleVipMediaUpload = async (
          e: React.ChangeEvent<HTMLInputElement>,
          level: number,
          field:
            | 'frameUrl'
            | 'entranceVideoUrl'
            | 'bubbleUrl'
            | 'badgeUrl'
            | 'emblemUrl'
            | 'profileBgUrl'
            | 'micWaveUrl'
            | 'homeCoverUrl'
            | 'carUrl'
        ) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const res = await processGiftImageFile(file, {
            maxDim: field === 'badgeUrl' ? 220 : field === 'emblemUrl' || field === 'frameUrl' ? 300 : 280,
            maxDataUrlChars: 42_000,
          });
          if (res.ok && res.dataUrl) {
            updateVipDraftField(level, { [field]: res.dataUrl });
            showAdminNotice('تم رفع الملف بنجاح — اضغط "حفظ ونشر كل مستويات VIP" لاعتماده.');
          } else {
            showAdminNotice(res.error || 'تعذر رفع الملف.');
          }
        };

        const handleNobleItemUpload = async (
          e: React.ChangeEvent<HTMLInputElement>,
          level: number,
          itemId: string
        ) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const res = await processGiftImageFile(file, {
            maxDim: 220,
            maxDataUrlChars: 34_000,
          });
          if (res.ok && res.dataUrl) {
            setVipDrafts((prev) =>
              prev.map((t) => {
                if (t.level !== level) return t;
                const currentItems = resolveTierNobleItems(t);
                const nextItems = currentItems.map((it) =>
                  it.id === itemId ? { ...it, mediaUrl: res.dataUrl, previewable: true } : it
                );
                return applyNobleItemPatchToTier(t, nextItems);
              })
            );
            showAdminNotice('تم رفع صورة المظهر النبيل بنجاح — اضغط "حفظ ونشر" لاعتمادها.');
          } else {
            showAdminNotice(res.error || 'تعذر رفع الملف.');
          }
        };

        const handlePrivilegeMediaUpload = async (
          e: React.ChangeEvent<HTMLInputElement>,
          level: number,
          privId: string
        ) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const res = await processGiftImageFile(file, {
            maxDim: 160,
            maxDataUrlChars: 24_000,
          });
          if (res.ok && res.dataUrl) {
            setVipDrafts((prev) =>
              prev.map((t) => {
                if (t.level !== level) return t;
                const currentPrivs = resolveTierPrivileges(t);
                return {
                  ...t,
                  exclusivePrivileges: currentPrivs.map((p) =>
                    p.id === privId ? { ...p, mediaUrl: res.dataUrl } : p
                  ),
                };
              })
            );
            showAdminNotice('تم رفع أيقونة الامتياز بنجاح — اضغط "حفظ ونشر" لاعتمادها.');
          } else {
            showAdminNotice(res.error || 'تعذر رفع الملف.');
          }
        };

        const handleAddVipLevel = () => {
          const maxLevel = sortedDrafts.reduce((mx, t) => Math.max(mx, t.level), 0);
          if (sortedDrafts.length >= 20 || maxLevel >= 20) {
            showAdminNotice('الحد الأقصى لمستويات الـ VIP هو 20 مستوى.');
            return;
          }
          const nextLvl = maxLevel + 1;
          const newTier: VipTier = {
            level: nextLvl,
            nameAr: `VIP ${nextLvl} الأسطوري`,
            nameEn: `Legendary VIP ${nextLvl}`,
            coinCostMonthly: Math.max(10000, (sortedDrafts[sortedDrafts.length - 1]?.coinCostMonthly || 500000) * 2),
            badgeIcon: '👑',
            frameColor: '#f59e0b',
            entranceName: `دخولية VIP ${nextLvl} الملكية`,
            entranceIcon: '🐉',
            perks: ['شارة ملكية مميزة', 'دخولية خاصة بالغرف', 'حماية من الطرد والكتم'],
            chatColor: '#fde68a',
            enabled: true,
          };
          setVipDrafts((prev) => [...prev, newTier]);
          setSelectedVipEditLevel(nextLvl);
        };

        const handleDeleteVipLevel = async (levelToDelete: number) => {
          if (sortedDrafts.length <= 1) {
            showAdminNotice('يجب الإبقاء على مستوى VIP واحد على الأقل.');
            return;
          }
          const remaining = sortedDrafts.filter((t) => t.level !== levelToDelete);
          if (selectedVipEditLevel === levelToDelete && remaining.length > 0) {
            setSelectedVipEditLevel(remaining[0].level);
          }
          await saveAndNotifyVip(remaining, `تم حذف VIP ${levelToDelete} وحفظ التعديلات على السيرفر.`);
        };

        const handleApplyVisibleCount = async (targetCount: number) => {
          const clamped = Math.max(1, Math.min(sortedDrafts.length, Math.round(targetCount)));
          setVipVisibleCountInput(clamped);
          const next = sortedDrafts.map((t, idx) => ({
            ...t,
            enabled: idx < clamped,
          }));
          await saveAndNotifyVip(next, `تم تحديد عرض ${clamped} مستويات VIP في المركز ونشرها للجميع.`);
        };

        const handleDeleteHiddenTiers = async () => {
          const kept = sortedDrafts.filter((t) => t.enabled !== false);
          if (kept.length === 0) {
            showAdminNotice('يجب الإبقاء على مستوى واحد ظاهر على الأقل.');
            return;
          }
          if (!kept.some((t) => t.level === selectedVipEditLevel)) {
            setSelectedVipEditLevel(kept[0].level);
          }
          await saveAndNotifyVip(kept, `تم حذف المستويات المخفية نهائياً (${kept.length} مستويات متبقية).`);
        };

        const matchedVipUsers = users.filter((u) => {
          const q = vipAssignUserQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            u.displayName.toLowerCase().includes(q) ||
            u.userCode.toLowerCase().includes(q)
          );
        }).slice(0, 6);

        const activeNobleItems: VipNobleItem[] = activeVip ? resolveTierNobleItems(activeVip) : [];
        const activePrivileges: VipExclusivePrivilege[] = activeVip
          ? resolveTierPrivileges(activeVip)
          : [];

        return (
          <div className="space-y-5">
            {vipPreviewStageUrl && (
              <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center">
                <SmartMediaView
                  mode="stage"
                  url={vipPreviewStageUrl}
                  muted={false}
                  loop={false}
                  onEnded={() => setVipPreviewStageUrl(null)}
                />
                <button
                  type="button"
                  onClick={() => setVipPreviewStageUrl(null)}
                  className="fixed top-6 left-6 z-[130] px-4 py-2 rounded-full bg-black/85 border border-amber-400/40 text-amber-200 text-xs font-black flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  <span>إغلاق المعاينة</span>
                </button>
              </div>
            )}

            {/* Header & Global VIP Actions */}
            <div className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-amber-400/25 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-600 text-slate-950 flex items-center justify-center shrink-0">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-white">
                      إدارة مركز VIP ({enabledDraftsCount} ظاهر من أصل {sortedDrafts.length} مستوى)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      حدّد عدد مستويات VIP الظاهرة، احذف أي مستوى، وارفع شعارات ومقتنيات المظهر النبيل والامتيازات مباشرة
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddVipLevel}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-amber-300 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة مستوى جديد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      adminResetVipTiers();
                      showAdminNotice('تم استعادة مستويات الـ VIP الافتراضية.');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الافتراضي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void saveAndNotifyVip(sortedDrafts, 'تم حفظ ونشر جميع إعدادات الـ VIP بنجاح!');
                    }}
                    className="min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>حفظ ونشر كل مستويات VIP</span>
                  </button>
                </div>
              </div>

              {/* Visible VIP Count Selector & Quick Trim Bar */}
              <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-black text-amber-300">تحديد عدد مستويات VIP الظاهرة:</span>
                  <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setVipVisibleCountInput((v) => Math.max(1, v - 1))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-white font-black"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={sortedDrafts.length}
                      value={vipVisibleCountInput}
                      onChange={(e) =>
                        setVipVisibleCountInput(
                          Math.max(1, Math.min(sortedDrafts.length, Number(e.target.value) || 1))
                        )
                      }
                      className="w-12 bg-transparent text-center font-mono font-black text-amber-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setVipVisibleCountInput((v) => Math.min(sortedDrafts.length, v + 1))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-white font-black"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleApplyVisibleCount(vipVisibleCountInput)}
                    className="min-h-[34px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black"
                  >
                    تطبيق وحفظ الظهور
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[3, 6, 8, sortedDrafts.length]
                    .filter((n, idx, arr) => n > 0 && n <= sortedDrafts.length && arr.indexOf(n) === idx)
                    .map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => void handleApplyVisibleCount(preset)}
                        className={`min-h-[32px] px-2.5 rounded-lg font-bold border transition ${
                          enabledDraftsCount === preset
                            ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {preset === sortedDrafts.length ? `الكل (${preset})` : `عرض ${preset}`}
                      </button>
                    ))}
                  {enabledDraftsCount < sortedDrafts.length && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteHiddenTiers()}
                      className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف المخفي نهائياً</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* VIP Tier Selector Strip with Inline Delete */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {sortedDrafts.map((tier) => (
                <div key={tier.level} className="relative flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedVipEditLevel(tier.level)}
                    className={`min-h-[40px] pl-3 pr-3.5 py-1.5 rounded-2xl text-xs font-black whitespace-nowrap flex items-center gap-1.5 border transition-all ${
                      selectedVipEditLevel === tier.level
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg'
                        : tier.enabled === false
                        ? 'bg-slate-900/50 text-slate-500 border-white/5 opacity-70'
                        : 'bg-[#101524] text-slate-200 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>{tier.badgeIcon}</span>
                    <span>VIP {tier.level}</span>
                    {tier.enabled === false && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-black/30 text-slate-400">مخفي</span>
                    )}
                  </button>
                  {sortedDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteVipLevel(tier.level);
                      }}
                      title={`حذف VIP ${tier.level}`}
                      className="mr-1 w-6 h-6 rounded-full bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white flex items-center justify-center transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {activeVip && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Editor Form */}
                <div className="lg:col-span-8 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="font-black text-sm text-amber-300">
                      تعديل بيانات VIP {activeVip.level} — {activeVip.nameAr}
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-slate-300 font-bold">ظاهر في المركز</span>
                        <input
                          type="checkbox"
                          checked={activeVip.enabled !== false}
                          onChange={(e) =>
                            updateVipDraftField(activeVip.level, { enabled: e.target.checked })
                          }
                          className="w-4 h-4 accent-amber-400"
                        />
                      </label>
                      {sortedDrafts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteVipLevel(activeVip.level)}
                          className="min-h-[34px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف VIP {activeVip.level}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">الاسم بالعربية:</label>
                      <input
                        type="text"
                        value={activeVip.nameAr}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { nameAr: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">الاسم بالإنجليزية:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={activeVip.nameEn}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { nameEn: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-slate-200 font-mono text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">التكلفة الشهرية (كوينز):</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={String(activeVip.coinCostMonthly)}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, {
                            coinCostMonthly: parseFreeNonNegativeNumber(e.target.value),
                          })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-mono font-bold text-left"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">أيقونة الشارة:</label>
                      <input
                        type="text"
                        value={activeVip.badgeIcon}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { badgeIcon: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-center text-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">لون الإطار:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={activeVip.frameColor}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { frameColor: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-200 font-mono text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">أيقونة الدخولية:</label>
                      <input
                        type="text"
                        value={activeVip.entranceIcon}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { entranceIcon: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-center text-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">لون خط الشات:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={activeVip.chatColor}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, { chatColor: e.target.value })
                        }
                        className="w-full min-h-[40px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-200 font-mono text-left"
                      />
                    </div>
                  </div>

                  {/* Hero 3D Emblem Crest Upload + Promo Text */}
                  <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-amber-200 font-bold">
                        🛡️ درع / شعار المنصة الرئيسي لـ VIP {activeVip.level}:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={activeVip.emblemUrl || ''}
                          onChange={(e) =>
                            updateVipDraftField(activeVip.level, { emblemUrl: e.target.value || undefined })
                          }
                          placeholder="رابط الدرع ثلاثي الأبعاد أو ارفع صورة..."
                          className="flex-1 min-w-0 min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-amber-300 font-mono text-left"
                        />
                        <label className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>رفع درع</span>
                          <input
                            type="file"
                            accept="image/*,.svga,application/x-svga"
                            className="hidden"
                            onChange={(e) => void handleVipMediaUpload(e, activeVip.level, 'emblemUrl')}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-amber-200 font-bold">
                        🎁 نص الشريط الترويجي السفلي:
                      </label>
                      <input
                        type="text"
                        value={activeVip.promoNoteAr || ''}
                        onChange={(e) =>
                          updateVipDraftField(activeVip.level, {
                            promoNoteAr: e.target.value || undefined,
                          })
                        }
                        placeholder="الوصول المجاني إلى الأنشطة المعينة"
                        className="w-full min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-white"
                      />
                    </div>
                  </div>

                  {/* Dedicated Clear VIP Backpack Contents Panel: Frame, Entrance, Chat Bubble & Badge */}
                  <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-3.5 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="font-black text-amber-300 text-xs">
                        محتويات الحقيبة الأساسية لـ VIP {activeVip.level} (تُنزل تلقائياً عند الشراء)
                      </span>
                      <span className="text-[10px] text-emerald-300 font-bold">
                        إطار · دخولية · فقاعة كتابة · وسام
                      </span>
                    </div>

                    {/* 1. VIP Frame */}
                    <div className="space-y-1.5">
                      <label className="block text-amber-200 font-bold">
                        1️⃣ إطار VIP الملكي (SVGA / PNG / GIF / WebP):
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={activeVip.frameUrl || ''}
                          onChange={(e) =>
                            updateVipDraftField(activeVip.level, { frameUrl: e.target.value || undefined })
                          }
                          placeholder="ضع رابط الإطار أو ارفع ملف مباشرة..."
                          className="flex-1 min-w-0 min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-amber-300 font-mono text-left"
                        />
                        <label className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>رفع إطار</span>
                          <input
                            type="file"
                            accept="image/*,.svga,application/x-svga"
                            className="hidden"
                            onChange={(e) => void handleVipMediaUpload(e, activeVip.level, 'frameUrl')}
                          />
                        </label>
                      </div>
                    </div>

                    {/* 2. VIP Entrance */}
                    <div className="rounded-xl bg-rose-500/[0.07] border border-rose-400/30 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-rose-200">
                          2️⃣ دخولية VIP {activeVip.level} (تظهر عند دخول الغرف الصوتية)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            activeVip.entranceVideoUrl
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {activeVip.entranceVideoUrl ? 'دخولية مضافة ✓' : 'بدون ملف دخولية'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-rose-200 font-bold mb-1">اسم الدخولية:</label>
                          <input
                            type="text"
                            value={activeVip.entranceName}
                            onChange={(e) =>
                              updateVipDraftField(activeVip.level, { entranceName: e.target.value })
                            }
                            placeholder="مثال: دخولية التنين الملكي"
                            className="w-full min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-rose-200 font-bold mb-1">
                            ملف / رابط الدخولية (SVGA / MP4 / VAP / APNG / GIF):
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              dir="ltr"
                              value={activeVip.entranceVideoUrl || ''}
                              onChange={(e) =>
                                updateVipDraftField(activeVip.level, {
                                  entranceVideoUrl: e.target.value || undefined,
                                })
                              }
                              placeholder="https://files.catbox.moe/....svga"
                              className="flex-1 min-w-0 min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-rose-300 font-mono text-left"
                            />
                            <label className="min-h-[40px] px-3 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                              <Upload className="w-3.5 h-3.5" />
                              <span>رفع دخولية</span>
                              <input
                                type="file"
                                accept="image/*,video/*,.svga,application/x-svga"
                                className="hidden"
                                onChange={(e) =>
                                  void handleVipMediaUpload(e, activeVip.level, 'entranceVideoUrl')
                                }
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. VIP Chat Bubble */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-cyan-200 font-bold mb-1">
                          3️⃣ اسم فقاعة الكتابة للـ VIP:
                        </label>
                        <input
                          type="text"
                          value={activeVip.bubbleName || ''}
                          onChange={(e) =>
                            updateVipDraftField(activeVip.level, {
                              bubbleName: e.target.value || undefined,
                            })
                          }
                          placeholder={`فقاعة كتابة ${activeVip.nameAr}`}
                          className="w-full min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-cyan-200 font-bold mb-1">
                          صورة / رابط فقاعة الكتابة للـ VIP (PNG / GIF / WebP):
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={activeVip.bubbleUrl || ''}
                            onChange={(e) =>
                              updateVipDraftField(activeVip.level, {
                                bubbleUrl: e.target.value || undefined,
                              })
                            }
                            placeholder="ضع رابط فقاعة الكتابة أو ارفع صورة..."
                            className="flex-1 min-w-0 min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono text-left"
                          />
                          <label className="min-h-[40px] px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>رفع فقاعة</span>
                            <input
                              type="file"
                              accept="image/*,.svga,application/x-svga"
                              className="hidden"
                              onChange={(e) => void handleVipMediaUpload(e, activeVip.level, 'bubbleUrl')}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* 4. VIP Custom Badge */}
                    <div className="space-y-1.5">
                      <label className="block text-sky-200 font-bold">
                        4️⃣ وسام / شارة VIP مخصصة (PNG / GIF / SVGA):
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={activeVip.badgeUrl || ''}
                          onChange={(e) =>
                            updateVipDraftField(activeVip.level, { badgeUrl: e.target.value || undefined })
                          }
                          placeholder="اختياري: رابط الشارة أو ارفع صورة..."
                          className="flex-1 min-w-0 min-h-[40px] bg-slate-900 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left"
                        />
                        <label className="min-h-[40px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>رفع شارة</span>
                          <input
                            type="file"
                            accept="image/*,.svga,application/x-svga"
                            className="hidden"
                            onChange={(e) => void handleVipMediaUpload(e, activeVip.level, 'badgeUrl')}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* FULL NOBLE APPEARANCE UPLOADER & MANAGER */}
                  <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                      <div>
                        <div className="font-black text-amber-300 text-xs">
                          ✨ عناصر "المظهر النبيل" في مركز VIP ({activeNobleItems.filter((i) => i.unlocked).length}/{activeNobleItems.length})
                        </div>
                        <div className="text-[10px] text-slate-400">
                          ارفع صورة أو رابط (SVGA / PNG / GIF / WebP) لكل عنصر وتحكم في تفعيله أو قفله داخل هذا المستوى
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newItem: VipNobleItem = {
                            id: `noble_${Date.now()}`,
                            kind: 'custom',
                            titleAr: 'مظهر ملكي إضافي',
                            icon: '👑',
                            unlocked: true,
                            previewable: true,
                          };
                          setVipDrafts((prev) =>
                            prev.map((t) =>
                              t.level === activeVip.level
                                ? { ...t, nobleItems: [...resolveTierNobleItems(t), newItem] }
                                : t
                            )
                          );
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة عنصر</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeNobleItems.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-2.5 space-y-2 ${
                            item.unlocked
                              ? 'bg-slate-900/90 border-amber-400/25'
                              : 'bg-slate-900/40 border-white/8 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={item.titleAr}
                              onChange={(e) =>
                                setVipDrafts((prev) =>
                                  prev.map((t) => {
                                    if (t.level !== activeVip.level) return t;
                                    const nextItems = resolveTierNobleItems(t).map((it) =>
                                      it.id === item.id ? { ...it, titleAr: e.target.value } : it
                                    );
                                    return applyNobleItemPatchToTier(t, nextItems);
                                  })
                                )
                              }
                              className="flex-1 min-w-0 bg-slate-950 border border-white/10 rounded-lg px-2 py-1 text-white font-bold text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setVipDrafts((prev) =>
                                  prev.map((t) => {
                                    if (t.level !== activeVip.level) return t;
                                    const nextItems = resolveTierNobleItems(t).map((it) =>
                                      it.id === item.id ? { ...it, unlocked: !it.unlocked } : it
                                    );
                                    return applyNobleItemPatchToTier(t, nextItems);
                                  })
                                )
                              }
                              className={`px-2 py-1 rounded-lg text-[10px] font-black shrink-0 ${
                                item.unlocked
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : 'bg-white/5 text-slate-400 border border-white/10'
                              }`}
                            >
                              {item.unlocked ? 'مفتوح' : 'مقفل'}
                            </button>
                            {item.kind === 'custom' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setVipDrafts((prev) =>
                                    prev.map((t) => {
                                      if (t.level !== activeVip.level) return t;
                                      const nextItems = resolveTierNobleItems(t).filter((it) => it.id !== item.id);
                                      return applyNobleItemPatchToTier(t, nextItems);
                                    })
                                  )
                                }
                                className="p-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <div className="w-9 h-9 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                              {item.mediaUrl ? (
                                <SmartMediaView
                                  mode="thumbnail"
                                  url={item.mediaUrl}
                                  alt={item.titleAr}
                                  className="w-full h-full object-contain"
                                  fallback={<span>{item.icon || '👑'}</span>}
                                />
                              ) : (
                                <span className="text-sm">{item.icon || '👑'}</span>
                              )}
                            </div>
                            <input
                              type="text"
                              dir="ltr"
                              value={item.mediaUrl || ''}
                              onChange={(e) =>
                                setVipDrafts((prev) =>
                                  prev.map((t) => {
                                    if (t.level !== activeVip.level) return t;
                                    const nextItems = resolveTierNobleItems(t).map((it) =>
                                      it.id === item.id
                                        ? {
                                            ...it,
                                            mediaUrl: e.target.value || undefined,
                                            previewable: Boolean(e.target.value) || it.previewable,
                                          }
                                        : it
                                    );
                                    return applyNobleItemPatchToTier(t, nextItems);
                                  })
                                )
                              }
                              placeholder="رابط SVGA/PNG/GIF أو ارفع..."
                              className="flex-1 min-w-0 h-8 bg-slate-950 border border-white/10 rounded-lg px-2 text-[11px] font-mono text-amber-200 text-left"
                            />
                            <label className="h-8 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1 cursor-pointer shrink-0 text-[10px]">
                              <Upload className="w-3 h-3" />
                              <span>رفع</span>
                              <input
                                type="file"
                                accept="image/*,.svga,application/x-svga"
                                className="hidden"
                                onChange={(e) => void handleNobleItemUpload(e, activeVip.level, item.id)}
                              />
                            </label>
                            {item.mediaUrl && (
                              <button
                                type="button"
                                onClick={() => setVipPreviewStageUrl(item.mediaUrl || null)}
                                title="معاينة"
                                className="h-8 w-8 rounded-lg bg-white/8 hover:bg-white/15 text-amber-300 flex items-center justify-center shrink-0"
                              >
                                <Play className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* FULL EXCLUSIVE PRIVILEGES MANAGER */}
                  <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                      <div>
                        <div className="font-black text-amber-300 text-xs">
                          🏅 "امتيازات حصرية" في مركز VIP ({activePrivileges.filter((p) => p.unlocked).length}/{activePrivileges.length})
                        </div>
                        <div className="text-[10px] text-slate-400">
                          فعّل أو اقفل أي امتياز لهذا المستوى أو ارفع له أيقونة مخصصة
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newPriv: VipExclusivePrivilege = {
                            id: `priv_${Date.now()}`,
                            titleAr: 'امتياز ملكي جديد',
                            descAr: 'ميزة إضافية خاصة بأعضاء هذا المستوى.',
                            icon: '👑',
                            unlocked: true,
                          };
                          setVipDrafts((prev) =>
                            prev.map((t) =>
                              t.level === activeVip.level
                                ? { ...t, exclusivePrivileges: [...resolveTierPrivileges(t), newPriv] }
                                : t
                            )
                          );
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة امتياز</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activePrivileges.map((priv) => (
                        <div
                          key={priv.id}
                          className={`rounded-xl border p-2 flex items-center gap-2 ${
                            priv.unlocked
                              ? 'bg-slate-900/90 border-amber-400/25'
                              : 'bg-slate-900/40 border-white/8 opacity-75'
                          }`}
                        >
                          <label
                            title="رفع أيقونة للامتياز"
                            className="w-9 h-9 rounded-full bg-black/60 border border-amber-400/30 flex items-center justify-center overflow-hidden cursor-pointer shrink-0"
                          >
                            {priv.mediaUrl ? (
                              <SmartMediaView
                                mode="thumbnail"
                                url={priv.mediaUrl}
                                alt={priv.titleAr}
                                className="w-full h-full object-contain"
                                fallback={<span>{priv.icon}</span>}
                              />
                            ) : (
                              <span className="text-sm">{priv.icon}</span>
                            )}
                            <input
                              type="file"
                              accept="image/*,.svga,application/x-svga"
                              className="hidden"
                              onChange={(e) => void handlePrivilegeMediaUpload(e, activeVip.level, priv.id)}
                            />
                          </label>
                          <input
                            type="text"
                            value={priv.titleAr}
                            onChange={(e) =>
                              setVipDrafts((prev) =>
                                prev.map((t) =>
                                  t.level === activeVip.level
                                    ? {
                                        ...t,
                                        exclusivePrivileges: resolveTierPrivileges(t).map((p) =>
                                          p.id === priv.id ? { ...p, titleAr: e.target.value } : p
                                        ),
                                      }
                                    : t
                                )
                              )
                            }
                            className="flex-1 min-w-0 bg-slate-950 border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setVipDrafts((prev) =>
                                prev.map((t) =>
                                  t.level === activeVip.level
                                    ? {
                                        ...t,
                                        exclusivePrivileges: resolveTierPrivileges(t).map((p) =>
                                          p.id === priv.id ? { ...p, unlocked: !p.unlocked } : p
                                        ),
                                      }
                                    : t
                                )
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-black shrink-0 ${
                              priv.unlocked
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-white/5 text-slate-400 border border-white/10'
                            }`}
                          >
                            {priv.unlocked ? 'مفعل' : 'مقفل'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 mb-1 font-semibold">
                      المميزات النصية الإضافية (كل ميزة في سطر منفصل):
                    </label>
                    <textarea
                      rows={3}
                      value={(activeVip.perks || []).join('\n')}
                      onChange={(e) =>
                        updateVipDraftField(activeVip.level, {
                          perks: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full bg-slate-950 border border-white/12 rounded-xl p-3 text-slate-100 leading-relaxed"
                    />
                  </div>
                </div>

                {/* Live Preview + Quick VIP Assignment */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="p-4 rounded-3xl bg-[#101524] border border-amber-400/25 space-y-3 text-center">
                    <div className="text-xs font-black text-amber-300">معاينة حية لمظهر VIP {activeVip.level}</div>
                    {/* Exact Store Frame-to-Avatar Proportion (68px avatar inside 112px frame) */}
                    <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
                      <div
                        className={
                          activeVip.frameUrl
                            ? 'relative z-10 w-[68px] h-[68px] rounded-full overflow-hidden'
                            : 'relative z-10 w-[76px] h-[76px] rounded-full p-1 flex items-center justify-center shadow-lg'
                        }
                        style={
                          activeVip.frameUrl
                            ? undefined
                            : { backgroundColor: activeVip.frameColor || '#f59e0b' }
                        }
                      >
                        <img
                          src={currentUser.avatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      {activeVip.frameUrl && (
                        <SmartMediaView
                          mode="thumbnail"
                          url={activeVip.frameUrl}
                          alt={activeVip.nameAr}
                          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[112px] h-[112px] object-contain z-20 drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
                          fallback={null}
                        />
                      )}
                      <span className="absolute -bottom-1 z-30 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                        {activeVip.badgeIcon} VIP {activeVip.level}
                      </span>
                    </div>
                    <div className="text-sm font-black text-white">{activeVip.nameAr}</div>
                    <div className="text-xs text-amber-300 font-mono">
                      {activeVip.coinCostMonthly.toLocaleString()} كوينز / شهرياً
                    </div>

                    {/* Live Chat Bubble Preview */}
                    <div className="pt-2 border-t border-white/10 text-right space-y-1.5">
                      <div className="text-[10px] font-bold text-cyan-300">معاينة فقاعة الكتابة في الشات:</div>
                      {activeVip.bubbleUrl ? (
                        <div className="relative inline-flex items-center justify-center min-w-[160px] min-h-[42px] max-w-full rounded-2xl px-6 py-2.5 overflow-hidden shadow-md">
                          <div className="pointer-events-none select-none absolute inset-0 z-0">
                            <SmartMediaView
                              mode="thumbnail"
                              url={activeVip.bubbleUrl}
                              alt="فقاعة كتابة VIP"
                              className="w-full h-full object-fill"
                              fallback={null}
                            />
                          </div>
                          <span
                            className="relative z-10 text-xs font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                            style={{ color: activeVip.chatColor || '#ffffff' }}
                          >
                            مرحباً بكم في غرفتي الصوتية ✨
                          </span>
                        </div>
                      ) : (
                        <div
                          className="relative overflow-hidden rounded-2xl rounded-tr-sm px-4 py-2 border border-amber-400/55 text-xs font-bold shadow-md bg-gradient-to-l from-amber-500/35 via-orange-600/25 to-slate-900/80"
                          style={{ color: activeVip.chatColor || '#fef3c7' }}
                        >
                          <span>مرحباً بكم في غرفتي الصوتية ✨</span>
                        </div>
                      )}
                    </div>

                    {activeVip.entranceVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setVipPreviewStageUrl(activeVip.entranceVideoUrl || null)}
                        className="w-full min-h-[38px] rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>معاينة دخولية VIP بالكامل</span>
                      </button>
                    )}
                  </div>

                  {/* Quick Assign User VIP Level */}
                  <div className="p-4 rounded-3xl bg-[#101524] border border-white/10 space-y-3 text-xs">
                    <div className="font-black text-white">تعيين مستوى VIP لحساب مستخدم</div>
                    <input
                      type="text"
                      value={vipAssignUserQuery}
                      onChange={(e) => setVipAssignUserQuery(e.target.value)}
                      placeholder="ابحث بالاسم أو ID..."
                      className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 shrink-0">الرتبة:</span>
                      <select
                        value={vipAssignLevel}
                        onChange={(e) => setVipAssignLevel(Number(e.target.value))}
                        className="flex-1 min-h-[36px] bg-slate-950 border border-white/12 rounded-xl px-2.5 text-amber-300 font-bold"
                      >
                        <option value={0}>VIP 0 (إلغاء)</option>
                        {sortedDrafts.map((t) => (
                          <option key={t.level} value={t.level}>
                            VIP {t.level} — {t.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {matchedVipUsers.map((u) => (
                        <div
                          key={u.id}
                          className="p-2 rounded-xl bg-slate-950 border border-white/8 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{u.displayName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              ID: {u.userCode} · VIP {u.vipLevel}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              adminSetVipLevel(u.id, vipAssignLevel);
                              showAdminNotice(
                                `تم تحديث رتبة (${u.displayName}) إلى VIP ${vipAssignLevel} فوراً.`
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[11px] shrink-0"
                          >
                            منح
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB: BANNERS & ANNOUNCEMENTS MANAGEMENT */}
      {activeTab === 'banners' && (() => {
        const sortedBanners = [...bannerDrafts].sort((a, b) => a.order - b.order);

        const moveBanner = (idx: number, dir: -1 | 1) => {
          const targetIdx = idx + dir;
          if (targetIdx < 0 || targetIdx >= sortedBanners.length) return;
          const copy = [...sortedBanners];
          const [moved] = copy.splice(idx, 1);
          copy.splice(targetIdx, 0, moved);
          setBannerDrafts(copy.map((b, i) => ({ ...b, order: i + 1 })));
        };

        const handleAddBanner = (e: React.FormEvent) => {
          e.preventDefault();
          const hasImage = Boolean(newBannerImageUrl.trim());
          const hasText = Boolean(newBannerTitle.trim());
          if (!hasImage && !hasText) {
            showAdminNotice('ارفع صورة البنر أو أدخل رابطاً أولاً.');
            return;
          }
          const newItem: HeroBannerItem = {
            id: `banner_${Date.now()}`,
            title: newBannerTitle.trim(),
            subtitle: newBannerSubtitle.trim(),
            badge: newBannerBadge.trim(),
            imageUrl: newBannerImageUrl.trim() || '/assets/ui-icons/banner_home_hero.jpg',
            actionModal: newBannerAction,
            enabled: true,
            order: sortedBanners.length + 1,
            updatedAt: new Date().toISOString(),
          };
          const next = [...sortedBanners, newItem];
          setBannerDrafts(next);
          adminSaveHeroBanners(next);
          setNewBannerTitle('');
          setNewBannerSubtitle('');
          setNewBannerBadge('');
          setNewBannerImageUrl('');
          setNewBannerAction('none');
          showAdminNotice(
            newItem.title
              ? `تمت إضافة البنر (${newItem.title}) ونشره في الصفحة الرئيسية.`
              : 'تم رفع ونشر صورة البنر بدون نص أو ربط في الصفحة الرئيسية بنجاح.'
          );
        };

        const handleBannerImageUpload = async (
          e: React.ChangeEvent<HTMLInputElement>,
          targetId: 'new' | string
        ) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const res = await processGiftImageFile(file, { maxDim: 960 });
          if (res.ok && res.dataUrl) {
            if (targetId === 'new') {
              setNewBannerImageUrl(res.dataUrl);
            } else {
              setBannerDrafts((prev) =>
                prev.map((b) => (b.id === targetId ? { ...b, imageUrl: res.dataUrl! } : b))
              );
            }
            showAdminNotice('تم رفع صورة/ملف البنر بنجاح!');
          } else {
            showAdminNotice(res.error || 'تعذر قراءة ملف البنر.');
          }
        };

        const actionTargetOptions: { value: BannerActionTarget; label: string }[] = [
          { value: 'none', label: 'بدون إجراء عند الضغط' },
          { value: 'leaderboard', label: 'قائمة المتصدرين والترتيب' },
          { value: 'vip', label: 'مركز VIP الملكي' },
          { value: 'cp_center', label: 'مركز السي بي CP' },
          { value: 'top_supporters', label: 'كبار الداعمين' },
          { value: 'store', label: 'المتجر الملكي' },
          { value: 'games', label: 'مركز الألعاب' },
          { value: 'wallet', label: 'المحفظة والشحن' },
          { value: 'agency', label: 'الوكالات' },
        ];

        return (
          <div className="space-y-5">
            {/* Top Bar */}
            <div className="p-4 sm:p-5 rounded-3xl bg-[#101524] border border-cyan-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-400 to-indigo-500 text-slate-950 flex items-center justify-center shrink-0">
                  <Megaphone className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-white">
                    إدارة البنرات والإعلانات الرئيسية ({sortedBanners.length} بنر)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    التحكم الكامل ببنرات الشاشة الرئيسية (صور / GIF / MP4 / SVGA)، الترتيب، وجهة الضغط، وبث البنر الطائر بالغرف
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    adminResetHeroBanners();
                    showAdminNotice('تمت استعادة البنرات الإعلانية الافتراضية.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الافتراضي</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    adminSaveHeroBanners(sortedBanners);
                    showAdminNotice('تم حفظ ونشر جميع البنرات في التطبيق بنجاح.');
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
                >
                  حفظ ونشر البنرات
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Create New Banner + Global Broadcast Banner */}
              <div className="lg:col-span-5 space-y-5">
                <form
                  onSubmit={handleAddBanner}
                  className="bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3 text-xs"
                >
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-cyan-400" />
                    <span>إضافة بنر إعلاني جديد</span>
                  </h3>

                  <div className="space-y-1.5">
                    <label className="block text-slate-200 font-bold">
                      صورة / حركة البنر (ارفع الصورة مباشرة وانشر بدون أي كتابة أو ربط):
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="min-h-[42px] px-4 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 font-black flex items-center gap-1.5 cursor-pointer shrink-0">
                        <Upload className="w-4 h-4" />
                        <span>رفع صورة البنر</span>
                        <input
                          type="file"
                          accept="image/*,.svga,application/x-svga"
                          className="hidden"
                          onChange={(e) => void handleBannerImageUpload(e, 'new')}
                        />
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newBannerImageUrl.startsWith('data:') ? '' : newBannerImageUrl}
                        onChange={(e) => setNewBannerImageUrl(e.target.value)}
                        placeholder={
                          newBannerImageUrl.startsWith('data:')
                            ? 'تم رفع ملف البنر بنجاح ✓'
                            : 'أو الصق رابط الصورة / GIF / SVGA'
                        }
                        className="flex-1 min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono text-left"
                      />
                    </div>
                  </div>

                  {newBannerImageUrl.trim() && (
                    <div className="rounded-2xl overflow-hidden border border-cyan-400/35 aspect-[516/150] bg-slate-950">
                      <SmartMediaView
                        mode="thumbnail"
                        url={newBannerImageUrl.trim()}
                        alt="معاينة البنر"
                        className="w-full h-full object-cover"
                        fallback={null}
                      />
                    </div>
                  )}

                  <div className="pt-1 border-t border-white/10 space-y-2.5">
                    <div className="text-[11px] text-slate-400">
                      خيارات إضافية اختيارية (اتركها فارغة لعرض صورة البنر فقط بدون أي نص أو رابط):
                    </div>

                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">عنوان البنر (اختياري):</label>
                      <input
                        type="text"
                        value={newBannerTitle}
                        onChange={(e) => setNewBannerTitle(e.target.value)}
                        placeholder="اتركه فارغاً لعرض صورة البنر فقط..."
                        className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 mb-1 font-semibold">النص الفرعي (اختياري):</label>
                      <input
                        type="text"
                        value={newBannerSubtitle}
                        onChange={(e) => setNewBannerSubtitle(e.target.value)}
                        placeholder="اتركه فارغاً..."
                        className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-slate-200"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-slate-300 mb-1 font-semibold">الوسم العلوي (اختياري):</label>
                        <input
                          type="text"
                          value={newBannerBadge}
                          onChange={(e) => setNewBannerBadge(e.target.value)}
                          placeholder="اختياري..."
                          className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 mb-1 font-semibold">وجهة الضغط (اختياري):</label>
                        <select
                          value={newBannerAction}
                          onChange={(e) => setNewBannerAction(e.target.value as BannerActionTarget)}
                          className="w-full min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-2.5 text-white"
                        >
                          {actionTargetOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black"
                  >
                    نشر البنر الآن في الرئيسية
                  </button>
                </form>

                {/* Instant Global Room Broadcast Banner */}
                <div className="bg-[#101524] border border-amber-400/25 rounded-3xl p-4 sm:p-5 space-y-3 text-xs">
                  <div className="font-black text-sm text-amber-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <span>بث إعلان / جاكبوت فوري لجميع الغرف</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={jackpotWinnerName}
                      onChange={(e) => setJackpotWinnerName(e.target.value)}
                      placeholder="اسم المعلن أو الفائز"
                      className="min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white"
                    />
                    <input
                      type="text"
                      value={jackpotGiftName}
                      onChange={(e) => setJackpotGiftName(e.target.value)}
                      placeholder="نص / اسم الحدث"
                      className="min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-200"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      value={jackpotWinCoins}
                      onChange={(e) => setJackpotWinCoins(sanitizeDigitsOnly(e.target.value))}
                      placeholder="القيمة بالعملات"
                      className="flex-1 min-h-[38px] bg-slate-950 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono font-bold text-left"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        triggerGlobalJackpotBanner({
                          winnerName: jackpotWinnerName.trim() || 'الإدارة',
                          winnerAvatar: currentUser.avatar,
                          roomTitle: 'بث إداري عام 📢',
                          giftName: jackpotGiftName.trim() || 'إعلان مميز',
                          giftIcon: '📢',
                          amountWon: parseFreeNonNegativeNumber(jackpotWinCoins),
                          comboTotalCoins: parseFreeNonNegativeNumber(jackpotWinCoins),
                          multiplier: 188,
                        });
                        showAdminNotice('تم بث البنر العام لجميع الغرف الآن!');
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shrink-0"
                    >
                      بث البنر الآن
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Live Carousel Banners List */}
              <div className="lg:col-span-7 bg-[#101524] border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5 text-xs">
                <h3 className="font-bold text-sm text-white">البنرات الحالية بالواجهة الرئيسية</h3>

                {sortedBanners.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    لا توجد بنرات حالياً — أضف بنراً من النموذج أو استعد البنرات الافتراضية.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[720px] overflow-y-auto pr-1">
                    {sortedBanners.map((b, idx) => (
                      <div
                        key={b.id}
                        className={`p-3.5 rounded-2xl border space-y-3 ${
                          b.enabled
                            ? 'bg-slate-950/85 border-white/12'
                            : 'bg-slate-950/40 border-white/5 opacity-65'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row gap-3">
                          <div className="w-full sm:w-44 aspect-[16/7] rounded-xl overflow-hidden bg-black border border-white/10 shrink-0">
                            <SmartMediaView
                              mode="thumbnail"
                              url={b.imageUrl || '/assets/hawa/hero_banner_1.jpg'}
                              alt={b.title}
                              className="w-full h-full object-cover"
                              fallback={<div className="w-full h-full bg-slate-900" />}
                            />
                          </div>

                          <div className="flex-1 space-y-2 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                                #{idx + 1}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveBanner(idx, -1)}
                                  className="p-1.5 rounded-lg bg-white/8 text-slate-200 disabled:opacity-30"
                                  title="تقديم"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === sortedBanners.length - 1}
                                  onClick={() => moveBanner(idx, 1)}
                                  className="p-1.5 rounded-lg bg-white/8 text-slate-200 disabled:opacity-30"
                                  title="تأخير"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBannerDrafts((prev) =>
                                      prev.map((x) =>
                                        x.id === b.id ? { ...x, enabled: !x.enabled } : x
                                      )
                                    )
                                  }
                                  className={`px-2 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 ${
                                    b.enabled
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{b.enabled ? 'مفعل' : 'مخفي'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBannerDrafts((prev) => prev.filter((x) => x.id !== b.id))
                                  }
                                  className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                                  title="حذف البنر"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={b.title}
                                onChange={(e) =>
                                  setBannerDrafts((prev) =>
                                    prev.map((x) =>
                                      x.id === b.id ? { ...x, title: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder="العنوان"
                                className="min-h-[34px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-white font-bold"
                              />
                              <input
                                type="text"
                                value={b.badge}
                                onChange={(e) =>
                                  setBannerDrafts((prev) =>
                                    prev.map((x) =>
                                      x.id === b.id ? { ...x, badge: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder="الوسم"
                                className="min-h-[34px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-amber-300 font-bold"
                              />
                            </div>

                            <input
                              type="text"
                              value={b.subtitle}
                              onChange={(e) =>
                                setBannerDrafts((prev) =>
                                  prev.map((x) =>
                                    x.id === b.id ? { ...x, subtitle: e.target.value } : x
                                  )
                                )
                              }
                              placeholder="النص الفرعي"
                              className="w-full min-h-[34px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-slate-300"
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={b.imageUrl}
                                  onChange={(e) =>
                                    setBannerDrafts((prev) =>
                                      prev.map((x) =>
                                        x.id === b.id ? { ...x, imageUrl: e.target.value } : x
                                      )
                                    )
                                  }
                                  placeholder="رابط صورة / SVGA / MP4"
                                  className="flex-1 min-w-0 min-h-[34px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-cyan-300 font-mono text-left text-[11px]"
                                />
                                <label className="min-h-[34px] px-2.5 rounded-xl bg-cyan-500/20 text-cyan-200 font-bold flex items-center cursor-pointer shrink-0">
                                  <Upload className="w-3.5 h-3.5" />
                                  <input
                                    type="file"
                                    accept="image/*,.svga,application/x-svga"
                                    className="hidden"
                                    onChange={(e) => void handleBannerImageUpload(e, b.id)}
                                  />
                                </label>
                              </div>
                              <select
                                value={b.actionModal}
                                onChange={(e) =>
                                  setBannerDrafts((prev) =>
                                    prev.map((x) =>
                                      x.id === b.id
                                        ? { ...x, actionModal: e.target.value as BannerActionTarget }
                                        : x
                                    )
                                  )
                                }
                                className="min-h-[34px] bg-slate-900 border border-white/10 rounded-xl px-2.5 text-white"
                              >
                                {actionTargetOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT EXISTING GIFT MODAL (Attach Any Media URL + Custom Sound URL + Duration) */}
      {editingGift && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            sound.stopPreviewAudio();
            setPreviewingAudioTarget(null);
            setEditingGift(null);
          }}
        >
          <div
            className="w-full max-w-md bg-[#111626] border border-white/12 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">
                تعديل روابط وصوت الهدية: {editingGift.nameAr}
              </h3>
              <button
                onClick={() => {
                  sound.stopPreviewAudio();
                  setPreviewingAudioTarget(null);
                  setEditingGift(null);
                }}
                className="w-8 h-8 rounded-lg bg-white/8 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGiftEdit} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-slate-300 font-semibold">
                  <span>
                    {editIsLucky
                      ? 'صورة هدية الحظ (رفع من الجهاز أو رابط):'
                      : 'ملف / صورة الهدية (SVGA / APNG / GIF / WebP / PNG):'}
                  </span>
                  {editImageUrl.trim() && (
                    <span className="font-mono text-[10px] text-sky-300">
                      {editGiftApngInfo && !editVideoUrl.trim()
                        ? `APNG • ${(editGiftApngInfo.totalDurationMs / 1000).toFixed(1)}ث (${editGiftApngInfo.numFrames} إطار)`
                        : getMediaFormatLabel(editImageUrl)}
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <label className="min-h-[42px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImageTarget === 'edit' ? 'جاري...' : 'رفع صورة / SVGA'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,.apng,.svga,application/x-svga"
                      onChange={(e) => void handleGiftImageFileSelect(e, 'edit')}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editImageUrl.startsWith('data:') ? '' : editImageUrl}
                    onChange={(e) => {
                      setImageUploadFeedback(null);
                      setEditImageUrl(e.target.value);
                    }}
                    placeholder={
                      editImageUrl.startsWith('data:')
                        ? 'تم رفع الملف من الجهاز ✓ (أو الصق رابطاً)'
                        : 'https://files.catbox.moe/....svga أو .png أو .gif'
                    }
                    className="flex-1 min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-sky-300 font-mono text-left focus:outline-none focus:border-sky-400"
                  />
                  {editImageUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditImageUrl('');
                        setImageUploadFeedback(null);
                      }}
                      title="مسح الصورة"
                      className="min-h-[42px] px-2.5 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {editImageUrl.trim() && (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10 flex items-center gap-2.5">
                    <SmartMediaView
                      mode="thumbnail"
                      url={editImageUrl.trim()}
                      alt="معاينة الصورة"
                      className="w-12 h-12 rounded-lg object-contain bg-black border border-white/15 shrink-0"
                    />
                    <span className="text-[11px] text-slate-300">
                      معاينة صورة الهدية كما ستظهر في صندوق الهدايا والغرفة
                    </span>
                  </div>
                )}
                {imageUploadFeedback?.target === 'edit' && (
                  <div
                    className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                      imageUploadFeedback.ok
                        ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                        : 'bg-rose-500/12 border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {imageUploadFeedback.text}
                  </div>
                )}
              </div>

              <div>
                <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                  <span>رابط حركة الهدية (VAP / MP4 شفاف تلقائياً / WebM / APNG / GIF / WebP):</span>
                  {editVideoUrl.trim() && (
                    <span className="font-mono text-[10px] text-rose-300">
                      {editGiftApngInfo
                        ? `APNG • ${(editGiftApngInfo.totalDurationMs / 1000).toFixed(1)}ث (${editGiftApngInfo.numFrames} إطار)`
                        : getMediaFormatLabel(editVideoUrl)}
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={editVideoUrl}
                  onChange={(e) => setEditVideoUrl(e.target.value)}
                  placeholder="https://example.com/gift-vap.mp4 أو .vap أو .apng أو .gif (شفاف تلقائياً)"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-rose-300 font-mono text-left focus:outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-slate-300 mb-1 font-semibold">
                  <span>رابط صوت الهدية (MP3 / WAV / OGG / M4A):</span>
                  {editSoundUrl.trim() && (
                    <span className="font-mono text-[10px] text-emerald-300">
                      {getMediaFormatLabel(editSoundUrl)}
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={editSoundUrl}
                    onChange={(e) => setEditSoundUrl(e.target.value)}
                    placeholder="https://example.com/gift-sound.mp3"
                    className="flex-1 min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-emerald-300 font-mono text-left focus:outline-none focus:border-emerald-400"
                  />
                  {editSoundUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        if (previewingAudioTarget === 'edit') {
                          sound.stopPreviewAudio();
                          setPreviewingAudioTarget(null);
                        } else {
                          setPreviewingAudioTarget('edit');
                          sound.previewAudioUrl(editSoundUrl, () =>
                            setPreviewingAudioTarget(null)
                          );
                        }
                      }}
                      className="min-h-[42px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center gap-1 shrink-0"
                    >
                      {previewingAudioTarget === 'edit' ? (
                        <Square className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>{previewingAudioTarget === 'edit' ? 'إيقاف' : 'تجربة'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">
                    السعر (عملة - أي رقم):
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={editPriceInput}
                    onChange={(e) => setEditPriceInput(sanitizeDigitsOnly(e.target.value))}
                    placeholder="0 أو أي سعر"
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-amber-300 font-mono tabular-nums font-bold text-left focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">
                    المدة (ث / فارغ = تلقائي):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={editDurationSec}
                    onChange={(e) => setEditDurationSec(e.target.value)}
                    placeholder="تلقائي (كامل APNG)"
                    className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-cyan-300 font-mono tabular-nums font-bold focus:outline-none focus:border-cyan-400 placeholder:text-[11px] placeholder:font-sans placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">تصنيف الهدية:</label>
                <select
                  value={editCat}
                  onChange={(e) => {
                    const val = e.target.value as GiftCategory;
                    setEditCat(val);
                    if (val === 'lucky') setEditIsLucky(true);
                  }}
                  className="w-full min-h-[42px] bg-slate-950 border border-white/12 rounded-xl px-3 text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="luxury">فاخرة 🏎️</option>
                  <option value="cp">هدايا السي بي CP 💑</option>
                  <option value="lucky">هدايا الحظ 🍭</option>
                  <option value="classic">كلاسيكية 🌹</option>
                  <option value="romantic">رومانسية 💖</option>
                  <option value="magic">سحرية SVGA 🏰</option>
                  <option value="vip">VIP حصري 👑</option>
                </select>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-white/10 cursor-pointer">
                <span className="font-semibold text-pink-300">هدية حظ بمضاعفات</span>
                <input
                  type="checkbox"
                  checked={editIsLucky}
                  onChange={(e) => setEditIsLucky(e.target.checked)}
                  className="w-4 h-4 accent-amber-400"
                />
              </label>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.stopPreviewAudio();
                    setPreviewingAudioTarget(null);
                    setEditingGift(null);
                  }}
                  className="flex-1 min-h-[42px] rounded-xl bg-white/8 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-amber-400 text-slate-950 font-black"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Zero or Permanent Delete User Account Modal */}
      {pendingUserAction && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingUserAction(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#101524] border border-white/15 p-5 shadow-2xl space-y-4 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className={`text-sm font-black ${
                pendingUserAction.type === 'delete' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              {pendingUserAction.type === 'delete'
                ? 'تأكيد الحذف النهائي للحساب'
                : 'تأكيد تصفير الحساب بالكامل'}
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              {pendingUserAction.type === 'delete'
                ? `هل تريد حذف حساب (${pendingUserAction.displayName} - ID: ${pendingUserAction.userCode}) نهائياً من النظام؟ لن يتمكن المستخدم من استرجاع هذا الحساب.`
                : `هل تريد تصفير حساب (${pendingUserAction.displayName} - ID: ${pendingUserAction.userCode})؟ سيتم مسح جميع الكوينزات والألماس والرتبة والحقيبة فوراً.`}
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingUserAction(null)}
                className="flex-1 min-h-[40px] rounded-xl bg-white/8 hover:bg-white/12 text-slate-300 font-bold text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingUserAction;
                  setPendingUserAction(null);
                  if (target.type === 'zero') {
                    adminZeroUserAccount(target.userId);
                    showAdminNotice(`تم تصفير حساب (${target.displayName}) بنجاح.`);
                  } else {
                    adminDeleteUserAccount(target.userId);
                    showAdminNotice(`تم حذف حساب (${target.displayName}) نهائياً.`);
                  }
                }}
                className={`flex-1 min-h-[40px] rounded-xl font-black text-xs transition-colors ${
                  pendingUserAction.type === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                {pendingUserAction.type === 'delete' ? 'حذف نهائي' : 'تأكيد التصفير'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Reset Confirmation Modal (Works cleanly inside iframes & mobile without window.confirm) */}
      {pendingResetAction && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingResetAction(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#101524] border border-rose-500/35 p-5 shadow-2xl space-y-4 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm sm:text-base font-black text-rose-200">
                {pendingResetAction === 'full'
                  ? 'تأكيد التصفير الشامل لكل شيء في التطبيق'
                  : pendingResetAction === 'charisma'
                  ? 'تأكيد تصفير الكاريزما وترتيب المتصدرين'
                  : pendingResetAction === 'messages'
                  ? 'تأكيد حذف وتصفير جميع الرسائل'
                  : 'تأكيد تصفير الكوينزات والألماس والأرصدة'}
              </h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {pendingResetAction === 'full'
                ? 'سيتم تصفير كل شيء فوراً على السيرفر ولجميع المستخدمين: الكاريزما ونقاط المايكات، المتصدرون والداعمون، جميع الرسائل والمحادثات، الكوينزات والألماس، الحقائب والمقتنيات، رتب الـ VIP والمستويات، السجلات المالية والمنشورات. (ستبقى الهدايا والمتجر وإعدادات الـ VIP والبنرات وحسابات المستخدمين كما هي).'
                : pendingResetAction === 'charisma'
                ? 'سيتم تصفير نقاط الكاريزما (القلوب) على جميع المايكات وأرباح الغرف وقوائم المتصدرين والداعمين والألماس فوراً لجميع المستخدمين.'
                : pendingResetAction === 'messages'
                ? 'سيتم مسح وتصفير جميع رسائل الغرف الصوتية والمحادثات الخاصة داخل التطبيق لجميع المستخدمين فوراً.'
                : 'سيتم تصفير جميع الكوينزات والألماس وحقائب الهدايا والسجلات المالية لجميع الحسابات على السيرفر فوراً.'}
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingResetAction(null)}
                className="flex-1 min-h-[42px] rounded-xl bg-white/8 hover:bg-white/12 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingResetAction;
                  setPendingResetAction(null);
                  if (action === 'full') {
                    adminResetEverything();
                    showAdminNotice(
                      'تم التصفير الشامل للكاريزما، المتصدرين، الرسائل، الكوينزات، الألماس وكل الإحصائيات بنجاح.'
                    );
                  } else if (action === 'charisma') {
                    adminResetMonthlyCharisma();
                    showAdminNotice('تم تصفير الكاريزما ونقاط المايكات وترتيب المتصدرين بنجاح.');
                  } else if (action === 'messages') {
                    adminClearAllMessages();
                    showAdminNotice('تم حذف وتصفير جميع الرسائل والمحادثات بنجاح.');
                  } else if (action === 'balances') {
                    adminResetAllBalances();
                    showAdminNotice('تم تصفير جميع الكوينزات والألماس والحقائب والسجل المالي بنجاح.');
                  }
                }}
                className={`flex-1 min-h-[42px] rounded-xl font-black text-xs transition-colors cursor-pointer ${
                  pendingResetAction === 'full' || pendingResetAction === 'messages'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : pendingResetAction === 'charisma'
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                }`}
              >
                تأكيد التصفير الآن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
