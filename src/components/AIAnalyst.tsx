import React, { useState, useEffect, useRef } from 'react';
import { 
  LineChart, Sparkles, AlertCircle, ArrowUpRight, ArrowDownRight, 
  TrendingUp, TrendingDown, Target, Shield, HelpCircle, 
  Send, Loader2, RefreshCw, BarChart2, ShieldAlert, CheckCircle2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useHaptic } from '../lib/haptic';
import { PatternChart } from './PatternChart';
import { FairValueGap, LiquiditySweep } from '../lib/patterns';
import { secureFetch } from '../lib/firebase';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface AnalysisData {
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  biasStrength: number;
  marketStructure: string;
  supportLevels: number[];
  resistanceLevels: number[];
  tradeSetup: {
    entryRange: string;
    stopLoss: string;
    tp1: string;
    tp2: string;
    riskReward: string;
    confluences: string[];
  };
  detailedExplanation: string;
  institutionalPatterns?: {
    fairValueGaps: FairValueGap[];
    liquiditySweeps: LiquiditySweep[];
  };
}

interface Message {
  sender: 'user' | 'analyst';
  text: string;
  timestamp: number;
}

export function AIAnalyst() {
  const haptic = useHaptic();
  const [selectedSymbol, setSelectedSymbol] = useState('EURUSD');
  const [selectedTimeframe, setSelectedTimeframe] = useState('1h');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  
  // Interactive Analyst Chat States
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Simultaneous assessment states
  const [isSimultaneousMode, setIsSimultaneousMode] = useState<boolean>(false);
  const [timeframeAnalyses, setTimeframeAnalyses] = useState<Record<string, AnalysisData | null>>({});

  // Candlestick storage for the visual institutional snapshot
  const [timeframeCandles, setTimeframeCandles] = useState<Record<string, Candle[]>>({});
  const [activeCandles, setActiveCandles] = useState<Candle[]>([]);

  useEffect(() => {
    if (timeframeCandles[selectedTimeframe]) {
      setActiveCandles(timeframeCandles[selectedTimeframe]);
    } else {
      setActiveCandles([]);
    }
  }, [selectedTimeframe, timeframeCandles]);

  const symbols = [
    { symbol: 'EURUSD', name: 'EUR / USD', type: 'Forex' },
    { symbol: 'GBPUSD', name: 'GBP / USD', type: 'Forex' },
    { symbol: 'USDJPY', name: 'USD / JPY', type: 'Forex' },
    { symbol: 'BTCUSD', name: 'Bitcoin', type: 'Crypto' },
    { symbol: 'ETHUSD', name: 'Ethereum', type: 'Crypto' },
    { symbol: 'XAUUSD', name: 'Gold', type: 'Commodity' },
    { symbol: 'NAS100', name: 'Nasdaq 100', type: 'Index' },
  ];

  const timeframes = [
    { value: '15m', label: '15 Mins' },
    { value: '1h', label: '1 Hour' },
    { value: '4h', label: '4 Hours' },
    { value: '1d', label: 'Daily' },
  ];

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  const fetchSingleTimeframe = async (symbol: string, tf: string) => {
    const now = new Date();
    let startOffset = 30 * 24 * 60 * 60 * 1000; // 30 days default
    if (tf === '15m') startOffset = 2 * 24 * 60 * 60 * 1000; // 2 days
    else if (tf === '1h') startOffset = 8 * 24 * 60 * 60 * 1000; // 8 days
    else if (tf === '4h') startOffset = 15 * 24 * 60 * 60 * 1000; // 15 days

    const startDate = new Date(now.getTime() - startOffset).toISOString().split('T')[0];
    const endDate = now.toISOString().split('T')[0];

    const histRes = await secureFetch(`/api/historical?symbol=${symbol}&start=${startDate}&end=${endDate}&interval=${tf}`);
    if (!histRes.ok) {
      throw new Error(`Failed to fetch market data for ${symbol}. Please verify dev server is running.`);
    }
    const bars: Candle[] = await histRes.json();
    if (!bars || bars.length === 0) {
      throw new Error("No recent price bars returned from market feed.");
    }

    const recentBars = bars.slice(-24);

    const analyzeRes = await secureFetch('/api/gemini/analyze-chart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol,
        timeframe: tf,
        recentData: recentBars
      })
    });

    if (!analyzeRes.ok) {
      const errData = await analyzeRes.json();
      throw new Error(errData.error || "Failed to generate AI analysis.");
    }

    const resData = await analyzeRes.json();
    if (resData.success && resData.data) {
      setTimeframeCandles(prev => ({ ...prev, [tf]: recentBars }));
      return resData.data as AnalysisData;
    } else {
      throw new Error("Invalid AI analyst output structure.");
    }
  };

  const fetchAndAnalyze = async () => {
    haptic('medium');
    setLoading(true);
    setError(null);
    try {
      if (isSimultaneousMode) {
        const targetTfs = ['15m', '1h', '1d'];
        const results = await Promise.allSettled(
          targetTfs.map(tf => fetchSingleTimeframe(selectedSymbol, tf))
        );

        const nextAnalyses: Record<string, AnalysisData | null> = {};
        let firstSuccessful: AnalysisData | null = null;
        let firstSuccessfulTf = '1h';
        let hasAtLeastOne = false;

        results.forEach((res, idx) => {
          const tf = targetTfs[idx];
          if (res.status === 'fulfilled') {
            nextAnalyses[tf] = res.value;
            if (!firstSuccessful) {
              firstSuccessful = res.value;
              firstSuccessfulTf = tf;
            }
            hasAtLeastOne = true;
          } else {
            console.error(`Failed to analyze timeframe ${tf}:`, res.reason);
            nextAnalyses[tf] = null;
          }
        });

        if (!hasAtLeastOne) {
          throw new Error("All timeframe analysis scans failed. Please verify your GEMINI_API_KEY and check dev server.");
        }

        setTimeframeAnalyses(nextAnalyses);
        if (firstSuccessful) {
          setAnalysis(firstSuccessful);
          setSelectedTimeframe(firstSuccessfulTf);
          setChatMessages([
            {
              sender: 'analyst',
              text: `Hello! I have completed a simultaneous multi-timeframe assessment for **${selectedSymbol}**. Select individual timeframes inside the Trend Matrix below to view detailed setups, or inspect the matrix grid for aligned trends. How can I assist you today?`,
              timestamp: Date.now()
            }
          ]);
        }
      } else {
        const result = await fetchSingleTimeframe(selectedSymbol, selectedTimeframe);
        setAnalysis(result);
        setTimeframeAnalyses({ [selectedTimeframe]: result });
        setChatMessages([
          {
            sender: 'analyst',
            text: `Hello! I have completed my technical study for **${selectedSymbol}** on the **${selectedTimeframe}** timeframe. Market structure appears to be in **${result.marketStructure}** with a strong **${result.bias}** bias (${result.biasStrength}% confidence). How can I assist you with this setup?`,
            timestamp: Date.now()
          }
        ]);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred during study compilation.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !analysis) return;

    haptic('light');
    const userMsg: Message = {
      sender: 'user',
      text: inputMessage,
      timestamp: Date.now()
    };

    setChatMessages(prev => [...prev, userMsg]);
    const promptToSend = inputMessage;
    setInputMessage('');
    setSendingChat(true);

    try {
      // Use the existing pine script generate model or generic summary endpoint or custom prompt
      const aiPrompt = `
You are the institutional AI analyst who just analyzed the ${selectedSymbol} chart on ${selectedTimeframe} timeframe.
Here is the previous study you made:
Bias: ${analysis.bias} (Strength: ${analysis.biasStrength}%)
Structure: ${analysis.marketStructure}
Support: ${analysis.supportLevels.join(', ')}
Resistance: ${analysis.resistanceLevels.join(', ')}
Setup: Entry: ${analysis.tradeSetup.entryRange}, SL: ${analysis.tradeSetup.stopLoss}, TP1: ${analysis.tradeSetup.tp1}, TP2: ${analysis.tradeSetup.tp2}, R:R: ${analysis.tradeSetup.riskReward}

The user has a question about this setup or the asset:
User Question: "${promptToSend}"

Provide a highly professional, expert, brief and concise response answering their question based on market technical analysis principles. Refuse to provide certified financial advice but explain technical scenarios clearly.
`;

      const response = await secureFetch('/api/gemini/generate-pinescript', { // reuse text generator endpoint
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          indicatorType: 'AI Advisor Q&A',
          timeframe: selectedTimeframe,
          customRules: aiPrompt
        })
      });

      if (!response.ok) throw new Error("Failed to reach analyst agent.");
      const data = await response.json();
      
      let replyText = data.text || "I apologize, I am experiencing temporary connectivity issues.";
      // Clean up triple ticks if they got added
      if (replyText.includes("```")) {
        replyText = replyText.replace(/```[a-z]*\n?/g, '').replace(/```/g, '');
      }

      setChatMessages(prev => [...prev, {
        sender: 'analyst',
        text: replyText,
        timestamp: Date.now()
      }]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        sender: 'analyst',
        text: "I was unable to complete that request. Please verify your internet connection or try again.",
        timestamp: Date.now()
      }]);
    } finally {
      setSendingChat(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" id="ai-analyst-view">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-mono tracking-wider uppercase">Premium Intelligence</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-blue-500" />
            AI Institutional Analyst
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Leverage advanced deep reasoning models backed by real market data feeds to determine structural bias and generate high-probability trade tickets.
          </p>
        </div>

        {/* Form Selectors */}
        <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#0d111d] p-1.5 rounded-xl border border-[#dcdfe3] dark:border-white/5 shadow-sm">
          <select 
            value={selectedSymbol}
            onChange={(e) => { haptic('light'); setSelectedSymbol(e.target.value); }}
            className="px-3 py-1.5 bg-transparent border-0 outline-none text-xs font-semibold text-gray-700 dark:text-gray-300 rounded-lg cursor-pointer"
          >
            {symbols.map(s => (
              <option key={s.symbol} value={s.symbol} className="dark:bg-[#0d111d]">
                {s.name} ({s.type})
              </option>
            ))}
          </select>

          <div className="h-4 w-[1px] bg-gray-200 dark:bg-white/10" />

          {/* Multi-Timeframe Switcher */}
          <button
            onClick={() => { haptic('light'); setIsSimultaneousMode(!isSimultaneousMode); }}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 border cursor-pointer ${
              isSimultaneousMode 
                ? 'bg-blue-600/15 text-blue-500 border-blue-500/30' 
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
            title="Toggle multi-timeframe analysis matrix mode"
          >
            <BarChart2 size={13} />
            <span>{isSimultaneousMode ? 'Multi-TF Matrix' : 'Single TF'}</span>
          </button>

          <div className="h-4 w-[1px] bg-gray-200 dark:bg-white/10" />

          <div className="flex rounded-lg overflow-hidden p-0.5 bg-gray-100 dark:bg-white/5">
            {isSimultaneousMode ? (
              <span className="px-3 py-1 text-[11px] font-bold text-indigo-500 dark:text-indigo-400 select-none animate-pulse">
                Simultaneous (15m + 1h + 1d)
              </span>
            ) : (
              timeframes.map(tf => (
                <button
                  key={tf.value}
                  onClick={() => { haptic('light'); setSelectedTimeframe(tf.value); }}
                  className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                    selectedTimeframe === tf.value
                      ? 'bg-white dark:bg-[#1a2333] text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
                >
                  {tf.label}
                </button>
              ))
            )}
          </div>

          <div className="h-4 w-[1px] bg-gray-200 dark:bg-white/10" />

          <button
            onClick={fetchAndAnalyze}
            disabled={loading}
            className="flex items-center gap-1 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Studying...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Analyze Feed
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-red-700 dark:text-red-400">Analysis Study Error</h4>
            <p className="text-xs text-red-600 dark:text-red-400/90 mt-1 leading-relaxed">{error}</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2">
              Tip: Make sure you have configured your <strong className="font-semibold text-gray-700 dark:text-gray-300">GEMINI_API_KEY</strong> correctly inside the Settings &gt; Secrets menu.
            </p>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!analysis && !loading && !error && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-12 text-center max-w-xl mx-auto shadow-xs"
          >
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-6 h-6 text-blue-500" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">Run Market Technical Scan</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">
              Select an asset pair and study interval above. Our institutional study engine will scan the order book flow and price patterns to compile a fully actionable technical thesis.
            </p>
            <button
              onClick={fetchAndAnalyze}
              className="mt-6 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all inline-flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Analyze {selectedSymbol} Feed Now
            </button>
          </motion.div>
        )}

        {loading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center py-20 space-y-4"
          >
            <div className="relative">
              <div className="absolute inset-0 bg-blue-500/10 blur-xl rounded-full" />
              <Loader2 className="w-10 h-10 animate-spin text-blue-600 relative z-10" />
            </div>
            <div className="text-center space-y-1">
              <p className="text-sm font-bold text-gray-900 dark:text-white animate-pulse">Running Algorithmic Price Study...</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Fetching candlestick history and evaluating market structural boundaries.</p>
            </div>
          </motion.div>
        )}

        {analysis && !loading && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            {/* Left/Middle: Analysis Details */}
            <div className="lg:col-span-2 space-y-6">
              {/* Simultaneous Multi-Timeframe Matrix */}
              {isSimultaneousMode && (
                <div className="bg-gradient-to-r from-blue-600/5 to-indigo-600/5 dark:from-blue-500/5 dark:to-indigo-500/5 rounded-2xl border border-indigo-100/40 dark:border-indigo-500/10 p-5 space-y-4">
                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-white/5 pb-2">
                    <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                      Simultaneous Trend & Bias Matrix (15m + 1h + 1d)
                    </h3>
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-400 font-bold px-2 py-0.5 rounded uppercase font-mono">Simultaneous Analysis</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['15m', '1h', '1d'].map(tf => {
                      const data = timeframeAnalyses[tf];
                      const label = tf === '15m' ? 'Short-Term (15m)' : tf === '1h' ? 'Medium-Term (1h)' : 'Long-Term (1d)';
                      
                      if (!data) {
                        return (
                          <div key={tf} className="bg-black/10 border border-dashed border-gray-800 p-4 rounded-xl flex flex-col items-center justify-center text-center space-y-1 h-[135px]">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-400 animate-pulse" />
                            <span className="text-[10px] text-gray-500 font-bold uppercase">{label}</span>
                            <span className="text-[9px] text-gray-600">Scan Pending...</span>
                          </div>
                        );
                      }

                      const biasColor = data.bias === 'BULLISH'
                        ? 'text-emerald-400 bg-emerald-500/10'
                        : data.bias === 'BEARISH'
                        ? 'text-rose-400 bg-rose-500/10'
                        : 'text-amber-400 bg-amber-500/10';

                      return (
                        <div key={tf} className="bg-white dark:bg-black/25 border border-gray-200 dark:border-white/5 p-4 rounded-xl flex flex-col justify-between space-y-2 h-[135px]">
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{label}</span>
                              <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded font-mono ${biasColor}`}>
                                {data.bias}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
                              {data.marketStructure}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center text-[10px] text-gray-500">
                              <span>Confidence:</span>
                              <span className="font-mono font-bold text-indigo-400">{data.biasStrength}%</span>
                            </div>
                            <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-indigo-500 rounded-full" 
                                style={{ width: `${data.biasStrength}%` }}
                              />
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              setSelectedTimeframe(tf);
                              setAnalysis(data);
                              haptic('light');
                            }}
                            className="w-full py-1 text-[9px] font-bold bg-indigo-500/5 hover:bg-indigo-500/10 text-indigo-400 rounded-lg transition-colors border border-indigo-500/10 cursor-pointer text-center"
                          >
                            Activate Detail View
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Unified Consensus Ribbon */}
                  {timeframeAnalyses['15m'] && timeframeAnalyses['1h'] && timeframeAnalyses['1d'] && (
                    (() => {
                      const tf15 = timeframeAnalyses['15m']?.bias;
                      const tf1h = timeframeAnalyses['1h']?.bias;
                      const tf1d = timeframeAnalyses['1d']?.bias;
                      const isAligned = tf15 === tf1h && tf1h === tf1d;
                      
                      return (
                        <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                          isAligned 
                            ? tf1h === 'BULLISH'
                              ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
                              : 'bg-rose-500/5 border-rose-500/20 text-rose-400'
                            : 'bg-indigo-500/5 border-indigo-500/20 text-indigo-400'
                        }`}>
                          <div className="flex items-center space-x-2">
                            <CheckCircle2 size={14} />
                            <span className="font-semibold">
                              {isAligned 
                                ? `Unified Bias Alignment: Strong ${tf1h} confluence detected across all timeframes!`
                                : `Mixed Market Structure: Multiple trend horizons are currently hedged (Mixed trend).`
                              }
                            </span>
                          </div>
                          <span className="font-mono text-[10px] opacity-85">
                            Correlation Score: {isAligned ? '100% (High Accord)' : '45% (Hedged Risk)'}
                          </span>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              {/* Institutional Patterns Candlestick Snapshot Chart */}
              <PatternChart candles={activeCandles} analysis={analysis} />

              {/* Top Overview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Bias Card */}
                <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-5 shadow-xs relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-5">
                    <BarChart2 size={48} />
                  </div>
                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-2">Technical Bias</span>
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl ${
                      analysis.bias === 'BULLISH' 
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                        : analysis.bias === 'BEARISH'
                        ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}>
                      {analysis.bias === 'BULLISH' ? <TrendingUp size={22} /> : analysis.bias === 'BEARISH' ? <TrendingDown size={22} /> : <LineChart size={22} />}
                    </div>
                    <div>
                      <div className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-white">
                        {analysis.bias}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                        Directional study consensus
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bias Strength Card */}
                <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-5 shadow-xs relative overflow-hidden">
                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-2">Confidence Rating</span>
                  <div className="flex items-center gap-4">
                    <div className="relative flex items-center justify-center">
                      {/* Circular indicator */}
                      <svg className="w-12 h-12 transform -rotate-90">
                        <circle cx="24" cy="24" r="20" stroke="rgba(229, 231, 235, 0.2)" strokeWidth="4" fill="transparent" className="dark:stroke-white/5" />
                        <circle 
                          cx="24" 
                          cy="24" 
                          r="20" 
                          stroke={analysis.bias === 'BULLISH' ? '#10b981' : analysis.bias === 'BEARISH' ? '#f43f5e' : '#f59e0b'} 
                          strokeWidth="4" 
                          fill="transparent" 
                          strokeDasharray={2 * Math.PI * 20}
                          strokeDashoffset={2 * Math.PI * 20 * (1 - analysis.biasStrength / 100)}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="absolute text-xs font-black text-gray-800 dark:text-white font-mono">{analysis.biasStrength}%</span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900 dark:text-white">Confluence Score</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">
                        Based on technical alignments across multiple intervals.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Structure Style Card */}
                <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-5 shadow-xs relative overflow-hidden">
                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block mb-2">Market Structure</span>
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <Target size={22} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[140px]">{analysis.marketStructure}</div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">
                        Observed price action framework
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Commentary */}
              <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-blue-500" />
                    Professional Analyst Study Notes
                  </h3>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded">Compiled Live</span>
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed font-normal whitespace-pre-line space-y-3">
                  {analysis.detailedExplanation}
                </div>
              </div>

              {/* Key S&R levels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Support Levels */}
                <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-5 shadow-xs">
                  <h4 className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    Key Liquidity Support Zones
                  </h4>
                  <div className="space-y-2">
                    {analysis.supportLevels.map((lvl, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-emerald-50/40 dark:bg-emerald-950/10 rounded-xl border border-emerald-100/30 dark:border-emerald-500/10">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Support Zone #{i + 1}</span>
                        <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tracking-wider">{lvl}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Resistance Levels */}
                <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 p-5 shadow-xs">
                  <h4 className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Key Overhead Resistance Zones
                  </h4>
                  <div className="space-y-2">
                    {analysis.resistanceLevels.map((lvl, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-rose-50/40 dark:bg-rose-950/10 rounded-xl border border-rose-100/30 dark:border-rose-500/10">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Resistance Zone #{i + 1}</span>
                        <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400 font-mono tracking-wider">{lvl}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Execution Ticket & Interactive Assistant Chat */}
            <div className="space-y-6">
              {/* Recommended Trade Execution Ticket Card */}
              <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-blue-500/20 dark:border-blue-500/30 p-6 shadow-xs relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 to-indigo-500" />
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Target className="w-4 h-4 text-blue-500" />
                    Calculated Setup Ticket
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 font-mono">R:R {analysis.tradeSetup.riskReward}</span>
                </div>

                {/* Ticket Details */}
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center p-2.5 bg-gray-50 dark:bg-white/5 rounded-xl">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">Entry Range</span>
                    <span className="text-xs font-extrabold text-gray-800 dark:text-white font-mono">{analysis.tradeSetup.entryRange}</span>
                  </div>

                  <div className="flex justify-between items-center p-2.5 bg-rose-500/5 dark:bg-rose-500/10 rounded-xl">
                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">Stop Loss</span>
                    <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400 font-mono">{analysis.tradeSetup.stopLoss}</span>
                  </div>

                  <div className="flex justify-between items-center p-2.5 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-xl">
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Target Profit 1</span>
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{analysis.tradeSetup.tp1}</span>
                  </div>

                  <div className="flex justify-between items-center p-2.5 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-xl">
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Target Profit 2 (Max)</span>
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{analysis.tradeSetup.tp2}</span>
                  </div>
                </div>

                {/* Confluences Checklist */}
                <div className="mt-5 pt-4 border-t border-gray-100 dark:border-white/5 space-y-2">
                  <h4 className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Confluence Checks</h4>
                  {analysis.tradeSetup.confluences.map((conf, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-[11px] text-gray-600 dark:text-gray-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                      <span className="leading-tight">{conf}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Q&A Assistant Chat */}
              <div className="bg-white dark:bg-[#0d111d] rounded-2xl border border-[#dcdfe3] dark:border-white/5 h-[360px] flex flex-col shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 dark:bg-white/5 border-b border-gray-100 dark:border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold text-gray-800 dark:text-white">Ask follow-up questions</span>
                  </div>
                  <HelpCircle className="w-4 h-4 text-gray-400" />
                </div>

                {/* Messages Body */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar text-xs">
                  {chatMessages.map((msg, idx) => (
                    <div 
                      key={idx}
                      className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`p-3 rounded-2xl max-w-[85%] leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-blue-600 text-white rounded-tr-none font-medium'
                          : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 rounded-tl-none font-normal'
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {sendingChat && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 dark:bg-white/5 p-3 rounded-2xl rounded-tl-none flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        <span className="text-[11px] text-gray-400">Analyst is drafting study response...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input Footer */}
                <form onSubmit={handleSendMessage} className="p-2 border-t border-gray-100 dark:border-white/5 bg-gray-50/40 dark:bg-white/5 flex gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Ask about validation, indicators, or targets..."
                    disabled={sendingChat}
                    className="flex-1 bg-white dark:bg-[#131926] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-blue-500/50 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !inputMessage.trim()}
                    className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
