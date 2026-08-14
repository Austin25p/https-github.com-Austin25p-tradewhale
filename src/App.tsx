import React, { useState, useEffect } from 'react';
import { Sidebar, View, MENU_SECTIONS } from './components/Sidebar';
import { TopBar } from './components/Topbar';
import { Dashboard } from './components/Dashboard';
import { PerformanceCalendar } from './components/Calendar';
import { Simulator } from './components/Simulator';
import { Calculator } from './components/Calculator';
import { AICoach } from './components/AICoach';
import { TradeReview } from './components/TradeReview';
import { Markets } from './components/Markets';
import { MarketSessions } from './components/MarketSessions';
import { MarketNews } from './components/MarketNews';
import { PropFirmTracker } from './components/PropFirmTracker';
import { StrategyAnalytics } from './components/StrategyAnalytics';
import { Settings } from './components/Settings';
import { ActivityLog } from './components/ActivityLog';
import { TasksManager } from './components/TasksManager';
import { AnimatedBackground } from './components/AnimatedBackground';
import { Login } from './components/Login';
import { BacktestReplay } from './components/BacktestReplay';
import { BotBuilder } from './components/BotBuilder';
import { AIAnalyst } from './components/AIAnalyst';
import { Orderflow } from './components/Orderflow';
import { PremiumHub } from './components/PremiumHub';
import { PriceAlerts } from './components/PriceAlerts';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from './components/AuthProvider';
import { useFirestore } from './lib/useFirestore';
import { Trade } from './lib/types';
import { Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTheme } from './components/ThemeProvider';
import { useHaptic } from './lib/haptic';
import { audioSystem } from './lib/audio';
import { Onboarding } from './components/Onboarding';
import { Toaster } from 'react-hot-toast';

import { ConnectionsView } from './components/ConnectionsView';

