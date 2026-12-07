import React from 'react';
import { useApp } from '../context/AppContext';
import { Compass, Flame, MessageCircle, Radio, UserRound } from 'lucide-react';

export const BottomNavBar: React.FC = () => {
  const { activeTab, setActiveTab, transactions, currentUser } = useApp();

  const recentAlertCount = Math.min(
    99,
    transactions.filter((tx) => tx.userId === currentUser.id).length
  );

  const navItems = [
    { id: 'room' as const, label: 'الغرف', icon: Radio },
    { id: 'game' as const, label: 'اكتشاف', icon: Compass },
    { id: 'moments' as const, label: 'منشورات', icon: Flame },
    {
      id: 'chat' as const,
      label: 'الرسائل',
      icon: MessageCircle,
      badge: recentAlertCount > 0 ? recentAlertCount : undefined,
    },
    { id: 'me' as const, label: 'أنا', icon: UserRound },
  ];

  return (
    <nav
      dir="rtl"
      aria-label="التنقل الرئيسي"
      className="fixed bottom-0 inset-x-0 md:bottom-4 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg z-40 bg-[#141518]/96 backdrop-blur-2xl border-t md:border border-white/[0.08] md:rounded-2xl px-2 py-1.5 flex items-center justify-around shadow-[0_-10px_32px_rgba(0,0,0,0.65)] md:shadow-[0_18px_50px_rgba(0,0,0,0.75)] font-tajawal"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`relative min-w-[58px] min-h-[48px] px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
              isActive
                ? 'text-[#2DD4BF]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
            title={item.label}
          >
            <div
              className={`relative w-8 h-7 rounded-xl flex items-center justify-center transition-all ${
                isActive
                  ? 'bg-[#2DD4BF]/14 shadow-[0_0_18px_rgba(45,212,191,0.28)]'
                  : 'bg-transparent'
              }`}
            >
              <Icon
                className={`w-[21px] h-[21px] transition-transform ${
                  isActive ? 'stroke-[2.4] scale-105 text-[#2DD4BF]' : 'stroke-[1.85]'
                }`}
              />
            </div>
            <span
              className={`text-[10.5px] leading-tight tracking-tight ${
                isActive ? 'font-extrabold text-[#2DD4BF]' : 'font-medium text-zinc-400'
              }`}
            >
              {item.label}
            </span>
            {isActive && (
              <span className="w-3.5 h-[2.5px] rounded-full bg-[#2DD4BF] shadow-[0_0_8px_#2DD4BF] mt-0.5" />
            )}

            {item.badge !== undefined && (
              <span className="absolute top-0.5 left-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white font-mono tabular-nums font-bold text-[9.5px] flex items-center justify-center shadow ring-2 ring-[#141518]">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
