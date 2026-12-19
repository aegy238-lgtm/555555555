import React, { Suspense, lazy, useEffect } from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HomeScreen } from './components/HomeScreen';
import { BottomNavBar } from './components/BottomNavBar';
import { GlobalJackpotBanner } from './components/GlobalJackpotBanner';
import { GlobalGiftStripBanner } from './components/GlobalGiftStripBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAInstallPromptBanner, OfflineIndicator } from './components/PWAInstallManager';

const AuthScreen = lazy(() =>
  import('./components/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);
const VoiceRoomView = lazy(() =>
  import('./components/VoiceRoomView').then((m) => ({ default: m.VoiceRoomView }))
);
const GameCenterScreen = lazy(() =>
  import('./components/GameCenterScreen').then((m) => ({ default: m.GameCenterScreen }))
);
const ChatInboxScreen = lazy(() =>
  import('./components/ChatInboxScreen').then((m) => ({ default: m.ChatInboxScreen }))
);
const MomentsScreen = lazy(() =>
  import('./components/MomentsScreen').then((m) => ({ default: m.MomentsScreen }))
);
const ProfileScreen = lazy(() =>
  import('./components/ProfileScreen').then((m) => ({ default: m.ProfileScreen }))
);
const RechargeAgentPortal = lazy(() =>
  import('./components/RechargeAgentPortal').then((m) => ({ default: m.RechargeAgentPortal }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const WalletModal = lazy(() =>
  import('./components/WalletModal').then((m) => ({ default: m.WalletModal }))
);
const VipCenterModal = lazy(() =>
  import('./components/VipCenterModal').then((m) => ({ default: m.VipCenterModal }))
);
const BackpackModal = lazy(() =>
  import('./components/BackpackModal').then((m) => ({ default: m.BackpackModal }))
);
const GameCenterModal = lazy(() =>
  import('./components/GameCenterModal').then((m) => ({ default: m.GameCenterModal }))
);
const CpCenterModal = lazy(() =>
  import('./components/CpCenterModal').then((m) => ({ default: m.CpCenterModal }))
);
const TopSupportersModal = lazy(() =>
  import('./components/TopSupportersModal').then((m) => ({ default: m.TopSupportersModal }))
);
const AgencyPortalModal = lazy(() =>
  import('./components/AgencyPortalModal').then((m) => ({ default: m.AgencyPortalModal }))
);
const UserProfileModal = lazy(() =>
  import('./components/UserProfileModal').then((m) => ({ default: m.UserProfileModal }))
);
const MessagesDrawer = lazy(() =>
  import('./components/MessagesDrawer').then((m) => ({ default: m.MessagesDrawer }))
);
const CreateRoomModal = lazy(() =>
  import('./components/CreateRoomModal').then((m) => ({ default: m.CreateRoomModal }))
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const DailyCheckInModal = lazy(() =>
  import('./components/DailyCheckInModal').then((m) => ({ default: m.DailyCheckInModal }))
);

const ScreenLoader: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center text-xs font-bold text-amber-300">
    جاري التحميل...
  </div>
);

const MainLayout: React.FC = () => {
  const {
    activeRoom,
    isRoomMinimized,
    reopenMinimizedRoom,
    leaveRoom,
    currentView,
    isAdminAccount,
    activeTab,
    activeModal,
    setActiveModal,
    authUser,
    adminSession,
    authReady,
    guestAccessBypass,
  } = useApp();

  const isRoomFullScreen = Boolean(activeRoom && !isRoomMinimized);

  // Always guarantee native vertical touch scrolling outside an active fullscreen voice room
  useEffect(() => {
    if (isRoomFullScreen) return;
    const html = document.documentElement;
    const body = document.body;
    html.style.overflow = '';
    html.style.height = '';
    body.style.overflow = '';
    body.style.height = '';
    body.style.position = '';
    body.style.inset = '';
    body.style.width = '';
    body.style.overscrollBehavior = '';
  }, [isRoomFullScreen, activeTab, currentView]);

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#020b1c] text-slate-200 font-tajawal flex flex-col items-center justify-center gap-3.5 p-6">
        <img
          src="/logo.png"
          alt="فوكاشات"
          referrerPolicy="no-referrer"
          className="w-20 h-20 rounded-3xl object-cover ring-1 ring-amber-400/50 shadow-2xl shadow-amber-500/20"
        />
        <div className="text-sm font-black text-amber-300">جاري تجهيز فوكاشات...</div>
      </div>
    );
  }

  if (!authUser && !guestAccessBypass && !adminSession) {
    return (
      <>
        <Suspense fallback={<ScreenLoader />}>
          <AuthScreen />
        </Suspense>
        <PWAInstallPromptBanner />
        <OfflineIndicator />
      </>
    );
  }

  const renderUserAppTab = () => {
    switch (activeTab) {
      case 'room':
        return <HomeScreen />;
      case 'game':
        return <GameCenterScreen />;
      case 'moments':
        return <MomentsScreen />;
      case 'chat':
        return <ChatInboxScreen />;
      case 'me':
        return <ProfileScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const isFullDesktopPortal =
    !isRoomFullScreen &&
    (currentView === 'agent_portal' ||
      (currentView === 'admin_dashboard' && isAdminAccount));

  return (
    <div
      className={`${
        isRoomFullScreen ? 'h-[100dvh] overflow-hidden overscroll-none' : 'min-h-[100dvh]'
      } bg-[#08090c] text-slate-100 flex flex-col font-tajawal selection:bg-[#2DD4BF] selection:text-slate-950 overflow-x-clip`}
    >
      <GlobalJackpotBanner />
      <GlobalGiftStripBanner />

      {currentView !== 'user_app' && !isRoomFullScreen && <Navbar />}

      <main className={isRoomFullScreen ? 'flex-1 h-full overflow-hidden' : 'flex-1 w-full'}>
        <Suspense fallback={<ScreenLoader />}>
          {activeRoom && <VoiceRoomView />}
          {!isRoomFullScreen &&
            (isFullDesktopPortal ? (
              currentView === 'agent_portal' ? (
                <RechargeAgentPortal />
              ) : (
                <AdminDashboard />
              )
            ) : (
              <div className="relative w-full max-w-[430px] mx-auto min-h-[100dvh] bg-[#111214] sm:border-x sm:border-white/[0.06] sm:shadow-[0_0_70px_rgba(0,0,0,0.85)] overflow-x-clip">
                {renderUserAppTab()}
                <BottomNavBar />
              </div>
            ))}
        </Suspense>
      </main>

      {/* Floating Minimized Voice Room Bubble (Circular Cover + Close X) */}
      {activeRoom && isRoomMinimized && !isFullDesktopPortal && (
        <div className="fixed bottom-[78px] left-1/2 -translate-x-1/2 w-full max-w-[430px] px-3.5 z-40 pointer-events-none flex justify-start">
          <div className="pointer-events-auto relative group">
            <button
              type="button"
              onClick={reopenMinimizedRoom}
              aria-label={`العودة إلى غرفة ${activeRoom.title}`}
              className="relative w-14 h-14 rounded-full p-[2.5px] bg-gradient-to-tr from-[#2DD4BF] via-amber-300 to-emerald-400 shadow-[0_8px_28px_rgba(45,212,191,0.55)] active:scale-95 transition-transform"
            >
              <span className="absolute -inset-1 rounded-full border border-[#2DD4BF]/60 animate-ping pointer-events-none" />
              <div className="w-full h-full rounded-full overflow-hidden bg-[#131722] relative">
                <img
                  src={activeRoom.ownerAvatar || activeRoom.coverImage}
                  alt={activeRoom.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/85 to-transparent flex items-center justify-center gap-0.5 pb-0.5">
                  <span className="w-0.5 h-2 rounded-full bg-[#2DD4BF] animate-pulse" />
                  <span className="w-0.5 h-3 rounded-full bg-amber-300 animate-pulse" />
                  <span className="w-0.5 h-1.5 rounded-full bg-[#2DD4BF] animate-pulse" />
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                leaveRoom();
              }}
              aria-label="إغلاق والخروج من الغرفة"
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-500 border-2 border-[#111214] text-white flex items-center justify-center shadow-lg active:scale-90 transition"
            >
              <X className="w-3.5 h-3.5 stroke-[2.6]" />
            </button>
          </div>
        </div>
      )}

      {!isRoomFullScreen && <PWAInstallPromptBanner />}
      <OfflineIndicator />

      <Suspense fallback={null}>
        {activeModal === 'wallet' && (
          <WalletModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'vip' && (
          <VipCenterModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {(activeModal === 'backpack' || activeModal === 'store') && (
          <BackpackModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'games' && (
          <GameCenterModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'agency' && (
          <AgencyPortalModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'profile' && (
          <UserProfileModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'messages' && (
          <MessagesDrawer isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'create_room' && (
          <CreateRoomModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'leaderboard' && (
          <LeaderboardModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'daily_checkin' && (
          <DailyCheckInModal isOpen onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'cp_center' && (
          <CpCenterModal onClose={() => setActiveModal('none')} />
        )}
        {activeModal === 'top_supporters' && (
          <TopSupportersModal onClose={() => setActiveModal('none')} />
        )}
      </Suspense>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainLayout />
      </AppProvider>
    </ErrorBoundary>
  );
}
