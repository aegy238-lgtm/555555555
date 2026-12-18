import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CpBond, GiftItem, User } from '../types';
import {
  ChevronRight,
  Crown,
  Gift,
  Heart,
  Play,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { SmartMediaView } from './SmartMediaView';
import { resolveGiftStageMedia } from '../utils/mediaFormats';
import { CP_EXCLUSIVE_GIFT, CP_EXCLUSIVE_GIFT_ID } from '../data/appDefaults';
import { getCpTierVisual } from '../utils/cpTiers';

interface CpCenterModalProps {
  onClose: () => void;
}

function formatCpPoints(points: number): string {
  if (!Number.isFinite(points) || points <= 0) return '0';
  if (points >= 1_000_000) {
    return `${(points / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (points >= 1_000) {
    return `${(points / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return points.toLocaleString();
}

/** Exact Gold-Filigree Masquerade Mask Emblem shown on unclaimed slots (matches TOP5 in reference) */
const UnclaimedMaskEmblem: React.FC = () => (
  <div className="w-full h-full rounded-full bg-gradient-to-b from-[#1e1b26] via-[#0c0a12] to-[#1a1523] flex items-center justify-center relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,rgba(255,215,130,0.22),transparent_65%)]" />
    <svg viewBox="0 0 64 40" className="w-[74%] h-[74%] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
      <defs>
        <linearGradient id="cpGoldMask" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="45%" stopColor="#f5c451" />
          <stop offset="100%" stopColor="#b97714" />
        </linearGradient>
      </defs>
      <path
        d="M5 17C8 9 18 7 26 11C29 12.5 31 15 32 16C33 15 35 12.5 38 11C46 7 56 9 59 17C61 23 55 31 45 30C38 29.5 35 25 32 23C29 25 26 29.5 19 30C9 31 3 23 5 17ZM14 19C14 21.8 18.2 23.5 22.5 22.5C25 21.8 26.5 19.5 25.5 17.5C24.2 15.2 18.2 14.8 15 16.8C14.2 17.3 14 18.1 14 19ZM50 19C50 18.1 49.8 17.3 49 16.8C45.8 14.8 39.8 15.2 38.5 17.5C37.5 19.5 39 21.8 41.5 22.5C45.8 23.5 50 21.8 50 19Z"
        fill="url(#cpGoldMask)"
        stroke="#fff6cc"
        strokeWidth="1"
      />
    </svg>
  </div>
);

/** Single circular ornate golden filigree avatar portrait */
const GoldenFiligreePortrait: React.FC<{
  avatarUrl?: string;
  name?: string;
  sizeClass?: string;
}> = ({ avatarUrl, name, sizeClass = 'w-[46px] h-[46px]' }) => (
  <div
    className={`relative ${sizeClass} rounded-full p-[3px] shrink-0 shadow-[0_4px_12px_rgba(120,53,15,0.45)]`}
    style={{
      background:
        'conic-gradient(from 15deg, #fff6c9, #e5a93c, #9b6011, #fbe18f, #d38d22, #fff4bd, #e5a93c)',
    }}
  >
    {/* Subtle outer golden bead studs */}
    <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#fff7cc] shadow-[0_0_4px_#fde047]" />
    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#fff7cc] shadow-[0_0_4px_#fde047]" />
    <div className="w-full h-full rounded-full overflow-hidden bg-[#17121f] ring-1 ring-[#fff1b8]/70 flex items-center justify-center">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name || ''}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <UnclaimedMaskEmblem />
      )}
    </div>
  </div>
);

/** Exact Wheel Gondola Pod (TOP1..TOP5) matching screenshot anatomy */
interface GondolaPodProps {
  rank: 1 | 2 | 3 | 4 | 5;
  bond?: CpBond;
  positionStyle: React.CSSProperties;
  resolveAvatar: (uid: string, fallback: string) => string;
  resolveName: (uid: string, fallback: string) => string;
  onSelect: () => void;
}

const RANK_LABEL_GRADIENTS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'from-[#fff6c2] via-[#fbbf24] to-[#b45309] drop-shadow-[0_2px_3px_rgba(120,53,15,0.85)]',
  2: 'from-[#e0f2fe] via-[#93c5fd] to-[#4f46e5] drop-shadow-[0_2px_3px_rgba(30,27,75,0.85)]',
  3: 'from-[#ffe4e6] via-[#fb7185] to-[#be123c] drop-shadow-[0_2px_3px_rgba(136,19,55,0.85)]',
  4: 'from-[#e0e7ff] via-[#818cf8] to-[#3730a3] drop-shadow-[0_2px_3px_rgba(30,27,75,0.85)]',
  5: 'from-[#f3e8ff] via-[#c084fc] to-[#7e22ce] drop-shadow-[0_2px_3px_rgba(59,7,100,0.85)]',
};

