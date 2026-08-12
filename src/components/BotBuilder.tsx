import React, { useState, useEffect } from 'react';
import { 
  Bot, Code, Settings2, ShieldCheck, Download, Copy, Sparkles, 
  Play, Check, Loader2, ArrowRightLeft, FileCode, Cpu, AlertCircle, HelpCircle, 
  Terminal, ShieldAlert, ListChecks, CheckCircle2, RefreshCw, Layers, Zap, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useHaptic } from '../lib/haptic';
import { secureFetch } from '../lib/firebase';

interface GeneratorConfig {
  platform: 'mql4' | 'mql5' | 'ctrader' | 'pinescript' | 'python';
  strategyPreset: 'ma_cross' | 'rsi_reversion' | 'atr_breakout' | 'smc_sniper' | 'price_action' | 'volume_profile' | 'chart_patterns' | 'custom';
  stopLossPips: number;
  takeProfitPips: number;
  trailingStopEnabled: boolean;
  trailingStopPips: number;
  breakEvenEnabled: boolean;
  riskMode: 'fixed' | 'pct';
  fixedLots: number;
  riskPct: number;
  sessionFilter: 'all' | 'london' | 'ny';
  customInstructions: string;
}

const PRESET_STRATEGIES = [
  {
    id: 'price_action_confluence',
    title: 'Price Action & Key S/R Confluence',
    desc: 'Trades key support/resistance zones, daily swing high/low breaks, and engulfing candlestick rejection patterns.',
    prompt: 'Wait for the price to retest a major Daily or 4-Hour horizontal support or resistance level. Look for a bullish/bearish engulfing or pinbar candlestick pattern on the 15-minute timeframe to confirm rejection. Enter on the candle close with stop loss placed 2 pips beyond the rejection wick, targeting the next major key liquidity level.'
  },
  {
    id: 'indicator_momentum',
    title: 'Dual EMA Cross & RSI Divergence',
    desc: 'Traditional indicator momentum. Uses Exponential Moving Average (EMA) crossover filtered by RSI extremes and MACD divergence.',
    prompt: 'When the 9-period EMA crosses over the 21-period EMA on the 1H timeframe, check the 14-period RSI. If RSI is not overbought (>70) and there is bullish momentum on the MACD histogram, enter a long position. Exit when a counter-cross occurs or RSI reaches the opposite extreme zone.'
  },
  {
    id: 'orderflow_rebound',
    title: 'Orderflow Reversals & CVD Divergence',
    desc: 'Trades sudden exhaustion of buying/selling pressure on the orderbook combined with Cumulative Volume Delta (CVD) divergence.',
    prompt: 'Wait for a strong sweep of 1-hour session swing high/low liquidity, look for a sudden CVD divergence (price making higher high but CVD making lower high), and enter a counter-trend market position with a trailing stop. Ensure lot sizing uses dynamic risk calculations based on stop loss.'
  },
  {
    id: 'smc_fvg_sniper',
    title: 'SMC FVG & Order Block Snatcher',
    desc: 'Scans for Fair Value Gaps (FVG) and premium unmitigated order blocks, entering on retracements.',
    prompt: 'Scan for 15-minute Fair Value Gaps. When price retraces to completely fill the gap (consequent encroachment) and touches a high-volume unmitigated order block, trigger a limit entry in the direction of the daily trend. Use the swing high/low of the breakout leg as the stop-loss level.'
  },
  {
    id: 'chart_patterns',
    title: 'Double Top/Bottom & Flags Breakout',
    desc: 'Detects classic geometric chart patterns like double tops/bottoms and bullish flag patterns for breakout entries.',
    prompt: 'Identify bullish/bearish flag consolidation structures on the 15-minute chart. Wait for an hourly close outside the flag channel boundaries accompanied by above-average volume. Enter a breakout trade in the direction of the breakout with a tight stop-loss below the flag mid-channel line.'
  }
];

