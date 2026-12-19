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
  Play,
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
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { GiftItem, StoreItem } from '../types';
import { SmartMediaView } from './SmartMediaView';
import { resolveEntranceStageMedia } from '../utils/mediaFormats';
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
  profile_card: 'خلفية الصفحة الشخصية',
  frame: 'الإطار',
  entrance: 'الدخولية',
  badge: 'ايدي / وسام مميز',
  bubble: 'فقاعة الدردشة',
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

function formatCompactCoins(num: number): string {
  const n = Math.max(0, Number(num) || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString('en-US');
}

const GoldStarCoin: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <span
    className={`${className} inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#fef08a] via-[#f59e0b] to-[#b45309] border border-[#fde68a]/80 shadow-sm text-[9px] leading-none text-[#78350f] font-black shrink-0`}
    aria-hidden="true"
  >
    ★
  </span>
);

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
  const [showUtilityTools, setShowUtilityTools] = useState(false);
  const [previewEntrance, setPreviewEntrance] = useState<StoreItem | null>(null);
  const [tryOnFrame, setTryOnFrame] = useState<StoreItem | null>(null);
  const [selectedBagCount, setSelectedBagCount] = useState<number>(1);
  const [selectedStoreItemId, setSelectedStoreItemId] = useState<string | null>(null);
  const [selectedLuckyGiftId, setSelectedLuckyGiftId] = useState<string | null>(null);
  const [loadoutModalOpen, setLoadoutModalOpen] = useState(false);

  const [showStoreUploader, setShowStoreUploader] = useState(false);
  const [uploadType, setUploadType] = useState<'profile_card' | 'badge'>('profile_card');
  const [uploadName, setUploadName] = useState('');
  const [uploadPrice, setUploadPrice] = useState(50000);
  const [uploadDays] = useState(30);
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
      setLoadoutModalOpen(false);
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
        (item.descriptionAr || '').toLowerCase().includes(q) ||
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

  const activeItemsList = section === 'store' ? filteredStoreItems : filteredBackpackItems;

  // Auto-select first visible item (just like the highlighted top-right card in the screenshot!)
  const activeSelectedItem: StoreItem | null = useMemo(() => {
    if (activeCategory === 'lucky_bag') return null;
    if (selectedStoreItemId) {
      const found = activeItemsList.find((i) => i.id === selectedStoreItemId);
      if (found) return found;
    }
    return activeItemsList[0] || null;
  }, [activeCategory, activeItemsList, selectedStoreItemId]);

  const activeSelectedLucky: { gift: GiftItem; ownedCount?: number } | null = useMemo(() => {
    if (activeCategory !== 'lucky_bag' || filteredLuckyGifts.length === 0) return null;
    if (selectedLuckyGiftId) {
      const match = filteredLuckyGifts.find((entry) => {
        const g = 'gift' in entry ? entry.gift : entry;
        return g.id === selectedLuckyGiftId;
      });
      if (match) {
        return 'gift' in match
          ? { gift: match.gift, ownedCount: match.count }
          : { gift: match };
      }
    }
    const first = filteredLuckyGifts[0];
    return 'gift' in first ? { gift: first.gift, ownedCount: first.count } : { gift: first };
  }, [activeCategory, filteredLuckyGifts, selectedLuckyGiftId]);

  if (!isOpen) return null;

  const getRemainingDays = (itemId: string): number => {
    const rec = ownedStoreItems[itemId];
    if (!rec) return 0;
    const diffMs = new Date(rec.expiresAt).getTime() - Date.now();
    return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  };

  const activeBadgeIds = Array.from(
    new Set(
      [
        ...(Array.isArray(currentUser.activeBadgeIds) ? currentUser.activeBadgeIds : []),
        ...(currentUser.activeBadgeId ? [currentUser.activeBadgeId] : []),
      ].filter(Boolean)
    )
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
    setSelectedStoreItemId(newItem.id);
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

  const triggerCardPreview = (item: StoreItem) => {
    if (item.type === 'entrance' && (item.videoUrl || item.previewUrl)) {
      setPreviewEntrance(item);
      return;
    }
    if (item.type === 'frame') {
      setTryOnFrame((prev) => (prev?.id === item.id ? null : item));
      setLoadoutModalOpen(true);
      return;
    }
    setLoadoutModalOpen(true);
  };

  // Render clean square artwork inside every 2-column card (exact geometry of screenshot cards)
  const renderCardMedia = (item: StoreItem) => {
    if (item.type === 'frame' && item.previewUrl) {
      return (
        <div className="relative w-full h-full flex items-center justify-center bg-[#18100a]">
          <img
            src={currentUser.avatar}
            alt={item.nameAr}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover ring-1 ring-amber-300/30"
          />
          <SmartMediaView
            mode="thumbnail"
            url={item.previewUrl}
            alt={item.nameAr}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[82%] h-[82%] object-contain z-10"
            fallback={null}
          />
        </div>
      );
    }

    if (item.type === 'entrance' && (item.previewUrl || item.videoUrl)) {
      return (
        <SmartMediaView
          mode="thumbnail"
          url={(item.previewUrl || item.videoUrl || '').trim()}
          preferVideo={!item.previewUrl}
          alt={item.nameAr}
          className="w-full h-full object-cover"
          fallback={<span className="text-4xl">{item.icon}</span>}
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
              fallback={<div className="w-full h-full bg-gradient-to-br from-amber-500 to-amber-900" />}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-amber-500 to-amber-900" />
          )}
        </div>
      );
    }

    if (item.previewUrl) {
      return (
        <SmartMediaView
          mode="thumbnail"
          url={item.previewUrl}
          alt={item.nameAr}
          className="w-[82%] h-[82%] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
          fallback={<span className="text-4xl">{item.icon}</span>}
        />
      );
    }

    return <span className="text-4xl">{item.icon}</span>;
  };

  // Right vertical category rail items (100% matching the screenshot's vertical rail!)
  const railCategories: Array<{
    id: UnifiedCategory;
    label: string;
    thumbItem?: StoreItem;
    giftThumb?: GiftItem;
    emoji: string;
    count: number;
  }> = useMemo(() => {
    const pick = (list: StoreItem[]) => list[0];
    if (section === 'store') {
      return [
        {
          id: 'all',
          label: 'الكل',
          thumbItem: pick(publicStoreItems),
          emoji: '✨',
          count: publicStoreItems.length,
        },
        {
          id: 'entrance',
          label: 'الدخولية',
          thumbItem: pick(publicEntrances),
          emoji: '🏎️',
          count: publicEntrances.length,
        },
        {
          id: 'frame',
          label: 'الإطار',
          thumbItem: pick(publicFrames),
          emoji: '💠',
          count: publicFrames.length,
        },
        {
          id: 'badge',
          label: 'ايدي مميز',
          thumbItem: pick(publicBadges),
          emoji: '🎖️',
          count: publicBadges.length,
        },
        {
          id: 'profile_card',
          label: 'خلفية الصفحة الشخصية',
          thumbItem: pick(publicProfileCards),
          emoji: '🪪',
          count: publicProfileCards.length,
        },
        {
          id: 'bubble',
          label: 'الفقاعات',
          thumbItem: pick(publicBubbles),
          emoji: '💬',
          count: publicBubbles.length,
        },
        {
          id: 'lucky_bag',
          label: 'هدايا الحظ',
          giftThumb: luckyStoreGifts[0],
          emoji: '🎁',
          count: luckyStoreGifts.length,
        },
      ];
    }

    return [
      {
        id: 'all',
        label: 'الكل',
        thumbItem: pick(allOwnedWearables) || pick(publicStoreItems),
        emoji: '✨',
        count: totalOwnedWearablesCount,
      },
      {
        id: 'entrance',
        label: 'الدخولية',
        thumbItem: pick(ownedEntrances) || pick(publicEntrances),
        emoji: '🏎️',
        count: ownedEntrances.length,
      },
      {
        id: 'frame',
        label: 'الإطار',
        thumbItem: pick(ownedFrames) || pick(publicFrames),
        emoji: '💠',
        count: ownedFrames.length,
      },
      {
        id: 'badge',
        label: 'ايدي مميز',
        thumbItem: pick(ownedBadges) || pick(publicBadges),
        emoji: '🎖️',
        count: ownedBadges.length,
      },
      {
        id: 'profile_card',
        label: 'خلفية الصفحة الشخصية',
        thumbItem: pick(ownedProfileCards) || pick(publicProfileCards),
        emoji: '🪪',
        count: ownedProfileCards.length,
      },
      {
        id: 'bubble',
        label: 'الفقاعات',
        thumbItem: pick(ownedBubbles) || pick(publicBubbles),
        emoji: '💬',
        count: ownedBubbles.length,
      },
      {
        id: 'lucky_bag',
        label: 'هدايا الحظ',
        giftThumb: ownedBagGiftEntries[0]?.gift || luckyStoreGifts[0],
        emoji: '🎁',
        count: totalBagGiftsCount,
      },
    ];
  }, [
    section,
    publicStoreItems,
    publicEntrances,
    publicFrames,
    publicBadges,
    publicProfileCards,
    publicBubbles,
    luckyStoreGifts,
    allOwnedWearables,
    ownedEntrances,
    ownedFrames,
    ownedBadges,
    ownedProfileCards,
    ownedBubbles,
    ownedBagGiftEntries,
    totalOwnedWearablesCount,
    totalBagGiftsCount,
  ]);

  // Primary & Secondary Bottom Bar Handlers matching [شراء / تقديم] or [ارتداء / إزالة]
  const handleBottomSecondaryAction = () => {
    if (activeCategory === 'lucky_bag') {
      if (!activeSelectedLucky) return;
      handleOpenLuckyGiftInRoom(activeSelectedLucky.gift.id);
      return;
    }
    if (!activeSelectedItem) {
      setLoadoutModalOpen(true);
      return;
    }
    // In Store: preview entrance/frame or open loadout preview; in Backpack: open loadout/unequip or preview
    if (activeSelectedItem.type === 'entrance' && (activeSelectedItem.videoUrl || activeSelectedItem.previewUrl)) {
      setPreviewEntrance(activeSelectedItem);
    } else if (activeSelectedItem.type === 'frame') {
      setTryOnFrame(activeSelectedItem);
      setLoadoutModalOpen(true);
    } else {
      setLoadoutModalOpen(true);
    }
  };

  const handleBottomPrimaryAction = () => {
    if (activeCategory === 'lucky_bag') {
      if (!activeSelectedLucky) return;
      if (section === 'backpack' && typeof activeSelectedLucky.ownedCount === 'number') {
        handleUseBagGiftInRoom(activeSelectedLucky.gift.id, activeSelectedLucky.ownedCount);
      } else {
        handleOpenLuckyGiftInRoom(activeSelectedLucky.gift.id);
      }
      return;
    }

    if (!activeSelectedItem) {
      if (section === 'backpack') setSection('store');
      return;
    }

    if (section === 'store') {
      handleBuyStoreItem(activeSelectedItem);
    } else {
      if (isItemEquipped(activeSelectedItem)) {
        handleUnequipItem(activeSelectedItem.type, activeSelectedItem.nameAr, activeSelectedItem.id);
      } else {
        handleEquipOwnedItem(activeSelectedItem);
      }
    }
  };

  const selectedIsOwned = activeSelectedItem ? isStoreItemOwned(activeSelectedItem.id) : false;
  const selectedIsEquipped = activeSelectedItem ? isItemEquipped(activeSelectedItem) : false;

  const primaryBottomLabel =
    activeCategory === 'lucky_bag'
      ? section === 'backpack'
        ? activeRoom
          ? `إرسال ×${Math.min(activeSelectedLucky?.ownedCount || 1, selectedBagCount)}`
          : 'دخول الغرفة'
        : 'إرسال'
      : section === 'store'
      ? selectedIsOwned
        ? 'تمديد'
        : 'شراء'
      : selectedIsEquipped
      ? 'إزالة'
      : 'ارتداء';

  const secondaryBottomLabel =
    activeCategory === 'lucky_bag'
      ? 'معاينة'
      : activeSelectedItem?.type === 'entrance'
      ? 'معاينة'
      : activeSelectedItem?.type === 'frame'
      ? 'تجربة'
      : section === 'store'
      ? 'تقديم'
      : 'مظهري';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black/88 backdrop-blur-sm animate-in fade-in duration-200 font-tajawal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] h-[100dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-gradient-to-b from-[#2b1b0d] via-[#181009] to-[#120b05] md:border md:border-amber-400/25 md:rounded-[28px] shadow-[0_24px_80px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warm Top-Right Golden Ambient Glow (matching Screenshot) */}
        <div
          className="pointer-events-none absolute -top-8 -right-8 w-52 h-44 rounded-full opacity-75 blur-2xl"
          style={{
            background: 'radial-gradient(circle, rgba(212, 160, 56, 0.28), transparent 72%)',
          }}
        />

        {/* ============================================================== */}
        {/* TOP BAR (100% IDENTICAL TO SCREENSHOT: Golden '>' Right | Title Center | Golden 'أنا/المتجر' Capsule Left) */}
        {/* ============================================================== */}
        <div className="relative z-10 px-3.5 pt-[max(0.85rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 shrink-0">
          {/* Right: Circular Golden Back/Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-[#3a2204] flex items-center justify-center shadow-[0_2px_10px_rgba(234,179,8,0.4)] active:scale-95 transition-transform shrink-0"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.6]" />
          </button>

          {/* Center: Title */}
          <h2 className="text-[17px] font-black text-white tracking-wide drop-shadow">
            {section === 'store' ? 'المتجر' : 'حقيبتي'}
          </h2>

          {/* Left: Golden Pill Switcher ('أنا' / 'المتجر') matching top-left screenshot capsule */}
          <button
            type="button"
            onClick={() => {
              setSection((prev) => (prev === 'store' ? 'backpack' : 'store'));
              setTryOnFrame(null);
            }}
            className="min-h-[30px] px-3.5 rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#d97706] text-[#2a1707] font-black text-xs flex items-center gap-1.5 shadow-[0_2px_10px_rgba(234,179,8,0.35)] active:scale-95 transition-transform shrink-0"
          >
            {section === 'store' ? (
              <>
                <span className="text-sm leading-none">🎒</span>
                <span>أنا</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>المتجر</span>
              </>
            )}
          </button>
        </div>

        {/* Action Feedback Toast Banner (only visible briefly after purchase/equip/upload) */}
        {feedback && (
          <div className="relative z-10 mx-3 mb-2">
            <div
              className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold ${
                feedback.tone === 'success'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-200'
                  : feedback.tone === 'warning'
                  ? 'bg-amber-950/90 border-amber-400/50 text-amber-200'
                  : 'bg-sky-950/90 border-sky-400/50 text-sky-200'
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
                  className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[10px] inline-flex items-center gap-1 shrink-0"
                >
                  <span>الانتقال للحقيبة</span>
                  <ArrowLeft className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* MAIN SPLIT BODY: RIGHT VERTICAL CATEGORY RAIL + LEFT 2-COL GRID (100% MATCH) */}
        {/* ============================================================== */}
        <div className="relative z-10 flex-1 flex flex-row overflow-hidden">
          {/* RIGHT VERTICAL CATEGORY SIDEBAR (matching screenshot's circular icons + labels on right) */}
          <aside className="w-[82px] sm:w-[88px] shrink-0 overflow-y-auto no-scrollbar bg-[#21150b]/85 border-l border-white/[0.06] py-1 flex flex-col items-center gap-1">
            {railCategories.map((cat) => {
              const isActive = activeCategory === cat.id;
              const thumbUrl = cat.thumbItem?.previewUrl || cat.giftThumb?.imageUrl || '';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full py-2.5 px-1.5 flex flex-col items-center gap-1.5 transition-all relative ${
                    isActive
                      ? 'bg-gradient-to-b from-[#7b5823]/95 via-[#5d4016]/90 to-[#39270e]/90 border-r-[3px] border-amber-300'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center border shadow-inner ${
                      isActive
                        ? 'border-amber-300 bg-[#3a250d]'
                        : 'border-amber-300/25 bg-black/45'
                    }`}
                  >
                    {thumbUrl ? (
                      <SmartMediaView
                        mode="thumbnail"
                        url={thumbUrl}
                        alt={cat.label}
                        className="w-full h-full object-cover"
                        fallback={<span className="text-xl">{cat.emoji}</span>}
                      />
                    ) : (
                      <span className="text-xl">{cat.emoji}</span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] leading-tight text-center font-bold line-clamp-2 ${
                      isActive ? 'text-[#fef3c7]' : 'text-[#cbb89d]'
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}

            {/* Compact Upload & Search Shortcuts tucked neatly at the bottom of rail */}
            <div className="w-full px-1.5 pt-2 mt-auto pb-2 space-y-1.5 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowStoreUploader((v) => !v)}
                className={`w-full py-1.5 rounded-xl text-[9.5px] font-black flex flex-col items-center gap-0.5 border transition-colors ${
                  showStoreUploader
                    ? 'bg-amber-400 text-[#2a1707] border-amber-300'
                    : 'bg-amber-500/15 text-amber-200 border-amber-400/30'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>رفع وسام/ورق</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUtilityTools((v) => !v)}
                className={`w-full py-1.5 rounded-xl text-[9.5px] font-bold flex flex-col items-center gap-0.5 border transition-colors ${
                  showUtilityTools
                    ? 'bg-amber-400 text-[#2a1707] border-amber-300'
                    : 'bg-black/30 text-[#d8c5ad] border-white/10'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>بحث/ترتيب</span>
              </button>
            </div>
          </aside>

          {/* LEFT / MAIN 2-COLUMN CARDS WORKSPACE */}
          <div className="flex-1 overflow-y-auto px-2.5 sm:px-3 py-2 space-y-2.5">
            {/* Optional Search & Sort Utility Bar */}
            {showUtilityTools && (
              <div className="grid grid-cols-12 gap-1.5">
                <div className="relative col-span-7">
                  <Search className="w-3 h-3 text-amber-300/70 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث..."
                    className="w-full min-h-[34px] rounded-xl bg-[#2c1d11] border border-amber-400/25 pr-7 pl-2 text-[11px] text-white placeholder:text-[#bfa88f]/60 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="relative col-span-5">
                  <ArrowUpDown className="w-3 h-3 text-amber-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    aria-label="ترتيب العناصر"
                    className="w-full min-h-[34px] rounded-xl bg-[#2c1d11] border border-amber-400/25 pr-6 pl-1.5 text-[11px] text-amber-100 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="default">الأحدث</option>
                    <option value="price_asc">الأقل سعراً</option>
                    <option value="price_desc">الأعلى سعراً</option>
                  </select>
                </div>
              </div>
            )}

            {/* Quick Upload Panel (Profile Cards & Badges) */}
            {showStoreUploader && (
              <form
                onSubmit={(e) => handlePublishFromStore(e, false)}
                className="p-3 rounded-2xl bg-[#2c1d11] border border-amber-400/35 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-amber-300 text-[11px]">
                    رفع ورق بروفايل أو وسام للمتجر
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowStoreUploader(false)}
                    className="text-[#d9c4ab] hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUploadType('profile_card')}
                    className={`min-h-[34px] rounded-xl font-bold text-[11px] border ${
                      uploadType === 'profile_card'
                        ? 'bg-amber-400 text-[#2a1707] border-amber-300'
                        : 'bg-[#1a1008] text-[#ead6be] border-white/10'
                    }`}
                  >
                    🪪 ورق البروفايل
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadType('badge')}
                    className={`min-h-[34px] rounded-xl font-bold text-[11px] border ${
                      uploadType === 'badge'
                        ? 'bg-amber-400 text-[#2a1707] border-amber-300'
                        : 'bg-[#1a1008] text-[#ead6be] border-white/10'
                    }`}
                  >
                    🎖️ وسام شرف
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    required
                    value={uploadName}
                    onChange={(e) => setUploadName(e.target.value)}
                    placeholder={uploadType === 'profile_card' ? 'اسم الورق' : 'اسم الوسام'}
                    className="col-span-2 min-h-[34px] rounded-xl bg-[#180f08] border border-white/12 px-2.5 text-[11px] text-white focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={uploadPrice}
                    onChange={(e) => setUploadPrice(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="السعر"
                    className="min-h-[34px] rounded-xl bg-[#180f08] border border-white/12 px-2 text-[11px] text-amber-300 font-mono font-bold tabular-nums focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <label className="min-h-[36px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {isUploadingFile
                      ? 'جاري تجهيز الصور...'
                      : uploadType === 'profile_card'
                      ? 'اختر صورة من الجهاز'
                      : 'اختر صورة أو عدة أوسمة'}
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
                  className="w-full min-h-[34px] rounded-xl bg-[#180f08] border border-white/12 px-2.5 text-sky-300 font-mono text-left text-[10px] focus:border-sky-400 focus:outline-none"
                />

                {uploadPreviewUrl.trim() && (
                  <div className="flex items-center justify-center p-1.5 rounded-xl bg-[#160d06] border border-amber-400/25">
                    <img
                      src={uploadPreviewUrl.trim()}
                      alt="معاينة"
                      referrerPolicy="no-referrer"
                      className={
                        uploadType === 'profile_card'
                          ? 'max-h-24 w-full object-cover rounded-lg'
                          : 'h-12 w-12 object-contain rounded-lg'
                      }
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="submit"
                    className="min-h-[34px] rounded-xl bg-gradient-to-r from-[#f7d36a] to-[#d97706] text-[#2a1707] font-black text-[11px]"
                  >
                    رفع للمتجر
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handlePublishFromStore(e, true)}
                    className="min-h-[34px] rounded-xl bg-[#2DD4BF]/20 border border-[#2DD4BF]/40 text-[#2EE6D0] font-black text-[11px]"
                  >
                    رفع + تفعيل
                  </button>
                </div>
              </form>
            )}

            {/* VIP Default Entrance Unequip Helper when viewing Entrances in Backpack */}
            {section === 'backpack' &&
              (activeCategory === 'all' || activeCategory === 'entrance') &&
              currentUser.vipLevel >= 1 &&
              currentUser.activeEntranceId !== '' &&
              !ownedEntrances.some((e) => e.id === currentUser.activeEntranceId) && (
                <div className="p-2.5 rounded-xl bg-[#2d1d10] border border-[#2DD4BF]/35 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                  <span className="text-[#a5f3fc] font-semibold">
                    تعمل حالياً دخولية VIP {currentUser.vipLevel} الافتراضية.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUnequipItem('entrance', 'الدخولية الافتراضية')}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold"
                  >
                    إزالة الدخولية
                  </button>
                </div>
              )}

            {/* LUCKY BAG 2-COLUMN GRID */}
            {activeCategory === 'lucky_bag' ? (
              <div className="space-y-2.5">
                {section === 'backpack' && (
                  <div className="flex items-center justify-between gap-2 bg-[#2b1b0e] p-2 rounded-xl border border-white/[0.06]">
                    <span className="text-[10.5px] text-[#e5d2ba] font-bold">الكمية:</span>
                    <div className="flex items-center gap-1">
                      {[1, 5, 10, 25].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setSelectedBagCount(qty)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold ${
                            selectedBagCount === qty
                              ? 'bg-amber-400 text-[#2a1707]'
                              : 'bg-[#1a1008] text-[#ead6be] border border-white/10'
                          }`}
                        >
                          ×{qty}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {filteredLuckyGifts.length === 0 ? (
                  <div className="py-10 px-4 rounded-2xl bg-[#2b1b0e] border border-white/[0.06] text-center space-y-3">
                    <Sparkles className="w-8 h-8 text-amber-300 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-[#f5e7d6]">
                        {section === 'backpack'
                          ? 'لا توجد هدايا حظ في حقيبتك حالياً'
                          : 'لا توجد هدايا حظ مطابقة'}
                      </h4>
                      <p className="text-[11px] text-[#d5bfa5]/80">
                        {section === 'backpack'
                          ? 'يمكنك الحصول على هدايا الحظ من صاروخ الغرفة أو تصفح المتجر.'
                          : 'جرّب تغيير كلمة البحث أو تصفح بقية الأقسام.'}
                      </p>
                    </div>
                    {section === 'backpack' && (
                      <button
                        type="button"
                        onClick={() => jumpToStoreCategory('lucky_bag')}
                        className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#f7d36a] to-[#d97706] text-[#2a1707] font-black text-xs inline-flex items-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>تصفح المتجر</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredLuckyGifts.map((entry) => {
                      const gift = 'gift' in entry ? entry.gift : entry;
                      const ownedCount = 'count' in entry ? entry.count : undefined;
                      const isSelected = activeSelectedLucky?.gift.id === gift.id;

                      return (
                        <div
                          key={gift.id}
                          onClick={() => setSelectedLuckyGiftId(gift.id)}
                          className={`rounded-[14px] p-2.5 flex flex-col justify-between cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-gradient-to-b from-[#7a5b3c] to-[#5a4128] border-[1.5px] border-[#fef3c7] shadow-[0_0_18px_rgba(253,224,71,0.22)]'
                              : 'bg-[#3b2715]/95 border border-white/[0.08] hover:border-amber-300/35'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                            <span className="text-[#f3e6d3] truncate">
                              {typeof ownedCount === 'number' ? `متاح ×${ownedCount}` : gift.nameAr}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedLuckyGiftId(gift.id);
                                handleOpenLuckyGiftInRoom(gift.id);
                              }}
                              className="w-5 h-5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                            </button>
                          </div>

                          <div className="aspect-square w-full rounded-[14px] overflow-hidden bg-black/35 flex items-center justify-center p-2">
                            {gift.imageUrl ? (
                              <SmartMediaView
                                mode="thumbnail"
                                url={gift.imageUrl}
                                alt={gift.nameAr}
                                className="w-[84%] h-[84%] object-contain"
                                fallback={<span className="text-4xl">{gift.icon}</span>}
                              />
                            ) : (
                              <span className="text-4xl">{gift.icon}</span>
                            )}
                          </div>

                          <div className="mt-2 flex items-center justify-center gap-1.5">
                            <span className="text-[14px] font-black tabular-nums text-white">
                              {formatCompactCoins(gift.coinPrice)}
                            </span>
                            <GoldStarCoin />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeItemsList.length === 0 ? (
              <div className="py-10 px-4 rounded-2xl bg-[#2b1b0e] border border-white/[0.06] text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  {section === 'store' ? (
                    <ShoppingBag className="w-6 h-6" />
                  ) : (
                    <Crown className="w-6 h-6" />
                  )}
                </div>
                <div className="space-y-1 max-w-xs mx-auto">
                  <h4 className="text-xs font-black text-[#f5e7d6]">
                    {section === 'store'
                      ? publicStoreItems.length === 0
                        ? 'المتجر جاهز لاستقبال مقتنياتك'
                        : 'لا توجد نتائج مطابقة'
                      : allOwnedWearables.length === 0
                      ? 'حقيبتك فارغة حالياً'
                      : 'لا توجد عناصر في هذا القسم'}
                  </h4>
                  <p className="text-[11px] text-[#d5bfa5]/80 leading-relaxed">
                    {section === 'store'
                      ? 'ارفع الإطارات أو الدخوليات أو الأوسمة لتظهر هنا فوراً.'
                      : 'اشترِ مقتنياتك الفاخرة من المتجر لتنتقل فوراً إلى حقيبتك.'}
                  </p>
                </div>
                {section === 'backpack' ? (
                  <button
                    type="button"
                    onClick={() => jumpToStoreCategory(activeCategory)}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#f7d36a] to-[#d97706] text-[#2a1707] font-black text-xs inline-flex items-center gap-1.5 shadow"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>تصفح المتجر للشراء</span>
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
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black text-xs inline-flex items-center gap-1.5"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>فتح لوحة المدير</span>
                    </button>
                  )
                )}
              </div>
            ) : (
              /* ============================================================== */
              /* 2-COLUMN BRONZE STORE / BACKPACK CARDS (100% MATCH TO SCREENSHOT) */
              /* ============================================================== */
              <div className="grid grid-cols-2 gap-2.5 pb-2">
                {activeItemsList.map((item) => {
                  const owned = isStoreItemOwned(item.id);
                  const equipped = isItemEquipped(item);
                  const remainingDays = owned ? getRemainingDays(item.id) : 0;
                  const isSelected = activeSelectedItem?.id === item.id;

                  return (
                    <div
                      key={`${section}_${item.id}`}
                      onClick={() => setSelectedStoreItemId(item.id)}
                      className={`rounded-[14px] p-2.5 flex flex-col justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-gradient-to-b from-[#7a5b3c] to-[#5a4128] border-[1.5px] border-[#fef3c7] shadow-[0_0_18px_rgba(253,224,71,0.22)]'
                          : 'bg-[#3b2715]/95 border border-white/[0.08] hover:border-amber-300/35'
                      }`}
                    >
                      {/* Top Row: Duration on Right ("7 يوما") | Play/Preview Circle on Left ("▶") */}
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1.5 gap-1">
                        <span className="text-[#f3e6d3] truncate">
                          {section === 'backpack'
                            ? equipped
                              ? `مرتدى · ${remainingDays}ي`
                              : `${remainingDays} يوما`
                            : owned
                            ? `بالحقيبة · ${remainingDays}ي`
                            : `${item.durationDays} يوما`}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStoreItemId(item.id);
                            triggerCardPreview(item);
                          }}
                          title="معاينة"
                          className="w-5 h-5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 transition-colors"
                        >
                          {item.type === 'frame' ? (
                            <Eye className="w-2.5 h-2.5" />
                          ) : (
                            <Play className="w-2.5 h-2.5 fill-current" />
                          )}
                        </button>
                      </div>

                      {/* Center Square Artwork Pedestal */}
                      <div className="relative aspect-square w-full rounded-[14px] overflow-hidden bg-black/35 flex items-center justify-center">
                        {renderCardMedia(item)}
                        {item.isVipExclusive && item.vipLevelReq && (
                          <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-400 text-[#2a1707] text-[9px] font-black">
                            VIP {item.vipLevelReq}
                          </span>
                        )}
                      </div>

                      {/* Bottom Coin Price + Star-Coin Icon ("180M 🪙") */}
                      <div className="mt-2 space-y-0.5 text-center">
                        <div className="text-[10.5px] font-bold text-[#e5d2ba]/85 truncate">
                          {item.nameAr}
                        </div>
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-[15px] font-black tabular-nums text-white leading-none">
                            {formatCompactCoins(item.priceCoins)}
                          </span>
                          <GoldStarCoin />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* BOTTOM FIXED BRONZE BAR (100% EXACT MATCH TO SCREENSHOT)       */}
        {/* Right: Coin Balance + '<' Wallet Trigger | Left: [تقديم / شراء] or [مظهري / ارتداء] */}
        {/* ============================================================== */}
        <div className="relative z-10 px-3.5 py-2.5 bg-gradient-to-r from-[#4b3112] via-[#3d280d] to-[#573913] border-t border-amber-400/20 flex items-center justify-between gap-2 shrink-0">
          {/* Right Side (RTL start): Wallet Coins + Chevron */}
          <button
            type="button"
            onClick={() => setActiveModal('wallet')}
            className="flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-black/20 active:scale-95 transition"
            title="شحن العملات الذهبية"
          >
            <GoldStarCoin className="w-4 h-4" />
            <span className="text-sm font-black tabular-nums text-white">
              {formatCompactCoins(currentUser.coins)}
            </span>
            <ChevronLeft className="w-4 h-4 text-amber-200/85" />
          </button>

          {/* Left Side (RTL end): Dual Action Pills matching [تقديم] + [شراء] */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBottomSecondaryAction}
              className="min-h-[38px] px-5 rounded-full bg-[#3a250d]/85 hover:bg-[#4b3112] border border-amber-300/60 text-[#fde68a] font-black text-xs transition-colors active:scale-95"
            >
              {secondaryBottomLabel}
            </button>
            <button
              type="button"
              onClick={handleBottomPrimaryAction}
              className="min-h-[38px] px-6 rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] hover:brightness-105 text-[#3a2204] font-black text-xs shadow-[0_4px_14px_rgba(234,179,8,0.4)] transition-all active:scale-95"
            >
              {primaryBottomLabel}
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ACTIVE LOADOUT & TRY-ON MODAL (Opened by 'تقديم / مظهري / تجربة') */}
      {/* ============================================================== */}
      {loadoutModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLoadoutModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-[350px] rounded-3xl bg-gradient-to-b from-[#3b2715] to-[#1e130b] border border-amber-400/45 p-4 text-white space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-300" />
                <h4 className="text-sm font-black text-amber-200">مظهري وتجربة العناصر</h4>
              </div>
              <button
                type="button"
                onClick={() => setLoadoutModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-amber-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#22150c] border border-amber-400/25 flex items-center gap-3">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <div
                  className={
                    displayedShowcaseFrame?.previewUrl
                      ? 'w-11 h-11 rounded-full overflow-hidden'
                      : `w-13 h-13 rounded-full overflow-hidden p-0.5 border-2 ${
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
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] object-contain z-20"
                    fallback={null}
                  />
                )}
              </div>
              <div className="min-w-0 text-right space-y-1">
                <div className="text-sm font-black text-white flex items-center gap-1.5">
                  <span className="truncate">{currentUser.displayName}</span>
                  <span className="text-xs font-mono text-amber-300">VIP {currentUser.vipLevel}</span>
                </div>
                <div className="text-[11px] text-[#e5d2ba]/85">
                  مقتنياتك: <strong className="text-amber-300 font-mono">{totalOwnedWearablesCount}</strong> · حظ الهدايا{' '}
                  <strong className="text-[#2EE6D0] font-mono">{luckyConfig.winRatePercent}%</strong>
                </div>
                {tryOnFrame && (
                  <button
                    type="button"
                    onClick={() => setTryOnFrame(null)}
                    className="text-[11px] font-bold text-amber-300 underline underline-offset-4"
                  >
                    إنهاء تجربة ({tryOnFrame.nameAr})
                  </button>
                )}
              </div>
            </div>

            {activeSelectedItem && (
              <div className="p-2.5 rounded-xl bg-black/25 border border-amber-300/20 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="text-[10px] text-amber-200/75">العنصر المحدد:</div>
                  <div className="font-bold text-white truncate">{activeSelectedItem.nameAr}</div>
                </div>
                {section === 'store' ? (
                  <button
                    type="button"
                    onClick={() => handleBuyStoreItem(activeSelectedItem)}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#fef08a] to-[#ca8a04] text-[#2a1707] font-black text-[11px] shrink-0"
                  >
                    {isStoreItemOwned(activeSelectedItem.id) ? 'تمديد' : 'شراء الآن'}
                  </button>
                ) : isItemEquipped(activeSelectedItem) ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleUnequipItem(activeSelectedItem.type, activeSelectedItem.nameAr, activeSelectedItem.id)
                    }
                    className="px-3 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/45 text-rose-200 font-black text-[11px] shrink-0"
                  >
                    إزالة
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEquipOwnedItem(activeSelectedItem)}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#fef08a] to-[#ca8a04] text-[#2a1707] font-black text-[11px] shrink-0"
                  >
                    ارتداء
                  </button>
                )}
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              {[
                { type: 'profile_card' as const, label: 'خلفية البروفايل', item: equippedProfileCard, activeId: currentUser.activeProfileCardId },
                { type: 'frame' as const, label: 'الإطار', item: equippedFrame, activeId: currentUser.activeFrameId },
                { type: 'entrance' as const, label: 'الدخولية', item: equippedEntrance, activeId: currentUser.activeEntranceId },
                { type: 'badge' as const, label: 'الوسام', item: equippedBadge, activeId: currentUser.activeBadgeId },
                { type: 'bubble' as const, label: 'الفقاعة', item: equippedBubble, activeId: currentUser.activeBubbleId },
              ].map((slot) => (
                <div
                  key={slot.type}
                  className="rounded-xl bg-white/[0.06] border border-white/[0.08] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="text-right min-w-0">
                    <div className="text-[10px] text-amber-200/75">{slot.label}</div>
                    <div className="font-bold text-white truncate">
                      {slot.item?.nameAr || 'غير محدد'}
                    </div>
                  </div>
                  {slot.activeId ? (
                    <button
                      type="button"
                      onClick={() => handleUnequipItem(slot.type, slot.item?.nameAr || slot.label)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold text-[11px] shrink-0"
                    >
                      إزالة
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setLoadoutModalOpen(false);
                        setActiveCategory(slot.type);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/35 text-amber-200 font-bold text-[11px] shrink-0"
                    >
                      اختيار
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Store/Backpack Entrance Effect Preview Overlay */}
      {previewEntrance && (
        <div
          className="fixed inset-0 z-[80] bg-black/88 backdrop-blur-md flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewEntrance(null);
          }}
        >
          <div
            className="relative w-full max-w-sm aspect-[9/16] max-h-[82dvh] rounded-3xl overflow-hidden bg-[#1e130b] border border-amber-400/60 shadow-2xl flex flex-col items-center justify-center"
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