const WheelGondolaPod: React.FC<GondolaPodProps> = ({
  rank,
  bond,
  positionStyle,
  resolveAvatar,
  resolveName,
  onSelect,
}) => {
  const user1Avatar = bond ? resolveAvatar(bond.user1Id, bond.user1Avatar) : '';
  const user2Avatar = bond ? resolveAvatar(bond.user2Id, bond.user2Avatar) : '';
  const user1Name = bond ? resolveName(bond.user1Id, bond.user1Name) : '';
  const user2Name = bond ? resolveName(bond.user2Id, bond.user2Name) : '';
  const podTier = getCpTierVisual(bond?.level || 1);

  return (
    <button
      type="button"
      onClick={onSelect}
      style={positionStyle}
      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group focus:outline-none active:scale-95 transition-transform"
    >
      {/* Top 3D Metallic Rank Heading */}
      <div className="relative z-20 -mb-2.5 px-2 flex items-center gap-1">
        <span
          className={`text-[15px] font-black tracking-wide bg-gradient-to-b ${RANK_LABEL_GRADIENTS[rank]} bg-clip-text text-transparent`}
          style={{
            WebkitTextStroke: '0.6px rgba(65, 25, 45, 0.55)',
          }}
        >
          TOP{rank}
        </span>
        {bond && (
          <span className="px-1 py-0.2 rounded-full bg-[#3b0764]/85 text-[#fde68a] text-[8px] font-black border border-amber-300/60">
            Lv.{bond.level}
          </span>
        )}
      </div>

      {/* Twin Gold-Filigree Circular Portraits */}
      <div className="relative z-10 flex items-center justify-center -space-x-1.5">
        <GoldenFiligreePortrait avatarUrl={user2Avatar} name={user2Name} sizeClass="w-[46px] h-[46px]" />
        <GoldenFiligreePortrait avatarUrl={user1Avatar} name={user1Name} sizeClass="w-[46px] h-[46px]" />
      </div>

      {/* Rose-Pink Crystal & Gold Score Plaque */}
      <div
        className="relative z-20 -mt-2 min-w-[96px] px-2.5 py-0.5 rounded-full border-[1.5px] bg-gradient-to-r from-[#ffe6f3] via-[#f7b9e3] to-[#f9d8f0] shadow-[0_4px_10px_rgba(115,35,90,0.35)] flex items-center justify-center gap-1"
        style={{ borderColor: bond ? podTier.borderHex : '#eec068' }}
      >
        <span className="text-[10px] leading-none">{bond ? podTier.wingIcon : '🌸'}</span>
        <span className="text-[12px] leading-none drop-shadow">{bond ? podTier.heartIcon : '💗'}</span>
        <span className="text-[11px] font-black tabular-nums text-[#5b1846] tracking-tight">
          {bond ? formatCpPoints(bond.points) : '0'}
        </span>
        <span className="text-[10px] leading-none">🌸</span>
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[9px] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
          💎
        </span>
      </div>
    </button>
  );
};

