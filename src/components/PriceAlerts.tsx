import React, { useState, useEffect } from 'react';
import { Bell, BellOff, Plus, Trash2, ArrowUpCircle, ArrowDownCircle, AlertCircle, HelpCircle, Search, RefreshCw, Volume2, VolumeX, CheckCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PriceAlert } from '../lib/types';
import { useHaptic } from '../lib/haptic';
import { audioSystem } from '../lib/audio';

// Predefined major assets
export const MAJOR_ASSETS = [
  { symbol: 'BTCUSD', label: 'Bitcoin / US Dollar', category: 'Crypto', price: 62450.0, decimal: 2, minStep: 5.0 },
  { symbol: 'ETHUSD', label: 'Ethereum / US Dollar', category: 'Crypto', price: 2450.5, decimal: 2, minStep: 0.5 },
  { symbol: 'SOLUSD', label: 'Solana / US Dollar', category: 'Crypto', price: 142.75, decimal: 2, minStep: 0.05 },
  { symbol: 'EURUSD', label: 'Euro / US Dollar', category: 'Forex', price: 1.0854, decimal: 5, minStep: 0.0001 },
  { symbol: 'GBPUSD', label: 'British Pound / US Dollar', category: 'Forex', price: 1.2982, decimal: 5, minStep: 0.0001 },
  { symbol: 'USDJPY', label: 'US Dollar / Japanese Yen', category: 'Forex', price: 154.25, decimal: 2, minStep: 0.02 },
  { symbol: 'AAPL', label: 'Apple Inc.', category: 'Stocks', price: 218.45, decimal: 2, minStep: 0.1 },
  { symbol: 'TSLA', label: 'Tesla Inc.', category: 'Stocks', price: 198.80, decimal: 2, minStep: 0.15 },
  { symbol: 'SPY', label: 'SPDR S&P 500 ETF', category: 'Indices', price: 540.25, decimal: 2, minStep: 0.2 }
];

interface PriceAlertsProps {
  priceAlerts: PriceAlert[];
  addPriceAlert: (alert: PriceAlert) => Promise<void>;
  updatePriceAlert: (id: string, updates: Partial<PriceAlert>) => Promise<void>;
  deletePriceAlert: (id: string) => Promise<void>;
}

