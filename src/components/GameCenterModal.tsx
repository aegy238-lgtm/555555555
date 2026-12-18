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
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200 font-tajawal">
      <div className="w-full max-w-[430px] max-h-[92dvh] md:h-[min(880px,calc(100dvh-1.5rem))] bg-gradient-to-b from-[#2f2014] via-[#22160d] to-[#160e07] border-t md:border border-amber-400/35 rounded-t-[28px] md:rounded-[28px] shadow-2xl overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)] text-white">
        <div className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-amber-100 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200/80">
            <Gamepad2 className="w-4 h-4 text-amber-300" />
            <span>ألعاب الرهان المباشرة</span>
          </div>
        </div>

        <div className="px-3 pb-4 pt-1 overflow-y-auto flex-1">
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
