import React from 'react';
import { useApp } from '../context/AppContext';
import { X, Gamepad2, Coins } from 'lucide-react';
import { InteractiveGamesHub } from './InteractiveGamesHub';

interface GameCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GameCenterModal: React.FC<GameCenterModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, setActiveModal } = useApp();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200 font-tajawal">
      <div className="w-full max-w-[430px] h-[100dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-gradient-to-b from-[#2b1708] via-[#1c0f05] to-[#120802] md:border md:border-amber-400/50 md:rounded-[28px] shadow-2xl overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] text-white">
        <div className="px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 border-b border-amber-500/20 bg-black/40 flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-stone-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <h2 className="text-sm sm:text-base font-black text-amber-300">
                ألعاب الرهان المباشرة
              </h2>
              <p className="text-[11px] text-amber-100/80">
                جاكبوت الفواكه، كأس العالم، الروليت الملكي، وعجلات الحظ مع ربح فوري
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-slate-950 flex items-center justify-center shadow-lg">
              <Gamepad2 className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          <InteractiveGamesHub
            compact={false}
            onExitGame={onClose}
            onOpenWallet={() => {
              onClose();
              setActiveModal('wallet');
            }}
          />
        </div>
      </div>
    </div>
  );
};