export function PriceAlerts({ priceAlerts, addPriceAlert, updatePriceAlert, deletePriceAlert }: PriceAlertsProps) {
  const haptic = useHaptic();
  
  // Real-time live prices
  const [livePrices, setLivePrices] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    MAJOR_ASSETS.forEach(asset => {
      initial[asset.symbol] = asset.price;
    });
    return initial;
  });

  // Sound and notifications states
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifications, setNotifications] = useState<{ id: string; title: string; message: string; timestamp: Date }[]>([]);

  // Form states
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSD');
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [targetPrice, setTargetPrice] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');

  // Sparkline historical ticks for custom visualizer preview
  const [priceHistory, setPriceHistory] = useState<Record<string, number[]>>(() => {
    const initial: Record<string, number[]> = {};
    MAJOR_ASSETS.forEach(asset => {
      // Create starting random-walk history of 15 points
      const history = [];
      let currentPrice = asset.price;
      for (let i = 0; i < 15; i++) {
        currentPrice += (Math.random() - 0.5) * asset.minStep * 4;
        history.push(currentPrice);
      }
      initial[asset.symbol] = history;
    });
    return initial;
  });

  // Simulate price walk ticker engine
  useEffect(() => {
    const interval = setInterval(() => {
      setLivePrices(prevPrices => {
        const nextPrices = { ...prevPrices };
        const nextHistory = { ...priceHistory };

        MAJOR_ASSETS.forEach(asset => {
          const sym = asset.symbol;
          const current = prevPrices[sym];
          const changePercent = (Math.random() - 0.5) * 0.002; // Small random fluctuation max 0.1%
          const delta = current * changePercent;
          const updatedPrice = Number((current + delta).toFixed(asset.decimal));
          
          nextPrices[sym] = updatedPrice;

          // Update sparkline history
          const history = [...(nextHistory[sym] || [current])];
          history.push(updatedPrice);
          if (history.length > 20) history.shift();
          nextHistory[sym] = history;
        });

        setPriceHistory(nextHistory);
        return nextPrices;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [priceHistory]);

  // Evaluate alerts continuously as live prices fluctuate
  useEffect(() => {
    const evaluateAlerts = async () => {
      const activeAlerts = priceAlerts.filter(alert => !alert.isTriggered);
      if (activeAlerts.length === 0) return;

      for (const alert of activeAlerts) {
        const currentPrice = livePrices[alert.symbol];
        if (!currentPrice) continue;

        let triggered = false;
        if (alert.condition === 'above' && currentPrice >= alert.targetPrice) {
          triggered = true;
        } else if (alert.condition === 'below' && currentPrice <= alert.targetPrice) {
          triggered = true;
        }

        if (triggered) {
          // Play sound
          if (soundEnabled) {
            audioSystem.play('success');
          }
          haptic('medium');

          // Add UI local notification
          const currentAsset = MAJOR_ASSETS.find(a => a.symbol === alert.symbol);
          const formattedTarget = alert.targetPrice.toFixed(currentAsset?.decimal || 2);
          const formattedCurrent = currentPrice.toFixed(currentAsset?.decimal || 2);
          
          const newNotification = {
            id: Math.random().toString(),
            title: `🚨 Price Alert Triggered!`,
            message: `${alert.symbol} is now ${alert.condition === 'above' ? 'above 📈' : 'below 📉'} your target of $${formattedTarget} (Current: $${formattedCurrent})`,
            timestamp: new Date()
          };
          
          setNotifications(prev => [newNotification, ...prev]);

          // Update Firestore
          await updatePriceAlert(alert.id, { isTriggered: true });
        }
      }
    };

    evaluateAlerts();
  }, [livePrices, priceAlerts, soundEnabled, updatePriceAlert]);

  // Handle Form Submission
  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(targetPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      if (soundEnabled) audioSystem.play('error');
      return;
    }

    const newAlert: PriceAlert = {
      id: `alert_${Date.now()}`,
      userId: '', // Populated by useFirestore
      symbol: selectedSymbol,
      condition,
      targetPrice: priceNum,
      isTriggered: false,
      notes: notes.trim(),
      createdAt: new Date().toISOString()
    };

    haptic('light');
    audioSystem.play('click_light');
    
    await addPriceAlert(newAlert);
    
    // Reset inputs
    setTargetPrice('');
    setNotes('');
  };

  const currentAsset = MAJOR_ASSETS.find(a => a.symbol === selectedSymbol);
  const currentPrice = livePrices[selectedSymbol];

  // Quick helper to arm template target offsets
  const armPreset = (percent: number) => {
    if (!currentPrice) return;
    const offset = currentPrice * (percent / 100);
    const calculated = currentPrice + offset;
    setTargetPrice(calculated.toFixed(currentAsset?.decimal || 2));
    setCondition(percent >= 0 ? 'above' : 'below');
    haptic('light');
    audioSystem.play('switch');
  };

  // Filter alerts by search query and tab type
  const filteredAlerts = priceAlerts.filter(alert => {
    const matchesSearch = alert.symbol.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (alert.notes || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'active' ? !alert.isTriggered : alert.isTriggered;
    return matchesSearch && matchesTab;
  });

  return (
    <div id="price-alerts-module" className="space-y-6 max-w-7xl mx-auto h-[calc(100vh-6rem)] flex flex-col">
      {/* Module Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1 sm:mb-2 flex items-center space-x-3">
            <Bell className="text-blue-500 animate-swing" />
            <span>Price Alerts Manager</span>
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Configure custom threshold alerts on major crypto, forex, and equity assets.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              haptic('light');
              audioSystem.play('switch');
            }}
            className="flex items-center space-x-2 px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-xs font-semibold hover:bg-gray-50 dark:hover:bg-white/10 transition-colors text-gray-700 dark:text-gray-300"
          >
            {soundEnabled ? <Volume2 size={14} className="text-blue-500" /> : <VolumeX size={14} className="text-gray-400" />}
            <span>{soundEnabled ? 'Mute Sounds' : 'Unmute Sounds'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-[400px] overflow-hidden">
        {/* LEFT COLUMN: Create Alert Form & Live Prices Overview */}
        <div className="w-full lg:w-[420px] flex flex-col gap-6 shrink-0 overflow-y-auto pr-1">
          {/* Create Alert Form Panel */}
          <div className="bg-white dark:bg-[#0A0A0B] border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center gap-2">
              <Plus size={14} className="text-blue-500" />
              Configure Alert Trigger
            </h2>

            <form onSubmit={handleCreateAlert} className="space-y-4">
              {/* Asset Select */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-600 dark:text-gray-400">Select Asset</label>
                <select
                  value={selectedSymbol}
                  onChange={(e) => {
                    setSelectedSymbol(e.target.value);
                    setTargetPrice('');
                    haptic('light');
                    audioSystem.play('switch');
                  }}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                >
                  {MAJOR_ASSETS.map(asset => (
                    <option key={asset.symbol} value={asset.symbol} className="dark:bg-[#121214]">
                      {asset.symbol} - {asset.label} ({asset.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Asset Live Card Visualizer */}
              {currentAsset && (
                <div className="p-3 bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 rounded-xl flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-blue-500 tracking-wider uppercase">{currentAsset.category} Ticker</span>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white leading-none">{currentAsset.symbol}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{currentAsset.label}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 tracking-wider uppercase block">Live Spot Price</span>
                    <span className="text-lg font-mono font-bold text-gray-900 dark:text-white">
                      ${currentPrice?.toFixed(currentAsset.decimal)}
                    </span>
                  </div>
                </div>
              )}

              {/* Threshold Condition */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCondition('above');
                    haptic('light');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    condition === 'above'
                      ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                      : 'border-gray-200 dark:border-white/5 bg-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
                >
                  <ArrowUpCircle size={14} />
                  <span>Goes Above</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCondition('below');
                    haptic('light');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    condition === 'below'
                      ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400'
                      : 'border-gray-200 dark:border-white/5 bg-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
                >
                  <ArrowDownCircle size={14} />
                  <span>Goes Below</span>
                </button>
              </div>

              {/* Target Price Input */}
              <div className="space-y-1.5 relative">
                <label className="text-xs font-bold text-gray-600 dark:text-gray-400">Target Strike Price ($)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 font-mono text-sm">$</span>
                  <input
                    type="number"
                    step="any"
                    required
                    value={targetPrice}
                    onChange={(e) => setTargetPrice(e.target.value)}
                    placeholder={currentPrice ? `${currentPrice.toFixed(currentAsset?.decimal)}` : '0.00'}
                    className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-8 pr-3 py-2 text-sm text-gray-900 dark:text-white font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  />
                </div>

                {/* Quick Presets */}
                <div className="flex gap-1 pt-1.5">
                  <button type="button" onClick={() => armPreset(-5)} className="flex-1 text-[10px] py-1 bg-rose-50 dark:bg-rose-950/20 text-rose-600 hover:bg-rose-100 rounded-lg font-bold border border-rose-200/50 transition-colors">-5%</button>
                  <button type="button" onClick={() => armPreset(-1)} className="flex-1 text-[10px] py-1 bg-rose-50 dark:bg-rose-950/20 text-rose-600 hover:bg-rose-100 rounded-lg font-bold border border-rose-200/50 transition-colors">-1%</button>
                  <button type="button" onClick={() => armPreset(1)} className="flex-1 text-[10px] py-1 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 hover:bg-emerald-100 rounded-lg font-bold border border-emerald-200/50 transition-colors">+1%</button>
                  <button type="button" onClick={() => armPreset(5)} className="flex-1 text-[10px] py-1 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 hover:bg-emerald-100 rounded-lg font-bold border border-emerald-200/50 transition-colors">+5%</button>
                </div>
              </div>

              {/* Helper Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-600 dark:text-gray-400">Trigger Note (Optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. BTC breakout of weekly consolidation order block"
                  rows={2}
                  maxLength={150}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all resize-none"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs tracking-wider uppercase transition-colors shadow-sm focus:outline-none flex items-center justify-center gap-1.5"
              >
                <Bell size={13} />
                <span>Arm Price Alert</span>
              </button>
            </form>
          </div>

          {/* Quick Stats list / Trigger log */}
          <div className="bg-white dark:bg-[#0A0A0B] border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4 flex-1">
            <h2 className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center justify-between">
              <span>Live Tick Feeds</span>
              <RefreshCw size={12} className="animate-spin text-blue-500" />
            </h2>

            <div className="space-y-2 overflow-y-auto max-h-[300px] custom-scrollbar">
              {MAJOR_ASSETS.map(asset => {
                const price = livePrices[asset.symbol];
                const hist = priceHistory[asset.symbol] || [price];
                const lastHist = hist[hist.length - 2] || price;
                const goesUp = price >= lastHist;

                return (
                  <div key={asset.symbol} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-white/[0.03] text-xs">
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{asset.symbol}</span>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 ml-1.5 uppercase font-medium">{asset.category}</span>
                    </div>
                    
                    {/* Live Spot */}
                    <div className="flex items-center gap-1">
                      <span className={`font-mono font-bold transition-all duration-300 ${goesUp ? 'text-emerald-500' : 'text-rose-500'}`}>
                        ${price?.toFixed(asset.decimal)}
                      </span>
                      {goesUp ? '▲' : '▼'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Active Alerts & Trigger History Lists */}
        <div className="flex-1 bg-white dark:bg-[#0A0A0B] border border-gray-200 dark:border-white/5 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Tabs and Search Header */}
          <div className="p-4 border-b border-gray-200 dark:border-white/5 flex flex-col sm:flex-row gap-4 items-center justify-between bg-gray-50/50 dark:bg-white/[0.01]">
            <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-xl w-full sm:w-auto shrink-0">
              <button
                onClick={() => {
                  setActiveTab('active');
                  haptic('light');
                  audioSystem.play('switch');
                }}
                className={`flex-1 sm:flex-initial px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'active'
                    ? 'bg-white dark:bg-[#121214] text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                <Clock size={13} />
                <span>Active ({priceAlerts.filter(a => !a.isTriggered).length})</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('history');
                  haptic('light');
                  audioSystem.play('switch');
                }}
                className={`flex-1 sm:flex-initial px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'history'
                    ? 'bg-white dark:bg-[#121214] text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                <CheckCircle size={13} />
                <span>History ({priceAlerts.filter(a => a.isTriggered).length})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={14} />
              <input
                type="text"
                placeholder="Search symbol or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-gray-100 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-900 dark:text-white focus:bg-white dark:focus:bg-[#121214] focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* Trigger Alert Notification Banner List inside Content Block */}
          {notifications.length > 0 && (
            <div className="p-3 bg-blue-50/50 dark:bg-blue-500/[0.03] border-b border-blue-200/30 space-y-2 max-h-[140px] overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-1">
                  <AlertCircle size={10} /> Trigger Logs
                </span>
                <button
                  onClick={() => setNotifications([])}
                  className="text-[10px] font-semibold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  Clear Logs
                </button>
              </div>
              <div className="space-y-1.5">
                {notifications.slice(0, 3).map(n => (
                  <div key={n.id} className="text-[11px] text-gray-700 dark:text-gray-300 flex items-start justify-between bg-white dark:bg-white/5 p-2 rounded-lg border border-blue-100 dark:border-blue-900/10">
                    <span>{n.message}</span>
                    <span className="text-[9px] text-gray-400 dark:text-gray-500 ml-2 shrink-0">
                      {n.timestamp.toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Alert List Container */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
            <AnimatePresence mode="popLayout">
              {filteredAlerts.length > 0 ? (
                filteredAlerts.map((alert) => {
                  const assetInfo = MAJOR_ASSETS.find(a => a.symbol === alert.symbol);
                  const activePrice = livePrices[alert.symbol];
                  const strikePriceFormatted = alert.targetPrice.toFixed(assetInfo?.decimal || 2);
                  const activePriceFormatted = activePrice?.toFixed(assetInfo?.decimal || 2) || '--';

                  return (
                    <motion.div
                      key={alert.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.2 }}
                      className="group flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-gray-50/50 hover:bg-gray-100 dark:bg-white/[0.01] dark:hover:bg-white/[0.03] border border-gray-100 dark:border-white/5 rounded-2xl gap-4 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl flex items-center justify-center shrink-0 ${
                          alert.isTriggered 
                            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500' 
                            : alert.condition === 'above'
                              ? 'bg-emerald-50 dark:bg-emerald-500/5 text-emerald-500'
                              : 'bg-rose-50 dark:bg-rose-500/5 text-rose-500'
                        }`}>
                          {alert.isTriggered ? (
                            <CheckCircle size={18} />
                          ) : alert.condition === 'above' ? (
                            <ArrowUpCircle size={18} />
                          ) : (
                            <ArrowDownCircle size={18} />
                          )}
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-gray-900 dark:text-white">{alert.symbol}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                              alert.isTriggered 
                                ? 'bg-emerald-100/50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-blue-100/50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400'
                            }`}>
                              {alert.isTriggered ? 'Triggered' : 'Monitoring'}
                            </span>
                          </div>
                          
                          {alert.notes && (
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 max-w-[280px] leading-tight italic">
                              "{alert.notes}"
                            </p>
                          )}
                          
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                            Created: {new Date(alert.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {/* Right aligned values & actions */}
                      <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto border-t sm:border-t-0 border-gray-100 dark:border-white/5 pt-3 sm:pt-0">
                        <div className="text-left sm:text-right space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 tracking-wider uppercase block">Condition Target</span>
                          <span className="text-sm font-mono font-bold text-gray-800 dark:text-gray-100">
                            {alert.condition === 'above' ? '≥' : '≤'} ${strikePriceFormatted}
                          </span>
                          
                          {/* Spot proximity */}
                          {!alert.isTriggered && activePrice && (
                            <span className="text-[10px] text-gray-400 dark:text-gray-500 block">
                              Spot: ${activePriceFormatted}
                            </span>
                          )}
                        </div>

                        {/* Action buttons */}
                        <button
                          onClick={async () => {
                            haptic('medium');
                            audioSystem.play('click_heavy');
                            await deletePriceAlert(alert.id);
                          }}
                          className="p-2 text-gray-400 hover:text-rose-500 dark:hover:text-rose-400 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:border-rose-100 dark:hover:border-rose-950/20 rounded-xl transition-all shadow-sm shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                  <div className="w-12 h-12 bg-gray-50 dark:bg-white/[0.01] border border-gray-100 dark:border-white/5 rounded-2xl flex items-center justify-center text-gray-400 dark:text-gray-500">
                    {activeTab === 'active' ? <BellOff size={20} /> : <CheckCircle size={20} />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">
                      {activeTab === 'active' ? 'No active price alerts' : 'No triggered alert history'}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1 leading-relaxed">
                      {activeTab === 'active' 
                        ? 'Configure and arm an alert on the left panel to begin monitoring assets in real-time.'
                        : 'Any triggered alerts will appear here as a record of historical market crossings.'}
                    </p>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
