import React from 'react';
import { useApp } from '../context/AppContext';
import { Trophy, X, Crown, Sparkles, Medal } from 'lucide-react';

interface TopSupportersModalProps {
  onClose: () => void;
}

export const TopSupportersModal: React.FC<TopSupportersModalProps> = ({ onClose }) => {
  const supporters = [
    { rank: 1, name: 'سلطان الأثرياء', diamonds: '1,850,000', badge: '👑 الملك', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120' },
    { rank: 2, name: 'فهد القحطاني', diamonds: '1,220,000', badge: '💎 الأسطورة', avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120' },
    { rank: 3, name: 'إمبراطور فوكاشات', diamonds: '980,000', badge: '⚡ الحوت', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120' },
    { rank: 4, name: 'الزعيم 511', diamonds: '750,000', badge: '⭐ داعم مميز', avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=120' },
    { rank: 5, name: 'فيصل العتيبي', diamonds: '520,000', badge: '🔥 داعم نشط', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        dir="rtl"
        className="relative w-full max-w-lg rounded-3xl bg-[#141518] border border-amber-400/30 p-6 shadow-2xl text-white space-y-5 animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center shadow-lg shadow-amber-500/30 text-slate-950 font-black">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">ترتيب أقوى الداعمين</h2>
              <p className="text-xs text-amber-300/80">قائمة كبار الداعمين والأثرياء داخل التطبيق</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
          {supporters.map((item) => {
            const isTop = item.rank <= 3;
            return (
              <div
                key={item.rank}
                className={`flex items-center justify-between p-3.5 rounded-2xl border transition ${
                  item.rank === 1
                    ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-[#1b1c21] border-amber-400/50 shadow-lg shadow-amber-500/10'
                    : item.rank === 2
                    ? 'bg-gradient-to-r from-slate-300/15 via-zinc-500/10 to-[#1b1c21] border-slate-300/40'
                    : item.rank === 3
                    ? 'bg-gradient-to-r from-amber-700/20 via-amber-900/10 to-[#1b1c21] border-amber-600/40'
                    : 'bg-[#1b1c21]/90 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs ${
                      item.rank === 1
                        ? 'bg-amber-400 text-slate-950'
                        : item.rank === 2
                        ? 'bg-slate-300 text-slate-950'
                        : item.rank === 3
                        ? 'bg-amber-700 text-white'
                        : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {item.rank}
                  </div>
                  <img src={item.avatar} alt="" className="w-11 h-11 rounded-full object-cover ring-2 ring-white/15" />
                  <div>
                    <div className="text-sm font-black text-white flex items-center gap-1.5">
                      <span>{item.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-amber-300">{item.badge}</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 font-mono">{item.diamonds} ماسة مدعومة</div>
                  </div>
                </div>
                <Crown className={`w-5 h-5 ${item.rank === 1 ? 'text-amber-400' : 'text-zinc-600'}`} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
