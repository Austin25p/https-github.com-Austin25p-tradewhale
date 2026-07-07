import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Target, TrendingUp, Bell, Zap, Volume2, ShieldAlert, Sparkles, RefreshCcw, Cpu, Globe, HelpCircle, ArrowRight } from 'lucide-react';
import { audioSystem } from '../lib/audio';
import { toast } from 'react-hot-toast';

interface PremiumHubProps {
  activeAsset: string;
}

interface RadarSignal {
  asset: string;
  timeframe: string;
  type: string;
  strength: 'Strong' | 'Medium' | 'Extreme';
  direction: 'Bullish' | 'Bearish';
  status: 'Mitigating' | 'Swept' | 'Pending';
}

const INITIAL_RADAR_SIGNALS: RadarSignal[] = [
  { asset: 'EUR/USD', timeframe: '15m', type: 'Liquidity Sweep', strength: 'Extreme', direction: 'Bullish', status: 'Swept' },
  { asset: 'GBP/USD', timeframe: '1H', type: 'Order Block Mitigation', strength: 'Strong', direction: 'Bearish', status: 'Mitigating' },
  { asset: 'BTC/USD', timeframe: '5m', type: 'iFVG Breakout', strength: 'Extreme', direction: 'Bullish', status: 'Swept' },
  { asset: 'XAU/USD', timeframe: '4H', type: 'Retail Stop Hunt', strength: 'Extreme', direction: 'Bullish', status: 'Pending' },
  { asset: 'USD/JPY', timeframe: '1D', type: 'Premium Zone Distribution', strength: 'Medium', direction: 'Bearish', status: 'Mitigating' },
];

