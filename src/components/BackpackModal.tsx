import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  ShoppingBag,
  Backpack,
  Check,
  Sparkles,
  Send,
  Radio,
  Video,
  Play,
  Coins,
  Plus,
  Search,
  Eye,
  ArrowUpDown,
  Clock,
  Shield,
  Trash2,
  ArrowLeft,
  RefreshCw,
  Crown,
  Upload,
} from 'lucide-react';
import { StoreItem } from '../types';
import { SmartMediaView } from './SmartMediaView';
import { getMediaFormatLabel, resolveEntranceStageMedia } from '../utils/mediaFormats';
import { processGiftImageFile } from '../utils/giftImageUpload';
import { sound } from '../utils/audio';

interface BackpackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type MasterSection = 'store' | 'backpack';
type BackpackCategory = 'profile_cards' | 'frames' | 'entrances' | 'badges' | 'bubbles' | 'lucky_bag';
type UnifiedCategory = 'all' | StoreItem['type'] | 'lucky_bag';
type SortMode = 'default' | 'price_asc' | 'price_desc';

const TYPE_LABELS: Record<StoreItem['type'], string> = {
  profile_card: 'ورق بروفايل ملكي',
  frame: 'إطار ملكي',
  entrance: 'دخولية فاخرة',
  badge: 'وسام شرف',
  bubble: 'فقاعة دردشة',
};

const TYPE_TO_BAG_TAB: Record<StoreItem['type'], BackpackCategory> = {
  profile_card: 'profile_cards',
  frame: 'frames',
  entrance: 'entrances',
  badge: 'badges',
  bubble: 'bubbles',
};

const BAG_TAB_TO_UNIFIED: Record<BackpackCategory, UnifiedCategory> = {
  profile_cards: 'profile_card',
  frames: 'frame',
  entrances: 'entrance',
  badges: 'badge',
  bubbles: 'bubble',
  lucky_bag: 'lucky_bag',
};