export default function App() {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentDrawdown] = useState(5.2);
  const [drawdownThreshold] = useState(5.0);
  const [warnAck, setWarnAck] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const { theme } = useTheme();
  const { user, isPremium, premiumPlan, premiumActivatedAt } = useAuth();
  const haptic = useHaptic();
  
  const [expiryWarningDismissed, setExpiryWarningDismissed] = useState(false);

  useEffect(() => {
    setExpiryWarningDismissed(false);
  }, [premiumPlan, premiumActivatedAt]);
  
  const { trades, sentiments, tasks, priceAlerts, loading, addTrade, updateTrade, deleteTrade, addTask, updateTask, deleteTask, addPriceAlert, updatePriceAlert, deletePriceAlert } = useFirestore();

  useEffect(() => {
    if (user?.uid) {
      const equipped = localStorage.getItem(`tradewhale_equipped_theme_${user.uid}`);
      if (equipped && equipped !== 'default') {
        // Remove existing theme- classes
        document.documentElement.className = document.documentElement.className
          .split(' ')
          .filter(c => !c.startsWith('theme-'))
          .join(' ');
        document.documentElement.classList.add(`theme-${equipped}`);
      }
    }
  }, [user]);

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target;
      if (target instanceof Element) {
        const interactive = target.closest('button, a, input, select, [role="button"], .interactive');
        if (interactive && !interactive.closest('[data-no-global-sound]')) {
          audioSystem.play('click_light');
        }
      }
    };
    
    document.addEventListener('click', handleGlobalClick, { capture: true });
    return () => document.removeEventListener('click', handleGlobalClick, { capture: true });
  }, []);

  useEffect(() => {
    const handleConnect = () => setCurrentView('connections');
    window.addEventListener('broker_connected', handleConnect);
    window.addEventListener('tradesync_connected', handleConnect);
    return () => {
      window.removeEventListener('broker_connected', handleConnect);
      window.removeEventListener('tradesync_connected', handleConnect);
    };
  }, []);

  if (!user) {
    return <Login />;
  }

  if (loading) {
    return (
      <div className="min-h-screen mesh-bg flex flex-col items-center justify-center space-y-6">
        <div className="relative">
          <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full" />
          <Loader2 className="w-12 h-12 animate-spin text-blue-500 relative z-10" />
        </div>
        <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400 font-mono text-sm tracking-widest uppercase animate-pulse">Loading Workspace</p>
      </div>
    );
  }

  if (showOnboarding) {
    return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  const handleImport = (newTrades: Trade[]) => {
    haptic('medium');
    newTrades.forEach(t => addTrade(t));
  };

  const handleAddTrade = (trade: Trade) => {
    haptic('light');
    addTrade(trade);
  };

  const handleUpdateTrade = (updatedTrade: Trade) => {
    haptic('light');
    updateTrade(updatedTrade);
  };

  const handleDeleteTrade = (id: string) => {
    haptic('medium');
    deleteTrade(id);
  };

  const getSubscriptionExpiryInfo = () => {
    if (!isPremium || !premiumPlan || !premiumActivatedAt || premiumPlan === 'lifetime') {
      return null;
    }
    const activatedDate = new Date(premiumActivatedAt);
    const durationDays = premiumPlan === '3month' ? 90 : 365;
    const expiryDate = new Date(activatedDate.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const today = new Date();
    const msDiff = expiryDate.getTime() - today.getTime();
    const daysRemaining = Math.ceil(msDiff / (24 * 60 * 60 * 1000));
    
    return {
      expiryDate,
      daysRemaining,
      isExpiringSoon: daysRemaining <= 7 && daysRemaining >= 0,
      isExpired: daysRemaining < 0
    };
  };

  const expiryInfo = getSubscriptionExpiryInfo();

  const toggleSidebar = () => {
    // Determine screen size to adjust the right state
    if (window.innerWidth < 768) {
      setIsMobileMenuOpen(!isMobileMenuOpen);
    } else {
      setIsSidebarOpen(!isSidebarOpen);
    }
  };

  return (
    <div className="min-h-screen bg-[#eff4f9] dark:bg-[#030611] flex overflow-hidden font-sans text-gray-900 dark:text-gray-100 selection:bg-blue-500/30">
      <Toaster position="top-right" reverseOrder={false} />
      <AnimatedBackground />
      
      <div className="print:hidden">
        <TopBar 
          onMenuToggle={toggleSidebar} 
          isMobileMenuOpen={isMobileMenuOpen} 
          onSetView={setCurrentView}
        />
      </div>

      <div className="print:hidden">
        <Sidebar currentView={currentView} onSetView={setCurrentView} isOpen={isSidebarOpen} />
      </div>

      {/* Mobile menu overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="md:hidden fixed inset-y-0 left-0 z-40 bg-white/95 dark:bg-[#0A0A0B]/95 backdrop-blur-xl pt-16 px-4 w-[260px] border-r border-[#dcdfe3] dark:border-white/5 overflow-y-auto pb-6"
          >
             <div className="flex flex-col space-y-4 mt-4">
                {/* Mock Drawdown for Mobile Sidebar */}
                <AnimatePresence>
                {!warnAck && currentDrawdown > drawdownThreshold && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, scale: 0.9, height: 0, marginBottom: 0, paddingBottom: 0, paddingTop: 0 }}
                    className="mb-2 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-10">
                      <AlertTriangle size={32} />
                    </div>
                    <div className="flex items-center gap-2 mb-1 relative z-10">
                      <AlertTriangle size={14} className="text-red-500" />
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">Drawdown Warning</span>
                    </div>
                    <p className="text-[11px] text-red-600/90 dark:text-red-400/90 font-medium relative z-10 mb-3">
                      Session drawdown ({currentDrawdown}%) exceeds limit ({drawdownThreshold}%).
                    </p>
                    <button 
                      onClick={() => setWarnAck(true)}
                      className="relative z-10 w-full py-1.5 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold rounded-lg transition-colors"
                    >
                      Acknowledge
                    </button>
                  </motion.div>
                )}
                </AnimatePresence>

                {MENU_SECTIONS.map((section) => (
                  <div key={section.id} className="space-y-1 mt-3 first:mt-0">
                    <h4 className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest px-3 mb-1.5">
                      {section.label}
                    </h4>
                    <div className="space-y-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentView === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              setCurrentView(item.id as View);
                              setIsMobileMenuOpen(false);
                              haptic('light');
                            }}
                            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all duration-200 font-semibold text-sm ${
                              isActive
                                ? "bg-blue-50 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400"
                                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5"
                            }`}
                          >
                            <div className={`transition-colors ${isActive ? "text-blue-500 dark:text-blue-400" : "text-gray-400 dark:text-gray-500"}`}>
                              <Icon size={16} />
                            </div>
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
             </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Mobile backdrop */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-30 bg-black/20 dark:bg-black/50 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      <main className="flex-1 h-screen overflow-y-auto overflow-x-hidden pt-16 relative scroll-smooth focus:outline-none custom-scrollbar">
        <div className="mx-auto w-full min-h-full flex flex-col items-center">
          
          {/* Subscription Expiry Proactive Alert Banner */}
          <AnimatePresence>
            {expiryInfo && expiryInfo.isExpiringSoon && !expiryWarningDismissed && (
              <motion.div
                initial={{ opacity: 0, y: -15, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -15, height: 0 }}
                className="w-full max-w-7xl px-4 sm:px-6 mt-4 print:hidden"
              >
                <div className="relative overflow-hidden bg-gradient-to-r from-amber-500/10 to-orange-500/10 dark:from-amber-500/[0.04] dark:to-orange-500/[0.04] border border-amber-500/20 dark:border-amber-500/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                  {/* Subtle decorative glow */}
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.05),transparent_50%)] pointer-events-none" />
                  
                  <div className="flex items-start gap-3 relative z-10">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 flex items-center justify-center text-amber-500 shrink-0">
                      <AlertTriangle size={20} className="animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-black text-amber-800 dark:text-amber-400">
                        VIP Subscription Expiring Soon
                      </h4>
                      <p className="text-xs text-amber-700/80 dark:text-gray-300 leading-relaxed max-w-2xl">
                        Your {premiumPlan === '3month' ? '3-Month Quarterly' : '1-Year Annual'} VIP Membership will expire in <span className="font-bold text-amber-600 dark:text-amber-400 font-mono text-sm">{expiryInfo.daysRemaining} days</span> (on {expiryInfo.expiryDate.toLocaleDateString()}). Renew now to maintain uninterrupted access to real-time Smart Money Concepts scanners, order flow simulations, and AI feedback.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 relative z-10 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        setCurrentView('premium');
                        audioSystem.play('click_light');
                      }}
                      className="flex-1 sm:flex-initial px-4 py-2 bg-amber-500 hover:bg-amber-600 text-[#0c0e12] text-xs font-black rounded-xl transition-all shadow-[0_4px_12px_rgba(245,158,11,0.2)] active:scale-95"
                    >
                      Renew Membership
                    </button>
                    <button
                      onClick={() => {
                        setExpiryWarningDismissed(true);
                        audioSystem.play('switch');
                      }}
                      className="px-3 py-2 bg-gray-200/50 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-xl transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="flex-1 w-full max-w-7xl px-4 sm:px-6 md:px-8 py-6"
            >
              {currentView === 'dashboard' && <Dashboard trades={trades} onImport={handleImport} onSetView={setCurrentView} />}
              {currentView === 'connections' && <ConnectionsView />}
              {currentView === 'markets' && <Markets />}
              {currentView === 'market-news' && <MarketNews />}
              {currentView === 'sessions' && <MarketSessions />}
              {currentView === 'prop-firm' && <PropFirmTracker trades={trades} onAddTrade={handleAddTrade} onUpdateTrade={handleUpdateTrade} onDeleteTrade={handleDeleteTrade} />}
              {currentView === 'strategy-analytics' && <StrategyAnalytics trades={trades} onUpdateTrade={handleUpdateTrade} />}
              {currentView === 'calendar' && <PerformanceCalendar trades={trades} sentiments={sentiments} />}
              {currentView === 'trade-review' && <TradeReview trades={trades} onUpdateTrade={handleUpdateTrade} onAddTrade={handleAddTrade} />}
              {currentView === 'activity-log' && <ActivityLog trades={trades} />}
              {currentView === 'tasks' && <TasksManager tasks={tasks} onAddTask={addTask} onUpdateTask={updateTask} onDeleteTask={deleteTask} />}
              {currentView === 'replay' && <BacktestReplay />}
              {currentView === 'simulator' && <Simulator trades={trades} />}
              {currentView === 'calculator' && <Calculator />}
              {currentView === 'ai-coach' && <AICoach trades={trades} />}
              {currentView === 'whale-algo' && <BotBuilder />}
              {currentView === 'orderflow' && <Orderflow />}
              {currentView === 'ai-analyst' && <AIAnalyst />}
              {currentView === 'settings' && <Settings />}
              {currentView === 'premium' && <PremiumHub activeAsset="BTC/USDT" />}
              {currentView === 'price-alerts' && (
                <PriceAlerts 
                  priceAlerts={priceAlerts} 
                  addPriceAlert={addPriceAlert} 
                  updatePriceAlert={updatePriceAlert} 
                  deletePriceAlert={deletePriceAlert} 
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
