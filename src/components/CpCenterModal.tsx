import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Heart, X, Sparkles, Gift, CheckCircle2, Play, Send } from 'lucide-react';
import { SmartMediaView } from './SmartMediaView';
import { resolveGiftStageMedia } from '../utils/mediaFormats';
import { CP_EXCLUSIVE_GIFT_ID } from '../data/appDefaults';

interface CpCenterModalProps {
  onClose: () => void;
}

const CP_BOND_STORAGE_KEY = 'auravoice_cp_bond_v1';

export const CpCenterModal: React.FC<CpCenterModalProps> = ({ onClose }) => {
  const { currentUser, gifts, activeRoom, sendGift, setActiveModal } = useApp();

  const cpPreferredGift =
    gifts.find((g) => g.id === CP_EXCLUSIVE_GIFT_ID) ||
    gifts.find((g) => g.category === 'cp') ||
    gifts[0];

  const [partnerName, setPartnerName] = useState('');
  const [selectedGiftId, setSelectedGiftId] = useState(cpPreferredGift?.id || CP_EXCLUSIVE_GIFT_ID);
  const [activeCpBond, setActiveCpBond] = useState<{
    partner: string;
    giftId?: string;
    giftName: string;
    createdAt: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem(CP_BOND_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.partner === 'string') return parsed;
      }
    } catch {
      // ignore
    }
    return {
      partner: 'سلطان الكسري',
      giftId: cpPreferredGift?.id,
      giftName: cpPreferredGift?.nameAr || cpPreferredGift?.name || 'هدية العشاق الملكية CP',
      createdAt: 'منذ يومين',
    };
  });
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewStageOpen, setPreviewStageOpen] = useState(false);

  useEffect(() => {
    if (!gifts.some((g) => g.id === selectedGiftId) && cpPreferredGift?.id) {
      setSelectedGiftId(cpPreferredGift.id);
    }
  }, [gifts, selectedGiftId, cpPreferredGift?.id]);

  const selectedGift = gifts.find((g) => g.id === selectedGiftId) || cpPreferredGift || gifts[0];
  const cpGiftThumbUrl = selectedGift?.imageUrl || selectedGift?.videoUrl;
  const stageMedia = selectedGift ? resolveGiftStageMedia(selectedGift) : null;

  const sortedCpGifts = [...gifts].sort((a, b) => {
    const aCp = a.id === CP_EXCLUSIVE_GIFT_ID || a.category === 'cp' ? 0 : 1;
    const bCp = b.id === CP_EXCLUSIVE_GIFT_ID || b.category === 'cp' ? 0 : 1;
    return aCp - bCp;
  });

  const handleCreateCp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || !selectedGift) return;
    const nextBond = {
      partner: partnerName.trim(),
      giftId: selectedGift.id,
      giftName: selectedGift.nameAr || selectedGift.name,
      createdAt: 'الآن',
    };
    setActiveCpBond(nextBond);
    try {
      localStorage.setItem(CP_BOND_STORAGE_KEY, JSON.stringify(nextBond));
    } catch {
      // ignore
    }
    setSuccessMsg(
      `تم ربط مساحة الـ CP بنجاح مع ${partnerName.trim()} وربط الهدية "${nextBond.giftName}"! ستظهر تأثيرات القلوب المتبادلة على المايكات عند الجلوس سوياً.`
    );
    setPartnerName('');
  };

  const handleSendCpGiftNow = () => {
    if (!selectedGift) return;
    if (!activeRoom) {
      setSuccessMsg('ادخل أي غرفة صوتية أولاً لإرسال هدية الـ CP مباشرة، أو استعرض تأثيرها الكامل الآن.');
      setPreviewStageOpen(true);
      return;
    }
    if (currentUser.coins < selectedGift.coinPrice) {
      setActiveModal('wallet');
      return;
    }
    const ok = sendGift(selectedGift.id, 1, 'speaker', 0);
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-0 font-tajawal">
      <div
        dir="rtl"
        className="relative w-full max-w-[430px] h-[100dvh] md:h-[min(860px,calc(100dvh-1.5rem))] md:rounded-[28px] bg-[#141518] md:border md:border-pink-500/30 shadow-2xl text-white flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] animate-in fade-in duration-200"
      >
        {/* Fullscreen Stage Preview Overlay inside CP Center (Exact Voice Room Frame) */}
        {previewStageOpen && stageMedia?.mediaUrl && (
          <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto">
            <div className="relative w-full max-w-[430px] h-[100dvh] max-h-[100dvh] md:h-[min(900px,calc(100dvh-1.5rem))] md:rounded-[30px] md:border md:border-white/15 bg-[#090c14]/90 overflow-hidden shadow-2xl">
              <SmartMediaView
                mode="stage"
                url={stageMedia.mediaUrl}
                fallbackUrl={stageMedia.fallbackUrl}
                preferVideo={stageMedia.preferVideo}
                durationMs={stageMedia.durationMs}
                hasExplicitDuration={stageMedia.hasExplicitDuration}
                muted={false}
                loop={false}
                onEnded={() => setPreviewStageOpen(false)}
              />
              <button
                type="button"
                onClick={() => setPreviewStageOpen(false)}
                className="absolute top-5 left-5 z-[80] px-4 py-2 rounded-full bg-black/80 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 shadow-xl"
              >
                <X className="w-4 h-4" />
                <span>إغلاق المعاينة</span>
              </button>
            </div>
          </div>
        )}

        <div className="px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 border-b border-white/10 bg-[#18191e] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-500 to-rose-400 flex items-center justify-center shadow-lg shadow-pink-500/30 shrink-0">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-white truncate">مركز السي بي (CP Center)</h2>
              <p className="text-[11px] text-pink-300/80 truncate">مساحة الارتباط الخاصة وهدية السي بي الملكية</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition shrink-0"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">

        {successMsg && (
          <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/50 p-3.5 text-xs text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>{successMsg}</div>
          </div>
        )}

        {activeCpBond ? (
          <div className="rounded-2xl bg-gradient-to-r from-pink-950/40 via-purple-950/40 to-[#1b1c21] border border-pink-500/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-[10px] font-black">
                رابط CP نشط ❤️
              </span>
              <span className="text-[10px] text-zinc-400">{activeCpBond.createdAt}</span>
            </div>
            <div className="flex items-center justify-around py-2">
              <div className="text-center">
                <img
                  src={currentUser.avatar}
                  alt=""
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-pink-500 mx-auto mb-1"
                />
                <span className="text-xs font-bold">{currentUser.displayName}</span>
              </div>
              <div className="text-pink-400 animate-pulse text-xl">💖</div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-pink-500/30 flex items-center justify-center ring-2 ring-pink-400 text-pink-200 font-bold text-lg mx-auto mb-1">
                  {activeCpBond.partner.charAt(0)}
                </div>
                <span className="text-xs font-bold">{activeCpBond.partner}</span>
              </div>
            </div>
            <div className="text-[11px] text-zinc-300 text-center border-t border-white/10 pt-2.5">
              هدية الارتباط المخصصة:{' '}
              <span className="text-pink-300 font-black">{activeCpBond.giftName}</span>
            </div>
          </div>
        ) : null}

        {/* Dedicated Live CP Gift Preview Box */}
        {selectedGift && (
          <div className="rounded-2xl bg-[#1b1c22] border border-pink-400/30 p-3.5 flex items-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-pink-400/40 flex items-center justify-center shrink-0 overflow-hidden">
              {cpGiftThumbUrl ? (
                <SmartMediaView
                  mode="thumbnail"
                  url={cpGiftThumbUrl}
                  alt={selectedGift.nameAr || selectedGift.name}
                  className="w-14 h-14 object-contain"
                  fallback={<span className="text-3xl">{selectedGift.icon}</span>}
                />
              ) : (
                <span className="text-3xl">{selectedGift.icon}</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-black text-white truncate">
                  {selectedGift.nameAr || selectedGift.name}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-[10px] font-black">
                  {selectedGift.coinPrice.toLocaleString()} 🪙
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">
                {selectedGift.descriptionAr || 'تأثير CP حصري كامل الغرفة'}
              </p>
              <div className="flex items-center gap-2 mt-2">
                {stageMedia?.mediaUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewStageOpen(true)}
                    className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-amber-300 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>معاينة التأثير بالكامل</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSendCpGiftNow}
                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-[11px] font-black text-white flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                  <span>{activeRoom ? 'إرسال بالغرفة الآن' : 'تجهيز وإرسال'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleCreateCp} className="space-y-3.5 pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-300">اسم الشريك / الطرف الثاني للـ CP</label>
            <input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              placeholder="أدخل اسم الشريك أو المعرف..."
              required
              className="w-full h-11 rounded-2xl bg-[#1b1c21] border border-white/15 px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-pink-400" />
              <span>اختر هدية الارتباط (من ضمنها هدايا CP المخصصة)</span>
            </label>
            <select
              value={selectedGiftId}
              onChange={(e) => setSelectedGiftId(e.target.value)}
              className="w-full h-11 rounded-2xl bg-[#1b1c21] border border-white/15 px-3 text-sm text-white focus:outline-none focus:border-pink-500"
            >
              {sortedCpGifts.map((g) => (
                <option key={g.id} value={g.id} className="bg-[#141518] text-white">
                  {g.category === 'cp' ? '💑 [CP] ' : ''}
                  {g.nameAr || g.name} ({g.coinPrice.toLocaleString()} كوينز)
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-purple-500 text-white font-black text-sm shadow-lg shadow-pink-500/25 active:scale-95 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>تثبيت وإنشاء رابط الـ CP وتفعيل تأثيرات المايكات</span>
          </button>
        </form>
        </div>
      </div>
    </div>
  );
};

