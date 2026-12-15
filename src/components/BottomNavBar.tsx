import React from 'react';
import { useApp } from '../context/AppContext';

export const BottomNavBar: React.FC = () => {
  const { activeTab, setActiveTab, transactions, currentUser } = useApp();

  const recentAlertCount = Math.min(
    99,
    transactions.filter((tx) => tx.userId === currentUser.id).length
  );

  const navItems = [
    {
      id: 'room' as const,
      label: 'الغرف',
      activeIcon: '/assets/ui-icons/nav_rooms_active.png',
      inactiveIcon: '/assets/ui-icons/nav_rooms_inactive.png',
    },
    {
      id: 'game' as const,
      label: 'اكتشاف',
      activeIcon: '/assets/ui-icons/nav_discover_active.png',
      inactiveIcon: '/assets/ui-icons/nav_discover_inactive.png',
    },
    {
      id: 'moments' as const,
      label: 'منشورات',
      activeIcon: '/assets/ui-icons/nav_moments_active.png',
      inactiveIcon: '/assets/ui-icons/nav_moments_inactive.png',
    },
    {
      id: 'chat' as const,
      label: 'الرسائل',
      activeIcon: '/assets/ui-icons/nav_chat_active.png',
      inactiveIcon: '/assets/ui-icons/nav_chat_inactive.png',
      badge: recentAlertCount > 0 ? recentAlertCount : undefined,
    },
    {
      id: 'me' as const,
      label: 'أنا',
      activeIcon: '/assets/ui-icons/nav_me_active.png',
      inactiveIcon: '/assets/ui-icons/nav_me_inactive.png',
    },
  ];

  return (
    <nav
      dir="rtl"
      aria-label="التنقل الرئيسي"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 bg-[#131315]/98 backdrop-blur-xl border-t border-white/[0.06] px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-8px_28px_rgba(0,0,0,0.65)] font-tajawal"
    >
      {navItems.map((item) => {
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className="relative flex-1 min-w-0 min-h-[48px] px-1 py-0.5 flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-95"
            title={item.label}
          >
            <div className="relative w-7 h-7 flex items-center justify-center">
              <img
                src={isActive ? item.activeIcon : item.inactiveIcon}
                alt={item.label}
                referrerPolicy="no-referrer"
                className="w-[26px] h-[26px] object-contain select-none"
              />
              {item.badge !== undefined && (
                <span className="absolute -top-1 -left-2.5 min-w-[18px] h-[16px] px-1 rounded-full bg-[#ff3b4e] text-white font-mono tabular-nums font-bold text-[10px] flex items-center justify-center shadow ring-2 ring-[#131315]">
                  {item.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[11px] leading-tight whitespace-nowrap ${
                isActive ? 'font-bold text-[#2EE6D0]' : 'font-medium text-[#7b808c]'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