export const CpCenterModal: React.FC<CpCenterModalProps> = ({ onClose }) => {
  const {
    currentUser,
    users,
    gifts,
    activeRoom,
    cpConfig,
    cpBonds,
    isAdminAccount,
    setDesignatedCpGift,
    upsertCpBond,
    dissolveCpBond,
    sendGift,
    setActiveModal,
  } = useApp();

  // Official Designated CP Gift synced across Admin Dashboard, CP Center, and Rooms
  const designatedCpGift: GiftItem = useMemo(() => {
    return (
      gifts.find((g) => g.id === cpConfig.designatedGiftId) ||
      gifts.find((g) => g.id === CP_EXCLUSIVE_GIFT_ID) ||
      gifts.find((g) => g.category === 'cp') ||
      gifts[0] ||
      CP_EXCLUSIVE_GIFT
    );
  }, [gifts, cpConfig.designatedGiftId]);

  const [selectedGiftId, setSelectedGiftId] = useState<string>(designatedCpGift.id);
  useEffect(() => {
    setSelectedGiftId(designatedCpGift.id);
  }, [designatedCpGift.id]);

  const activeGift = useMemo(
    () => gifts.find((g) => g.id === selectedGiftId) || designatedCpGift,
    [gifts, selectedGiftId, designatedCpGift]
  );

  // My current active CP bond (if any)
  const myCpBond = useMemo(
    () =>
      cpBonds.find(
        (b) => b.user1Id === currentUser.id || b.user2Id === currentUser.id
      ) || null,
    [cpBonds, currentUser.id]
  );

  const [inspectBond, setInspectBond] = useState<{ rank: number; bond: CpBond | null } | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [partnerQuery, setPartnerQuery] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Live Preview Stage (shows both SVGA/media AND dual-avatar CP overlay)
  const [previewOpen, setPreviewOpen] = useState(false);
  const stageMedia = useMemo(() => resolveGiftStageMedia(activeGift), [activeGift]);

  const resolveAvatar = (userId: string, fallback: string) => {
    if (userId === currentUser.id) return currentUser.avatar || fallback;
    const found = users.find((u) => u.id === userId);
    return found?.avatar || fallback || '';
  };

  const resolveName = (userId: string, fallback: string) => {
    if (userId === currentUser.id) return currentUser.displayName || fallback;
    const found = users.find((u) => u.id === userId);
    return found?.displayName || fallback;
  };

  const myPartnerInfo = useMemo(() => {
    if (!myCpBond) return null;
    const isU1 = myCpBond.user1Id === currentUser.id;
    const partnerId = isU1 ? myCpBond.user2Id : myCpBond.user1Id;
    return {
      id: partnerId,
      name: resolveName(partnerId, isU1 ? myCpBond.user2Name : myCpBond.user1Name),
      avatar: resolveAvatar(partnerId, isU1 ? myCpBond.user2Avatar : myCpBond.user1Avatar),
    };
  }, [myCpBond, currentUser.id, users]);

  const candidatePartners = useMemo(() => {
    const q = partnerQuery.trim().toLowerCase();
    return users
      .filter((u) => u.id !== currentUser.id)
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          String(u.userCode || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [users, currentUser.id, partnerQuery]);

  const top5Slots = useMemo(() => {
    // Sorted descending by points from server/context
    const sorted = [...cpBonds].sort((a, b) => b.points - a.points);
    return [0, 1, 2, 3, 4].map((idx) => sorted[idx] || null);
  }, [cpBonds]);

  const sortedGiftsForPicker = useMemo(() => {
    return [...gifts].sort((a, b) => {
      const aDes = a.id === cpConfig.designatedGiftId ? -1 : a.category === 'cp' ? 0 : 1;
      const bDes = b.id === cpConfig.designatedGiftId ? -1 : b.category === 'cp' ? 0 : 1;
      return aDes - bDes;
    });
  }, [gifts, cpConfig.designatedGiftId]);

  const handleBindPartner = (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser: User | undefined =
      users.find((u) => u.id === selectedPartnerId) ||
      (partnerQuery.trim()
        ? users.find(
            (u) =>
              u.id !== currentUser.id &&
              (u.displayName.trim().toLowerCase() === partnerQuery.trim().toLowerCase() ||
                u.userCode === partnerQuery.trim())
          )
        : undefined);

    const partnerNameFinal = targetUser?.displayName || partnerQuery.trim();
    if (!partnerNameFinal) {
      setNotice({ ok: false, text: 'يرجى اختيار شريك أو كتابة اسمه أو معرفه أولاً.' });
      return;
    }

    const bond = upsertCpBond({
      partnerId: targetUser?.id,
      partnerName: partnerNameFinal,
      partnerAvatar: targetUser?.avatar || '',
      gift: activeGift,
      addPoints: 100,
      roomTitle: activeRoom?.title,
    });
    if (bond) {
      if (isAdminAccount && activeGift.id !== cpConfig.designatedGiftId) {
        setDesignatedCpGift(activeGift.id);
      }
      setNotice({
        ok: true,
        text: `تم توثيق علاقة العهد الأبدي مع ${partnerNameFinal} وربطها بهدية "${activeGift.nameAr || activeGift.name}" بنجاح!`,
      });
      setManageOpen(false);
      setPartnerQuery('');
      setSelectedPartnerId('');
    }
  };

  const handleSendCpGift = (explicitPartnerId?: string) => {
    if (!activeGift) return;
    if (!activeRoom) {
      setPreviewOpen(true);
      setNotice({
        ok: true,
        text: 'استعراض تأثير هدية السي بي مع صوركما! ادخل أي غرفة لإرسالها فعلياً على المايك.',
      });
      return;
    }

    if (currentUser.coins < activeGift.coinPrice) {
      setActiveModal('wallet');
      return;
    }

    // Prefer target partner seat if seated in the active room, else speaker seat 0
    const partnerId = explicitPartnerId || myPartnerInfo?.id;
    const partnerSeatIdx = partnerId
      ? activeRoom.seats.findIndex((s) => s.userId === partnerId)
      : -1;
    const fallbackOccupiedIdx = activeRoom.seats.findIndex(
      (s) => s.userId && s.userId !== currentUser.id
    );
    const chosenSeatIdx =
      partnerSeatIdx >= 0
        ? partnerSeatIdx
        : fallbackOccupiedIdx >= 0
        ? fallbackOccupiedIdx
        : activeRoom.seats.findIndex((s) => Boolean(s.userId));

    if (chosenSeatIdx < 0) {
      setPreviewOpen(true);
      setNotice({
        ok: false,
        text: 'لا يوجد متحدث على المايك حالياً في الغرفة — يمكنك الصعود على المايك أو معاينة التأثير هنا.',
      });
      return;
    }

    const ok = sendGift(activeGift.id, 1, 'seat', chosenSeatIdx, [chosenSeatIdx]);
    if (ok) {
      onClose();
    }
  };

  // Preview Partner Display
  const previewPartnerName =
    myPartnerInfo?.name || candidatePartners[0]?.displayName || 'الشريك الملكي';
  const previewPartnerAvatar =
    myPartnerInfo?.avatar || candidatePartners[0]?.avatar || '';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-0 font-tajawal">
      <div
        dir="rtl"
        className="relative w-full max-w-[430px] h-[100dvh] md:h-[min(890px,calc(100dvh-1.25rem))] md:rounded-[28px] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col justify-between select-none"
        style={{
          background:
            'linear-gradient(180deg, #b8ddff 0%, #d8e9ff 24%, #fae0f4 54%, #f4c6eb 78%, #dab9f8 100%)',
        }}
      >
        {/* Warm sunlit aura behind Ferris wheel */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 47%, rgba(255,252,238,0.88) 0%, rgba(255,222,246,0.45) 42%, transparent 72%)',
          }}
        />

        {/* Subtle Twinkling Palace Stardust */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-85">
          {[
            { t: '14%', l: '14%', s: 10 },
            { t: '18%', l: '86%', s: 12 },
            { t: '36%', l: '9%', s: 9 },
            { t: '40%', l: '91%', s: 11 },
            { t: '68%', l: '12%', s: 10 },
            { t: '72%', l: '89%', s: 12 },
          ].map((st, idx) => (
            <span
              key={idx}
              style={{ top: st.t, left: st.l, fontSize: `${st.s}px` }}
              className="absolute text-white/95 animate-pulse drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]"
            >
              ✦
            </span>
          ))}
        </div>

        {/* ================================================================= */}
        {/* ORNATE MARBLE & GOLD ARCHITECTURAL ARCH COLUMNS (Left & Right)    */}
        {/* ================================================================= */}
        <svg
          viewBox="0 0 430 860"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
        >
          <defs>
            <linearGradient id="marblePillar" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e8d0c3" />
              <stop offset="45%" stopColor="#fff7f1" />
              <stop offset="100%" stopColor="#d7b6a4" />
            </linearGradient>
            <linearGradient id="goldLeafArch" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff4b8" />
              <stop offset="50%" stopColor="#e6a832" />
              <stop offset="100%" stopColor="#a76912" />
            </linearGradient>
          </defs>
          {/* Top Palatial Vaulted Arch */}
          <path
            d="M0,0 L430,0 L430,130 Q355,65 215,65 Q75,65 0,130 Z"
            fill="url(#marblePillar)"
            opacity="0.92"
          />
          <path
            d="M0,126 Q75,61 215,61 Q355,61 430,126"
            fill="none"
            stroke="url(#goldLeafArch)"
            strokeWidth="5"
          />
          {/* Left Marble Pillar */}
          <rect x="0" y="135" width="32" height="725" fill="url(#marblePillar)" opacity="0.92" />
          <rect x="28" y="135" width="4" height="725" fill="url(#goldLeafArch)" />
          <rect x="0" y="210" width="38" height="14" rx="4" fill="url(#goldLeafArch)" />
          <rect x="0" y="700" width="40" height="16" rx="4" fill="url(#goldLeafArch)" />
          {/* Right Marble Pillar */}
          <rect x="398" y="135" width="32" height="725" fill="url(#marblePillar)" opacity="0.92" />
          <rect x="398" y="135" width="4" height="725" fill="url(#goldLeafArch)" />
          <rect x="392" y="210" width="38" height="14" rx="4" fill="url(#goldLeafArch)" />
          <rect x="390" y="700" width="40" height="16" rx="4" fill="url(#goldLeafArch)" />
        </svg>

        {/* ================================================================= */}
        {/* BOTTOM LAVENDER & PINK CRYSTAL FLORA FOREGROUND                   */}
        {/* ================================================================= */}
        <svg
          viewBox="0 0 430 150"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-[130px] pointer-events-none z-10 opacity-95"
        >
          <defs>
            <linearGradient id="crystalPetalL" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fdf2ff" />
              <stop offset="55%" stopColor="#f0abfc" />
              <stop offset="100%" stopColor="#9333ea" />
            </linearGradient>
            <linearGradient id="crystalPetalB" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="55%" stopColor="#d8b4fe" />
              <stop offset="100%" stopColor="#7e22ce" />
            </linearGradient>
          </defs>
          <ellipse cx="45" cy="145" rx="85" ry="42" fill="url(#crystalPetalB)" opacity="0.88" />
          <ellipse cx="145" cy="152" rx="95" ry="38" fill="url(#crystalPetalL)" opacity="0.9" />
          <ellipse cx="285" cy="152" rx="95" ry="38" fill="url(#crystalPetalB)" opacity="0.9" />
          <ellipse cx="385" cy="145" rx="85" ry="42" fill="url(#crystalPetalL)" opacity="0.88" />
          <path d="M18,150 Q40,88 70,132 Q42,148 18,150 Z" fill="url(#crystalPetalL)" />
          <path d="M360,132 Q392,85 415,150 Q385,148 360,132 Z" fill="url(#crystalPetalB)" />
        </svg>

        {/* ================================================================= */}
        {/* 1. TOP ORNATE HEADER PLAQUE — "العهد الأبدي"                     */}
        {/* ================================================================= */}
        <header className="relative z-30 pt-[max(0.7rem,env(safe-area-inset-top))] px-3 flex flex-col items-center shrink-0">
          {/* Top-Left & Top-Right Clean Utility Controls matching reference chevron */}
          <div className="w-full flex items-center justify-between mb-1 px-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="w-9 h-9 rounded-full bg-white/35 backdrop-blur-md border border-white/60 text-[#5b244e] flex items-center justify-center shadow-md active:scale-95 transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="min-h-[34px] px-3 rounded-full bg-white/45 backdrop-blur-md border border-[#e3b363] text-[#6d2b4e] text-[11px] font-black flex items-center gap-1.5 shadow-md active:scale-95 transition"
            >
              <Settings2 className="w-3.5 h-3.5 text-[#c77d19]" />
              <span>إدارة العهد والهدية</span>
            </button>
          </div>

          {/* Sculpted Crystal Ribbon Banner Plaque */}
          <div className="relative w-[88%] max-w-[360px] flex flex-col items-center -mt-1">
            {/* Top Faceted Crystal Heart Jewel Crest */}
            <div className="relative z-30 -mb-3.5 w-11 h-11 rounded-full bg-gradient-to-b from-[#fff7cc] via-[#eab308] to-[#9a5f10] p-[2.5px] shadow-[0_4px_14px_rgba(147,51,234,0.45)] flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-gradient-to-tr from-[#bae6fd] via-[#f9a8d4] to-[#c084fc] flex items-center justify-center">
                <span className="text-xl leading-none drop-shadow-[0_2px_4px_rgba(255,255,255,0.9)]">
                  💎
                </span>
              </div>
            </div>

            {/* Ornate Golden-Bordered Iridescent Cloud Banner */}
            <div
              className="relative w-full py-2.5 px-6 rounded-[28px] border-[3px] border-[#e7b255] shadow-[0_10px_28px_rgba(128,45,105,0.34)] flex items-center justify-center overflow-visible"
              style={{
                background:
                  'linear-gradient(135deg, #cde8ff 0%, #f7d0f2 34%, #eab9fc 66%, #c8e6ff 100%)',
              }}
            >
              {/* Inner golden filigree highlight */}
              <div className="absolute inset-1 rounded-[22px] border border-white/75 pointer-events-none" />

              {/* Decorative Corner Rose Clusters */}
              <span className="absolute -bottom-2 -right-2 text-lg leading-none drop-shadow">💐</span>
              <span className="absolute -bottom-2 -left-2 text-lg leading-none drop-shadow">🌹</span>

              {/* Bold 3D Golden Arabic Calligraphy Title */}
              <h1
                className="relative z-10 text-[28px] sm:text-[31px] font-black tracking-wide leading-tight text-center"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #fffbe2 0%, #fcd34d 42%, #d97706 85%, #92400e 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 2px 0 rgba(120, 53, 15, 0.85)) drop-shadow(0 5px 10px rgba(100,25,75,0.35))',
                }}
              >
                العهد الأبدي
              </h1>
            </div>
          </div>
        </header>

        {/* Notice Toast (if any) */}
        {notice && (
          <div
            className={`relative z-40 mx-4 mt-1 px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 shadow-lg ${
              notice.ok
                ? 'bg-white/90 border-pink-400 text-[#6d1f4b]'
                : 'bg-rose-50/95 border-rose-400 text-rose-800'
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* 2. CENTRAL ETERNAL COVENANT FERRIS WHEEL + 5 RANKED GONDOLAS      */}
        {/* ================================================================= */}
        <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-2 min-h-0">
          <div className="relative w-[346px] h-[360px] sm:w-[366px] sm:h-[380px] shrink-0">
            {/* Ferris Wheel Gold & Rose-Crystal Frame SVG */}
            <svg viewBox="0 0 360 380" className="absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <linearGradient id="wheelGoldRim" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fff7c7" />
                  <stop offset="35%" stopColor="#f2be54" />
                  <stop offset="70%" stopColor="#c57f17" />
                  <stop offset="100%" stopColor="#fff0a6" />
                </linearGradient>
                <linearGradient id="wheelPinkGlitter" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fbcfe8" />
                  <stop offset="50%" stopColor="#f472b6" />
                  <stop offset="100%" stopColor="#f9a8d4" />
                </linearGradient>
              </defs>

              {/* Twin Golden Support Base Legs (Anchored Bottom Left & Right) */}
              <path
                d="M150,210 L82,368 L104,368 L166,216 Z"
                fill="url(#wheelGoldRim)"
                stroke="#78350f"
                strokeWidth="1"
              />
              <path
                d="M210,210 L278,368 L256,368 L194,216 Z"
                fill="url(#wheelGoldRim)"
                stroke="#78350f"
                strokeWidth="1"
              />
              {/* Bottom crossbar */}
              <rect
                x="76"
                y="362"
                width="208"
                height="10"
                rx="5"
                fill="url(#wheelGoldRim)"
                stroke="#78350f"
                strokeWidth="1"
              />

              {/* Radial Golden Spokes (10 spokes around cx=180, cy=178) */}
              {Array.from({ length: 10 }).map((_, idx) => {
                const angle = (idx * 36 * Math.PI) / 180;
                const x2 = 180 + Math.cos(angle) * 140;
                const y2 = 178 + Math.sin(angle) * 140;
                return (
                  <line
                    key={idx}
                    x1="180"
                    y1="178"
                    x2={x2}
                    y2={y2}
                    stroke="url(#wheelGoldRim)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Inner Decorative Gold Ring */}
              <circle
                cx="180"
                cy="178"
                r="102"
                fill="none"
                stroke="url(#wheelGoldRim)"
                strokeWidth="3.5"
                strokeDasharray="6 4"
                opacity="0.9"
              />

              {/* Outer Pink Crystal & Dual Gold Wheel Rim */}
              <circle
                cx="180"
                cy="178"
                r="142"
                fill="none"
                stroke="url(#wheelGoldRim)"
                strokeWidth="14"
              />
              <circle
                cx="180"
                cy="178"
                r="142"
                fill="none"
                stroke="url(#wheelPinkGlitter)"
                strokeWidth="8"
              />
              <circle
                cx="180"
                cy="178"
                r="136"
                fill="none"
                stroke="#fff7d6"
                strokeWidth="1.5"
                strokeDasharray="3 5"
              />
            </svg>

            {/* Crystal Heart Gems Studded Along Outer Rim */}
            {[
              { top: '14%', left: '28%' },
              { top: '14%', left: '72%' },
              { top: '48%', left: '9%' },
              { top: '48%', left: '91%' },
              { top: '79%', left: '20%' },
              { top: '79%', left: '80%' },
            ].map((gem, idx) => (
              <div
                key={idx}
                style={{ top: gem.top, left: gem.left }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-gradient-to-b from-[#fff3b0] to-[#d97706] p-[1.5px] shadow-md flex items-center justify-center pointer-events-none"
              >
                <div className="w-full h-full rounded-full bg-gradient-to-tr from-[#bae6fd] via-[#f472b6] to-[#a855f7] flex items-center justify-center text-[10px]">
                  💜
                </div>
              </div>
            ))}

            {/* Central Faceted Iridescent Crystal Heart Hub */}
            <div
              style={{ top: '47%', left: '50%' }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 w-[92px] h-[92px] rounded-full p-[4px] shadow-[0_0_28px_rgba(244,114,182,0.7)] flex items-center justify-center pointer-events-none"
            >
              <div
                className="w-full h-full rounded-full p-[4px] flex items-center justify-center"
                style={{
                  background:
                    'conic-gradient(from 0deg, #fff5c0, #e5a93c, #99580e, #fff0a8, #d98f22, #fff5c0)',
                }}
              >
                <div className="w-full h-full rounded-full bg-gradient-to-br from-[#fdf4ff]/95 via-[#f5d0fe]/80 to-[#e0f2fe]/95 border border-white flex items-center justify-center relative overflow-hidden">
                  {/* Faceted SVG Crystal Heart */}
                  <svg viewBox="0 0 64 60" className="w-[78%] h-[78%] drop-shadow-[0_3px_8px_rgba(168,85,247,0.55)]">
                    <defs>
                      <linearGradient id="hubHeartFacet" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#e0f2fe" />
                        <stop offset="35%" stopColor="#f9a8d4" />
                        <stop offset="70%" stopColor="#c084fc" />
                        <stop offset="100%" stopColor="#93c5fd" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M32 54 C32 54 6 38 6 19 C6 10 13 4 21 4 C26.5 4 30.2 7.2 32 10.5 C33.8 7.2 37.5 4 43 4 C51 4 58 10 58 19 C58 38 32 54 32 54 Z"
                      fill="url(#hubHeartFacet)"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                    />
                    {/* Crystal prism facets */}
                    <path d="M32 10.5 L20 22 L32 54 L44 22 Z" fill="#ffffff" opacity="0.24" />
                    <path d="M6 19 L20 22 L32 54 Z" fill="#a855f7" opacity="0.18" />
                    <path d="M58 19 L44 22 L32 54 Z" fill="#38bdf8" opacity="0.18" />
                  </svg>
                </div>
              </div>
            </div>

            {/* 5 RANKED GONDOLAS — EXACT POSITIONS MATCHING REFERENCE SCREENSHOT */}
            {/* TOP3 (Top Center 12 o'clock) */}
            <WheelGondolaPod
              rank={3}
              bond={top5Slots[2] || undefined}
              positionStyle={{ top: '9%', left: '50%' }}
              resolveAvatar={resolveAvatar}
              resolveName={resolveName}
              onSelect={() => setInspectBond({ rank: 3, bond: top5Slots[2] || null })}
            />
            {/* TOP1 (Upper Left ~9-10 o'clock) */}
            <WheelGondolaPod
              rank={1}
              bond={top5Slots[0] || undefined}
              positionStyle={{ top: '31%', left: '19%' }}
              resolveAvatar={resolveAvatar}
              resolveName={resolveName}
              onSelect={() => setInspectBond({ rank: 1, bond: top5Slots[0] || null })}
            />
            {/* TOP5 (Upper Right ~2-3 o'clock) */}
            <WheelGondolaPod
              rank={5}
              bond={top5Slots[4] || undefined}
              positionStyle={{ top: '31%', left: '81%' }}
              resolveAvatar={resolveAvatar}
              resolveName={resolveName}
              onSelect={() => setInspectBond({ rank: 5, bond: top5Slots[4] || null })}
            />
            {/* TOP2 (Lower Left ~7 o'clock) */}
            <WheelGondolaPod
              rank={2}
              bond={top5Slots[1] || undefined}
              positionStyle={{ top: '69%', left: '30%' }}
              resolveAvatar={resolveAvatar}
              resolveName={resolveName}
              onSelect={() => setInspectBond({ rank: 2, bond: top5Slots[1] || null })}
            />
            {/* TOP4 (Lower Right ~4-5 o'clock) */}
            <WheelGondolaPod
              rank={4}
              bond={top5Slots[3] || undefined}
              positionStyle={{ top: '68%', left: '70%' }}
              resolveAvatar={resolveAvatar}
              resolveName={resolveName}
              onSelect={() => setInspectBond({ rank: 4, bond: top5Slots[3] || null })}
            />
          </div>
        </main>

        {/* ================================================================= */}
        {/* 3. BOTTOM FROSTED ROYAL CP ACTION & DESIGNATED GIFT DOCK          */}
        {/* ================================================================= */}
        <footer className="relative z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 shrink-0">
          <div className="rounded-[22px] bg-white/82 backdrop-blur-md border-2 border-[#e3b363] shadow-[0_10px_28px_rgba(120,35,95,0.28)] p-2.5 space-y-2 text-[#4c1d40]">
            {/* Row 1: Current User CP Status OR Invitation */}
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-pink-300/45">
              {myCpBond && myPartnerInfo ? (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    <img
                      src={myPartnerInfo.avatar || currentUser.avatar}
                      alt={myPartnerInfo.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-[#e3b363]"
                    />
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-pink-400"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black truncate flex items-center gap-1">
                      <span>عهدك مع {myPartnerInfo.name}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-700 text-[9px] font-black">
                        Lv.{myCpBond.level}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-pink-700/85 tabular-nums">
                      💗 {myCpBond.points.toLocaleString()} نقطة مودة
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-400 to-amber-300 flex items-center justify-center text-white shadow shrink-0">
                    <Heart className="w-4 h-4 fill-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black truncate">لم تنشئ علاقة السي بي بعد</div>
                    <div className="text-[10px] text-pink-800/80 truncate">
                      ألقِ هدية السي بي لأي شخص على المايك ليظهر اسماكما فوراً!
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="min-h-[34px] px-2.5 rounded-xl bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border border-[#d97706]/50 text-[#78350f] text-[10px] font-black flex items-center gap-1 shrink-0 active:scale-95 transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{myCpBond ? 'إدارة' : 'ربط شريك'}</span>
              </button>
            </div>

            {/* Row 2: Active Designated CP Gift + Throw / Preview CTAs */}
            <div className="flex items-center gap-2">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-pink-100 to-purple-100 border border-[#e3b363] flex items-center justify-center shrink-0 overflow-hidden">
                {activeGift.imageUrl || activeGift.videoUrl ? (
                  <SmartMediaView
                    mode="thumbnail"
                    url={activeGift.imageUrl || activeGift.videoUrl}
                    alt={activeGift.nameAr}
                    className="w-10 h-10 object-contain"
                    fallback={<span className="text-2xl">{activeGift.icon}</span>}
                  />
                ) : (
                  <span className="text-2xl">{activeGift.icon}</span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-black truncate flex items-center gap-1">
                  <span>هدية السي بي:</span>
                  <span className="text-pink-700 truncate">{activeGift.nameAr || activeGift.name}</span>
                </div>
                <div className="text-[10px] font-bold text-[#78350f] tabular-nums">
                  {activeGift.coinPrice.toLocaleString()} كوينز • إنشاء علاقة فورية
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {stageMedia.mediaUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    title="معاينة التأثير وصور السي بي"
                    className="min-h-[38px] px-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 border border-purple-300 text-purple-800 text-[11px] font-black flex items-center gap-1 active:scale-95 transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>معاينة</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSendCpGift()}
                  className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#ec4899] via-[#db2777] to-[#9333ea] text-white text-[11px] font-black shadow-md shadow-pink-500/30 flex items-center gap-1 active:scale-95 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{activeRoom ? 'إرسال' : 'تجربة'}</span>
                </button>
              </div>
            </div>
          </div>
        </footer>

        {/* ================================================================= */}
        {/* 4. FULLSCREEN CP GIFT + DUAL-AVATAR RELATIONSHIP PREVIEW OVERLAY   */}
        {/* ================================================================= */}
        {previewOpen && (
          <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center">
            <div className="relative w-full max-w-[430px] h-[100dvh] md:h-[min(890px,calc(100dvh-1.25rem))] md:rounded-[28px] overflow-hidden bg-[#0c0818]">
              {stageMedia.mediaUrl && (
                <SmartMediaView
                  mode="stage"
                  url={stageMedia.mediaUrl}
                  fallbackUrl={stageMedia.fallbackUrl}
                  preferVideo={stageMedia.preferVideo}
                  durationMs={stageMedia.durationMs}
                  hasExplicitDuration={stageMedia.hasExplicitDuration}
                  muted={false}
                  loop={false}
                  vapUser={{
                    avatarUrl: currentUser.avatar,
                    displayName: currentUser.displayName,
                    secondaryAvatarUrl: previewPartnerAvatar,
                    secondaryName: previewPartnerName,
                  }}
                  onEnded={() => setPreviewOpen(false)}
                />
              )}

              {/* Live Dual-Avatar CP Relationship Celebration Card */}
              <div className="pointer-events-none absolute top-16 inset-x-4 z-[75] flex flex-col items-center animate-in fade-in zoom-in-95 duration-300">
                <div
                  className="w-full max-w-[330px] rounded-[26px] border-2 border-[#f3c363] px-4 py-3 shadow-[0_12px_40px_rgba(236,72,153,0.55)] flex flex-col items-center gap-2"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(88,28,135,0.88) 0%, rgba(190,24,93,0.88) 52%, rgba(91,33,182,0.88) 100%)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-200 tracking-wide">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>العهد الأبدي • علاقة سي بي ملكية</span>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  </div>

                  <div className="flex items-center justify-center gap-3 py-1">
                    <div className="flex flex-col items-center gap-1 w-24">
                      <GoldenFiligreePortrait
                        avatarUrl={currentUser.avatar}
                        name={currentUser.displayName}
                        sizeClass="w-14 h-14"
                      />
                      <span className="text-[11px] font-black text-white truncate max-w-full">
                        {currentUser.displayName}
                      </span>
                    </div>

                    <div className="flex flex-col items-center justify-center">
                      <span className="text-3xl animate-pulse drop-shadow-[0_0_12px_rgba(244,114,182,0.95)]">
                        💗
                      </span>
                      <span className="text-[9px] font-black text-pink-200 bg-white/15 px-2 py-0.5 rounded-full">
                        CP
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-1 w-24">
                      <GoldenFiligreePortrait
                        avatarUrl={previewPartnerAvatar}
                        name={previewPartnerName}
                        sizeClass="w-14 h-14"
                      />
                      <span className="text-[11px] font-black text-white truncate max-w-full">
                        {previewPartnerName}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="absolute top-5 left-5 z-[80] px-4 py-2 rounded-full bg-black/80 border border-white/30 text-white text-xs font-black flex items-center gap-1.5 shadow-xl"
              >
                <X className="w-4 h-4" />
                <span>إغلاق المعاينة</span>
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* 5. INSPECT WHEEL GONDOLA COUPLE MODAL (TOP1 - TOP5)               */}
        {/* ================================================================= */}
        {inspectBond && (
          <div className="fixed inset-0 z-[65] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-[360px] rounded-[26px] border-2 border-[#e5b35d] bg-gradient-to-b from-[#fff5fb] via-[#fde8f7] to-[#f7d8f7] text-[#4c1d40] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-black text-sm text-[#78350f]">
                  <Crown className="w-4 h-4 text-amber-500" />
                  <span>المرتبة الذهبية TOP{inspectBond.rank}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectBond(null)}
                  className="w-8 h-8 rounded-full bg-pink-200/70 flex items-center justify-center text-[#5b1846]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {inspectBond.bond ? (
                <>
                  <div className="flex items-center justify-center gap-3 py-2">
                    <div className="flex flex-col items-center gap-1 w-24">
                      <GoldenFiligreePortrait
                        avatarUrl={resolveAvatar(inspectBond.bond.user1Id, inspectBond.bond.user1Avatar)}
                        name={resolveName(inspectBond.bond.user1Id, inspectBond.bond.user1Name)}
                        sizeClass="w-16 h-16"
                      />
                      <span className="text-xs font-black truncate max-w-full">
                        {resolveName(inspectBond.bond.user1Id, inspectBond.bond.user1Name)}
                      </span>
                    </div>

                    <div className="flex flex-col items-center">
                      <span className="text-2xl animate-pulse">💖</span>
                      <span className="text-[10px] font-black text-pink-700 bg-pink-200/80 px-2 py-0.5 rounded-full">
                        Lv.{inspectBond.bond.level}
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-1 w-24">
                      <GoldenFiligreePortrait
                        avatarUrl={resolveAvatar(inspectBond.bond.user2Id, inspectBond.bond.user2Avatar)}
                        name={resolveName(inspectBond.bond.user2Id, inspectBond.bond.user2Name)}
                        sizeClass="w-16 h-16"
                      />
                      <span className="text-xs font-black truncate max-w-full">
                        {resolveName(inspectBond.bond.user2Id, inspectBond.bond.user2Name)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/75 border border-pink-300/60 p-3 text-center space-y-1">
                    <div className="text-xs font-black text-pink-700 tabular-nums">
                      💗 مجموع نقاط العهد: {inspectBond.bond.points.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-bold text-[#6d2b4e]">
                      هدية الارتباط: {inspectBond.bond.giftName}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const b = inspectBond.bond!;
                      const targetId =
                        b.user1Id === currentUser.id ? b.user2Id : b.user1Id;
                      setInspectBond(null);
                      handleSendCpGift(targetId);
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال هدية السي بي لهما الآن</span>
                  </button>
                </>
              ) : (
                <div className="py-4 text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full p-[3px] bg-gradient-to-b from-[#fff3b0] to-[#b97714]">
                    <UnclaimedMaskEmblem />
                  </div>
                  <div className="text-sm font-black text-[#5b1846]">هذه المرتبة متاحة للارتباط!</div>
                  <p className="text-xs text-[#6d2b4e]/85">
                    ألقِ هدية السي بي المحددة لأي شخص في الغرفة أو اربط شريكك الآن لاحتلال هذا المقعد الذهبي على العجلة.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectBond(null);
                      setManageOpen(true);
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#ec4899] to-[#9333ea] text-white text-xs font-black"
                  >
                    إنشاء علاقة العهد الآن
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* 6. CREATE / MANAGE CP BOND & OFFICIAL GIFT SHEET                  */}
        {/* ================================================================= */}
        {manageOpen && (
          <div className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full max-w-[430px] max-h-[85dvh] rounded-t-[26px] sm:rounded-[26px] border-2 border-[#e5b35d] bg-gradient-to-b from-[#fff8fd] to-[#f8ddf6] text-[#4c1d40] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 py-3 border-b border-pink-300/60 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 font-black text-sm">
                  <Heart className="w-4 h-4 text-pink-600 fill-pink-500" />
                  <span>إدارة العهد الأبدي وهدية السي بي</span>
                </div>
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  className="w-8 h-8 rounded-full bg-pink-200/80 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleBindPartner} className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
                {myCpBond && myPartnerInfo && (
                  <div className="rounded-2xl bg-white/85 border border-pink-300 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GoldenFiligreePortrait
                        avatarUrl={myPartnerInfo.avatar}
                        name={myPartnerInfo.name}
                        sizeClass="w-10 h-10"
                      />
                      <div className="min-w-0">
                        <div className="font-black truncate">مرتبط بـ: {myPartnerInfo.name}</div>
                        <div className="text-[11px] text-pink-700 font-bold tabular-nums">
                          💗 {myCpBond.points.toLocaleString()} نقطة • Lv.{myCpBond.level}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        dissolveCpBond(myCpBond.id);
                        setNotice({ ok: true, text: 'تم إنهاء علاقة الـ CP الحالية.' });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-black flex items-center gap-1 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>فك الارتباط</span>
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block font-black text-[#5b1846]">
                    اختر الشريك من مستخدمي التطبيق أو اكتب اسمه / ID:
                  </label>
                  <input
                    type="text"
                    value={partnerQuery}
                    onChange={(e) => {
                      setPartnerQuery(e.target.value);
                      setSelectedPartnerId('');
                    }}
                    placeholder="ابحث بالاسم أو المعرف (ID)..."
                    className="w-full h-10 rounded-xl bg-white border border-pink-300 px-3 text-[#4c1d40] placeholder:text-pink-400 focus:outline-none focus:border-pink-600"
                  />
                  <div className="max-h-36 overflow-y-auto grid grid-cols-2 gap-1.5 pt-1">
                    {candidatePartners.map((u) => {
                      const active = selectedPartnerId === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedPartnerId(u.id);
                            setPartnerQuery(u.displayName);
                          }}
                          className={`p-1.5 rounded-xl border flex items-center gap-2 text-right transition ${
                            active
                              ? 'bg-pink-500 text-white border-pink-600 shadow'
                              : 'bg-white/80 hover:bg-white border-pink-200 text-[#4c1d40]'
                          }`}
                        >
                          <img
                            src={u.avatar}
                            alt={u.displayName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-black truncate">{u.displayName}</div>
                            <div className={`text-[9px] tabular-nums ${active ? 'text-pink-100' : 'text-pink-600'}`}>
                              ID: {u.userCode}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-black text-[#5b1846] flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-pink-600" />
                    <span>
                      {isAdminAccount
                        ? 'هدية السي بي الرسمية (عند إلقائها يتم إنشاء السي بي وظهور صورهم):'
                        : 'هدية السي بي المعتمدة:'}
                    </span>
                  </label>
                  <select
                    value={selectedGiftId}
                    onChange={(e) => {
                      setSelectedGiftId(e.target.value);
                      if (isAdminAccount) {
                        setDesignatedCpGift(e.target.value);
                      }
                    }}
                    disabled={!isAdminAccount}
                    className="w-full h-10 rounded-xl bg-white border border-pink-300 px-3 font-bold text-[#4c1d40] focus:outline-none disabled:opacity-85"
                  >
                    {sortedGiftsForPicker.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.id === cpConfig.designatedGiftId ? '👑 [المعتمدة] ' : g.category === 'cp' ? '💑 ' : ''}
                        {g.nameAr || g.name} ({g.coinPrice.toLocaleString()} كوينز)
                      </option>
                    ))}
                  </select>
                  {!isAdminAccount && (
                    <p className="text-[10px] text-pink-700/80">
                      يتم تخصيص هدية السي بي الرسمية من لوحة تحكم الإدارة.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#ec4899] via-[#db2777] to-[#9333ea] text-white font-black text-xs shadow-lg shadow-pink-500/30 flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>تثبيت علاقة العهد الأبدي الآن</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
