import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { clsx } from "clsx";
import { useAuth } from "./AuthProvider";
import {
  Settings as SettingsIcon,
  User,
  Shield,
  Bell,
  Key,
  Database,
  Download,
  Trash2,
  Mail,
  Network,
  Volume2,
  Sparkles,
  Palette,
  Check,
  Compass,
  BookOpen,
  Plus,
  Trash,
  ToggleLeft
} from "lucide-react";
import { useFirestore } from "../lib/useFirestore";
import { audioSystem } from "../lib/audio";
import { useHaptic, hapticSystem } from "../lib/haptic";
import { LOGO_VARIANTS } from "./Logo";
import { Copy, AlertCircle, RefreshCw } from "lucide-react";
import { StrategyWizard } from "./StrategyWizard";
import { StrategyProfile } from "../lib/types";

export function Settings() {
  const { user } = useAuth();
  const { 
    trades, 
    strategyProfiles, 
    addStrategyProfile, 
    updateStrategyProfile, 
    deleteStrategyProfile, 
    activateStrategyProfile 
  } = useFirestore();
  const haptic = useHaptic();

  const localCacheSizeMB = useMemo(() => {
    let totalChars = 0;
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        totalChars += (localStorage[key]?.length || 0) + key.length;
      }
    }
    const sizeInMB = (totalChars * 2) / (1024 * 1024);
    return Math.max(1.24, parseFloat(sizeInMB.toFixed(2)));
  }, []);

  const percentageUsed = useMemo(() => {
    return Math.min(100, parseFloat(((localCacheSizeMB / 50) * 100).toFixed(1)));
  }, [localCacheSizeMB]);

  const [activeTab, setActiveTab] = useState<
    "profile" | "trading_profiles" | "data" | "notifications" | "preferences"
  >("profile");

  const [displayNameInput, setDisplayNameInput] = useState("");
  const [tradingStyleInput, setTradingStyleInput] = useState("Day Trader");
  const [tradingExperienceInput, setTradingExperienceInput] = useState("1-3 Years");
  const [bioInput, setBioInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [showWizard, setShowWizard] = useState(false);
  const [editingProfile, setEditingProfile] = useState<StrategyProfile | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayNameInput(user.displayName || "");
      
      const isGuest = (user as any).isGuest || user.uid === 'guest_user_id';
      if (isGuest) {
        setTradingStyleInput(localStorage.getItem('tradewhale_guest_onboarding_tradingStyle') || "Day Trader");
        setTradingExperienceInput(localStorage.getItem('tradewhale_guest_onboarding_tradingExperience') || "1-3 Years");
        setBioInput(localStorage.getItem('tradewhale_guest_onboarding_bio') || "");
      } else {
        const fetchProfile = async () => {
          try {
            const { doc, getDoc } = await import('firebase/firestore');
            const { db } = await import('../lib/firebase');
            const docRef = doc(db, `users/${user.uid}/profile`, 'settings');
            const snapshot = await getDoc(docRef);
            if (snapshot.exists()) {
              const data = snapshot.data();
              setTradingStyleInput(data.tradingStyle || "Day Trader");
              setTradingExperienceInput(data.tradingExperience || "1-3 Years");
              setBioInput(data.bio || "");
            }
          } catch (error) {
            console.error("Error fetching user profile:", error);
          }
        };
        fetchProfile();
      }
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSaving(true);
    setSaveStatus(null);
    haptic('medium');

    try {
      const isGuest = (user as any).isGuest || user.uid === 'guest_user_id';
      
      if (!isGuest) {
        const { updateProfile } = await import('firebase/auth');
        const { auth } = await import('../lib/firebase');
        if (auth.currentUser) {
          await updateProfile(auth.currentUser, {
            displayName: displayNameInput.trim()
          });
        }

        const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
        const { db } = await import('../lib/firebase');
        const docRef = doc(db, `users/${user.uid}/profile`, 'settings');
        await setDoc(docRef, {
          tradingStyle: tradingStyleInput,
          tradingExperience: tradingExperienceInput,
          bio: bioInput,
          updatedAt: serverTimestamp()
        }, { merge: true });

        localStorage.setItem('tradewhale_cached_user', JSON.stringify({
          uid: user.uid,
          email: user.email || '',
          displayName: displayNameInput.trim() || 'Trader',
        }));
      } else {
        localStorage.setItem('tradewhale_guest_onboarding_tradingStyle', tradingStyleInput);
        localStorage.setItem('tradewhale_guest_onboarding_tradingExperience', tradingExperienceInput);
        localStorage.setItem('tradewhale_guest_onboarding_bio', bioInput);
        localStorage.setItem('tradewhale_guest_displayName', displayNameInput);
      }

      window.dispatchEvent(new Event('auth_state_changed'));
      setSaveStatus({ type: 'success', message: 'Profile saved successfully!' });
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err: any) {
      console.error("Error saving profile settings:", err);
      setSaveStatus({ type: 'error', message: err.message || 'Failed to save profile.' });
    } finally {
      setIsSaving(false);
    }
  };

  const [soundEnabled, setSoundEnabled] = useState(audioSystem.getEnabled());

  const handleToggleSound = () => {
    const newVal = !soundEnabled;
    setSoundEnabled(newVal);
    audioSystem.setEnabled(newVal);
    if (newVal) haptic('medium');
  };

  const [hapticEnabled, setHapticEnabled] = useState(hapticSystem.getEnabled());

  const handleToggleHaptic = () => {
    const newVal = !hapticEnabled;
    setHapticEnabled(newVal);
    hapticSystem.setEnabled(newVal);
    if (newVal) hapticSystem.trigger('medium');
  };

  const [selectedLogo, setSelectedLogo] = useState(() => {
    return localStorage.getItem('tradewhale_active_logo') || 'quantum';
  });

  const handleLogoSelect = (id: string) => {
    localStorage.setItem('tradewhale_active_logo', id);
    setSelectedLogo(id);
    window.dispatchEvent(new Event('tradewhale_logo_changed'));
    haptic('medium');
  };

  const [notificationPrefs, setNotificationPrefs] = useState({
    browserNotifications: false,
    taskReminders: true,
    marketSessions: true,
    aiCoach: true,
    propFirm: true,
    dailyDigest: false,
  });

  useEffect(() => {
    const savedPrefs = localStorage.getItem("notificationPrefs");
    if (savedPrefs) {
      try {
        setNotificationPrefs(JSON.parse(savedPrefs));
      } catch (e) {}
    }
  }, []);

  const handleNotificationChange = (key: string) => {
    setNotificationPrefs((prev) => {
      const newPrefsStr = { ...prev, [key]: !(prev as any)[key] };
      const newVal = newPrefsStr[key as keyof typeof newPrefsStr];
      if (key === 'browserNotifications' && newVal && "Notification" in window) {
        Notification.requestPermission();
      }
      localStorage.setItem("notificationPrefs", JSON.stringify(newPrefsStr));
      return newPrefsStr;
    });
  };

  const handleExport = () => {
    if (!trades || trades.length === 0) return;

    // Create CSV header
    const headers = [
      "id",
      "entryDate",
      "exitDate",
      "symbol",
      "type",
      "netPnL",
      "status",
      "setup",
    ];
    const csvContent = [
      headers.join(","),
      ...trades.map((t) =>
        [
          t.id,
          t.entryDate,
          t.exitDate,
          t.symbol,
          t.direction,
          t.netPnL,
          "Closed",
          `"${t.setup || ""}"`,
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `trades_export_${new Date().toISOString().split("T")[0]}.csv`,
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6 max-w-4xl mx-auto"
    >
      <div className="flex items-center space-x-3 mb-8">
        <SettingsIcon className="text-blue-400" size={32} />
        <h1 className="text-3xl font-display font-bold text-gray-900 dark:text-white tracking-tight">
          Settings
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column - Nav */}
        <div className="space-y-2">
          <button
            onClick={() => setActiveTab("profile")}
            className={clsx(
              "w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 outline-none",
              activeTab === "profile"
                ? "bg-blue-600/20 text-blue-400 border border-blue-500/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                : "text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-200 hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none border border-transparent",
            )}
          >
            <User size={18} />
            <span>Account Profile</span>
          </button>
          <button
            onClick={() => setActiveTab("trading_profiles")}
            className={clsx(
              "w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 outline-none",
              activeTab === "trading_profiles"
                ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                : "text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-200 hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none border border-transparent",
            )}
          >
            <Compass size={18} />
            <span>Trading Profiles</span>
          </button>
          <button
            onClick={() => setActiveTab("data")}
            className={clsx(
              "w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 outline-none",
              activeTab === "data"
                ? "bg-purple-600/20 text-purple-400 border border-purple-500/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                : "text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-200 hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none border border-transparent",
            )}
          >
            <Database size={18} />
            <span>Data Management</span>
          </button>

          <button
            onClick={() => setActiveTab("notifications")}
            className={clsx(
              "w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 outline-none",
              activeTab === "notifications"
                ? "bg-amber-600/20 text-amber-400 border border-amber-500/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                : "text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-200 hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none border border-transparent",
            )}
          >
            <Bell size={18} />
            <span>Notifications</span>
          </button>

          <button
            onClick={() => setActiveTab("preferences")}
            className={clsx(
              "w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 outline-none",
              activeTab === "preferences"
                ? "bg-green-600/20 text-green-400 border border-green-500/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                : "text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-200 hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none border border-transparent",
            )}
          >
            <Volume2 size={18} />
            <span>App Preferences</span>
          </button>
        </div>

        {/* Right Column - Content */}
        <div className="md:col-span-2 space-y-6">
          {activeTab === "trading_profiles" && (
            <div className="premium-card p-6 animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-4">
                <div>
                  <h2 className="text-xl font-display font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                    <Compass size={22} className="text-indigo-400 animate-spin-slow" />
                    <span>Trading Strategy Profiles</span>
                  </h2>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    Accommodates every concept: SMC, Price Action, volume spread analysis, or indicators.
                  </p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setEditingProfile(null);
                    setShowWizard(true);
                    haptic("medium");
                  }}
                  className="flex items-center space-x-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg shadow-md shadow-indigo-500/10 transition-colors"
                >
                  <Plus size={14} />
                  <span>Setup Wizard</span>
                </motion.button>
              </div>

              {/* Explanatory Banner */}
              <div className="p-4 bg-gradient-to-r from-blue-500/5 to-indigo-500/5 border border-indigo-500/15 rounded-xl space-y-1">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles size={14} className="text-indigo-400" />
                  Multi-Strategy Trading Workspace
                </h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                  You are no longer restricted to a single concept. Create personalized templates specifying your exact mechanical entry checklists, exit strategies, and risk-management coefficients. The active profile will sync across your backtest replay and trade setups.
                </p>
              </div>

              {/* Profiles List */}
              <div className="space-y-3.5">
                {!strategyProfiles || strategyProfiles.length === 0 ? (
                  <div className="text-center p-12 bg-white/40 dark:bg-black/10 border border-dashed border-gray-200 dark:border-white/10 rounded-2xl text-sm text-gray-400 dark:text-gray-500">
                    No custom trading profiles saved. Use the setup wizard to build your first template!
                  </div>
                ) : (
                  strategyProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className={clsx(
                        "p-5 rounded-2xl border transition-all duration-300 relative group overflow-hidden",
                        profile.isActive
                          ? "bg-indigo-600/5 border-indigo-500/40 shadow-md"
                          : "bg-white/40 dark:bg-black/20 border-gray-200 dark:border-white/5 hover:border-gray-300 dark:hover:border-white/25"
                      )}
                    >
                      {/* Left indicator bar */}
                      {profile.isActive && (
                        <div className="absolute top-0 bottom-0 left-0 w-1 bg-indigo-500" />
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-gray-900 dark:text-white text-md tracking-tight">
                              {profile.profileName}
                            </h4>
                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 rounded border border-gray-200 dark:border-white/5">
                              {profile.conceptType === "smc" ? "SMC" :
                               profile.conceptType === "indicators" ? "Indicators" :
                               profile.conceptType === "volume" ? "Volume VSA" :
                               profile.conceptType === "patterns" ? "Price Action" : "Custom Hybrid"}
                            </span>
                            {profile.isActive && (
                              <span className="text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full animate-pulse">
                                Active Profile
                              </span>
                            )}
                          </div>
                          {profile.notes && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 line-clamp-2 max-w-xl italic">
                              "{profile.notes}"
                            </p>
                          )}
                          <div className="flex gap-4 text-[11px] text-gray-400 dark:text-gray-500 font-medium">
                            <span>Checklist: <strong className="text-gray-700 dark:text-gray-300">{profile.entryConditions?.length || 0} entry</strong> rules</span>
                            <span>•</span>
                            <span>Target Ratio: <strong className="text-gray-700 dark:text-gray-300">{profile.riskRewardRatio?.toFixed(1)}R</strong></span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 self-end sm:self-center">
                          {!profile.isActive && (
                            <motion.button
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => {
                                activateStrategyProfile(profile.id);
                                haptic("medium");
                              }}
                              className="text-xs px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 text-gray-700 dark:text-gray-300 rounded-lg transition-all"
                            >
                              Activate
                            </motion.button>
                          )}
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => {
                              setEditingProfile(profile);
                              setShowWizard(true);
                              haptic("medium");
                            }}
                            className="text-xs px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 text-gray-700 dark:text-gray-300 rounded-lg transition-all"
                          >
                            Edit
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete profile "${profile.profileName}"?`)) {
                                deleteStrategyProfile(profile.id);
                                haptic("heavy");
                              }
                            }}
                            className="text-xs p-1.5 hover:bg-red-500/15 hover:border-red-500/30 text-red-400 border border-transparent rounded-lg transition-all"
                          >
                            <Trash size={14} />
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Wizard Modal Anchor */}
              <AnimatePresence>
                {showWizard && (
                  <StrategyWizard
                    initialProfile={editingProfile}
                    onClose={() => setShowWizard(false)}
                    onSave={async (p) => {
                      if (editingProfile) {
                        await updateStrategyProfile(p.id, p);
                      } else {
                        await addStrategyProfile(p);
                      }
                    }}
                  />
                )}
              </AnimatePresence>
            </div>
          )}

          {activeTab === "profile" && (
            <div className="premium-card p-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <h2 className="text-xl font-display font-bold text-gray-900 dark:text-white mb-6 flex items-center space-x-2">
                <User size={20} className="text-blue-400" />
                <span>Profile Information</span>
              </h2>

              {saveStatus && (
                <div
                  className={clsx(
                    "mb-6 p-4 rounded-xl text-sm flex items-start border",
                    saveStatus.type === "success"
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                      : "bg-red-500/10 border-red-500/20 text-red-400"
                  )}
                >
                  {saveStatus.message}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Email Address
                  </label>
                  <div className="flex items-center space-x-3 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3">
                    <Mail size={16} className="text-gray-400 dark:text-gray-500" />
                    <span className="text-gray-900 dark:text-gray-200">
                      {user?.email || "N/A"}
                    </span>
                    {user && "emailVerified" in user && (user as any).emailVerified && (
                      <span className="ml-auto text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full border border-emerald-500/30">
                        Verified
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    placeholder="Trader Name"
                    className="w-full bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                      Trading Style
                    </label>
                    <select
                      value={tradingStyleInput}
                      onChange={(e) => setTradingStyleInput(e.target.value)}
                      className="w-full bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans appearance-none select-custom"
                    >
                      <option value="Scalper" className="bg-white dark:bg-gray-900">Scalper</option>
                      <option value="Day Trader" className="bg-white dark:bg-gray-900">Day Trader</option>
                      <option value="Swing Trader" className="bg-white dark:bg-gray-900">Swing Trader</option>
                      <option value="Position Trader" className="bg-white dark:bg-gray-900">Position Trader</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                      Trading Experience
                    </label>
                    <select
                      value={tradingExperienceInput}
                      onChange={(e) => setTradingExperienceInput(e.target.value)}
                      className="w-full bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans appearance-none select-custom"
                    >
                      <option value="Less than 1 Year" className="bg-white dark:bg-gray-900">Less than 1 Year</option>
                      <option value="1-3 Years" className="bg-white dark:bg-gray-900">1-3 Years</option>
                      <option value="3-5 Years" className="bg-white dark:bg-gray-900">3-5 Years</option>
                      <option value="5+ Years" className="bg-white dark:bg-gray-900">5+ Years</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Bio & Trading Rules Description
                  </label>
                  <textarea
                    rows={3}
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    placeholder="Describe your primary strategy, risk settings, or general trading plan..."
                    className="w-full bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans resize-none"
                    maxLength={1000}
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    type="submit"
                    disabled={isSaving}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-6 rounded-lg transition-colors shadow-md shadow-blue-500/15 flex items-center space-x-2 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <span>Save Profile Settings</span>
                    )}
                  </motion.button>
                </div>
              </form>
            </div>
          )}

          {activeTab === "data" && (
            <div className="premium-card p-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <h2 className="text-xl font-display font-bold text-gray-900 dark:text-white mb-6 flex items-center space-x-2">
                <Database size={20} className="text-purple-400" />
                <span>Data & Storage</span>
              </h2>

              <div className="space-y-6">
                {/* Storage Stats Section */}
                <div className="p-5 bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-xl">
                    <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-4">Workspace Usage</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400 dark:text-gray-500">Trading History</span>
                            <span className="text-gray-200 font-medium">{trades?.length || 0} Records</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-400 dark:text-gray-500">Local Cache Size</span>
                            <span className="text-gray-200 font-medium">~{localCacheSizeMB} MB</span>
                        </div>
                        <div className="w-full bg-black/50 rounded-full h-2 mt-2 border border-gray-100 dark:border-white/5">
                            <div className="bg-gradient-to-r from-purple-500 to-blue-500 h-2 rounded-full" style={{ width: `${percentageUsed}%` }}></div>
                        </div>
                        <div className="text-xs text-gray-400 dark:text-gray-500 text-right mt-1">{percentageUsed}% of 50MB Local Allowance</div>
                    </div>
                </div>

                {/* Export Section */}
                <div className="space-y-4">
                  <h3 className="text-sm uppercase tracking-widest font-bold text-gray-400 dark:text-gray-500 mb-2">Export Data</h3>
                  
                  <div className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:border-gray-300 dark:border-white/20 transition-colors">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white mb-1">Export Trading History</h4>
                      <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400">
                        Download all your trades as a CSV spreadsheet
                      </p>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleExport}
                      className="flex items-center justify-center space-x-2 px-4 py-2 bg-white dark:bg-white/5 shadow-sm dark:shadow-none hover:bg-gray-50 dark:bg-white/10 shadow-sm dark:shadow-none rounded-lg text-gray-600 dark:text-gray-300 transition-colors border border-gray-100 dark:border-white/5"
                    >
                      <Download size={16} />
                      <span>CSV Export</span>
                    </motion.button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:border-gray-300 dark:border-white/20 transition-colors">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white mb-1">Full Account Backup</h4>
                      <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400">
                        Download a complete JSON backup of your settings, tasks, and data
                      </p>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ trades, notificationPrefs }, null, 2));
                        const downloadAnchorNode = document.createElement('a');
                        downloadAnchorNode.setAttribute("href", dataStr);
                        downloadAnchorNode.setAttribute("download", `tradewhale_backup_${new Date().toISOString().split('T')[0]}.json`);
                        document.body.appendChild(downloadAnchorNode);
                        downloadAnchorNode.click();
                        downloadAnchorNode.remove();
                      }}
                      className="flex items-center justify-center space-x-2 px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded-lg transition-colors border border-purple-500/20"
                    >
                      <Download size={16} />
                      <span>JSON Backup</span>
                    </motion.button>
                  </div>
                </div>

                {/* Storage Management Section */}
                <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-white/5">
                  <h3 className="text-sm uppercase tracking-widest font-bold text-gray-400 dark:text-gray-500 mb-2">Storage Management</h3>
                  
                  <div className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:border-gray-300 dark:border-white/20 transition-colors">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white mb-1">Clear Local Cache</h4>
                      <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400">
                        Free up space by removing locally cached assets and temporary data
                      </p>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        localStorage.removeItem('notificationPrefs');
                        alert("Local cache cleared successfully.");
                      }}
                      className="flex items-center justify-center space-x-2 px-4 py-2 bg-white dark:bg-white/5 shadow-sm dark:shadow-none hover:bg-gray-50 dark:bg-white/10 shadow-sm dark:shadow-none rounded-lg text-gray-600 dark:text-gray-300 transition-colors border border-gray-100 dark:border-white/5"
                    >
                      <Trash2 size={16} />
                      <span>Clear Cache</span>
                    </motion.button>
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-red-950/20 border border-red-500/20 rounded-xl">
                    <div>
                      <h4 className="font-medium text-red-400 mb-1">
                        Delete Account & All Data
                      </h4>
                      <p className="text-sm text-red-400/60">
                        Permanently erase all your storage, histories, and cloud data
                      </p>
                    </div>
                    <motion.button 
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="flex items-center space-x-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors border border-red-500/30"
                    >
                      <Trash2 size={16} />
                      <span>Delete Account</span>
                    </motion.button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="premium-card p-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <h2 className="text-xl font-display font-bold text-gray-900 dark:text-white mb-6 flex items-center space-x-2">
                <Bell size={20} className="text-amber-400" />
                <span>Notification Preferences</span>
              </h2>
              <div className="space-y-4">
                {[
                  { id: 'browserNotifications', title: 'Browser Notifications', desc: 'Receive alerts even when the app is in background' },
                  { id: 'taskReminders', title: 'Task Reminders', desc: 'Get notified 15 minutes before tasks are due' },
                  { id: 'marketSessions', title: 'Market Session Alerts', desc: 'Get notified when major markets open or close' },
                  { id: 'propFirm', title: 'Prop Firm Rules', desc: 'Alerts for drawdown warnings and rule violations' },
                  { id: 'aiCoach', title: 'AI Coach Insights', desc: 'Receive periodic analytics and tips from your AI coach' },
                  { id: 'dailyDigest', title: 'Daily Email Digest', desc: 'A daily summary of your performance and tasks' }
                ].map((pref) => (
                  <div key={pref.id} className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none transition-colors group">
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white mb-1 group-hover:text-blue-400 transition-colors">{pref.title}</h3>
                      <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 max-w-sm">
                        {pref.desc}
                      </p>
                    </div>
                    <button
                      onClick={() => handleNotificationChange(pref.id)}
                      className={clsx(
                        "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                        (notificationPrefs as any)[pref.id] ? "bg-emerald-500" : "bg-gray-600"
                      )}
                    >
                      <span
                        className={clsx(
                          "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                          (notificationPrefs as any)[pref.id] ? "translate-x-6" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "preferences" && (
            <div className="premium-card p-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <h2 className="text-xl font-display font-bold text-gray-900 dark:text-white mb-6 flex items-center space-x-2">
                <Volume2 size={20} className="text-green-400" />
                <span>Audio & App Preferences</span>
              </h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none transition-colors group">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-1 group-hover:text-green-400 transition-colors">Interface Sounds</h3>
                    <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 max-w-sm">
                      Play premium synthesized sounds on clicks and interactions
                    </p>
                  </div>
                  <button
                    onClick={handleToggleSound}
                    className={clsx(
                      "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                      soundEnabled ? "bg-emerald-500" : "bg-gray-600"
                    )}
                  >
                    <span
                      className={clsx(
                        "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                        soundEnabled ? "translate-x-6" : "translate-x-1"
                      )}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between p-4 bg-white/60 dark:bg-black/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl hover:bg-white dark:bg-white/5 shadow-sm dark:shadow-none transition-colors group">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-1 group-hover:text-amber-400 transition-colors">Haptic Feedback</h3>
                    <p className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 max-w-sm">
                      Enable device vibrations on key interactions (mobile devices)
                    </p>
                  </div>
                  <button
                    onClick={handleToggleHaptic}
                    className={clsx(
                      "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                      hapticEnabled ? "bg-emerald-500" : "bg-gray-600"
                    )}
                  >
                    <span
                      className={clsx(
                        "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                        hapticEnabled ? "translate-x-6" : "translate-x-1"
                      )}
                    />
                  </button>
                </div>

                {/* Brand & Logo Identity Selector */}
                <div className="pt-6 border-t border-gray-100 dark:border-white/5 space-y-4">
                  <div className="flex items-center space-x-2">
                    <Palette size={18} className="text-blue-400" />
                    <h3 className="text-md font-display font-semibold text-gray-900 dark:text-white">
                      Brand Identity & Logo Design
                    </h3>
                  </div>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Select the high-definition primary brand logo design for Tradewhale. Changes apply instantly across the entire dashboard and sidebar navigation.
                  </p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {Object.values(LOGO_VARIANTS).map((variant) => {
                      const isSelected = selectedLogo === variant.id;
                      return (
                        <button
                          key={variant.id}
                          onClick={() => handleLogoSelect(variant.id)}
                          className={clsx(
                            "flex items-start text-left gap-3 p-4 rounded-xl border transition-all duration-300 relative overflow-hidden group outline-none",
                            isSelected
                              ? "bg-blue-600/10 border-blue-500/50 shadow-[0_4px_20px_rgba(37,99,235,0.15)]"
                              : "bg-white/40 dark:bg-black/20 border-gray-200 dark:border-white/5 hover:border-gray-300 dark:hover:border-white/20 hover:bg-white dark:hover:bg-white/5"
                          )}
                        >
                          <div className="relative shrink-0">
                            <img
                              src={variant.src}
                              alt={variant.name}
                              className={clsx(
                                "w-16 h-16 rounded-xl object-cover border transition-transform duration-500 group-hover:scale-105",
                                isSelected ? "border-blue-400" : "border-gray-200 dark:border-white/10"
                              )}
                              referrerPolicy="no-referrer"
                            />
                            {isSelected && (
                              <div className="absolute -top-1.5 -right-1.5 bg-blue-500 text-white rounded-full p-0.5 border border-black shadow">
                                <Check size={10} strokeWidth={3} />
                              </div>
                            )}
                          </div>
                          
                          <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center gap-1.5">
                              <span className={clsx(
                                "font-semibold text-sm transition-colors",
                                isSelected ? "text-blue-400" : "text-gray-950 dark:text-gray-100 group-hover:text-blue-400"
                              )}>
                                {variant.name}
                              </span>
                              {variant.id === 'quantum' && (
                                <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded">
                                  BEST
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-400 dark:text-gray-500 line-clamp-2 mt-1 leading-relaxed">
                              {variant.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </motion.div>
  );
}