export const BackpackModal: React.FC<BackpackModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    storeItems,
    ownedStoreItems,
    isStoreItemOwned,
    gifts,
    bagGifts,
    luckyConfig,
    activeRoom,
    rooms,
    activeModal,
    isAdminAccount,
    setActiveModal,
    setCurrentView,
    joinRoom,
    consumeBagGift,
    evaluateLuckyGiftWin,
    equipInventoryItem,
    purchaseStoreItem,
    adminCreateStoreItem,
    sendRoomMessage,
    triggerFlyingGift,
  } = useApp();

  const [section, setSection] = useState<MasterSection>(
    activeModal === 'store' ? 'store' : 'backpack'
  );
  const [activeCategory, setActiveCategory] = useState<UnifiedCategory>('all');
  const setStoreCategory = (cat: 'all' | StoreItem['type']) => setActiveCategory(cat);
  const setBackpackTab = (tab: BackpackCategory) => setActiveCategory(BAG_TAB_TO_UNIFIED[tab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [previewEntrance, setPreviewEntrance] = useState<StoreItem | null>(null);
  const [tryOnFrame, setTryOnFrame] = useState<StoreItem | null>(null);
  const [selectedBagCount, setSelectedBagCount] = useState<number>(1);
  const [showStoreUploader, setShowStoreUploader] = useState(false);
  const [uploadType, setUploadType] = useState<'profile_card' | 'badge'>('profile_card');
  const [uploadName, setUploadName] = useState('');
  const [uploadPrice, setUploadPrice] = useState(50000);
  const [uploadDays, setUploadDays] = useState(30);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('');
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: 'success' | 'info' | 'warning';
    jumpToBagTab?: BackpackCategory;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSection(activeModal === 'store' ? 'store' : 'backpack');
      setTryOnFrame(null);
      setFeedback(null);
    }
  }, [isOpen, activeModal]);

  const showFeedback = (
    message: string,
    tone: 'success' | 'info' | 'warning' = 'success',
    jumpToBagTab?: BackpackCategory
  ) => {
    setFeedback({ message, tone, jumpToBagTab });
  };

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const profileCards = useMemo(() => storeItems.filter((i) => i.type === 'profile_card'), [storeItems]);
  const frames = useMemo(() => storeItems.filter((i) => i.type === 'frame'), [storeItems]);
  const entrances = useMemo(() => storeItems.filter((i) => i.type === 'entrance'), [storeItems]);
  const badges = useMemo(() => storeItems.filter((i) => i.type === 'badge'), [storeItems]);
  const bubbles = useMemo(() => storeItems.filter((i) => i.type === 'bubble'), [storeItems]);

  // STRICT OWNERSHIP: Only purchased/owned items appear inside Backpack categories
  const ownedProfileCards = useMemo(
    () => profileCards.filter((i) => isStoreItemOwned(i.id)),
    [profileCards, ownedStoreItems]
  );
  const ownedFrames = useMemo(
    () => frames.filter((i) => isStoreItemOwned(i.id)),
    [frames, ownedStoreItems]
  );
  const ownedEntrances = useMemo(
    () => entrances.filter((i) => isStoreItemOwned(i.id)),
    [entrances, ownedStoreItems]
  );
  const ownedBadges = useMemo(
    () => badges.filter((i) => isStoreItemOwned(i.id)),
    [badges, ownedStoreItems]
  );
  const ownedBubbles = useMemo(
    () => bubbles.filter((i) => isStoreItemOwned(i.id)),
    [bubbles, ownedStoreItems]
  );
  const allOwnedWearables = useMemo(
    () => storeItems.filter((i) => isStoreItemOwned(i.id)),
    [storeItems, ownedStoreItems]
  );

  const ownedBagGiftEntries = useMemo(
    () =>
      Object.entries(bagGifts)
        .filter(([, count]) => count > 0)
        .map(([giftId, count]) => ({
          gift: gifts.find((g) => g.id === giftId),
          count,
        }))
        .filter((entry): entry is { gift: NonNullable<typeof entry.gift>; count: number } =>
          Boolean(entry.gift)
        ),
    [bagGifts, gifts]
  );

  const luckyStoreGifts = useMemo(
    () => gifts.filter((g) => g.isLucky || g.category === 'lucky'),
    [gifts]
  );

  const totalBagGiftsCount = useMemo(
    () => ownedBagGiftEntries.reduce((sum, entry) => sum + entry.count, 0),
    [ownedBagGiftEntries]
  );

  const totalOwnedWearablesCount = allOwnedWearables.length;

  const equippedProfileCard = profileCards.find((p) => p.id === currentUser.activeProfileCardId);
  const equippedFrame = frames.find((f) => f.id === currentUser.activeFrameId);
  const equippedEntrance = entrances.find((e) => e.id === currentUser.activeEntranceId);
  const equippedBadge = badges.find((b) => b.id === currentUser.activeBadgeId);
  const equippedBubble = bubbles.find((b) => b.id === currentUser.activeBubbleId);

  const displayedShowcaseFrame = tryOnFrame ? tryOnFrame : equippedFrame;

  const publicStoreItems = useMemo(
    () => storeItems.filter((i) => !i.isVipExclusive),
    [storeItems]
  );
  const publicProfileCards = useMemo(
    () => publicStoreItems.filter((i) => i.type === 'profile_card'),
    [publicStoreItems]
  );
  const publicFrames = useMemo(
    () => publicStoreItems.filter((i) => i.type === 'frame'),
    [publicStoreItems]
  );
  const publicEntrances = useMemo(
    () => publicStoreItems.filter((i) => i.type === 'entrance'),
    [publicStoreItems]
  );
  const publicBadges = useMemo(
    () => publicStoreItems.filter((i) => i.type === 'badge'),
    [publicStoreItems]
  );
  const publicBubbles = useMemo(
    () => publicStoreItems.filter((i) => i.type === 'bubble'),
    [publicStoreItems]
  );

  const filterAndSortItems = (sourceList: StoreItem[]) => {
    const q = searchQuery.trim().toLowerCase();
    const list = sourceList.filter((item) => {
      if (activeCategory !== 'all' && activeCategory !== 'lucky_bag' && item.type !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.nameAr.toLowerCase().includes(q) ||
        item.descriptionAr.toLowerCase().includes(q) ||
        TYPE_LABELS[item.type].toLowerCase().includes(q)
      );
    });

    if (sortMode === 'price_asc') {
      return [...list].sort((a, b) => a.priceCoins - b.priceCoins);
    }
    if (sortMode === 'price_desc') {
      return [...list].sort((a, b) => b.priceCoins - a.priceCoins);
    }
    return list;
  };

  const filteredStoreItems = useMemo(
    () => filterAndSortItems(publicStoreItems),
    [publicStoreItems, activeCategory, searchQuery, sortMode]
  );

  const filteredBackpackItems = useMemo(
    () => filterAndSortItems(allOwnedWearables),
    [allOwnedWearables, activeCategory, searchQuery, sortMode]
  );

  const filteredLuckyGifts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sortFn = <T extends { coinPrice: number }>(arr: T[]) => {
      if (sortMode === 'price_asc') return [...arr].sort((a, b) => a.coinPrice - b.coinPrice);
      if (sortMode === 'price_desc') return [...arr].sort((a, b) => b.coinPrice - a.coinPrice);
      return arr;
    };

    if (section === 'store') {
      const list = luckyStoreGifts.filter((g) =>
        !q ? true : g.nameAr.toLowerCase().includes(q) || g.name.toLowerCase().includes(q)
      );
      return sortFn(list);
    }

    const ownedFiltered = ownedBagGiftEntries.filter(({ gift }) =>
      !q ? true : gift.nameAr.toLowerCase().includes(q) || gift.name.toLowerCase().includes(q)
    );
    if (sortMode === 'price_asc') {
      return [...ownedFiltered].sort((a, b) => a.gift.coinPrice - b.gift.coinPrice);
    }
    if (sortMode === 'price_desc') {
      return [...ownedFiltered].sort((a, b) => b.gift.coinPrice - a.gift.coinPrice);
    }
    return ownedFiltered;
  }, [section, luckyStoreGifts, ownedBagGiftEntries, searchQuery, sortMode]);

  if (!isOpen) return null;

  const getRemainingDays = (itemId: string): number => {
    const rec = ownedStoreItems[itemId];
    if (!rec) return 0;
    const diffMs = new Date(rec.expiresAt).getTime() - Date.now();
    return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  };

  const activeBadgeIds = Array.from(
    new Set([
      ...(Array.isArray(currentUser.activeBadgeIds) ? currentUser.activeBadgeIds : []),
      ...(currentUser.activeBadgeId ? [currentUser.activeBadgeId] : []),
    ].filter(Boolean))
  );

  const isItemEquipped = (item: StoreItem): boolean => {
    if (item.type === 'profile_card') return currentUser.activeProfileCardId === item.id;
    if (item.type === 'frame') return currentUser.activeFrameId === item.id;
    if (item.type === 'entrance') return currentUser.activeEntranceId === item.id;
    if (item.type === 'badge') return activeBadgeIds.includes(item.id);
    if (item.type === 'bubble') return currentUser.activeBubbleId === item.id;
    return false;
  };

  const handleStoreUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    // Multi-medal batch upload when user selects multiple badge images at once!
    if (uploadType === 'badge' && files.length > 1) {
      setIsUploadingFile(true);
      let uploadedCount = 0;
      try {
        const baseName = uploadName.trim() || 'وسام ملكي';
        const price = Math.max(0, Number(uploadPrice) || 0);
        const days = Math.max(1, Number(uploadDays) || 30);
        const stamp = Date.now();
        for (let idx = 0; idx < files.length; idx++) {
          const f = files[idx];
          const res = await processGiftImageFile(f, { maxDim: 280 });
          if (res.ok && res.dataUrl) {
            const cleanFileName = f.name.replace(/\.[^.]+$/, '').slice(0, 40).trim();
            const badgeName = uploadName.trim()
              ? `${baseName} ${idx + 1}`
              : cleanFileName || `وسام ملكي ${idx + 1}`;
            const newBadge: StoreItem = {
              id: `badge_store_${stamp}_${idx}`,
              type: 'badge',
              nameAr: badgeName,
              nameEn: badgeName,
              priceCoins: price,
              durationDays: days,
              previewUrl: res.dataUrl,
              previewGradient: 'from-yellow-400 via-amber-500 to-orange-600',
              icon: '🎖️',
              descriptionAr: 'وسام شرف ملكي يظهر على بطاقة الملف الشخصي داخل الغرف',
            };
            adminCreateStoreItem(newBadge);
            equipInventoryItem('badge', newBadge.id, true);
            uploadedCount++;
          }
        }
        if (uploadedCount > 0) {
          setStoreCategory('badge');
          setUploadName('');
          setUploadPreviewUrl('');
          setShowStoreUploader(false);
          showFeedback(
            `تم رفع ${uploadedCount} وسام دفعة واحدة إلى المتجر وارتداؤها على ملفك الشخصي!`,
            'success'
          );
        } else {
          showFeedback('تعذر معالجة ملفات الأوسمة المختارة.', 'warning');
        }
      } finally {
        setIsUploadingFile(false);
      }
      return;
    }

    const file = files[0];
    setIsUploadingFile(true);
    try {
      const res = await processGiftImageFile(file, {
        maxDim: uploadType === 'profile_card' ? 640 : 320,
      });
      if (res.ok && res.dataUrl) {
        setUploadPreviewUrl(res.dataUrl);
        if (!uploadName.trim()) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 40).trim();
          if (cleanName) setUploadName(cleanName);
        }
        showFeedback(
          `تم تجهيز صورة ${uploadType === 'profile_card' ? 'ورق البروفايل' : 'الوسام'} بنجاح (${res.formatLabel || 'IMG'}).`,
          'success'
        );
      } else {
        showFeedback(res.error || 'تعذر قراءة ملف الصورة المختار.', 'warning');
      }
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handlePublishFromStore = (e: React.FormEvent, alsoEquip = false) => {
    e.preventDefault();
    if (!uploadName.trim()) {
      showFeedback('يرجى كتابة اسم العنصر أولاً.', 'warning');
      return;
    }
    if (!uploadPreviewUrl.trim()) {
      showFeedback('يرجى رفع صورة من الجهاز أو لصق رابط الصورة أولاً.', 'warning');
      return;
    }
    const newItem: StoreItem = {
      id: `${uploadType}_store_${Date.now()}`,
      type: uploadType,
      nameAr: uploadName.trim(),
      nameEn: uploadName.trim(),
      priceCoins: Math.max(0, Number(uploadPrice) || 0),
      durationDays: Math.max(1, Number(uploadDays) || 30),
      previewUrl: uploadPreviewUrl.trim(),
      previewGradient:
        uploadType === 'profile_card'
          ? 'from-amber-500 via-yellow-400 to-amber-700'
          : 'from-yellow-400 via-amber-500 to-orange-600',
      icon: uploadType === 'profile_card' ? '🪪' : '🎖️',
      descriptionAr:
        uploadType === 'profile_card'
          ? 'ورق خلفية ملف شخصي ملكي يظهر داخل الغرف وعند فتح بطاقتك'
          : 'وسام شرف ملكي يظهر على بطاقة الملف الشخصي داخل الغرف',
    };
    adminCreateStoreItem(newItem);
    if (alsoEquip) {
      equipInventoryItem(uploadType, newItem.id, true);
    }
    setStoreCategory(uploadType);
    setUploadName('');
    setUploadPreviewUrl('');
    setShowStoreUploader(false);
    showFeedback(
      alsoEquip
        ? `تم رفع (${newItem.nameAr}) للمتجر وتفعيله مباشرة على ملفك الشخصي!`
        : `تم رفع (${newItem.nameAr}) وإضافته إلى المتجر بنجاح!`,
      'success'
    );
  };

  const handleBuyStoreItem = (item: StoreItem) => {
    const alreadyOwned = isStoreItemOwned(item.id);
    if (currentUser.coins < item.priceCoins) {
      showFeedback(
        `رصيدك غير كافٍ لشراء (${item.nameAr}) — تحتاج ${item.priceCoins.toLocaleString('en-US')} عملة. جاري فتح المحفظة للشحن...`,
        'warning'
      );
      purchaseStoreItem(item.id);
      return;
    }

    const ok = purchaseStoreItem(item.id);
    if (ok) {
      const targetTab = TYPE_TO_BAG_TAB[item.type];
      showFeedback(
        alreadyOwned
          ? `تم تمديد ملكية (${item.nameAr}) +${item.durationDays} يوم داخل حقيبتك بنجاح.`
          : `تم شراء (${item.nameAr}) ونقله إلى حقيبتك الملكية بنجاح! افتح الحقيبة للارتداء أو الإزالة.`,
        'success',
        targetTab
      );
    }
  };

  const handleEquipOwnedItem = (item: StoreItem) => {
    const ok = equipInventoryItem(item.type, item.id);
    if (!ok) {
      showFeedback('يجب شراء العنصر من المتجر أولاً قبل ارتدائه.', 'warning');
      return;
    }
    showFeedback(`تم ارتداء (${item.nameAr}) بنجاح — يظهر الآن على صورتك وفي الغرف.`, 'success');
  };

  const handleUnequipItem = (type: StoreItem['type'], label: string, itemId?: string) => {
    if (type === 'badge' && itemId) {
      equipInventoryItem('badge', `remove:${itemId}`);
    } else {
      equipInventoryItem(type, '');
    }
    showFeedback(`تمت إزالة (${label}) بنجاح.`, 'info');
  };

  const jumpToStoreCategory = (cat: UnifiedCategory) => {
    setActiveCategory(cat);
    setSection('store');
  };

  const occupiedSeats = activeRoom ? activeRoom.seats.filter((s) => Boolean(s.userId)) : [];

  const handleUseBagGiftInRoom = (giftId: string, ownedCount: number) => {
    const giftObj = gifts.find((g) => g.id === giftId);
    if (!giftObj) return;

    if (!activeRoom) {
      const targetRoomId = rooms[0]?.id;
      if (targetRoomId) {
        onClose();
        joinRoom(targetRoomId);
      }
      return;
    }

    if (occupiedSeats.length === 0) {
      showFeedback('اصعد على مايك داخل الغرفة أولاً لإرسال هدية الحظ من الحقيبة.', 'warning');
      return;
    }

    const sendQty = Math.min(ownedCount, selectedBagCount);
    const ok = consumeBagGift(giftId, sendQty);
    if (!ok) return;

    sound.unlockAudio();

    const targetSeat = occupiedSeats[0];
    const targetName = targetSeat.userName || `مايك ${targetSeat.index + 1}`;
    triggerFlyingGift(giftObj, sendQty, targetName);

    const isLucky =
      giftObj.isLucky || giftObj.category === 'lucky' || giftObj.animationType === 'lollipop_matrix';

    if (isLucky) {
      const luckyRes = evaluateLuckyGiftWin(
        giftObj,
        sendQty,
        sendQty,
        giftObj.coinPrice * sendQty,
        activeRoom.title
      );
      if (luckyRes.won) {
        showFeedback(
          `أرسلت ${giftObj.nameAr} ×${sendQty} إلى ${targetSeat.userName || 'المضيف'} وربحت +${luckyRes.winCoins.toLocaleString('en-US')} عملة (${luckyRes.multiplier}X)!`,
          'success'
        );
      } else {
        showFeedback(`تم إرسال ${giftObj.nameAr} ×${sendQty} من الحقيبة بنجاح.`, 'success');
      }
    } else {
      showFeedback(
        `تم إرسال ${giftObj.nameAr} ×${sendQty} من الحقيبة إلى ${targetSeat.userName || 'المضيف'}.`,
        'success'
      );
    }

    sendRoomMessage(
      `أرسل من الحقيبة ${giftObj.icon} ${giftObj.nameAr} ×${sendQty} إلى ${targetName}`
    );
  };

  const handleOpenLuckyGiftInRoom = (giftId: string) => {
    if (!activeRoom) {
      const targetRoomId = rooms[0]?.id;
      if (targetRoomId) {
        onClose();
        joinRoom(targetRoomId);
      } else {
        showFeedback('افتح أو انضم إلى غرفة صوتية لإرسال هدايا الحظ.', 'info');
      }
      return;
    }
    onClose();
    window.dispatchEvent(new CustomEvent('auravoice:open-gift-box', { detail: { giftId } }));
  };

  // Large, museum-grade centered artwork inside every square pedestal
  const renderSquareArtwork = (item: StoreItem) => {
    if (item.type === 'frame' && item.previewUrl) {
      return (
        <div className="relative w-28 h-28 sm:w-36 sm:h-36 flex items-center justify-center">
          <div
            className="pointer-events-none absolute inset-4 rounded-full blur-xl opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(245, 197, 66, 0.5), transparent 70%)',
            }}
          />
          <img
            src={currentUser.avatar}
            alt={item.nameAr}
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover ring-1 ring-amber-300/25 shadow-inner"
          />
          <SmartMediaView
            mode="thumbnail"
            url={item.previewUrl}
            alt={item.nameAr}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[112px] h-[112px] sm:w-[144px] sm:h-[144px] object-contain z-20 drop-shadow-[0_6px_18px_rgba(245,180,45,0.28)]"
            fallback={null}
          />
        </div>
      );
    }

    if (item.type === 'entrance' && (item.previewUrl || item.videoUrl)) {
      if (item.previewUrl?.trim()) {
        return (
          <div className="relative w-full h-full overflow-hidden">
            <SmartMediaView
              mode="thumbnail"
              url={item.previewUrl.trim()}
              preferVideo={!item.previewUrl}
              alt={item.nameAr}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
              fallback={<span className="text-5xl sm:text-6xl flex items-center justify-center w-full h-full">{item.icon}</span>}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          </div>
        );
      }
      return (
        <SmartMediaView
          mode="thumbnail"
          url={item.videoUrl}
          preferVideo
          alt={item.nameAr}
          className="w-full h-full object-cover drop-shadow-[0_8px_22px_rgba(245,180,45,0.22)]"
          fallback={<span className="text-5xl sm:text-6xl">{item.icon}</span>}
        />
      );
    }

    if (item.type === 'profile_card') {
      return (
        <div className="relative w-full h-full overflow-hidden">
          {item.previewUrl ? (
            <SmartMediaView
              mode="thumbnail"
              url={item.previewUrl}
              alt={item.nameAr}
              className="w-full h-full object-cover"
              fallback={<div className="w-full h-full bg-gradient-to-br from-amber-500 via-yellow-600 to-amber-900" />}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-amber-500 via-yellow-600 to-amber-900" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex flex-col items-center justify-end pb-3 px-2">
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-amber-300 shadow-lg mb-1"
            />
            <span className="text-[10px] font-black text-white drop-shadow truncate max-w-full">
              {currentUser.displayName}
            </span>
          </div>
        </div>
      );
    }

    if (item.previewUrl) {
      return (
        <SmartMediaView
          mode="thumbnail"
          url={item.previewUrl}
          alt={item.nameAr}
          className="w-full h-full object-contain p-4 sm:p-5 drop-shadow-[0_6px_18px_rgba(245,180,45,0.25)]"
          fallback={<span className="text-5xl sm:text-6xl">{item.icon}</span>}
        />
      );
    }

    return <span className="text-5xl sm:text-6xl">{item.icon}</span>;
  };

  // Unified 2-Column Square Showcase Card used identically across BOTH Store & Backpack
  const renderUnifiedItemCard = (item: StoreItem) => {
    const owned = isStoreItemOwned(item.id);
    const equipped = isItemEquipped(item);
    const remainingDays = owned ? getRemainingDays(item.id) : 0;
    const canAfford = currentUser.coins >= item.priceCoins;
    const isPreviewingFrame = tryOnFrame?.id === item.id;
    const isHighlighted = section === 'backpack' ? equipped : owned;

    return (
      <div
        key={item.id}
        className={`group rounded-2xl sm:rounded-3xl border overflow-hidden flex flex-col justify-between transition-all ${
          isHighlighted
            ? 'bg-gradient-to-b from-[#1a2224] to-[#13151a] border-[#2DD4BF]/60 shadow-[0_0_24px_rgba(45,212,191,0.14)]'
            : isPreviewingFrame
            ? 'bg-gradient-to-b from-[#23201b] to-[#14151a] border-amber-400/80 shadow-[0_0_28px_rgba(245,197,66,0.2)]'
            : 'bg-gradient-to-b from-[#1c1d24] to-[#141519] border-white/10 hover:border-amber-400/45 hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
        }`}
      >
        {/* Square Luxury Showcase Pedestal */}
        <div
          className="relative aspect-square w-full flex items-center justify-center overflow-hidden border-b border-white/8"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(245, 197, 66, 0.14), rgba(14, 15, 19, 0.98) 73%)',
          }}
        >
          <span className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t border-r border-amber-400/40 rounded-tr-sm" />
          <span className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t border-l border-amber-400/40 rounded-tl-sm" />
          <span className="pointer-events-none absolute bottom-2 right-2 w-3 h-3 border-b border-r border-amber-400/40 rounded-br-sm" />
          <span className="pointer-events-none absolute bottom-2 left-2 w-3 h-3 border-b border-l border-amber-400/40 rounded-bl-sm" />

          {renderSquareArtwork(item)}

          {/* Try-On / Cinematic Preview Trigger (identical in Store & Backpack) */}
          {item.type === 'entrance' && (item.videoUrl || item.previewUrl) ? (
            <button
              type="button"
              onClick={() => setPreviewEntrance(item)}
              className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black border border-amber-400/35 text-[10px] sm:text-[11px] font-bold text-amber-300 flex items-center gap-1 transition-colors"
            >
              <Play className="w-3 h-3" />
              <span>معاينة</span>
            </button>
          ) : item.type === 'frame' ? (
            <button
              type="button"
              onClick={() => setTryOnFrame((prev) => (prev?.id === item.id ? null : item))}
              className={`absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition-colors ${
                isPreviewingFrame
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-black/80 hover:bg-black text-amber-200 border-amber-400/30'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>{isPreviewingFrame ? 'مُجرّب' : 'تجربة'}</span>
            </button>
          ) : null}

          {item.isVipExclusive && item.vipLevelReq && (
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1 text-[10px] font-black text-slate-950 bg-gradient-to-r from-amber-300 to-yellow-400 px-2 py-0.5 rounded-lg shadow">
              <Crown className="w-3 h-3" />
              <span>VIP {item.vipLevelReq}</span>
            </div>
          )}

          {section === 'backpack' ? (
            equipped && (
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-[#2EE6D0] bg-black/80 px-2 py-0.5 rounded-lg border border-[#2DD4BF]/45">
                <Check className="w-3 h-3" />
                <span>مرتدى</span>
              </div>
            )
          ) : (
            owned && (
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-[#2EE6D0] bg-black/80 px-2 py-0.5 rounded-lg border border-[#2DD4BF]/45">
                <Check className="w-3 h-3" />
                <span>بالحقيبة</span>
              </div>
            )
          )}
        </div>

        {/* Unified Metadata & Footer Action */}
        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
          <div className="space-y-1 text-right">
            <div className="text-[10px] sm:text-[11px] text-amber-200/75 flex items-center justify-between gap-1">
              <span className="truncate">
                {TYPE_LABELS[item.type]} · {item.durationDays} يوم
              </span>
              {owned && (
                <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[#2EE6D0] shrink-0">
                  <Clock className="w-3 h-3" />
                  {remainingDays}ي
                </span>
              )}
            </div>
            <h4 className="font-black text-xs sm:text-sm text-white truncate">{item.nameAr}</h4>
          </div>

          <div className="pt-2 border-t border-white/8 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 font-mono tabular-nums font-black text-xs sm:text-sm text-amber-300">
                <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>{item.priceCoins.toLocaleString('en-US')}</span>
              </div>
              {section === 'backpack' ? (
                <span className="text-[10px] font-bold text-slate-400 font-mono tabular-nums">
                  {equipped ? 'نشط' : 'مملوك'}
                </span>
              ) : (
                !canAfford &&
                !owned && <span className="text-[10px] font-bold text-rose-300">اشحن</span>
              )}
            </div>

            {section === 'backpack' ? (
              equipped ? (
                <button
                  type="button"
                  onClick={() => handleUnequipItem(item.type, item.nameAr, item.id)}
                  className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-rose-200 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>إزالة</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleEquipOwnedItem(item)}
                  className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>ارتداء الآن</span>
                </button>
              )
            ) : owned ? (
              <div className="grid grid-cols-12 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBackpackTab(TYPE_TO_BAG_TAB[item.type]);
                    setSection('backpack');
                  }}
                  className="col-span-8 min-h-[38px] sm:min-h-[42px] rounded-xl bg-[#2DD4BF]/15 hover:bg-[#2DD4BF]/25 border border-[#2DD4BF]/45 text-[#2EE6D0] font-black text-[10px] sm:text-xs flex items-center justify-center gap-1 transition-colors"
                >
                  <Backpack className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">للحقيبة</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuyStoreItem(item)}
                  title={`تمديد +${item.durationDays} يوم`}
                  className="col-span-4 min-h-[38px] sm:min-h-[42px] rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-amber-200 font-bold text-[10px] sm:text-xs flex items-center justify-center transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleBuyStoreItem(item)}
                className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>شراء للحقيبة</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Unified 2-Column Square Showcase Card for Lucky/Bag Gifts (identical square pedestal geometry)
  const renderUnifiedLuckyGiftCard = (
    gift: (typeof gifts)[number],
    ownedCount?: number
  ) => {
    const isLucky = gift.isLucky || gift.category === 'lucky';
    const mediaUrl = gift.videoUrl || gift.imageUrl;

    return (
      <div
        key={gift.id}
        className={`group rounded-2xl sm:rounded-3xl border overflow-hidden flex flex-col justify-between transition-all ${
          ownedCount && ownedCount > 0
            ? 'bg-gradient-to-b from-[#1a2224] to-[#13151a] border-[#2DD4BF]/55 shadow-[0_0_24px_rgba(45,212,191,0.12)]'
            : isLucky
            ? 'bg-gradient-to-b from-[#231727] to-[#141519] border-pink-400/35 hover:border-pink-400/60'
            : 'bg-gradient-to-b from-[#1c1d24] to-[#141519] border-white/10 hover:border-amber-400/45'
        }`}
      >
        {/* Square Showcase Pedestal */}
        <div
          className="relative aspect-square w-full flex items-center justify-center overflow-hidden border-b border-white/8"
          style={{
            background: isLucky
              ? 'radial-gradient(circle at 50% 42%, rgba(236, 72, 153, 0.16), rgba(14, 15, 19, 0.98) 73%)'
              : 'radial-gradient(circle at 50% 42%, rgba(245, 197, 66, 0.14), rgba(14, 15, 19, 0.98) 73%)',
          }}
        >
          <span className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t border-r border-amber-400/40 rounded-tr-sm" />
          <span className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t border-l border-amber-400/40 rounded-tl-sm" />
          <span className="pointer-events-none absolute bottom-2 right-2 w-3 h-3 border-b border-r border-amber-400/40 rounded-br-sm" />
          <span className="pointer-events-none absolute bottom-2 left-2 w-3 h-3 border-b border-l border-amber-400/40 rounded-bl-sm" />

          {gift.imageUrl ? (
            <SmartMediaView
              mode="thumbnail"
              url={gift.imageUrl}
              alt={gift.nameAr}
              className="w-full h-full object-contain p-5 drop-shadow-[0_6px_18px_rgba(245,180,45,0.24)]"
              fallback={<span className="text-5xl sm:text-6xl">{gift.icon}</span>}
            />
          ) : (
            <span className="text-5xl sm:text-6xl">{gift.icon}</span>
          )}

          {typeof ownedCount === 'number' && ownedCount > 0 && (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1 text-[10px] sm:text-[11px] font-mono font-black text-[#2EE6D0] bg-black/80 px-2 py-0.5 rounded-lg border border-[#2DD4BF]/45">
              <span>×{ownedCount}</span>
            </div>
          )}

          {mediaUrl && (
            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 text-[10px] font-mono font-bold text-rose-200 bg-black/75 px-2 py-0.5 rounded-lg border border-white/15">
              <Video className="w-3 h-3 text-rose-300" />
              <span>{getMediaFormatLabel(mediaUrl)}</span>
            </div>
          )}
        </div>

        {/* Metadata & CTA */}
        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
          <div className="space-y-1 text-right">
            <div className="text-[10px] sm:text-[11px] text-amber-200/75 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 truncate">
                <Sparkles className="w-3 h-3 text-pink-300 shrink-0" />
                {isLucky ? 'هدية حظ مضاعف' : 'هدية حقيبة'}
              </span>
              {typeof ownedCount === 'number' && (
                <span className="font-mono tabular-nums text-[#2EE6D0] shrink-0">
                  ×{ownedCount}
                </span>
              )}
            </div>
            <h4 className="font-black text-xs sm:text-sm text-white truncate">{gift.nameAr}</h4>
          </div>

          <div className="pt-2 border-t border-white/8 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 font-mono tabular-nums font-black text-xs sm:text-sm text-amber-300">
                <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>{gift.coinPrice.toLocaleString('en-US')}</span>
              </div>
              <span className="text-[10px] font-bold text-slate-400">
                {section === 'backpack' ? 'متاح' : 'صندوق الحظ'}
              </span>
            </div>

            {section === 'backpack' && typeof ownedCount === 'number' ? (
              <button
                type="button"
                onClick={() => handleUseBagGiftInRoom(gift.id, ownedCount)}
                className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
              >
                {activeRoom ? (
                  <>
                    <Send className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
                    <span>إرسال ×{Math.min(ownedCount, selectedBagCount)}</span>
                  </>
                ) : (
                  <>
                    <Radio className="w-3.5 h-3.5 shrink-0" />
                    <span>دخول الغرفة</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenLuckyGiftInRoom(gift.id)}
                className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
              >
                {activeRoom ? (
                  <>
                    <Send className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
                    <span>إرسال من الصندوق</span>
                  </>
                ) : (
                  <>
                    <Radio className="w-3.5 h-3.5 shrink-0" />
                    <span>دخول الغرفة</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Shared category tabs rendered identically in BOTH Store and Backpack
  const categoryTabs: Array<{ id: UnifiedCategory; label: string }> =
    section === 'store'
      ? [
          { id: 'all', label: `الكل (${publicStoreItems.length})` },
          { id: 'profile_card', label: `ورق البروفايل (${publicProfileCards.length})` },
          { id: 'badge', label: `الأوسمة (${publicBadges.length})` },
          { id: 'frame', label: `إطارات الصور (${publicFrames.length})` },
          { id: 'entrance', label: `الدخوليات (${publicEntrances.length})` },
          { id: 'bubble', label: `الفقاعات (${publicBubbles.length})` },
          { id: 'lucky_bag', label: `هدايا الحظ (${luckyStoreGifts.length})` },
        ]
      : [
          { id: 'all', label: `الكل (${totalOwnedWearablesCount})` },
          { id: 'profile_card', label: `ورق البروفايل (${ownedProfileCards.length})` },
          { id: 'badge', label: `الأوسمة (${ownedBadges.length})` },
          { id: 'frame', label: `إطارات الصور (${ownedFrames.length})` },
          { id: 'entrance', label: `الدخوليات (${ownedEntrances.length})` },
          { id: 'bubble', label: `الفقاعات (${ownedBubbles.length})` },
          { id: 'lucky_bag', label: `هدايا الحظ (${totalBagGiftsCount})` },
        ];

  const activeItemsList = section === 'store' ? filteredStoreItems : filteredBackpackItems;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black/88 backdrop-blur-md animate-in fade-in duration-200 font-tajawal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] h-[100dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-[#111214] md:border md:border-amber-400/25 md:rounded-[28px] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Ambient Royal Golden Top Glow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-65"
          style={{
            background:
              'radial-gradient(ellipse at 50% 0%, rgba(245, 197, 66, 0.14), transparent 72%)',
          }}
        />

        {/* Unified Top Header (100% Identical Structure in Store & Backpack) */}
        <div className="relative z-10 px-4 sm:px-5 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 border-b border-white/10 bg-[#141518]/95 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="فوكاشات"
              referrerPolicy="no-referrer"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover ring-1 ring-amber-400/60 shadow-lg shadow-amber-500/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="text-base sm:text-lg font-black bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300 bg-clip-text text-transparent truncate">
                  {section === 'store' ? 'متجر فوكاشات الملكي' : 'حقيبة فوكاشات الملكية'}
                </h2>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {section === 'store'
                  ? 'مقتنيات VIP حصرية · اشترِ لتنتقل فوراً إلى حقيبتك'
                  : 'مقتنياتك المملوكة · ارتدِ وأزل بحرية في أي وقت'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Golden Coin Wallet Chip */}
            <button
              type="button"
              onClick={() => setActiveModal('wallet')}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#1e1f26] hover:brightness-110 border border-amber-400/35 flex items-center gap-1.5 transition-all"
              title="شحن العملات الذهبية"
            >
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-mono tabular-nums text-xs sm:text-sm font-black text-amber-300">
                {currentUser.coins.toLocaleString('en-US')}
              </span>
              <span className="w-5 h-5 rounded-md bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center shrink-0">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unified Master Switcher: Store vs Backpack */}
        <div className="relative z-10 px-4 sm:px-5 py-3 bg-[#141518] border-b border-white/8">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0b0c0e] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setSection('store');
                setTryOnFrame(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
                section === 'store'
                  ? 'bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'text-slate-300 hover:text-amber-200'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>المتجر الملكي ({publicStoreItems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('backpack');
                setTryOnFrame(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
                section === 'backpack'
                  ? 'bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'text-slate-300 hover:text-amber-200'
              }`}
            >
              <Backpack className="w-4 h-4 shrink-0" />
              <span>حقيبتي ({totalOwnedWearablesCount + totalBagGiftsCount})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Unified Gallery Body */}
        <div className="relative z-10 p-3.5 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Action Feedback Banner */}
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs font-bold ${
                feedback.tone === 'success'
                  ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200'
                  : feedback.tone === 'warning'
                  ? 'bg-amber-500/12 border-amber-400/45 text-amber-200'
                  : 'bg-sky-500/12 border-sky-400/45 text-sky-200'
              }`}
            >
              <span>{feedback.message}</span>
              {feedback.jumpToBagTab && (
                <button
                  type="button"
                  onClick={() => {
                    setBackpackTab(feedback.jumpToBagTab!);
                    setSection('backpack');
                    setFeedback(null);
                  }}
                  className="min-h-[34px] px-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>الانتقال للحقيبة للارتداء</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Unified Royal Live Try-On & Active Loadout Stage (Identical in Store & Backpack) */}
          <div
            className="p-4 rounded-2xl sm:rounded-3xl border border-amber-400/20 flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(34, 30, 22, 0.96) 0%, rgba(22, 23, 29, 0.98) 55%, rgba(17, 18, 22, 0.99) 100%)',
            }}
          >
            <div className="flex items-center gap-3.5 text-right w-full sm:w-auto">
              {/* Illuminated Avatar + Active/Preview Frame */}
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <div
                  className="pointer-events-none absolute inset-1 rounded-full blur-lg opacity-45"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(245, 197, 66, 0.45), transparent 70%)',
                  }}
                />
                <div
                  className={
                    displayedShowcaseFrame?.previewUrl
                      ? 'w-12 h-12 rounded-full overflow-hidden'
                      : `w-14 h-14 rounded-full overflow-hidden p-0.5 border-2 ${
                          displayedShowcaseFrame ? 'border-amber-400' : 'border-white/20'
                        }`
                  }
                >
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                {displayedShowcaseFrame?.previewUrl && (
                  <SmartMediaView
                    mode="thumbnail"
                    url={displayedShowcaseFrame.previewUrl}
                    alt={displayedShowcaseFrame.nameAr}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[84px] h-[84px] object-contain z-20"
                    fallback={null}
                  />
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="text-sm font-black text-white flex items-center gap-2 flex-wrap">
                  <span className="truncate">{currentUser.displayName}</span>
                  <span className="text-xs font-mono text-amber-300">
                    VIP {currentUser.vipLevel}
                  </span>
                  {tryOnFrame && (
                    <span className="text-[11px] text-amber-200 font-bold">
                      · تجربة مباشرة: {tryOnFrame.nameAr}
                    </span>
                  )}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-300/85">
                  {equippedFrame ? `الإطار: ${equippedFrame.nameAr}` : 'بدون إطار'} ·{' '}
                  {equippedEntrance ? `الدخولية: ${equippedEntrance.nameAr}` : 'بدون دخولية'}
                </div>

                {tryOnFrame ? (
                  <button
                    type="button"
                    onClick={() => setTryOnFrame(null)}
                    className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-4"
                  >
                    إنهاء التجربة والعودة لإطاري الحالي
                  </button>
                ) : (
                  (currentUser.activeFrameId ||
                    currentUser.activeEntranceId ||
                    currentUser.activeBadgeId ||
                    currentUser.activeBubbleId ||
                    currentUser.activeProfileCardId ||
                    (currentUser.vipLevel >= 1 && currentUser.activeEntranceId !== '')) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {currentUser.activeProfileCardId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUnequipItem('profile_card', equippedProfileCard?.nameAr || 'ورق البروفايل')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors"
                        >
                          إزالة ورق البروفايل
                        </button>
                      )}
                      {currentUser.activeFrameId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUnequipItem('frame', equippedFrame?.nameAr || 'الإطار')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors"
                        >
                          إزالة الإطار
                        </button>
                      )}
                      {(currentUser.activeEntranceId ||
                        (currentUser.vipLevel >= 1 && currentUser.activeEntranceId !== '')) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUnequipItem('entrance', equippedEntrance?.nameAr || 'الدخولية')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors"
                        >
                          إزالة الدخولية
                        </button>
                      )}
                      {currentUser.activeBadgeId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUnequipItem('badge', equippedBadge?.nameAr || 'الوسام')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors"
                        >
                          إزالة الوسام
                        </button>
                      )}
                      {currentUser.activeBubbleId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUnequipItem('bubble', equippedBubble?.nameAr || 'الفقاعة')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-colors"
                        >
                          إزالة الفقاعة
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center justify-between sm:flex-col sm:items-end gap-1.5 w-full sm:w-auto border-t sm:border-t-0 border-white/10 pt-2.5 sm:pt-0 shrink-0">
              <div className="text-[11px] text-slate-400">
                مقتنياتك: <strong className="font-mono text-amber-300">{totalOwnedWearablesCount}</strong> · حظ الهدايا{' '}
                <strong className="font-mono text-[#2EE6D0]">{luckyConfig.winRatePercent}%</strong>
              </div>
              {section === 'store' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSection('backpack');
                    setTryOnFrame(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-amber-400/25 text-[11px] font-bold text-amber-200 flex items-center gap-1.5 transition-colors"
                >
                  <Backpack className="w-3.5 h-3.5 text-amber-400" />
                  <span>فتح الحقيبة</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSection('store');
                    setTryOnFrame(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-[11px] font-black text-amber-300 flex items-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>تسوق الآن</span>
                </button>
              )}
            </div>
          </div>

          {/* ========================================================== */}
          {/* 100% UNIFIED TOOLBAR & SHOWCASE GALLERY (STORE + BACKPACK) */}
          {/* ========================================================== */}
          <div className="space-y-4">
            {/* Shared Category Strip + Upload Trigger + Search/Sort */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs flex-1">
                  {categoryTabs.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`min-h-[38px] px-3.5 rounded-xl font-bold whitespace-nowrap transition-all ${
                        activeCategory === cat.id
                          ? 'bg-gradient-to-r from-[#f7d36a] to-[#eab308] text-slate-950 shadow-md shadow-amber-500/15'
                          : 'bg-[#1a1b21] text-slate-300 hover:text-amber-200 border border-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowStoreUploader((v) => !v)}
                  className={`min-h-[38px] px-3 rounded-xl font-black text-[11px] flex items-center gap-1.5 shrink-0 border transition-all ${
                    showStoreUploader
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-amber-500/18 hover:bg-amber-500/28 text-amber-200 border-amber-400/40'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع بروفايل / وسام</span>
                </button>
              </div>

              {/* Quick Upload Panel for Profile Card Backgrounds & Medals */}
              {showStoreUploader && (
                <form
                  onSubmit={(e) => handlePublishFromStore(e, false)}
                  className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-b from-[#1e1f27] to-[#14151a] border border-amber-400/35 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-amber-300">
                      رفع ورق ملف شخصي أو وسام مباشرة في المتجر
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowStoreUploader(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUploadType('profile_card')}
                      className={`min-h-[38px] rounded-xl font-bold border transition-colors ${
                        uploadType === 'profile_card'
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#121318] text-slate-300 border-white/10'
                      }`}
                    >
                      🪪 ورق خلفية البروفايل
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadType('badge')}
                      className={`min-h-[38px] rounded-xl font-bold border transition-colors ${
                        uploadType === 'badge'
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#121318] text-slate-300 border-white/10'
                      }`}
                    >
                      🎖️ وسام شرف
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={uploadName}
                      onChange={(e) => setUploadName(e.target.value)}
                      placeholder={
                        uploadType === 'profile_card'
                          ? 'اسم ورق البروفايل (مثال: التنين الذهبي)'
                          : 'اسم الوسام (مثال: وسام القائد VIP)'
                      }
                      className="sm:col-span-2 min-h-[38px] rounded-xl bg-[#101116] border border-white/12 px-3 text-white focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={uploadPrice}
                      onChange={(e) => setUploadPrice(Math.max(0, Number(e.target.value) || 0))}
                      placeholder="السعر"
                      className="min-h-[38px] rounded-xl bg-[#101116] border border-white/12 px-3 text-amber-300 font-mono font-bold tabular-nums focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <label className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0">
                      <Upload className="w-4 h-4" />
                      <span>
                        {isUploadingFile
                          ? 'جاري تجهيز الصور...'
                          : uploadType === 'profile_card'
                          ? 'اختر صورة ورق البروفايل من الجهاز'
                          : 'اختر صورة أو عدة أوسمة معاً من الجهاز'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple={uploadType === 'badge'}
                        className="hidden"
                        onChange={(e) => void handleStoreUploadFile(e)}
                      />
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={uploadPreviewUrl}
                      onChange={(e) => setUploadPreviewUrl(e.target.value)}
                      placeholder="أو الصق رابط مباشر (PNG / WebP / GIF)"
                      className="flex-1 min-h-[40px] rounded-xl bg-[#101116] border border-white/12 px-3 text-sky-300 font-mono text-left text-[11px] focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  {uploadPreviewUrl.trim() && (
                    <div className="flex items-center justify-center p-2 rounded-xl bg-[#0d0e12] border border-amber-400/25">
                      <img
                        src={uploadPreviewUrl.trim()}
                        alt="معاينة"
                        referrerPolicy="no-referrer"
                        className={
                          uploadType === 'profile_card'
                            ? 'max-h-36 w-full object-cover rounded-xl'
                            : 'h-16 w-16 object-contain rounded-xl'
                        }
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#f7d36a] to-[#eab308] text-slate-950 font-black"
                    >
                      رفع للمتجر الآن
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handlePublishFromStore(e, true)}
                      className="min-h-[40px] rounded-xl bg-[#2DD4BF]/20 hover:bg-[#2DD4BF]/30 border border-[#2DD4BF]/40 text-[#2EE6D0] font-black"
                    >
                      رفع + تفعيل على ملفّي فوراً
                    </button>
                  </div>
                </form>
              )}

              {/* Shared Search & Sort Bar (Identical in Store & Backpack) */}
              <div className="grid grid-cols-12 gap-2">
                <div className="relative col-span-7 sm:col-span-8">
                  <Search className="w-3.5 h-3.5 text-amber-300/70 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن ورق بروفايل أو وسام أو إطار..."
                    className="w-full min-h-[38px] rounded-xl bg-[#18191e] border border-white/10 pr-9 pl-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="relative col-span-5 sm:col-span-4">
                  <ArrowUpDown className="w-3.5 h-3.5 text-amber-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    aria-label="ترتيب العناصر"
                    className="w-full min-h-[38px] rounded-xl bg-[#18191e] border border-white/10 pr-8 pl-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="default">الأحدث</option>
                    <option value="price_asc">الأقل سعراً</option>
                    <option value="price_desc">الأعلى سعراً</option>
                  </select>
                </div>
              </div>
            </div>

            {/* VIP Default Entrance Unequip Helper when viewing Entrances in Backpack */}
            {section === 'backpack' &&
              (activeCategory === 'all' || activeCategory === 'entrance') &&
              currentUser.vipLevel >= 1 &&
              currentUser.activeEntranceId !== '' &&
              !ownedEntrances.some((e) => e.id === currentUser.activeEntranceId) && (
                <div className="p-3.5 rounded-2xl bg-[#182228] border border-[#2DD4BF]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#a5f3fc] font-semibold">
                    تعمل حالياً دخولية VIP {currentUser.vipLevel} الافتراضية عند دخولك الغرف.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUnequipItem('entrance', 'الدخولية الافتراضية')}
                    className="min-h-[34px] px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold transition-colors"
                  >
                    إزالة الدخولية
                  </button>
                </div>
              )}

            {/* Lucky Gifts View (when activeCategory === 'lucky_bag') */}
            {activeCategory === 'lucky_bag' ? (
              <div className="space-y-4">
                {section === 'backpack' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-300">
                      هدايا الحظ المخزنة في حقيبتك — أرسلها داخل أي غرفة:
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10, 25].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setSelectedBagCount(qty)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                            selectedBagCount === qty
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/8 text-slate-300 hover:bg-white/14'
                          }`}
                        >
                          ×{qty}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {filteredLuckyGifts.length === 0 ? (
                  <div className="py-12 px-5 rounded-3xl bg-gradient-to-b from-[#1a1b21] to-[#131418] border border-white/10 text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300">
                      <Sparkles className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5 max-w-md mx-auto">
                      <h4 className="text-sm font-black text-white">
                        {section === 'backpack'
                          ? 'لا توجد هدايا حظ في حقيبتك حالياً'
                          : 'لا توجد هدايا حظ مطابقة'}
                      </h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {section === 'backpack'
                          ? 'يمكنك الحصول على هدايا الحظ من صاروخ الغرفة أو كيس الحظ أو تصفح متجر هدايا الحظ.'
                          : 'جرّب تغيير كلمة البحث أو تصفح بقية أقسام المتجر.'}
                      </p>
                    </div>
                    {section === 'backpack' && (
                      <button
                        type="button"
                        onClick={() => jumpToStoreCategory('lucky_bag')}
                        className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>تصفح المتجر الملكي</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {section === 'store'
                      ? (filteredLuckyGifts as typeof luckyStoreGifts).map((gift) =>
                          renderUnifiedLuckyGiftCard(gift)
                        )
                      : (filteredLuckyGifts as typeof ownedBagGiftEntries).map(({ gift, count }) =>
                          renderUnifiedLuckyGiftCard(gift, count)
                        )}
                  </div>
                )}
              </div>
            ) : activeItemsList.length === 0 ? (
              <div className="py-12 px-5 rounded-3xl bg-gradient-to-b from-[#1a1b21] to-[#131418] border border-white/10 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  {section === 'store' ? (
                    <ShoppingBag className="w-8 h-8" />
                  ) : (
                    <Crown className="w-8 h-8" />
                  )}
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h4 className="text-sm font-black text-white">
                    {section === 'store'
                      ? publicStoreItems.length === 0
                        ? 'المتجر الملكي جاهز لاستقبال مقتنياتك'
                        : 'لا توجد نتائج مطابقة للبحث'
                      : allOwnedWearables.length === 0
                      ? 'حقيبتك الملكية فارغة حالياً'
                      : searchQuery.trim()
                      ? 'لا توجد نتائج مطابقة للبحث في حقيبتك'
                      : 'لا تملك أي عناصر في هذا القسم حالياً'}
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {section === 'store'
                      ? publicStoreItems.length === 0
                        ? 'ارفع الإطارات أو الدخوليات أو الأوسمة من لوحة المدير لتظهر هنا فوراً لجميع المستخدمين.'
                        : 'جرّب تغيير كلمة البحث أو استعراض كل الأقسام.'
                      : 'اشترِ مقتنياتك الفاخرة من المتجر لتنتقل فوراً إلى حقيبتك وتتحكم في ارتدائها وإزالتها.'}
                  </p>
                </div>
                {section === 'backpack' ? (
                  <button
                    type="button"
                    onClick={() => jumpToStoreCategory(activeCategory)}
                    className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#f7d36a] via-[#eab308] to-[#d97706] hover:brightness-105 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>تصفح المتجر الملكي للشراء</span>
                  </button>
                ) : (
                  publicStoreItems.length === 0 &&
                  isAdminAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setCurrentView('admin_dashboard');
                      }}
                      className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black text-xs inline-flex items-center gap-2 transition-all"
                    >
                      <Shield className="w-4 h-4" />
                      <span>فتح لوحة المدير لإضافة عناصر</span>
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {activeItemsList.map((item) => renderUnifiedItemCard(item))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen Store/Backpack Entrance Effect Preview Overlay */}
      {previewEntrance && (
        <div
          className="fixed inset-0 z-[60] bg-black/88 backdrop-blur-md flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewEntrance(null);
          }}
        >
          <div
            className="relative w-full max-w-sm aspect-[9/16] max-h-[82dvh] rounded-3xl overflow-hidden bg-[#111214] border border-amber-400/60 shadow-2xl flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewEntrance(null)}
              aria-label="إغلاق المعاينة"
              className="absolute top-3 left-3 z-30 w-9 h-9 rounded-full bg-black/70 border border-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            {(() => {
              const resolved = resolveEntranceStageMedia(previewEntrance);
              if (resolved.primaryUrl) {
                return (
                  <SmartMediaView
                    mode="stage"
                    url={resolved.primaryUrl}
                    fallbackUrl={previewEntrance.previewUrl}
                    preferVideo={resolved.preferVideo}
                    alt={previewEntrance.nameAr}
                    vapUser={{
                      avatarUrl: currentUser.avatar,
                      displayName: currentUser.displayName,
                    }}
                    loop
                  />
                );
              }
              return <span className="text-7xl animate-bounce">{previewEntrance.icon}</span>;
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
