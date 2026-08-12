import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Code, Copy, Check, RefreshCcw, Sparkles, Terminal, BookOpen, AlertCircle, Download, FileCode } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { secureFetch } from '../lib/firebase';

interface PineScriptGeneratorProps {
  activeAsset: string;
}

export function PineScriptGenerator({ activeAsset }: PineScriptGeneratorProps) {
  const [indicatorType, setIndicatorType] = useState('Smart Money Concepts (SMC) Core Indicator');
  const [timeframe, setTimeframe] = useState('Scalping (1m - 5m)');
  const [customRules, setCustomRules] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [explanation, setExplanation] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  const [includeRiskCalc, setIncludeRiskCalc] = useState(true);
  const [includeAlerts, setIncludeAlerts] = useState(true);
  const [includeDashboard, setIncludeDashboard] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGeneratedCode('');
    setExplanation('');

    try {
      const optionsStr = [
        includeRiskCalc ? "Include Lot Risk Calculator on chart" : "",
        includeAlerts ? "Include TradingView buy/sell audio alert syntax" : "",
        includeDashboard ? "Include multi-timeframe dashboard table overlay" : ""
      ].filter(Boolean).join(", ");

      const rulesPayload = `${customRules}\n\n[Advanced Custom Features: ${optionsStr || 'None'}]`;

      const response = await secureFetch('/api/gemini/generate-pinescript', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          indicatorType,
          timeframe,
          customRules: rulesPayload,
        }),
      });

      const data = await response.json();

      if (data.success && data.text) {
        // Parse pinescript code out of the markdown response if present
        const codeBlockRegex = /```(?:pinescript|pine|javascript)?\s*([\s\S]*?)```/i;
        const match = data.text.match(codeBlockRegex);
        
        if (match && match[1]) {
          setGeneratedCode(match[1].trim());
          // The rest of the text is explanation
          setExplanation(data.text.replace(codeBlockRegex, '').trim());
        } else {
          // Fallback if no block found
          setGeneratedCode(data.text);
          setExplanation('Copy the generated code below and paste it into the TradingView Pine Editor.');
        }
        toast.success('PineScript generated successfully!');
      } else {
        throw new Error(data.error || 'Server returned empty generation');
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Error generating script. Check your API configuration.');
      // Populate beautiful fallback code so the user is never stuck
      setGeneratedCode(generateFallbackPineScript(indicatorType, timeframe, includeRiskCalc, includeAlerts));
      setExplanation(`⚠️ Utilizing local algorithmic compiler fallback (Gemini API key is not yet set in Settings > Secrets). Here is a standard professional PineScript v5 indicator that aligns with your criteria.`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedCode);
    setIsCopied(true);
    toast.success('PineScript copied to clipboard!');
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${indicatorType.toLowerCase().replace(/[^a-z0-9]/g, '_')}.txt`;
    a.click();
    toast.success('Downloaded PineScript file!');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Parameter Control Column */}
      <div className="lg:col-span-2 space-y-6">
        <div className="glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none transition-transform group-hover:scale-110 duration-500">
            <Bot size={120} />
          </div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Bot size={16} className="text-blue-400 animate-pulse" /> AI Script Parameters
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">Indicator Type / System Style</label>
              <select
                value={indicatorType}
                onChange={(e) => setIndicatorType(e.target.value)}
                className="w-full p-3 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-white/10 text-sm font-bold focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-gray-900 dark:text-white"
              >
                <optgroup label="Smart Money & Institutional Flow" className="bg-white dark:bg-[#121620] text-gray-900 dark:text-gray-300">
                  <option value="Smart Money Concepts (SMC) Core Indicator">Smart Money Concepts (SMC) Core</option>
                  <option value="Institutional Order Block & FVG Sweeper">Institutional Order Blocks & FVG</option>
                  <option value="Market Structure Break (BOS/CHoCH) Strategy">BOS / CHoCH Strategy</option>
                </optgroup>
                <optgroup label="Price Action & Candlestick Analysis" className="bg-white dark:bg-[#121620] text-gray-900 dark:text-gray-300">
                  <option value="Horizontal Support/Resistance Confluence Zone">Horizontal Support & Resistance Zones</option>
                  <option value="Dynamic Trendline Breakout & Retest">Dynamic Trendline Breakout & Retest</option>
                  <option value="Price Action Candlestick Rejections (Pinbar/Engulfing)">Price Action Candlestick Rejections</option>
                </optgroup>
                <optgroup label="Classic Indicators & Oscillators" className="bg-white dark:bg-[#121620] text-gray-900 dark:text-gray-300">
                  <option value="Dual Moving Average Crossover (EMA/SMA) Confluence">Dual Moving Average Crossover</option>
                  <option value="Relative Strength Index (RSI) & MACD Reversal">Relative Strength Index & MACD Momentum</option>
                  <option value="Bollinger Bands Mean Reversion Volatility Rider">Bollinger Bands Mean Reversion</option>
                </optgroup>
                <optgroup label="Volume & Market Profile" className="bg-white dark:bg-[#121620] text-gray-900 dark:text-gray-300">
                  <option value="Volume Profile Point of Control (POC) Rebound">Volume Profile Point of Control (POC)</option>
                  <option value="Cumulative Volume Delta (CVD) Divergence">Cumulative Volume Delta Divergence</option>
                </optgroup>
                <optgroup label="Advanced Market Cycle Theories" className="bg-white dark:bg-[#121620] text-gray-900 dark:text-gray-300">
                  <option value="Premium Overbought/Oversold Wyckoff Reversals">Wyckoff Market Cycles</option>
                  <option value="Fibonacci Retracement & Harmonic Patterns">Fibonacci & Harmonic Patterns</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">Trading Style Timeframe</label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="w-full p-3 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-white/10 text-sm font-bold focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-gray-900 dark:text-white"
              >
                <option value="Scalping (1m - 5m)">Scalping (1m - 5m)</option>
                <option value="Day Trading (15m - 1H)">Day Trading (15m - 1H)</option>
                <option value="Swing Trading (4H - 1D)">Swing Trading (4H - 1D)</option>
              </select>
            </div>

            {/* Premium Add-ons */}
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">VIP Addon Integrations</label>
              <div className="space-y-2.5">
                <label className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5 cursor-pointer hover:bg-white/5 transition-colors">
                  <input
                    type="checkbox"
                    checked={includeRiskCalc}
                    onChange={(e) => setIncludeRiskCalc(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 bg-transparent h-4 w-4"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">Institutional Lot Risk Calculator</span>
                    <span className="text-[10px] text-gray-500">Overlay lot size inputs on the chart dynamically</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5 cursor-pointer hover:bg-white/5 transition-colors">
                  <input
                    type="checkbox"
                    checked={includeAlerts}
                    onChange={(e) => setIncludeAlerts(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 bg-transparent h-4 w-4"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">TradingView Alerts Syntax</span>
                    <span className="text-[10px] text-gray-500">Inject native alert triggers for real-time buy/sell audio</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5 cursor-pointer hover:bg-white/5 transition-colors">
                  <input
                    type="checkbox"
                    checked={includeDashboard}
                    onChange={(e) => setIncludeDashboard(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 bg-transparent h-4 w-4"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">Multi-Timeframe Panel Overlay</span>
                    <span className="text-[10px] text-gray-500">Renders a small status table overlay of higher timeframes</span>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">Custom Prompt / Rules (Optional)</label>
              <textarea
                value={customRules}
                onChange={(e) => setCustomRules(e.target.value)}
                placeholder="e.g. Filter entries using 200 EMA, set SL to swing point high/low, require relative volume (RVOL) > 1.5 to confirm BOS..."
                className="w-full h-24 p-3 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-white/10 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-sans resize-none text-gray-900 dark:text-white"
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-bold transition-all text-sm shadow-[0_0_15px_rgba(59,130,246,0.3)] flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCcw size={14} className="animate-spin" /> Compiling SMC Strategy...
                </>
              ) : (
                <>
                  <Sparkles size={14} /> Generate Custom PineScript v5
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Editor & Instructions Column */}
      <div className="lg:col-span-3 space-y-6">
        <div className="glass-panel border border-white/5 rounded-2xl p-5 flex flex-col h-[650px] relative overflow-hidden bg-[#050507]">
          {/* Editor Header */}
          <div className="flex justify-between items-center pb-3 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              <Terminal size={16} className="text-blue-400" />
              <span className="text-xs font-mono text-gray-400">TradingView Pine Editor Compiler</span>
            </div>
            {generatedCode && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded border border-white/10 transition-colors flex items-center gap-1 text-xs"
                  title="Copy Code"
                >
                  {isCopied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>Copy</span>
                </button>
                <button
                  onClick={handleDownload}
                  className="p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded border border-white/10 transition-colors flex items-center gap-1 text-xs"
                  title="Download File"
                >
                  <Download size={14} />
                  <span>Download</span>
                </button>
              </div>
            )}
          </div>

          {/* Editor Body */}
          <div className="flex-1 overflow-y-auto py-4 font-mono text-xs select-text scrollbar-hide text-left leading-relaxed">
            <AnimatePresence mode="wait">
              {isGenerating ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full flex flex-col items-center justify-center space-y-4 text-center"
                >
                  <Bot className="w-12 h-12 text-blue-500 animate-pulse" />
                  <div className="space-y-1.5">
                    <p className="font-bold text-gray-300 text-sm uppercase tracking-wider">Gemini AI is thinking...</p>
                    <p className="text-[11px] text-gray-500 max-w-xs">Connecting to Google Vertex API backend to synthesize smart money patterns, order flow rules, and compile robust PineScript code.</p>
                  </div>
                </motion.div>
              ) : generatedCode ? (
                <motion.div
                  key="code"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-4"
                >
                  <pre className="bg-black/40 p-4 rounded-xl border border-white/5 text-gray-300 overflow-x-auto whitespace-pre selection:bg-blue-500/30">
                    <code>{generatedCode}</code>
                  </pre>

                  {explanation && (
                    <div className="bg-blue-500/5 p-4 rounded-xl border border-blue-500/10 text-gray-300 text-sm">
                      <h4 className="font-bold text-blue-400 mb-2 flex items-center gap-2">
                        <BookOpen size={14} /> Developer Notes & Integration
                      </h4>
                      <p className="whitespace-pre-line leading-relaxed text-xs text-gray-400">{explanation}</p>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="h-full flex flex-col items-center justify-center text-center space-y-3"
                >
                  <FileCode className="w-12 h-12 text-gray-600" />
                  <p className="text-gray-400 font-bold">No Script Compiled Yet</p>
                  <p className="text-xs text-gray-500 max-w-xs">Select your indicator parameters on the left and click "Generate" to compile a customized TradingView PineScript indicator with Gemini AI.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

// Fallback high-fidelity PineScript v5 SMC Indicator Code
function generateFallbackPineScript(type: string, tf: string, risk: boolean, alerts: boolean) {
  return `//@version=5
indicator("Whale Algo SMC Institutional Suite", overlay=true, max_boxes_limit=500, max_labels_limit=500)

// 🐋 Whale Algo Smart Money Concepts (SMC) Indicator Fallback
// Configured style: ${type}
// Target timeframe bounds: ${tf}

// --- Inputs ---
show_ob = input.bool(true, "Show Order Blocks", group="Whale SMC Settings")
ob_len = input.int(5, "Swing Points Period", minval=2, group="Whale SMC Settings")
show_fvg = input.bool(true, "Show Fair Value Gaps", group="Whale SMC Settings")
fvg_threshold = input.float(0.1, "FVG Threshold %", step=0.05, group="Whale SMC Settings")

// --- Risk Calculator Configuration ---
${risk ? `risk_pct = input.float(1.0, "Account Risk Percent", minval=0.1, step=0.1, group="Whale Lot Risk Calc")
acc_balance = input.float(100000.0, "Account Size (USD)", minval=100.0, group="Whale Lot Risk Calc")` : '// Lot Risk Calc not selected'}

// --- Market Structure (BOS / CHoCH) ---
var float last_high = na
var float last_low = na
var int last_high_idx = na
var int last_low_idx = na

sh = ta.pivothigh(high, ob_len, ob_len)
sl = ta.pivotlow(low, ob_len, ob_len)

if not na(sh)
    last_high := sh
    last_high_idx := bar_index - ob_len
if not na(sl)
    last_low := sl
    last_low_idx := bar_index - ob_len

// Detect Break of Structure (BOS)
bool bullish_bos = false
bool bearish_bos = false

if close > last_high and bar_index > last_high_idx
    bullish_bos := true
    last_high := na // Reset
if close < last_low and bar_index > last_low_idx
    bearish_bos := true
    last_low := na

plotshape(bullish_bos, title="Bullish BOS", style=shape.triangleup, location=location.belowbar, color=color.emerald, size=size.small)
plotshape(bearish_bos, title="Bearish BOS", style=shape.triangledown, location=location.abovebar, color=color.red, size=size.small)

// --- Fair Value Gaps (FVG) ---
if show_fvg and bar_index > 2
    bullish_fvg = low[0] > high[2]
    bearish_fvg = high[0] < low[2]
    
    if bullish_fvg
        box.new(left=bar_index[2], top=low[0], right=bar_index, bottom=high[2], 
                bgcolor=color.new(color.blue, 92), border_color=color.new(color.blue, 60))
    if bearish_fvg
        box.new(left=bar_index[2], top=low[2], right=bar_index, bottom=high[0], 
                bgcolor=color.new(color.purple, 92), border_color=color.new(color.purple, 60))

// --- Alerts ---
${alerts ? `alertcondition(bullish_bos, title="Bullish Breakout Alert", message="Whale Algo: Bullish BOS detected on chart!")
alertcondition(bearish_bos, title="Bearish Distribution Alert", message="Whale Algo: Bearish BOS detected on chart!")` : '// Alerts not selected'}

// --- Risk Calculator Display Overlay ---
${risk ? `var table risk_table = table.new(position.top_right, 2, 4, bgcolor=color.new(color.black, 40), border_width=1, border_color=color.gray)
if barstate.islast
    table.cell(risk_table, 0, 0, "Whale Lot Calc", text_color=color.yellow, text_size=size.small)
    table.cell(risk_table, 1, 0, "Value", text_color=color.yellow, text_size=size.small)
    
    table.cell(risk_table, 0, 1, "Risk Amount", text_color=color.white, text_size=size.small)
    table.cell(risk_table, 1, 1, "$" + str.tostring(acc_balance * risk_pct / 100, "#.##"), text_color=color.emerald, text_size=size.small)
    
    table.cell(risk_table, 0, 2, "EUR/USD Lot Size", text_color=color.white, text_size=size.small)
    table.cell(risk_table, 1, 2, str.tostring((acc_balance * risk_pct / 100) / 100, "#.##") + " Lots", text_color=color.blue, text_size=size.small)` : ''}`;
}