export function PremiumHub({ activeAsset }: PremiumHubProps) {
  const [radarSignals, setRadarSignals] = useState<RadarSignal[]>(INITIAL_RADAR_SIGNALS);
  const [isRefreshingRadar, setIsRefreshingRadar] = useState(false);
  const [selectedMacroEvent, setSelectedMacroEvent] = useState('FOMC');
  const [newsSimulationStep, setNewsSimulationStep] = useState(0);
  const [isSimulatingNews, setIsSimulatingNews] = useState(false);

  // sound alerts preferences state
  const [soundOB, setSoundOB] = useState(true);
  const [soundCHoCH, setSoundCHoCH] = useState(true);
  const [soundSweep, setSoundSweep] = useState(true);

  const refreshRadar = () => {
    setIsRefreshingRadar(true);
    setTimeout(() => {
      setRadarSignals([
        { asset: 'EUR/USD', timeframe: '5m', type: 'Retail Stop Hunt', strength: 'Extreme', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Swept' },
        { asset: 'GBP/USD', timeframe: '15m', type: 'Order Block Sweep', strength: 'Strong', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Mitigating' },
        { asset: 'BTC/USD', timeframe: '1H', type: 'iFVG Mitigation', strength: 'Extreme', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Swept' },
        { asset: 'XAU/USD', timeframe: '15m', type: 'Premium Distribution', strength: 'Medium', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Pending' },
        { asset: 'USD/JPY', timeframe: '4H', type: 'Discount Accumulation', strength: 'Strong', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Mitigating' },
      ]);
      setIsRefreshingRadar(false);
      audioSystem.play('success');
      toast.success('VIP Institutional Radar refreshed!');
    }, 1200);
  };

  const playSMCAlertSound = (type: string) => {
    if (type === 'ob') {
      audioSystem.play('switch');
      toast.success('🔊 Order Block Mitigation Alert triggered!');
    } else if (type === 'choch') {
      audioSystem.play('success');
      toast.success('🔊 CHoCH Breakout Alert triggered!');
    } else {
      audioSystem.play('error');
      toast.success('🔊 Liquidity Grab Sweep Alert triggered!');
    }
  };

  const runMacroSimulation = async () => {
    setIsSimulatingNews(true);
    setNewsSimulationStep(1);
    audioSystem.play('switch');

    const stepsCount = 4;
    for (let i = 1; i <= stepsCount; i++) {
      await new Promise(r => setTimeout(r, 2000));
      setNewsSimulationStep(i + 1);
      if (i === 1) audioSystem.play('click_light');
      if (i === 2) audioSystem.play('switch');
      if (i === 3) audioSystem.play('success');
    }
    setIsSimulatingNews(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-6 gap-6 text-left">
      {/* 1. VIP SMC Radar Ticker */}
      <div className="lg:col-span-3 glass-panel p-5 border border-amber-500/10 rounded-2xl relative overflow-hidden flex flex-col h-[520px]">
        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
          <Globe size={150} className="text-amber-400" />
        </div>
        <div className="flex justify-between items-center mb-4 shrink-0">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Globe size={16} className="text-amber-400" /> VIP Multi-Timeframe Sweep Radar
          </h3>
          <button
            onClick={refreshRadar}
            disabled={isRefreshingRadar}
            className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 rounded border border-amber-500/20 transition-colors flex items-center gap-1.5 text-xs font-bold"
          >
            <RefreshCcw size={12} className={isRefreshingRadar ? 'animate-spin' : ''} />
            Scan
          </button>
        </div>

        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Real-time proprietary scan mapping multi-timeframe liquidity zones, stop hunt points, and inner order flow mitigation vectors.
        </p>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-hide">
          {radarSignals.map((sig, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5 flex justify-between items-center hover:border-amber-500/20 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg font-bold text-xs ${
                  sig.direction === 'Bullish'
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-red-500/10 text-red-400'
                }`}>
                  {sig.asset}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-gray-900 dark:text-white">{sig.type}</span>
                  <span className="text-[10px] text-gray-500 font-mono">Timeframe: {sig.timeframe} • Strength: {sig.strength}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  sig.status === 'Swept'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : sig.status === 'Mitigating'
                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                }`}>
                  {sig.status}
                </span>
                <span className={`text-xs font-mono font-bold ${sig.direction === 'Bullish' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {sig.direction === 'Bullish' ? '↑ LONG' : '↓ SHORT'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. ICT PO3 AMD Phase Analyzer & Divergence Scanner */}
      <div className="lg:col-span-3 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[520px]">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2 shrink-0">
          <Zap size={16} className="text-blue-400" /> ICT Power of 3 (PO3) & Divergence Map
        </h3>

        <div className="space-y-4 flex-1 overflow-y-auto scrollbar-hide pr-1">
          {/* SMT Divergence Tracker */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-blue-500/5 to-indigo-500/5 border border-blue-500/10">
            <h4 className="text-xs font-bold text-blue-400 mb-2 uppercase tracking-wider">SMT Correlation Divergence Scan</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400">EURUSD vs GBPUSD</span>
                <span className="text-emerald-400 font-bold bg-emerald-400/10 px-2 py-0.5 rounded text-[10px]">🟢 BULLISH SMT DIVERGENCE DETECTED</span>
              </div>
              <p className="text-[10px] text-gray-500 leading-relaxed">
                GBPUSD broke historical daily swing low while EURUSD sustained support. This confirms high-conviction institutional accumulation of Longs.
              </p>
            </div>
          </div>

          {/* ICT PO3 Diagram */}
          <div className="p-4 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
            <h4 className="text-xs font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wider">EUR/USD Power of 3 (PO3) Analysis</h4>
            
            <div className="relative h-16 w-full bg-black/30 rounded-xl border border-white/5 flex items-center justify-between px-6 mb-3">
              {/* ACCUMULATION */}
              <div className="flex flex-col items-center relative">
                <div className="w-4 h-4 rounded-full bg-blue-500 animate-pulse flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white"></div>
                </div>
                <span className="text-[10px] font-bold text-blue-400 mt-1">Accumulation</span>
              </div>

              <div className="h-0.5 flex-1 bg-gradient-to-r from-blue-500 to-red-500/60 mx-2"></div>

              {/* MANIPULATION */}
              <div className="flex flex-col items-center relative">
                <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center animate-[bounce_1.5s_infinite]">
                  <div className="w-2 h-2 rounded-full bg-white"></div>
                </div>
                <span className="text-[10px] font-bold text-red-400 mt-1">Manipulation</span>
              </div>

              <div className="h-0.5 flex-1 bg-gradient-to-r from-red-500/60 to-emerald-500 mx-2"></div>

              {/* DISTRIBUTION */}
              <div className="flex flex-col items-center relative">
                <div className="w-4 h-4 rounded-full bg-gray-500 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white"></div>
                </div>
                <span className="text-[10px] font-bold text-gray-500 mt-1">Distribution</span>
              </div>
            </div>

            <div className="p-2.5 bg-red-500/5 rounded-xl border border-red-500/10 text-red-400 text-xs">
              <span className="font-bold">🚨 CURRENT STATE: MANIPULATION PHASE</span>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                Market makers are actively hunting retail stops below 1.08200 to mitigate key daily Bullish Order Blocks. Prepare for sudden upward expansion.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Macroeconomic SMC Reaction Simulator */}
      <div className="lg:col-span-4 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[320px]">
        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
          <Cpu size={120} className="text-indigo-400" />
        </div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
          <Cpu size={16} className="text-indigo-400" /> Macro Institutional Order Flow Simulator
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Simulate the instant, step-by-step smart money manipulation and expansion cycles following major macroeconomic announcements.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 items-stretch flex-1 min-h-0">
          <div className="w-full sm:w-1/3 flex flex-col justify-center space-y-3 shrink-0">
            <div>
              <label className="block text-[10px] font-medium text-gray-400 mb-1 uppercase tracking-wider">Macro Event</label>
              <select
                value={selectedMacroEvent}
                onChange={(e) => { setSelectedMacroEvent(e.target.value); setNewsSimulationStep(0); }}
                className="w-full p-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-white/10 text-xs font-bold text-gray-900 dark:text-white"
              >
                <option value="FOMC">FOMC Interest Rate Announcement</option>
                <option value="CPI">CPI Inflation Surprise (+0.4%)</option>
                <option value="NFP">NFP Jobless Report Surprise</option>
              </select>
            </div>

            <button
              onClick={runMacroSimulation}
              disabled={isSimulatingNews}
              className="py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-all shadow-[0_0_12px_rgba(99,102,241,0.25)] flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <Sparkles size={12} />
              {isSimulatingNews ? 'Simulating...' : 'Run SMC Simulation'}
            </button>
          </div>

          <div className="flex-1 bg-black/40 rounded-xl border border-white/5 p-4 overflow-y-auto scrollbar-hide flex flex-col justify-center font-mono text-xs">
            <AnimatePresence mode="wait">
              {newsSimulationStep === 0 ? (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-gray-500 text-center space-y-1"
                >
                  <p>💻 SYSTEM READY</p>
                  <p className="text-[10px]">Select macroeconomic trigger to map algorithmic stop-run sequences.</p>
                </motion.div>
              ) : (
                <motion.div
                  key="sim"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-[10px] text-indigo-400 font-bold border-b border-white/5 pb-1">
                    <span>EVENT: {selectedMacroEvent} SEQUENCE</span>
                    <span className="animate-pulse">● ACTIVE INGESTION</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] leading-relaxed">
                    <p className={newsSimulationStep >= 1 ? 'text-blue-400 font-bold' : 'text-gray-600'}>
                      [STEP 1] Market makers accumulate deep passive liquidity above/below major swing points.
                    </p>
                    <p className={newsSimulationStep >= 2 ? 'text-red-400 font-bold' : 'text-gray-600'}>
                      [STEP 2] News release sparks aggressive stop-hunt sweep, taking out retail early longs/shorts.
                    </p>
                    <p className={newsSimulationStep >= 3 ? 'text-purple-400 font-bold' : 'text-gray-600'}>
                      [STEP 3] Price targets premium/discount iFVG and Order Blocks to achieve fair value equilibrium.
                    </p>
                    <p className={newsSimulationStep >= 4 ? 'text-emerald-400 font-bold' : 'text-gray-600'}>
                      [STEP 4] Strong institutional distribution expansion completes the market maker sweep cycle.
                    </p>
                  </div>

                  {newsSimulationStep === 5 && (
                    <div className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20 text-center">
                      ✓ SIMULATION COMPLETE: Algorithmic pricing equilibrium achieved.
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 4. VIP Sound alerts trigger setting */}
      <div className="lg:col-span-2 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[320px]">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
          <Volume2 size={16} className="text-yellow-400" /> VIP Sound Board & Audio Alert Calibrator
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Fine-tune and test high-fidelity audio signals. Never miss key SMC events on low timeframes.
        </p>

        <div className="space-y-3 flex-1 overflow-y-auto scrollbar-hide">
          <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Order Block Mitigation</span>
            <button
              onClick={() => playSMCAlertSound('ob')}
              className="px-2.5 py-1 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 border border-yellow-500/20 rounded text-[11px] font-bold transition-colors"
            >
              Test Alert
            </button>
          </div>

          <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Market CHoCH / BOS</span>
            <button
              onClick={() => playSMCAlertSound('choch')}
              className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 border border-blue-500/20 rounded text-[11px] font-bold transition-colors"
            >
              Test Alert
            </button>
          </div>

          <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Liquidity Sweep Hunt</span>
            <button
              onClick={() => playSMCAlertSound('sweep')}
              className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded text-[11px] font-bold transition-colors"
            >
              Test Alert
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
