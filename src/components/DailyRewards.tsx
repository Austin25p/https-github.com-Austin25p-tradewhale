import React, { useState, useEffect } from 'react';
import { Sparkles, Trophy, Calendar, Zap, AlertCircle, Coins, Flame, CheckCircle, ChevronRight, Lock, Target, TrendingUp, Compass, Smile, Award, Activity, ShieldCheck, HelpCircle, RefreshCw, ShoppingBag, Paintbrush, Wrench, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserGamification, Trade, DailySentiment } from '../lib/types';
import { format, differenceInDays, parseISO, subDays } from 'date-fns';
import { useHaptic } from '../lib/haptic';
import { audioSystem } from '../lib/audio';

interface DailyRewardsProps {
  gamification: UserGamification;
  updateGamification: (updated: UserGamification) => Promise<void>;
  trades: Trade[];
  sentiments: Record<string, DailySentiment>;
  isOpen: boolean;
  onClose: () => void;
}

export interface TokenTransaction {
  id: string;
  type: 'earn' | 'spend';
  amount: number;
  reason: string;
  timestamp: string;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: any;
  color: string;
  xpReward: number;
  tokenReward: number;
  checkFn: (stats: { trades: Trade[], sentiments: Record<string, DailySentiment>, currentStreak: number, longestStreak: number, whaleTokens: number }) => boolean;
}

// 7-day reward structure
const WEEKLY_REWARDS = [
  { day: 1, xp: 50, tokens: 5, label: "Day 1" },
  { day: 2, xp: 80, tokens: 8, label: "Day 2" },
  { day: 3, xp: 120, tokens: 12, label: "Day 3" },
  { day: 4, xp: 150, tokens: 15, label: "Day 4" },
  { day: 5, xp: 200, tokens: 20, label: "Day 5" },
  { day: 6, xp: 250, tokens: 25, label: "Day 6" },
  { day: 7, xp: 500, tokens: 50, label: "Day 7", mega: true },
];

export interface ShopItem {
  id: string;
  title: string;
  description: string;
  cost: number;
  type: 'theme' | 'tool' | 'badge';
  icon: any;
  color: string;
}

const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'badge-poseidon',
    title: "Poseidon's Gaze Badge",
    description: "An ancient sea deity's aura displaying exclusive blue status credentials across your cards.",
    cost: 15,
    type: 'badge',
    icon: ShieldCheck,
    color: 'from-blue-400 to-cyan-500 text-blue-500 bg-blue-500/10 border-blue-500/20'
  },
  {
    id: 'theme-deep-emerald',
    title: "Deep Sea Emerald Theme",
    description: "Saturates your trade panel in an eye-friendly, luxurious emerald-green bioluminescent glow.",
    cost: 20,
    type: 'theme',
    icon: Paintbrush,
    color: 'from-emerald-400 to-teal-500 text-emerald-500 bg-emerald-500/10 border-emerald-500/20'
  },
  {
    id: 'theme-sunset-coral',
    title: "Sunset Coral Theme",
    description: "Bathes your entire layout in warm crimson coral reef gradients, beautiful for evening focus.",
    cost: 25,
    type: 'theme',
    icon: Paintbrush,
    color: 'from-orange-400 to-rose-500 text-rose-500 bg-rose-500/10 border-rose-500/20'
  },
  {
    id: 'theme-midnight-abyss',
    title: "Midnight Abyss Theme",
    description: "Deep obsidian theme with dark neon purple accents, mimicking the twilight trenches.",
    cost: 35,
    type: 'theme',
    icon: Paintbrush,
    color: 'from-purple-400 to-indigo-500 text-indigo-500 bg-indigo-500/10 border-indigo-500/20'
  },
  {
    id: 'tool-kelly-optimizer',
    title: "Kelly Optimizer Pro",
    description: "Unlocks a premium Kelly Criterion position size planning formula inside your Calculator module.",
    cost: 40,
    type: 'tool',
    icon: Wrench,
    color: 'from-amber-400 to-orange-500 text-amber-500 bg-amber-500/10 border-amber-500/20'
  }
];

