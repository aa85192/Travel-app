import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Home } from './pages/Home';
import { TripOverview } from './pages/TripOverview';
import { Budget } from './pages/Budget';
import { MapPage } from './pages/MapPage';
import { Settings } from './pages/Settings';
import { TodoList } from './pages/TodoList';
import { BottomNav } from './components/layout/BottomNav';
import { PasswordGate, isAuthenticated } from './components/PasswordGate';
import { useTripStore } from './stores/tripStore';
import { useUIStore } from './stores/uiStore';
import { useSettingsStore, applyTheme } from './stores/settingsStore';
import { scheduleAutoSync, autoSyncPull } from './services/syncService';
import { isValidTrip } from './utils/isValidTrip';
import { Trip } from './types';


export default function App() {
  const [authed, setAuthed] = React.useState<boolean>(isAuthenticated);
  const [activeTab, setActiveTab] = React.useState('home');
  const { trip, setTrip } = useTripStore();
  const { toasts, navigateTo, setNavigateTo } = useUIStore();
  const { themeHue, themeMode } = useSettingsStore();

  // Restore persisted theme on first render
  React.useEffect(() => { applyTheme(themeHue, themeMode); }, []);

  // 接收來自子元件（如 TransitCard）的跨層導航請求
  React.useEffect(() => {
    if (navigateTo) {
      setActiveTab(navigateTo);
      setNavigateTo(null);
    }
  }, [navigateTo, setNavigateTo]);

  // Keep a ref so the visibilitychange handler always reads the latest trip
  // without being recreated on every state change.
  const tripRef = React.useRef(trip);
  tripRef.current = trip;

  // Auto-push: debounced 3s after every local trip mutation.
  // Skip the very first render (persisted restore from localStorage).
  const isMountedRef = React.useRef(false);
  React.useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      return;
    }
    scheduleAutoSync(trip);
  }, [trip]);

  // Auto-pull: on tab/app focus, fetch cloud and apply if newer.
  React.useEffect(() => {
    if (!authed) return;

    const handleVisibility = async () => {
      if (document.visibilityState !== 'visible') return;
      const remote = await autoSyncPull(tripRef.current.updatedAt);
      if (remote && isValidTrip(remote)) {
        setTrip(remote as Trip);
      }
    };

    // Pull once on mount (catches changes made on another device while offline)
    handleVisibility();

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [authed, setTrip]);

  // 未登入 → 顯示密碼輸入頁
  if (!authed) {
    return (
      <PasswordGate
        onSuccess={() => {
          // 登入後重新載入，讓 tripStore 以正確的 key 重新初始化
          window.location.reload();
        }}
      />
    );
  }

  return (
    // 外殼：固定佔滿 dvh，內部 flex 直向；只有 .scroll-area 會卷動。
    // 這樣 BottomNav 就不再依賴 viewport `position: fixed`，
    // 在 iOS 把網頁加到主畫面時也不會因為 rubber-band 而跳動。
    <div className="fixed inset-0 max-w-md mx-auto bg-milk-tea-50 shadow-2xl flex flex-col font-sans selection:bg-milk-tea-200 selection:text-milk-tea-900">
      <main className="scroll-area flex-1 relative">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <Home trip={trip} onUpdateTrip={setTrip} onNavigate={setActiveTab} />
            </motion.div>
          )}
          {activeTab === 'itinerary' && (
            <motion.div
              key="itinerary"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <TripOverview onBack={() => setActiveTab('home')} />
            </motion.div>
          )}
          {activeTab === 'todo' && (
            <motion.div
              key="todo"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <TodoList onBack={() => setActiveTab('home')} />
            </motion.div>
          )}
          {activeTab === 'budget' && (
            <motion.div
              key="budget"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <Budget trip={trip} onUpdateTrip={setTrip} onBack={() => setActiveTab('home')} />
            </motion.div>
          )}
          {activeTab === 'map' && (
            <motion.div
              key="map"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-0"
            >
              <MapPage onBack={() => setActiveTab('itinerary')} />
            </motion.div>
          )}
          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <Settings />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Toast 系統 — portal 到 <body> with z-[200] so it renders ABOVE the
          modals (which were portaled to <body> at z-[60] in PR #8). Without
          this, every success/error toast fires correctly but is painted
          underneath any open modal — users get no upload feedback and
          conclude "好像沒真的上傳". */}
      {typeof document !== 'undefined' && createPortal(
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[200] flex flex-col items-center space-y-2 pointer-events-none"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 5rem)' }}
        >
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`px-6 py-3 rounded-2xl shadow-xl flex items-center space-x-2 pointer-events-auto ${
                  toast.type === 'success' ? 'bg-[#3DBDAD] text-white' :
                  toast.type === 'error'   ? 'bg-[#E8538C] text-white' :
                                             'bg-[#E8A830] text-white'
                }`}
              >
                <span className="text-sm font-bold">{toast.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </div>
  );
}