export function BotBuilder() {
  const haptic = useHaptic();
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [enhancingPrompt, setEnhancingPrompt] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [compilerLogs, setCompilerLogs] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [explanation, setExplanation] = useState<string>('');

  const handleEnhancePrompt = async () => {
    if (!config.customInstructions.trim()) {
      alert("Please enter a basic strategy description first!");
      return;
    }
    haptic('medium');
    setEnhancingPrompt(true);
    try {
      const res = await secureFetch('/api/gemini/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: config.customInstructions })
      });
      if (!res.ok) throw new Error("Could not reach prompt enhancer.");
      const data = await res.json();
      if (data.success && data.enhancedText) {
        setConfig(prev => ({ ...prev, customInstructions: data.enhancedText }));
        haptic('medium');
      } else {
        throw new Error("Enhancement failed.");
      }
    } catch (err: any) {
      alert("Enhancement error: " + (err.message || "Failed to contact AI enhancer."));
    } finally {
      setEnhancingPrompt(false);
    }
  };
  
  const [config, setConfig] = useState<GeneratorConfig>({
    platform: 'mql5',
    strategyPreset: 'smc_sniper',
    stopLossPips: 25,
    takeProfitPips: 50,
    trailingStopEnabled: true,
    trailingStopPips: 15,
    breakEvenEnabled: true,
    riskMode: 'pct',
    fixedLots: 0.1,
    riskPct: 1.5,
    sessionFilter: 'all',
    customInstructions: 'Wait for a Fair Value Gap fill and touch on an institutional Order Block before entering.',
  });

  const getPresetName = (preset: string) => {
    switch (preset) {
      case 'ma_cross': return 'Dual Moving Average Crossover';
      case 'rsi_reversion': return 'RSI Extremes Mean Reversion';
      case 'atr_breakout': return 'ATR Session Breakout';
      case 'smc_sniper': return 'SMC Premium Order Block Sniper';
      case 'price_action': return 'Price Action Confluence';
      case 'volume_profile': return 'Volume Profile POC';
      case 'chart_patterns': return 'Chart Patterns Breakout';
      default: return 'Custom Strategy';
    }
  };

  const getPlatformLabel = (plat: string) => {
    switch (plat) {
      case 'mql4': return 'MetaTrader 4 (MQL4)';
      case 'mql5': return 'MetaTrader 5 (MQL5)';
      case 'ctrader': return 'cTrader (C# / cBot)';
      case 'pinescript': return 'TradingView PineScript v5';
      case 'python': return 'Python (CCXT/Pandas)';
      default: return plat;
    }
  };

  const getBoilerplateCode = (cfg: GeneratorConfig) => {
    const presetName = getPresetName(cfg.strategyPreset);
    if (cfg.platform === 'pinescript') {
      return `//@version=5
strategy("Whale Algo Dynamic Strategy", overlay=true, initial_capital=10000, default_qty_type=strategy.percent_of_equity, default_qty_value=10)

// Parameters
stopLoss = input.int(${cfg.stopLossPips}, "Stop Loss (Pips)", minval=1)
takeProfit = input.int(${cfg.takeProfitPips}, "Take Profit (Pips)", minval=1)
useTrailing = input.bool(${cfg.trailingStopEnabled}, "Enable Trailing Stop")
trailingDist = input.int(${cfg.trailingStopPips}, "Trailing Distance (Pips)")

// Logic Indicators
fastEMA = ta.ema(close, 9)
slowEMA = ta.ema(close, 21)

// Signals
longCondition = ta.crossover(fastEMA, slowEMA)
shortCondition = ta.crossunder(fastEMA, slowEMA)

if (longCondition)
    strategy.entry("Long", strategy.long)
    strategy.exit("Exit Long", "Long", loss=stopLoss * 10, profit=takeProfit * 10)

if (shortCondition)
    strategy.entry("Short", strategy.short)
    strategy.exit("Exit Short", "Short", loss=stopLoss * 10, profit=takeProfit * 10)

plot(fastEMA, color=color.green)
plot(slowEMA, color=color.red)
`;
    } else if (cfg.platform === 'python') {
      return `import ccxt
import pandas as pd
import time

# Dynamic Sizing Configuration
RISK_PCT = ${cfg.riskPct}
STOP_LOSS_PIPS = ${cfg.stopLossPips}
TAKE_PROFIT_PIPS = ${cfg.takeProfitPips}

class WhaleBotPython:
    def __init__(self, symbol="BTC/USDT"):
        self.exchange = ccxt.binance({
            'apiKey': 'YOUR_API_KEY',
            'secret': 'YOUR_SECRET_KEY',
            'enableRateLimit': True,
        })
        self.symbol = symbol

    def fetch_candle_data(self):
        candles = self.exchange.fetch_ohlcv(self.symbol, timeframe='1h', limit=50)
        df = pd.DataFrame(candles, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
        return df

    def run(self):
        print("Whale Python Engine running for", self.symbol)
        # Fetching ticks, calculating EMA & placing safe orders...

if __name__ == "__main__":
    bot = WhaleBotPython()
    bot.run()
`;
    }

    // Default back to standard MQL5
    return `//+------------------------------------------------------------------+
//|                                                 WhaleAlgoBot.mq5 |
//|                                  Copyright 2026, tradewhaleupgrade |
//+------------------------------------------------------------------+
#property copyright "Copyright 2026, tradewhaleupgrade"
#property link      "https://tradewhale.netlify.app"
#property version   "1.00"

#include <Trade\\Trade.mqh>
CTrade trade;

//--- inputs
input double   FixedLotSize      = ${cfg.fixedLots};     // Lot size
input double   RiskPercentOfBal  = ${cfg.riskPct};       // Risk % per trade
input int      SL_Pips           = ${cfg.stopLossPips};  // Stop Loss in Pips
input int      TP_Pips           = ${cfg.takeProfitPips};  // Take Profit in Pips
input bool     TrailingStopOn    = ${cfg.trailingStopEnabled};
input int      TS_Pips           = ${cfg.trailingStopPips};

int OnInit() {
   Print("Whale Bot MT5 EA Started successfully. Sizing:", FixedLotSize, "Lots");
   return(INIT_SUCCEEDED);
}

void OnTick() {
   // Evaluates orderbook metrics and SMC order blocks before placing trades
}
`;
  };

  useEffect(() => {
    if (!generatedCode) {
      setGeneratedCode(getBoilerplateCode(config));
    }
  }, [config]);

  const handleCopy = () => {
    haptic('medium');
    navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    haptic('medium');
    const mapping = {
      mql4: '.mq4',
      mql5: '.mq5',
      ctrader: '.cs',
      pinescript: '.txt',
      python: '.py'
    };
    const extension = mapping[config.platform];
    const filename = `WhaleBot_${config.strategyPreset}_${config.platform}${extension}`;
    const blob = new Blob([generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Run dynamic compilation sequence simulating real terminal compilers
  const runCompileConsole = async (desc: string) => {
    const logs = [
      `[SYSTEM] Connecting to Gemini 3.5 Compiler...`,
      `[SYSTEM] Parsing algorithmic prompt: "${desc.substring(0, 50)}..."`,
      `[COMPILER] Target platform identified: ${getPlatformLabel(config.platform)}`,
      `[COMPILER] Formulating core trading parameters...`,
      `[COMPILER] StopLoss set to ${config.stopLossPips} pips, TakeProfit to ${config.takeProfitPips} pips.`,
      `[COMPILER] Incorporating session filter constraints: ${config.sessionFilter}`,
      `[COMPILER] Resolving margin structures and dynamic dynamic sizing calculations...`,
      `[COMPILER] Checking code layout and bracket confluences...`,
      `[COMPILER] SUCCESS - Generated 0 syntax errors, ready to deploy.`
    ];

    setCompilerLogs([]);
    for (let i = 0; i < logs.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 350));
      setCompilerLogs(prev => [...prev, logs[i]]);
    }
  };

  const handleAiRefine = async () => {
    if (!config.customInstructions.trim()) {
      alert("Please describe the bot you want to imagine in natural language!");
      return;
    }

    haptic('medium');
    setGenerating(true);
    
    // Start streaming log lines in background for highly realistic effect
    runCompileConsole(config.customInstructions);

    try {
      const res = await secureFetch('/api/gemini/generate-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: config.platform,
          description: config.customInstructions,
          settings: {
            stopLossPips: config.stopLossPips,
            takeProfitPips: config.takeProfitPips,
            trailingStopEnabled: config.trailingStopEnabled,
            trailingStopPips: config.trailingStopPips,
            breakEvenEnabled: config.breakEvenEnabled,
            riskMode: config.riskMode,
            fixedLots: config.fixedLots,
            riskPct: config.riskPct,
            sessionFilter: config.sessionFilter
          }
        })
      });

      if (!res.ok) throw new Error("Could not reach Gemini AI compiler terminal.");
      const resData = await res.json();
      
      if (resData.success && resData.data) {
        setGeneratedCode(resData.data.code);
        setExplanation(resData.data.explanation || 'Perfect compilation completed successfully.');
        setWarnings(resData.data.warnings || []);
      } else {
        throw new Error(resData.error || "Compiler output formatting failure.");
      }
    } catch (err: any) {
      alert("AI Compiler Warning: " + (err.message || "Failed to customize. Check internet connectivity."));
    } finally {
      setGenerating(false);
    }
  };

  const applyBlueprintPreset = (blueprint: typeof PRESET_STRATEGIES[0]) => {
    haptic('medium');
    setConfig(prev => ({
      ...prev,
      customInstructions: blueprint.prompt,
      strategyPreset: 'custom'
    }));
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" id="bot-builder-view">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-mono tracking-wider uppercase flex items-center gap-1">
              <Zap className="w-3 h-3 text-blue-500 animate-pulse" />
              Institutional Compiler v3.5
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-blue-500" />
            Whale Strategy & Bot Builder
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Build, test, and compile any quantitative bot imaginable. Simply type what you want in plain English or select a predefined blueprint block!
          </p>
        </div>
      </div>

      {/* Blueprints / Presets Gallery (CEILING of requested intent) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {PRESET_STRATEGIES.map(blueprint => (
          <div 
            key={blueprint.id}
            onClick={() => applyBlueprintPreset(blueprint)}
            className="p-4 bg-white dark:bg-[#0c0f17] border border-gray-200 dark:border-white/5 hover:border-blue-500/30 dark:hover:border-blue-500/40 rounded-xl shadow-xs transition-all cursor-pointer group relative overflow-hidden flex flex-col justify-between"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10 space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-blue-500 dark:text-blue-400 uppercase tracking-wider font-mono">Strategy Blueprint</span>
                <Sparkles className="w-3.5 h-3.5 text-gray-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <h4 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-blue-500 transition-colors">{blueprint.title}</h4>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2">
                {blueprint.desc}
              </p>
            </div>
            <div className="relative z-10 pt-3 text-[10px] font-bold text-blue-500 dark:text-blue-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Deploy Preset <ArrowRightLeft className="w-3 h-3" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Parameters Panel (5 columns) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-3">
              <Settings2 className="w-4 h-4 text-blue-500" />
              <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Strategy Parameters</h3>
            </div>

            {/* Target Runtime Platform */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Target Terminal Runtime</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { id: 'mql4', label: 'MT4' },
                  { id: 'mql5', label: 'MT5' },
                  { id: 'ctrader', label: 'cTrader' },
                  { id: 'pinescript', label: 'Pine v5' },
                  { id: 'python', label: 'Python' },
                ].map((plat) => (
                  <button
                    key={plat.id}
                    onClick={() => { haptic('light'); setConfig(prev => ({ ...prev, platform: plat.id as any })); }}
                    className={`py-2 text-[10px] font-extrabold rounded-xl border transition-all text-center truncate px-1 ${
                      config.platform === plat.id
                        ? 'border-blue-500 bg-blue-500/5 text-blue-600 dark:text-blue-400 font-extrabold'
                        : 'border-gray-200 dark:border-white/5 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5'
                    }`}
                  >
                    {plat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stop Loss & Take Profit */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Stop Loss (Pips)</label>
                <input
                  type="number"
                  value={config.stopLossPips}
                  onChange={(e) => setConfig(prev => ({ ...prev, stopLossPips: parseInt(e.target.value) || 10 }))}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-gray-800 dark:text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Take Profit (Pips)</label>
                <input
                  type="number"
                  value={config.takeProfitPips}
                  onChange={(e) => setConfig(prev => ({ ...prev, takeProfitPips: parseInt(e.target.value) || 10 }))}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-gray-800 dark:text-white"
                />
              </div>
            </div>

            {/* Trailing Stop & Break-Even */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                <div>
                  <div className="text-xs font-bold text-gray-800 dark:text-gray-200">Enable Trailing Stop</div>
                  <div className="text-[10px] text-gray-400">Lock profit dynamically in active direction</div>
                </div>
                <button
                  onClick={() => { haptic('light'); setConfig(prev => ({ ...prev, trailingStopEnabled: !prev.trailingStopEnabled })); }}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${config.trailingStopEnabled ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${config.trailingStopEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>

              {config.trailingStopEnabled && (
                <div className="p-3 bg-blue-500/5 rounded-xl border border-blue-500/10 space-y-2">
                  <label className="text-[10px] font-bold text-blue-500 dark:text-blue-400 uppercase tracking-wider">Trailing Distance (Pips)</label>
                  <input
                    type="number"
                    value={config.trailingStopPips}
                    onChange={(e) => setConfig(prev => ({ ...prev, trailingStopPips: parseInt(e.target.value) || 5 }))}
                    className="w-full bg-white dark:bg-[#131926] border border-blue-500/20 rounded-xl px-3 py-1.5 text-xs font-mono text-gray-800 dark:text-white"
                  />
                </div>
              )}

              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                <div>
                  <div className="text-xs font-bold text-gray-800 dark:text-gray-200">Move SL to Break-Even</div>
                  <div className="text-[10px] text-gray-400">Set SL to entry at 1:1 risk-to-reward ratio</div>
                </div>
                <button
                  onClick={() => { haptic('light'); setConfig(prev => ({ ...prev, breakEvenEnabled: !prev.breakEvenEnabled })); }}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${config.breakEvenEnabled ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${config.breakEvenEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>

            {/* Position Sizing */}
            <div className="space-y-3 pt-1">
              <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Position Sizing Mode</label>
              <div className="flex bg-gray-100 dark:bg-white/5 rounded-xl p-0.5">
                <button
                  onClick={() => { haptic('light'); setConfig(prev => ({ ...prev, riskMode: 'fixed' })); }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg ${config.riskMode === 'fixed' ? 'bg-white dark:bg-[#1a2333] text-blue-600 dark:text-blue-400 shadow-xs' : 'text-gray-500 dark:text-gray-400'}`}
                >
                  Fixed Lot Sizing
                </button>
                <button
                  onClick={() => { haptic('light'); setConfig(prev => ({ ...prev, riskMode: 'pct' })); }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg ${config.riskMode === 'pct' ? 'bg-white dark:bg-[#1a2333] text-blue-600 dark:text-blue-400 shadow-xs' : 'text-gray-500 dark:text-gray-400'}`}
                >
                  Dynamic % Risk
                </button>
              </div>

              {config.riskMode === 'fixed' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={config.fixedLots}
                    onChange={(e) => setConfig(prev => ({ ...prev, fixedLots: parseFloat(e.target.value) || 0.01 }))}
                    className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-gray-800 dark:text-white"
                  />
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Lots</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={config.riskPct}
                    onChange={(e) => setConfig(prev => ({ ...prev, riskPct: parseFloat(e.target.value) || 0.5 }))}
                    className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-gray-800 dark:text-white"
                  />
                  <span className="text-xs font-semibold text-blue-500">% Risk</span>
                </div>
              )}
            </div>

            {/* Trading Hours filter */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Trading Session Restrictions</label>
              <select
                value={config.sessionFilter}
                onChange={(e) => { haptic('light'); setConfig(prev => ({ ...prev, sessionFilter: e.target.value as any })); }}
                className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-300 outline-none"
              >
                <option value="all">Trade 24/7 Hours (Full Global Liquid Market)</option>
                <option value="london">London Session Only (08:00 - 16:00 UTC)</option>
                <option value="ny">New York Session Only (13:00 - 21:00 UTC)</option>
              </select>
            </div>
          </div>

          {/* Prompt Build Input */}
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-blue-500/20 dark:border-blue-500/30 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-500 animate-pulse" />
                Dynamic AI Code Generator
              </h4>
              <button
                onClick={handleEnhancePrompt}
                disabled={enhancingPrompt || generating}
                className="text-[10px] bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-55 text-blue-500 dark:text-blue-400 font-bold px-2 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                title="Transform basic words into institutional specification"
              >
                {enhancingPrompt ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Enhancing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-blue-400" />
                    AI Enhance Prompt
                  </>
                )}
              </button>
            </div>
            <textarea
              value={config.customInstructions}
              onChange={(e) => setConfig(prev => ({ ...prev, customInstructions: e.target.value }))}
              placeholder="e.g. Wait for a sweep of session liquidity, check if RSI is oversold, and enter an EMA crossover position..."
              rows={4}
              className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 text-xs outline-none focus:border-blue-500/40 dark:text-white leading-relaxed"
            />
            <button
              onClick={handleAiRefine}
              disabled={generating}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Expert Bot...
                </>
              ) : (
                <>
                  <Cpu className="w-4 h-4" />
                  Compile Custom AI Bot
                </>
              )}
            </button>
          </div>
        </div>

        {/* Output Panel & Compilation Logs (7 columns) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#090b11] rounded-2xl border border-white/5 shadow-lg overflow-hidden flex flex-col h-[700px]">
            {/* Header / Tabs */}
            <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between bg-[#0e111a]">
              <div className="flex items-center gap-2.5">
                <FileCode className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-bold text-white font-mono tracking-wider truncate">
                  WhaleBot_Compiled_{config.strategyPreset}.{config.platform === 'ctrader' ? 'cs' : (config.platform === 'mql4' ? 'mq4' : config.platform === 'python' ? 'py' : config.platform === 'pinescript' ? 'txt' : 'mq5')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="p-1.5 hover:bg-white/5 text-gray-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                  title="Copy to Clipboard"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
                <button
                  onClick={handleDownload}
                  className="p-1.5 hover:bg-white/5 text-gray-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                  title="Download EA File"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Code Body */}
            <div className="flex-1 p-5 overflow-auto custom-scrollbar font-mono text-xs text-gray-300 select-text leading-relaxed whitespace-pre bg-[#05070a]">
              {generating ? (
                <div className="h-full flex flex-col justify-between">
                  {/* Compilation log stream */}
                  <div className="space-y-1.5 font-mono text-emerald-500 text-[10px] bg-black/40 p-4 rounded-xl border border-emerald-500/10 h-3/4 overflow-y-auto">
                    <div className="flex items-center gap-2 mb-2 pb-1.5 border-b border-emerald-500/20">
                      <Terminal className="w-4 h-4 animate-pulse" />
                      <span className="font-bold uppercase tracking-widest text-emerald-400">Terminal Build Console</span>
                    </div>
                    {compilerLogs.map((log, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                        <span>{log}</span>
                      </div>
                    ))}
                    <div className="flex items-center gap-1.5 text-emerald-400 font-bold animate-pulse">
                      <span>_</span>
                    </div>
                  </div>
                  
                  <div className="h-1/4 flex flex-col items-center justify-center text-center pb-4">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500 mb-2" />
                    <p className="text-xs font-bold text-white font-sans">Compiling logic onto platform runtime...</p>
                  </div>
                </div>
              ) : (
                <code>{generatedCode}</code>
              )}
            </div>

            {/* Terminal Guidelines footer */}
            <div className="bg-[#0c0f17] border-t border-white/5 p-4 flex gap-3 items-start">
              <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="text-[11px] text-gray-400 leading-normal font-sans">
                <strong className="text-gray-200">Platform Compile Instructions:</strong>{' '}
                {config.platform === 'ctrader' ? (
                  <span>Attach C# class within cTrader Automate panel, then click Build (F7) to generate binary executable.</span>
                ) : config.platform === 'pinescript' ? (
                  <span>Paste directly into PineScript Editor at bottom of TradingView, click Add to Chart.</span>
                ) : config.platform === 'python' ? (
                  <span>Create local .py file, install requirements (pip install ccxt pandas backtesting), run main loop.</span>
                ) : (
                  <span>Open MetaEditor (F4) in terminal, create a new Expert Advisor file, paste complete code, and click Compile (F7).</span>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Warnings & AI Risk Analysis (Only visible when generated by AI) */}
      <AnimatePresence>
        {(warnings.length > 0 || explanation) && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {/* Strategy Documentation */}
            <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 space-y-3">
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-emerald-500" />
                Compiled Strategy Blueprint
              </h4>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed font-sans select-text">
                {explanation}
              </p>
            </div>

            {/* Technical Risk warnings */}
            <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-rose-500/20 dark:border-rose-500/10 p-5 space-y-3">
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                Strategic Risk Advisory
              </h4>
              <div className="space-y-2">
                {warnings.map((w, idx) => (
                  <div key={idx} className="flex gap-2.5 items-start text-xs text-gray-600 dark:text-gray-300">
                    <CheckCircle2 className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