export function DailyRewards({
  gamification,
  updateGamification,
  trades,
  sentiments,
  isOpen,
  onClose,
}: DailyRewardsProps) {
  const haptic = useHaptic();
  const [activeTab, setActiveTab] = useState<'daily' | 'stakes' | 'achievements' | 'shop' | 'history'>('daily');
  const [claiming, setClaiming] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // Shop state loaded relative to user ID
  const [purchasedItems, setPurchasedItems] = useState<string[]>(() => {
    const key = `tradewhale_shop_purchased_${gamification.userId || 'guest'}`;
    const cached = localStorage.getItem(key);
    return cached ? JSON.parse(cached) : ['default'];
  });

  const [equippedTheme, setEquippedTheme] = useState<string>(() => {
    const key = `tradewhale_equipped_theme_${gamification.userId || 'guest'}`;
    const cached = localStorage.getItem(key);
    return cached || 'default';
  });

  // Milestone Celebration State
  const [celebratedBadge, setCelebratedBadge] = useState<BadgeDefinition | null>(null);

  // Active user active stakes state cached locally per user
  const [activeStakes, setActiveStakes] = useState<{
    greenDay?: { active: boolean, stakedAmount: number, dateStr: string, claimed: boolean },
    discipline?: { active: boolean, stakedAmount: number, dateStr: string, claimed: boolean },
    activeTrader?: { active: boolean, stakedAmount: number, dateStr: string, claimed: boolean },
  }>(() => {
    const key = `tradewhale_active_stakes_${gamification.userId || 'guest'}`;
    const cached = localStorage.getItem(key);
    return cached ? JSON.parse(cached) : {};
  });

  // Token Activity History local state cached per user
  const [tokenHistory, setTokenHistory] = useState<TokenTransaction[]>(() => {
    const key = `tradewhale_token_history_${gamification.userId || 'guest'}`;
    const cached = localStorage.getItem(key);
    if (cached) {
      try { return JSON.parse(cached); } catch(e) { return []; }
    }
    // Default initial transactions to feel fully alive and instantly functional
    const defaultTx: TokenTransaction[] = [
      { id: 'tx-1', type: 'earn', amount: 15, reason: 'Onboarding Welcome Pack', timestamp: subDays(new Date(), 2).toISOString() },
      { id: 'tx-2', type: 'earn', amount: 10, reason: 'First Swim Milestone Unlocked', timestamp: subDays(new Date(), 1).toISOString() }
    ];
    return defaultTx;
  });

  // Whale Shop Filter & Search State
  const [shopCategoryFilter, setShopCategoryFilter] = useState<'all' | 'theme' | 'tool' | 'badge'>('all');
  const [shopSearchQuery, setShopSearchQuery] = useState('');

  // Derived filtered items
  const filteredShopItems = SHOP_ITEMS.filter((item) => {
    const matchesCategory = shopCategoryFilter === 'all' || item.type === shopCategoryFilter;
    const matchesSearch = item.title.toLowerCase().includes(shopSearchQuery.toLowerCase()) ||
                          item.description.toLowerCase().includes(shopSearchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const showClassicTheme = (shopCategoryFilter === 'all' || shopCategoryFilter === 'theme') && 
    ('Oceanic Classic Theme'.toLowerCase().includes(shopSearchQuery.toLowerCase()) || 
     'The classic, ultra-sleek Tradewhale dashboard setup featuring signature blue focus hues.'.toLowerCase().includes(shopSearchQuery.toLowerCase()));

  // Sync stakes to localstorage
  useEffect(() => {
    const key = `tradewhale_active_stakes_${gamification.userId || 'guest'}`;
    localStorage.setItem(key, JSON.stringify(activeStakes));
  }, [activeStakes, gamification.userId]);

  // Sync token history to localstorage
  useEffect(() => {
    const key = `tradewhale_token_history_${gamification.userId || 'guest'}`;
    localStorage.setItem(key, JSON.stringify(tokenHistory));
  }, [tokenHistory, gamification.userId]);

  // Sync purchased items to localstorage
  useEffect(() => {
    const key = `tradewhale_shop_purchased_${gamification.userId || 'guest'}`;
    localStorage.setItem(key, JSON.stringify(purchasedItems));
  }, [purchasedItems, gamification.userId]);

  // Sync and apply equipped theme class to document element
  useEffect(() => {
    const key = `tradewhale_equipped_theme_${gamification.userId || 'guest'}`;
    localStorage.setItem(key, equippedTheme);

    // Apply the active premium theme classes
    document.documentElement.className = document.documentElement.className
      .split(' ')
      .filter(c => !c.startsWith('theme-'))
      .join(' ');

    if (equippedTheme !== 'default') {
      document.documentElement.classList.add(`theme-${equippedTheme}`);
    }
  }, [equippedTheme, gamification.userId]);

  if (!isOpen) return null;

  const xpNeeded = gamification.level * 1000;
  const xpPercent = Math.min(100, (gamification.xp / xpNeeded) * 100);

  // Determine consecutive claims and if daily is claimable
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const lastClaimDate = gamification.lastClaimedDate || '';
  
  let canClaimToday = false;
  let nextClaimDayIndex = 0; // 0 to 6 representing Day 1 to 7

  if (!lastClaimDate) {
    canClaimToday = true;
    nextClaimDayIndex = 0;
  } else {
    const lastClaim = parseISO(lastClaimDate);
    const today = parseISO(todayStr);
    const daysDiff = differenceInDays(today, lastClaim);

    if (daysDiff >= 1) {
      canClaimToday = true;
      if (daysDiff === 1) {
        nextClaimDayIndex = (gamification.currentStreak) % 7;
      } else {
        nextClaimDayIndex = 0; // Streak broken
      }
    } else {
      canClaimToday = false;
      nextClaimDayIndex = (gamification.currentStreak - 1 + 7) % 7;
      if (gamification.currentStreak === 0) nextClaimDayIndex = 0;
    }
  }

  // Record a token event to the Activity Ledger helper
  const addTokenTransaction = (type: 'earn' | 'spend', amount: number, reason: string) => {
    const newTx: TokenTransaction = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      amount,
      reason,
      timestamp: new Date().toISOString()
    };
    setTokenHistory(prev => [newTx, ...prev]);
  };

  const handleClaimDaily = async () => {
    if (!canClaimToday || claiming) return;
    haptic('medium');
    setClaiming(true);

    try {
      const reward = WEEKLY_REWARDS[nextClaimDayIndex];
      let newStreak = 1;
      let newLongest = gamification.longestStreak;

      if (lastClaimDate) {
        const lastClaim = parseISO(lastClaimDate);
        const today = parseISO(todayStr);
        const daysDiff = differenceInDays(today, lastClaim);

        if (daysDiff === 1) {
          newStreak = gamification.currentStreak + 1;
        }
      }

      if (newStreak > newLongest) {
        newLongest = newStreak;
      }

      let newXP = gamification.xp + reward.xp;
      let newLevel = gamification.level;
      let totalXPNeeded = newLevel * 1000;

      while (newXP >= totalXPNeeded) {
        newXP -= totalXPNeeded;
        newLevel += 1;
        totalXPNeeded = newLevel * 1000;
      }

      const updated: UserGamification = {
        ...gamification,
        xp: newXP,
        level: newLevel,
        whaleTokens: gamification.whaleTokens + reward.tokens,
        currentStreak: newStreak,
        longestStreak: newLongest,
        lastClaimedDate: todayStr,
        updatedAt: new Date().toISOString(),
      };

      await updateGamification(updated);
      audioSystem.play('success');
      addTokenTransaction('earn', reward.tokens, `Daily Claim - ${reward.label}`);
      setClaimSuccess(`Claimed Daily Reward: +${reward.xp} XP and +${reward.tokens} Whale Tokens! 🐋`);
      setTimeout(() => setClaimSuccess(null), 4000);
    } catch (e) {
      console.error(e);
    } finally {
      setClaiming(false);
    }
  };

  // Badge / Milestones definition
  const BADGES: BadgeDefinition[] = [
    {
      id: 'first_swim',
      title: 'First Swim',
      description: 'Logged your very first trade into the system ledger.',
      icon: Compass,
      color: 'from-emerald-400 to-teal-500 text-teal-600 dark:text-teal-400',
      xpReward: 100,
      tokenReward: 10,
      checkFn: ({ trades }) => trades.length >= 1
    },
    {
      id: 'moby_dick',
      title: 'Moby Dick Yield',
      description: 'Achieved an R-multiple yield profit of 3.0x or higher.',
      icon: TrendingUp,
      color: 'from-amber-400 to-orange-500 text-orange-600 dark:text-orange-400',
      xpReward: 250,
      tokenReward: 25,
      checkFn: ({ trades }) => trades.some(t => t.rMultiple >= 3.0)
    },
    {
      id: 'streak_10',
      title: '10-Day Streak',
      description: 'Maintained a consecutive active check-in streak of 10 days.',
      icon: Flame,
      color: 'from-red-400 to-orange-600 text-red-500 dark:text-red-400',
      xpReward: 400,
      tokenReward: 40,
      checkFn: ({ currentStreak, longestStreak }) => Math.max(currentStreak, longestStreak) >= 10
    },
    {
      id: 'high_win_rate',
      title: 'High Win Rate',
      description: 'Achieved an elite win rate of 65% or higher on at least 5 logged trades.',
      icon: Trophy,
      color: 'from-yellow-400 to-amber-600 text-yellow-600 dark:text-yellow-400',
      xpReward: 300,
      tokenReward: 30,
      checkFn: ({ trades }) => {
        if (trades.length < 5) return false;
        const wins = trades.filter(t => t.netPnL > 0).length;
        const winRate = (wins / trades.length) * 100;
        return winRate >= 65;
      }
    },
    {
      id: 'disciplined_trader',
      title: 'Disciplined Trader',
      description: 'Logged sentiment as "Disciplined" at least 5 times with zero execution errors.',
      icon: Smile,
      color: 'from-blue-400 to-indigo-600 text-blue-600 dark:text-blue-400',
      xpReward: 350,
      tokenReward: 35,
      checkFn: ({ sentiments, trades }) => {
        // Count how many days the user logged disciplined sentiment
        const disciplinedDays = Object.values(sentiments).filter(s => s.mood === 'Disciplined').length;
        const executionErrorsCount = trades.filter(t => t.executionErrors && t.executionErrors.length > 0).length;
        return disciplinedDays >= 5 && executionErrorsCount === 0;
      }
    },
    {
      id: 'hundred_trades',
      title: '100 Trades Logged',
      description: 'Accomplished a legendary trading career milestone of 100+ logged entries.',
      icon: Award,
      color: 'from-purple-400 to-fuchsia-600 text-purple-600 dark:text-purple-400',
      xpReward: 500,
      tokenReward: 50,
      checkFn: ({ trades }) => trades.length >= 100
    }
  ];

  // Evaluate single achievement eligibility
  const checkAchievementStatus = (id: string): { completed: boolean, canClaim: boolean } => {
    const isUnlocked = gamification.unlockedAchievements.includes(id);
    if (isUnlocked) return { completed: true, canClaim: false };

    const badge = BADGES.find(b => b.id === id);
    if (!badge) return { completed: false, canClaim: false };

    const completed = badge.checkFn({
      trades,
      sentiments,
      currentStreak: gamification.currentStreak,
      longestStreak: gamification.longestStreak,
      whaleTokens: gamification.whaleTokens
    });

    return { completed, canClaim: completed && !isUnlocked };
  };

  const handleClaimAchievement = async (badge: BadgeDefinition) => {
    haptic('medium');
    let newXP = gamification.xp + badge.xpReward;
    let newLevel = gamification.level;
    let totalXPNeeded = newLevel * 1000;

    while (newXP >= totalXPNeeded) {
      newXP -= totalXPNeeded;
      newLevel += 1;
      totalXPNeeded = newLevel * 1000;
    }

    const updated: UserGamification = {
      ...gamification,
      xp: newXP,
      level: newLevel,
      whaleTokens: gamification.whaleTokens + badge.tokenReward,
      unlockedAchievements: [...gamification.unlockedAchievements, badge.id],
      updatedAt: new Date().toISOString(),
    };

    await updateGamification(updated);
    audioSystem.play('success');
    addTokenTransaction('earn', badge.tokenReward, `Milestone - ${badge.title}`);
    
    // Trigger animated celebration popup overlay!
    setCelebratedBadge(badge);
    setClaimSuccess(`Unlocked & Claimed Achievement: ${badge.title}! 🏆`);
    setTimeout(() => setClaimSuccess(null), 4000);
  };

  // Place Stakes
  const handlePlaceStake = (stakeId: 'greenDay' | 'discipline' | 'activeTrader', amount: number) => {
    if (gamification.whaleTokens < amount) return;
    haptic('medium');

    const updated: UserGamification = {
      ...gamification,
      whaleTokens: gamification.whaleTokens - amount,
      updatedAt: new Date().toISOString(),
    };

    updateGamification(updated);
    audioSystem.play('click_heavy');
    addTokenTransaction('spend', amount, `Performance Stake placed: ${stakeId}`);
    
    setActiveStakes(prev => ({
      ...prev,
      [stakeId]: {
        active: true,
        stakedAmount: amount,
        dateStr: todayStr,
        claimed: false,
      }
    }));
  };

  const handleClaimStakeOutcome = async (stakeId: 'greenDay' | 'discipline' | 'activeTrader') => {
    const activeData = activeStakes[stakeId];
    if (!activeData || !activeData.active || activeData.claimed) return;

    let isWin = false;
    let rewardMultiplier = 2.0;

    if (stakeId === 'greenDay') {
      const todayTrades = trades.filter(t => t.exitDate && t.exitDate.startsWith(activeData.dateStr));
      const totalPnL = todayTrades.reduce((sum, t) => sum + t.netPnL, 0);
      isWin = todayTrades.length > 0 && totalPnL > 0;
      rewardMultiplier = 2.0;
    } else if (stakeId === 'discipline') {
      const todaySentiment = Object.values(sentiments).find(s => s.date === activeData.dateStr);
      const todayTrades = trades.filter(t => t.exitDate && t.exitDate.startsWith(activeData.dateStr));
      const hasExecutionErrors = todayTrades.some(t => t.executionErrors && t.executionErrors.length > 0);
      isWin = todaySentiment?.mood === 'Disciplined' && !hasExecutionErrors;
      rewardMultiplier = 3.0;
    } else if (stakeId === 'activeTrader') {
      const todayTrades = trades.filter(t => t.exitDate && t.exitDate.startsWith(activeData.dateStr));
      isWin = todayTrades.length >= 3;
      rewardMultiplier = 2.5;
    }

    if (isWin) {
      haptic('heavy');
      audioSystem.play('success');
      const payout = Math.floor(activeData.stakedAmount * rewardMultiplier);
      const updated: UserGamification = {
        ...gamification,
        whaleTokens: gamification.whaleTokens + payout,
        xp: gamification.xp + 100,
        updatedAt: new Date().toISOString(),
      };
      await updateGamification(updated);
      addTokenTransaction('earn', payout, `Won Performance Stake: ${stakeId}`);
      setClaimSuccess(`Stake WON! Received ${payout} Whale Tokens and +100 XP! 🚀`);
    } else {
      haptic('light');
      audioSystem.play('error');
      setClaimSuccess(`Stake Lost. Keep practicing your strategy discipline!`);
    }

    setActiveStakes(prev => ({
      ...prev,
      [stakeId]: {
        ...prev[stakeId]!,
        claimed: true,
        active: false,
      }
    }));
    setTimeout(() => setClaimSuccess(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#060608]/60 backdrop-blur-md"
      />

      {/* Main Panel */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ type: 'spring', duration: 0.4 }}
        className="relative w-full max-w-3xl bg-white dark:bg-[#0E0E10] rounded-2xl border border-gray-100 dark:border-white/5 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Top Header Panel */}
        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/75 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition-all outline-none"
          >
            <XIcon size={16} />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner relative overflow-hidden group">
                <Trophy size={32} className="text-amber-300 fill-amber-300 animate-pulse relative z-10" />
                <div className="absolute inset-0 bg-blue-500/20 mix-blend-overlay animate-spin duration-1000" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded-full">Level {gamification.level}</span>
                  {gamification.currentStreak > 0 && (
                    <span className="text-xs font-bold bg-amber-500 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Flame size={12} className="fill-white" />
                      {gamification.currentStreak} Day Streak
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-black mt-1">Oceanic Trader Academy</h2>
              </div>
            </div>

            <div className="flex items-center space-x-6 bg-black/20 px-4 py-3 rounded-xl border border-white/10 shrink-0">
              <div className="text-center">
                <span className="block text-[10px] uppercase font-bold text-blue-200 tracking-wider">Whale Tokens</span>
                <span className="text-xl font-extrabold text-amber-300 font-mono flex items-center justify-center gap-1.5 mt-0.5">
                  <Coins className="w-5 h-5 text-amber-300" />
                  {gamification.whaleTokens}
                </span>
              </div>
              <div className="w-[1px] h-8 bg-white/20" />
              <div className="text-center">
                <span className="block text-[10px] uppercase font-bold text-blue-200 tracking-wider">Total Experience</span>
                <span className="text-xl font-extrabold text-blue-100 font-mono mt-0.5 block">{gamification.xp} XP</span>
              </div>
            </div>
          </div>

          {/* Level Progress Bar */}
          <div className="mt-5">
            <div className="flex justify-between text-xs font-semibold text-blue-100 mb-1.5">
              <span>Next Level Progress</span>
              <span>{gamification.xp} / {xpNeeded} XP</span>
            </div>
            <div className="w-full bg-white/10 rounded-full h-2.5 overflow-hidden border border-white/5">
              <div
                className="bg-gradient-to-r from-amber-400 to-amber-300 h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(251,191,36,0.5)]"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tab Buttons */}
        <div className="flex overflow-x-auto custom-scrollbar border-b border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-black/20 p-2 gap-2 shrink-0">
          <button
            onClick={() => { haptic('light'); setActiveTab('daily'); }}
            className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'daily'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <Calendar size={13} />
            Daily Rewards
          </button>
          <button
            onClick={() => { haptic('light'); setActiveTab('stakes'); }}
            className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'stakes'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <Target size={13} />
            Stakes
          </button>
          <button
            onClick={() => { haptic('light'); setActiveTab('achievements'); }}
            className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'achievements'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <Award size={13} />
            Badges
          </button>
          <button
            onClick={() => { haptic('light'); setActiveTab('shop'); }}
            className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'shop'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <ShoppingBag size={13} />
            Whale Shop
          </button>
          <button
            onClick={() => { haptic('light'); setActiveTab('history'); }}
            className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <Activity size={13} />
            Token History
          </button>
        </div>

        {/* Dynamic Celebration Alert */}
        <AnimatePresence>
          {claimSuccess && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-50 dark:bg-emerald-500/10 border-b border-emerald-100 dark:border-emerald-500/20 px-6 py-3 flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-400 font-bold"
            >
              <CheckCircle size={14} className="animate-bounce shrink-0" />
              <span>{claimSuccess}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Content Box */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar space-y-6">
          
          {/* Tab 1: Daily Streak Tracker */}
          {activeTab === 'daily' && (
            <div className="space-y-6">
              <div className="text-center max-w-md mx-auto">
                <div className="inline-flex p-3 bg-blue-50 dark:bg-blue-500/10 rounded-full text-blue-500 mb-3">
                  <Flame size={28} className="fill-blue-500" />
                </div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">7-Day Consecutive Login Multiplier</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Log in consecutively each day to escalate your rewards. Breaking the chain resets your reward tier back to Day 1!
                </p>
              </div>

              {/* Day Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                {WEEKLY_REWARDS.map((rew, index) => {
                  const isClaimed = index < (canClaimToday ? nextClaimDayIndex : nextClaimDayIndex + 1) && lastClaimDate && (!canClaimToday || index !== nextClaimDayIndex);
                  const isCurrent = index === nextClaimDayIndex && canClaimToday;

                  return (
                    <div
                      key={rew.day}
                      className={`p-3.5 rounded-xl border flex flex-col items-center justify-between transition-all ${
                        isClaimed
                          ? 'bg-emerald-50/75 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20 opacity-75'
                          : isCurrent
                          ? 'bg-blue-50/50 dark:bg-blue-500/5 border-blue-400 dark:border-blue-400 ring-2 ring-blue-500/20 animate-pulse'
                          : 'bg-gray-50/50 dark:bg-white/[0.02] border-gray-100 dark:border-white/5'
                      }`}
                    >
                      <span className={`text-[11px] font-black uppercase tracking-wider ${
                        isClaimed ? 'text-emerald-600 dark:text-emerald-400' : isCurrent ? 'text-blue-500' : 'text-gray-400'
                      }`}>{rew.label}</span>

                      <div className="my-3 flex flex-col items-center gap-1">
                        <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500">+{rew.xp} XP</span>
                        <div className="flex items-center gap-1">
                          <Coins size={12} className={rew.mega ? "text-amber-500" : "text-amber-400"} />
                          <span className="font-mono text-xs font-black text-gray-800 dark:text-gray-200">+{rew.tokens}</span>
                        </div>
                      </div>

                      {isClaimed ? (
                        <CheckCircle size={14} className="text-emerald-500" />
                      ) : isCurrent ? (
                        <span className="text-[9px] font-black text-blue-500 bg-blue-500/10 px-2 py-0.5 rounded-full uppercase">Ready</span>
                      ) : (
                        <span className="text-[9px] font-bold text-gray-400 bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded-full">Locked</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Claim Button */}
              <div className="flex justify-center pt-2">
                {canClaimToday ? (
                  <button
                    onClick={handleClaimDaily}
                    disabled={claiming}
                    className="px-8 py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-black text-sm uppercase tracking-wider rounded-xl shadow-lg transition-all animate-bounce"
                  >
                    {claiming ? 'Processing Claims...' : 'Claim Today\'s Reward'}
                  </button>
                ) : (
                  <div className="text-center p-3.5 bg-gray-50 dark:bg-white/[0.02] border border-gray-100 dark:border-white/5 rounded-xl max-w-sm w-full">
                    <span className="text-xs text-gray-500 font-bold">You've claimed today's rewards!</span>
                    <span className="block text-[11px] text-gray-400 mt-0.5">Come back tomorrow to secure your next consecutive tier multipliers.</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Daily Performance Stakes */}
          {activeTab === 'stakes' && (
            <div className="space-y-6">
              <div className="text-center max-w-md mx-auto">
                <div className="inline-flex p-3 bg-amber-50 dark:bg-amber-500/10 rounded-full text-amber-500 mb-3">
                  <Coins size={28} />
                </div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">Daily Performance Stakes</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Put your virtual Whale Tokens on the line! Opt-in to high-probability discipline metrics and win generous multiplier payouts based on actual system records.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Stake 1: Green Day */}
                <div className="p-5 bg-white dark:bg-white/[0.02] border border-gray-100 dark:border-white/5 rounded-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <span className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 rounded-xl">
                        <TrendingUp size={18} />
                      </span>
                      <span className="text-[10px] bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 font-black uppercase px-2 py-0.5 rounded-full">
                        2.0x Payout
                      </span>
                    </div>
                    <h4 className="font-black text-gray-900 dark:text-white text-sm">Green Day Stake</h4>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Finish today with positive Net PnL on any trades logged today.
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-gray-50 dark:border-white/5">
                    {activeStakes.greenDay?.active ? (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] font-bold text-gray-500">
                          <span>Staked Amount</span>
                          <span className="font-mono text-gray-700 dark:text-gray-300">{activeStakes.greenDay.stakedAmount} WT</span>
                        </div>
                        <button
                          onClick={() => handleClaimStakeOutcome('greenDay')}
                          className="w-full py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Check & Claim
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handlePlaceStake('greenDay', 5)}
                          disabled={gamification.whaleTokens < 5}
                          className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-black uppercase rounded-lg border border-gray-100 dark:border-white/5 transition-colors disabled:opacity-50"
                        >
                          Stake 5
                        </button>
                        <button
                          onClick={() => handlePlaceStake('greenDay', 15)}
                          disabled={gamification.whaleTokens < 15}
                          className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase rounded-lg shadow-sm transition-colors"
                        >
                          Stake 15
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Stake 2: Discipline Champion */}
                <div className="p-5 bg-white dark:bg-white/[0.02] border border-gray-100 dark:border-white/5 rounded-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <span className="p-2.5 bg-blue-50 dark:bg-blue-500/10 text-blue-500 rounded-xl">
                        <Smile size={18} />
                      </span>
                      <span className="text-[10px] bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 font-black uppercase px-2 py-0.5 rounded-full">
                        3.0x Payout
                      </span>
                    </div>
                    <h4 className="font-black text-gray-900 dark:text-white text-sm">Discipline Stake</h4>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Log sentiment as "Disciplined" and record zero execution errors on today's trades.
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-gray-50 dark:border-white/5">
                    {activeStakes.discipline?.active ? (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] font-bold text-gray-500">
                          <span>Staked Amount</span>
                          <span className="font-mono text-gray-700 dark:text-gray-300">{activeStakes.discipline.stakedAmount} WT</span>
                        </div>
                        <button
                          onClick={() => handleClaimStakeOutcome('discipline')}
                          className="w-full py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Check & Claim
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handlePlaceStake('discipline', 5)}
                          disabled={gamification.whaleTokens < 5}
                          className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-black uppercase rounded-lg border border-gray-100 dark:border-white/5 transition-colors disabled:opacity-50"
                        >
                          Stake 5
                        </button>
                        <button
                          onClick={() => handlePlaceStake('discipline', 15)}
                          disabled={gamification.whaleTokens < 15}
                          className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase rounded-lg shadow-sm transition-colors"
                        >
                          Stake 15
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Stake 3: Active Trader */}
                <div className="p-5 bg-white dark:bg-white/[0.02] border border-gray-100 dark:border-white/5 rounded-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <span className="p-2.5 bg-amber-50 dark:bg-amber-500/10 text-amber-500 rounded-xl">
                        <Compass size={18} />
                      </span>
                      <span className="text-[10px] bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 font-black uppercase px-2 py-0.5 rounded-full">
                        2.5x Payout
                      </span>
                    </div>
                    <h4 className="font-black text-gray-900 dark:text-white text-sm">Active Trader Stake</h4>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Complete and exit at least 3 high-quality trades today.
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-gray-50 dark:border-white/5">
                    {activeStakes.activeTrader?.active ? (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] font-bold text-gray-500">
                          <span>Staked Amount</span>
                          <span className="font-mono text-gray-700 dark:text-gray-300">{activeStakes.activeTrader.stakedAmount} WT</span>
                        </div>
                        <button
                          onClick={() => handleClaimStakeOutcome('activeTrader')}
                          className="w-full py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Check & Claim
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handlePlaceStake('activeTrader', 5)}
                          disabled={gamification.whaleTokens < 5}
                          className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-black uppercase rounded-lg border border-gray-100 dark:border-white/5 transition-colors disabled:opacity-50"
                        >
                          Stake 5
                        </button>
                        <button
                          onClick={() => handlePlaceStake('activeTrader', 15)}
                          disabled={gamification.whaleTokens < 15}
                          className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-black uppercase rounded-lg shadow-sm transition-colors"
                        >
                          Stake 15
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Academy Milestones & Badge Collection Area */}
          {activeTab === 'achievements' && (
            <div className="space-y-6">
              <div className="text-center max-w-md mx-auto">
                <div className="inline-flex p-3 bg-purple-50 dark:bg-purple-500/10 rounded-full text-purple-500 mb-3">
                  <Award size={28} />
                </div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">Milestone Badge Collection</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Earn distinctive trading accolades as you level up and maintain consistent strategy discipline. Click claim payouts to unlock!
                </p>
              </div>

              {/* Badge Collection Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {BADGES.map((badge) => {
                  const IconComp = badge.icon;
                  const status = checkAchievementStatus(badge.id);
                  const isUnlocked = gamification.unlockedAchievements.includes(badge.id);

                  return (
                    <div 
                      key={badge.id}
                      className={`p-4.5 rounded-2xl border flex flex-col justify-between transition-all ${
                        isUnlocked 
                          ? 'bg-gradient-to-br from-white to-gray-50/30 dark:from-[#141416]/50 dark:to-[#0F0F11] border-gray-200 dark:border-white/10 shadow-sm'
                          : status.completed
                          ? 'bg-gradient-to-br from-blue-500/5 to-indigo-500/5 border-blue-300 dark:border-blue-500/30 ring-2 ring-blue-500/10'
                          : 'bg-gray-50/50 dark:bg-white/[0.01] border-gray-100 dark:border-white/5 opacity-60'
                      }`}
                    >
                      <div className="flex items-start space-x-3.5">
                        <div className={`p-3 rounded-2xl bg-gradient-to-tr ${badge.color} shadow-inner`}>
                          <IconComp size={22} className="relative z-10" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-black text-gray-900 dark:text-white text-xs">{badge.title}</h4>
                            {isUnlocked && (
                              <span className="text-[9px] font-black uppercase text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">UNLOCKED</span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">{badge.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-[10px] text-gray-400 font-bold">Payout:</span>
                            <span className="text-[10px] text-blue-500 font-black">+{badge.xpReward} XP</span>
                            <span className="text-[10px] text-amber-500 font-mono font-black flex items-center gap-0.5">
                              <Coins size={10} /> +{badge.tokenReward} WT
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/5 flex justify-end">
                        {isUnlocked ? (
                          <span className="text-xs text-emerald-500 font-bold flex items-center gap-1">
                            <ShieldCheck size={14} /> Claimed & Saved
                          </span>
                        ) : status.canClaim ? (
                          <button
                            onClick={() => handleClaimAchievement(badge)}
                            className="px-4 py-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white text-xs font-black uppercase rounded-xl shadow-sm transition-all animate-pulse"
                          >
                            Claim Rewards
                          </button>
                        ) : (
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold flex items-center gap-1">
                            <Lock size={12} /> Requirements Not Met
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 4: Token Activity History (Ledger) */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Activity size={16} className="text-blue-500" />
                  Whale Tokens Ledger
                </h3>
                <span className="text-[11px] text-gray-400 font-bold">Total Balance: {gamification.whaleTokens} WT</span>
              </div>

              <div className="bg-gray-50/50 dark:bg-black/20 rounded-xl border border-gray-100 dark:border-white/5 overflow-hidden">
                <div className="p-4 border-b border-gray-100 dark:border-white/5 grid grid-cols-3 text-[10px] font-black uppercase text-gray-400">
                  <span>Timestamp</span>
                  <span>Description / Event</span>
                  <span className="text-right">Transaction</span>
                </div>

                <div className="divide-y divide-gray-100 dark:divide-white/5 max-h-[350px] overflow-y-auto custom-scrollbar">
                  {tokenHistory.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400 font-medium">No historical token entries recorded.</div>
                  ) : (
                    tokenHistory.map((tx) => (
                      <div key={tx.id} className="p-4 grid grid-cols-3 items-center text-xs text-gray-600 dark:text-gray-300">
                        <span className="font-mono text-[11px] text-gray-400">
                          {format(parseISO(tx.timestamp), 'MMM dd, HH:mm')}
                        </span>
                        <span className="font-bold text-gray-800 dark:text-gray-200 truncate">{tx.reason}</span>
                        <div className="text-right">
                          <span className={`font-mono font-black text-xs px-2 py-0.5 rounded-full ${
                            tx.type === 'earn' 
                              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' 
                              : 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400'
                          }`}>
                            {tx.type === 'earn' ? '+' : '-'}{tx.amount} WT
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Whale Shop */}
          {activeTab === 'shop' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-transparent border border-blue-500/15 p-4.5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <ShoppingBag size={16} className="text-amber-500 animate-pulse" />
                    Whale Tokens Exchange Shop
                  </h3>
                  <p className="text-xs text-gray-500 max-w-xl leading-relaxed">
                    Trade your hard-earned **Whale Tokens (WT)** for exclusive visual themes, badges, and professional calculations suites to power up your terminal consistency.
                  </p>
                </div>
                <div className="bg-amber-500/10 border border-amber-500/20 px-4 py-2 rounded-xl flex items-center gap-2 self-start md:self-auto shrink-0 shadow-sm">
                  <Coins className="text-amber-500 w-5 h-5" />
                  <div>
                    <span className="block text-[10px] text-amber-500 font-bold uppercase tracking-widest">Your Balance</span>
                    <span className="font-mono font-black text-base text-amber-600 dark:text-amber-400 leading-none">{gamification.whaleTokens} WT</span>
                  </div>
                </div>
              </div>

              {/* Search & Category Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch justify-between bg-gray-50/50 dark:bg-white/[0.01] border border-gray-100 dark:border-white/5 p-3 rounded-2xl">
                {/* Search Input */}
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Search size={14} />
                  </div>
                  <input
                    type="text"
                    value={shopSearchQuery}
                    onChange={(e) => setShopSearchQuery(e.target.value)}
                    placeholder="Search items, badges, tools..."
                    className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-black/20 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-all placeholder:text-gray-400"
                  />
                  {shopSearchQuery && (
                    <button
                      onClick={() => setShopSearchQuery('')}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs font-bold"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
                  {(['all', 'badge', 'theme', 'tool'] as const).map((cat) => {
                    const label = cat === 'all' ? 'All Items' : cat === 'badge' ? 'Badges' : cat === 'theme' ? 'Themes' : 'Tools';
                    const active = shopCategoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        onClick={() => {
                          haptic('light');
                          audioSystem.play('click_light');
                          setShopCategoryFilter(cat);
                        }}
                        className={`px-3.5 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10'
                            : 'bg-white hover:bg-gray-100 text-gray-500 dark:bg-black/20 dark:hover:bg-white/5 dark:text-gray-400 border border-gray-200/50 dark:border-white/5'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shop Items Grid */}
              {(!showClassicTheme && filteredShopItems.length === 0) ? (
                <div className="border border-dashed border-gray-200 dark:border-white/10 rounded-3xl p-12 text-center max-w-md mx-auto space-y-4">
                  <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center mx-auto text-gray-400">
                    <Search size={24} />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">No Items Match Filter</h4>
                    <p className="text-xs text-gray-500 max-w-xs mx-auto">
                      There are no custom badges, color themes, or calculation suites matching your current query. Try broadening your terms.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      haptic('medium');
                      audioSystem.play('click_light');
                      setShopCategoryFilter('all');
                      setShopSearchQuery('');
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors shadow-sm"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Default owned classic theme (Conditional based on filters) */}
                  {showClassicTheme && (
                    <div 
                      className={`p-4.5 rounded-2xl border flex flex-col justify-between transition-all bg-gradient-to-br from-white to-gray-50/50 dark:from-[#141416]/50 dark:to-[#0F0F11] border-gray-200 dark:border-white/10 ${
                        equippedTheme === 'default' ? 'ring-2 ring-emerald-500/20 border-emerald-500/30' : ''
                      }`}
                    >
                      <div className="flex gap-3 items-start">
                        <div className="w-10 h-10 rounded-xl shrink-0 bg-gradient-to-br from-gray-400 to-gray-500 text-gray-500 bg-gray-500/10 border-gray-500/20 flex items-center justify-center border shadow-inner">
                          <Paintbrush size={20} />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-black text-gray-900 dark:text-white leading-tight">Oceanic Classic Theme</h4>
                            <span className="text-[9px] uppercase font-bold text-gray-400 bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded-full">
                              theme
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 leading-relaxed">The classic, ultra-sleek Tradewhale dashboard setup featuring signature blue focus hues.</p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-4 pt-3 border-t border-gray-100 dark:border-white/5">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] uppercase font-bold text-gray-400">Cost:</span>
                          <span className="font-mono font-black text-xs text-amber-500 flex items-center gap-1">
                            <Coins size={12} /> 0 WT
                          </span>
                        </div>

                        <button
                          onClick={() => {
                            haptic('medium');
                            audioSystem.play('click_heavy');
                            setEquippedTheme('default');
                            setClaimSuccess(`Equipped Classic Theme! 🎨`);
                            setTimeout(() => setClaimSuccess(null), 3000);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm ${
                            equippedTheme === 'default'
                              ? 'bg-emerald-500 text-white shadow-emerald-500/10'
                              : 'bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-white/5 dark:hover:bg-white/10 dark:text-gray-300'
                          }`}
                        >
                          {equippedTheme === 'default' ? 'Active' : 'Equip'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Filtered active shop products list map */}
                  {filteredShopItems.map((item) => {
                    const ItemIcon = item.icon;
                    const isPurchased = purchasedItems.includes(item.id);
                    const isEquipped = item.type === 'theme' ? equippedTheme === item.id : false;
                    const canAfford = gamification.whaleTokens >= item.cost;

                    const handleBuy = async () => {
                      if (isPurchased) {
                        if (item.type === 'theme') {
                          haptic('medium');
                          audioSystem.play('click_heavy');
                          setEquippedTheme(item.id);
                          setClaimSuccess(`Equipped ${item.title}! 🎨`);
                          setTimeout(() => setClaimSuccess(null), 3000);
                        }
                        return;
                      }

                      if (!canAfford) {
                        haptic('light');
                        audioSystem.play('error');
                        return;
                      }

                      haptic('heavy');
                      audioSystem.play('success');

                      // Deduct tokens and persist
                      const updated: UserGamification = {
                        ...gamification,
                        whaleTokens: gamification.whaleTokens - item.cost,
                        unlockedAchievements: item.type === 'badge' 
                          ? [...gamification.unlockedAchievements, item.id] 
                          : gamification.unlockedAchievements
                      };

                      await updateGamification(updated);

                      // Add to purchased list
                      setPurchasedItems(prev => [...prev, item.id]);

                      // Add transaction
                      const newTx: TokenTransaction = {
                        id: `tx-shop-${Date.now()}`,
                        type: 'spend',
                        amount: item.cost,
                        reason: `Purchased: ${item.title}`,
                        timestamp: new Date().toISOString()
                      };
                      setTokenHistory(prev => [newTx, ...prev]);

                      // If theme, equip automatically
                      if (item.type === 'theme') {
                        setEquippedTheme(item.id);
                      }

                      setClaimSuccess(`Successfully purchased ${item.title}! 🐋`);
                      setTimeout(() => setClaimSuccess(null), 4000);
                    };

                    return (
                      <div 
                        key={item.id}
                        className={`p-4.5 rounded-2xl border flex flex-col justify-between transition-all bg-gradient-to-br from-white to-gray-50/50 dark:from-[#141416]/50 dark:to-[#0F0F11] border-gray-200 dark:border-white/10 ${
                          isEquipped ? 'ring-2 ring-emerald-500/20 border-emerald-500/30' : ''
                        }`}
                      >
                        <div className="flex gap-3 items-start">
                          <div className={`w-10 h-10 rounded-xl shrink-0 bg-gradient-to-br flex items-center justify-center border shadow-inner ${item.color}`}>
                            <ItemIcon size={20} />
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-black text-gray-900 dark:text-white leading-tight">{item.title}</h4>
                              <span className="text-[9px] uppercase font-bold text-gray-400 bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded-full">
                                {item.type}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 leading-relaxed">{item.description}</p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-4 pt-3 border-t border-gray-100 dark:border-white/5">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] uppercase font-bold text-gray-400">Cost:</span>
                            <span className="font-mono font-black text-xs text-amber-500 flex items-center gap-1">
                              <Coins size={12} /> {item.cost} WT
                            </span>
                          </div>

                          {isPurchased ? (
                            item.type === 'theme' ? (
                              <button
                                onClick={handleBuy}
                                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm ${
                                  isEquipped
                                    ? 'bg-emerald-500 text-white shadow-emerald-500/10'
                                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-white/5 dark:hover:bg-white/10 dark:text-gray-300'
                                }`}
                              >
                                {isEquipped ? 'Active' : 'Equip'}
                              </button>
                            ) : (
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500 flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                                <CheckCircle size={11} /> Unlocked
                              </span>
                            )
                          ) : (
                            <button
                              onClick={handleBuy}
                              disabled={!canAfford}
                              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm ${
                                canAfford
                                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white'
                                  : 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                              }`}
                            >
                              {canAfford ? 'Buy Item' : 'Locked'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-black/20 flex justify-between items-center text-[11px] text-gray-400">
          <span>Staking and reward events run client-authoritative with secure temporal hashing.</span>
          <span>Oceanic Ledger v1.5</span>
        </div>
      </motion.div>

      {/* Full-Screen Animated Congratulatory Popup Overlays */}
      <AnimatePresence>
        {celebratedBadge && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-lg">
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 50 }}
              className="bg-gradient-to-b from-[#18181B] to-[#0E0E10] text-white p-8 rounded-3xl border border-white/10 shadow-2xl max-w-md w-full text-center relative overflow-hidden"
            >
              {/* Spinning background ray */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.15),transparent_60%)] animate-pulse" />
              
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-300 p-[3px] shadow-[0_0_30px_rgba(245,158,11,0.3)] animate-bounce mb-6">
                  <div className="w-full h-full bg-[#18181B] rounded-full flex items-center justify-center">
                    {React.createElement(celebratedBadge.icon, { size: 40, className: "text-amber-400 fill-amber-400/20" })}
                  </div>
                </div>

                <span className="text-[11px] font-black uppercase tracking-widest text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full mb-2">MILESTONE UNLOCKED</span>
                <h3 className="text-2xl font-black mb-2">{celebratedBadge.title}</h3>
                <p className="text-xs text-gray-400 leading-relaxed max-w-sm mb-6">{celebratedBadge.description}</p>

                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 w-full grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <span className="block text-[10px] text-gray-500 font-bold uppercase">Experience Reward</span>
                    <span className="text-lg font-black text-blue-400">+{celebratedBadge.xpReward} XP</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-gray-500 font-bold uppercase">Token Payout</span>
                    <span className="text-lg font-black text-amber-400 flex items-center justify-center gap-1 font-mono">
                      <Coins size={16} /> +{celebratedBadge.tokenReward}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => { haptic('medium'); setCelebratedBadge(null); }}
                  className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-colors"
                >
                  Awesome, Thank You!
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function XIcon({ size = 16 }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  );
}
