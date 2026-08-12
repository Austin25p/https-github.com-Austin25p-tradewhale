import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Compass, 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Sparkles, 
  ShieldAlert, 
  LineChart, 
  TrendingUp, 
  Info,
  X,
  Plus,
  HelpCircle,
  Percent,
  Sliders,
  DollarSign
} from "lucide-react";
import { StrategyProfile } from "../lib/types";
import { useHaptic } from "../lib/haptic";

interface StrategyWizardProps {
  onClose: () => void;
  onSave: (profile: StrategyProfile) => Promise<void>;
  initialProfile?: StrategyProfile | null;
}

const PRESET_ENTRY_RULES: Record<string, string[]> = {
  smc: [
    "Market Structure Shift (MSS) on lower timeframe",
    "Fair Value Gap (FVG) tap in discount zone",
    "Liquidity sweep of previous daily high/low",
    "Order Block (OB) mitigation with displacement",
    "Premium/Discount Equilibrium tap"
  ],
  indicators: [
    "9 EMA crossing above 21 EMA",
    "RSI crossing above 30 (oversold)",
    "MACD Histogram line crossing zero line",
    "Bollinger Band lower edge rejection",
    "Price above 200 EMA trend filter"
  ],
  volume: [
    "Volume breakout > 2.0x 20-day average",
    "Volume spread expansion on upward candles",
    "Buying climax rejection candle shadow",
    "High volume node support tap on Volume Profile",
    "Effort vs Result divergence (narrow spread, high volume)"
  ],
  patterns: [
    "Double Bottom neck-line breakout confirmation",
    "Bull Flag resistance breakout",
    "Head and Shoulders neckline breakdown",
    "Descending Triangle support breakdown",
    "Cup and Handle rim breakout"
  ]
};

const CONCEPT_OPTIONS = [
  { id: "smc", name: "Smart Money Concepts (SMC)", desc: "Order blocks, liquidity sweeps, Fair Value Gaps, and market structure." },
  { id: "indicators", name: "Indicator-Based Momentum", desc: "Moving averages, RSI, MACD, and mechanical mathematical triggers." },
  { id: "volume", name: "Volume Spread Analysis (VSA)", desc: "Price-volume correlation, breakout volumes, and market orderflow." },
  { id: "patterns", name: "Classical Price Action", desc: "Support/Resistance, horizontal channels, and geometric chart patterns." },
  { id: "custom", name: "Custom Hybrid Method", desc: "Mix and match indicators, orderflow, and price action indicators." }
];

export function StrategyWizard({ onClose, onSave, initialProfile }: StrategyWizardProps) {
  const haptic = useHaptic();
  const [step, setStep] = useState(1);
  const totalSteps = 5;

  // Form states
  const [profileName, setProfileName] = useState(initialProfile?.profileName || "");
  const [conceptType, setConceptType] = useState(initialProfile?.conceptType || "smc");
  const [customConceptName, setCustomConceptName] = useState("");
  const [notes, setNotes] = useState(initialProfile?.notes || "");

  // Entry / Exit checks state
  const [entryConditions, setEntryConditions] = useState<string[]>(initialProfile?.entryConditions || []);
  const [newEntryRule, setNewEntryRule] = useState("");

  const [exitConditions, setExitConditions] = useState<string[]>(initialProfile?.exitConditions || []);
  const [newExitRule, setNewExitRule] = useState("");

  // Risk parameters
  const [riskRewardRatio, setRiskRewardRatio] = useState(initialProfile?.riskRewardRatio || 2.0);
  const [riskPerTradePercent, setRiskPerTradePercent] = useState(initialProfile?.riskPerTradePercent || 1.0);
  const [maxDailyDrawdown, setMaxDailyDrawdown] = useState(initialProfile?.maxDailyDrawdown || 5.0);

  const handleNext = () => {
    if (step === 1 && !profileName.trim()) {
      alert("Please enter a strategy profile name.");
      return;
    }
    haptic("light");
    setStep((prev) => Math.min(prev + 1, totalSteps));
  };

  const handleBack = () => {
    haptic("light");
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const addEntryRule = (rule: string) => {
    if (!rule.trim() || entryConditions.includes(rule.trim())) return;
    setEntryConditions([...entryConditions, rule.trim()]);
    setNewEntryRule("");
    haptic("medium");
  };

  const removeEntryRule = (index: number) => {
    setEntryConditions(entryConditions.filter((_, i) => i !== index));
    haptic("light");
  };

  const addExitRule = (rule: string) => {
    if (!rule.trim() || exitConditions.includes(rule.trim())) return;
    setExitConditions([...exitConditions, rule.trim()]);
    setNewExitRule("");
    haptic("medium");
  };

  const removeExitRule = (index: number) => {
    setExitConditions(exitConditions.filter((_, i) => i !== index));
    haptic("light");
  };

  const handleSubmit = async () => {
    haptic("medium");
    const id = initialProfile?.id || "sp_" + Math.random().toString(36).substr(2, 9);
    const newProfile: StrategyProfile = {
      id,
      userId: initialProfile?.userId || "guest",
      profileName: profileName.trim(),
      conceptType,
      entryConditions: entryConditions.length > 0 ? entryConditions : ["Discretionary entry confirmation"],
      exitConditions: exitConditions.length > 0 ? exitConditions : ["Discretionary profit target hit"],
      riskRewardRatio,
      riskPerTradePercent,
      maxDailyDrawdown,
      isActive: initialProfile?.isActive ?? false,
      notes: notes.trim(),
      createdAt: initialProfile?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await onSave(newProfile);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between bg-gray-50/50 dark:bg-white/5">
          <div className="flex items-center space-x-3">
            <Compass className="text-blue-500 animate-spin-slow" size={24} />
            <div>
              <h3 className="text-lg font-display font-bold text-gray-900 dark:text-white">
                {initialProfile ? "Edit Strategy Profile" : "Interactive Strategy Wizard"}
              </h3>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Step {step} of {totalSteps}: {
                  step === 1 ? "Aesthetic & Identity" :
                  step === 2 ? "Entry Rules Setup" :
                  step === 3 ? "Exit Conditions" :
                  step === 4 ? "Risk Management" :
                  "Review Strategy Card"
                }
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200 p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-gray-100 dark:bg-black/40 h-1">
          <div 
            className="bg-gradient-to-r from-blue-500 to-indigo-500 h-1 transition-all duration-300"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>

        {/* Form Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                className="space-y-5"
              >
                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Strategy Profile Name
                  </label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="e.g. Trend Rider, SMC Premium Gap Reversal"
                    className="w-full bg-white dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans font-medium text-md shadow-inner"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-3">
                    Core Trading Methodology
                  </label>
                  <div className="grid grid-cols-1 gap-2.5">
                    {CONCEPT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setConceptType(opt.id);
                          haptic("light");
                        }}
                        className={`flex items-start text-left p-3.5 rounded-xl border transition-all duration-200 ${
                          conceptType === opt.id
                            ? "bg-blue-600/10 border-blue-500/50 shadow-[0_2px_12px_rgba(59,130,246,0.1)]"
                            : "bg-white/40 dark:bg-black/10 border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/5"
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center mr-3 mt-0.5 shrink-0 ${
                          conceptType === opt.id ? "border-blue-500 bg-blue-500 text-white" : "border-gray-300 dark:border-white/15"
                        }`}>
                          {conceptType === opt.id && <Check size={12} strokeWidth={3} />}
                        </div>
                        <div>
                          <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">{opt.name}</span>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{opt.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Strategy Overview Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Provide a general context of this setup, timeframes used, or backtest notes..."
                    className="w-full bg-white dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans resize-none shadow-inner"
                  />
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                className="space-y-5"
              >
                <div className="flex items-start space-x-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                  <Info size={16} className="text-blue-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-blue-400 leading-relaxed">
                    Define the specific criteria required before taking an entry. These act as your strict checklists when executing trades.
                  </p>
                </div>

                {/* Quick Presets */}
                {PRESET_ENTRY_RULES[conceptType] && (
                  <div>
                    <span className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Popular Rules for your concept:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_ENTRY_RULES[conceptType].map((presetRule, idx) => {
                        const isAdded = entryConditions.includes(presetRule);
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={isAdded}
                            onClick={() => addEntryRule(presetRule)}
                            className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all flex items-center space-x-1 ${
                              isAdded 
                                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 opacity-60"
                                : "bg-white/40 dark:bg-black/20 hover:bg-gray-100 dark:hover:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            <Plus size={12} />
                            <span>{presetRule}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom Entry input */}
                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Add Custom Entry Condition
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newEntryRule}
                      onChange={(e) => setNewEntryRule(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addEntryRule(newEntryRule);
                        }
                      }}
                      placeholder="e.g. Higher timeframe candle rejection"
                      className="flex-1 bg-white dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => addEntryRule(newEntryRule)}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 rounded-xl transition-colors shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Active checklist visual */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Your Entry Checklist ({entryConditions.length}):</span>
                  {entryConditions.length === 0 ? (
                    <div className="text-center p-8 bg-gray-50/50 dark:bg-black/10 border border-dashed border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-400 dark:text-gray-500">
                      No entry conditions added. We recommend adding at least 2 mechanical conditions.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                      {entryConditions.map((rule, idx) => (
                        <div 
                          key={idx}
                          className="flex items-center justify-between p-3 bg-white/40 dark:bg-black/20 border border-gray-100 dark:border-white/5 rounded-xl group hover:border-blue-500/30 transition-all duration-200"
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-5 h-5 bg-blue-500/10 text-blue-400 rounded-lg flex items-center justify-center font-bold text-xs">
                              {idx + 1}
                            </div>
                            <span className="text-sm text-gray-800 dark:text-gray-200 font-medium leading-none">{rule}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeEntryRule(idx)}
                            className="text-gray-400 hover:text-red-400 p-1 rounded-full hover:bg-red-500/10 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                className="space-y-5"
              >
                <div className="flex items-start space-x-2 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                  <Info size={16} className="text-indigo-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-indigo-400 leading-relaxed">
                    Decide exactly when to exit the trade, both for taking profits and cutting losses. Systemizing your exits is key to risk management.
                  </p>
                </div>

                {/* Popular exits presets */}
                <div>
                  <span className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Common Exit Rules:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Opposing Key Swing High/Low reached",
                      "Opposing 15m Order Block reached",
                      "Fixed 2.0R target achieved",
                      "Trailing Stop Loss tap on key moving average",
                      "Opposing higher-timeframe structure break",
                      "Session close time buffer reached"
                    ].map((presetRule, idx) => {
                      const isAdded = exitConditions.includes(presetRule);
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={isAdded}
                          onClick={() => addExitRule(presetRule)}
                          className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all flex items-center space-x-1 ${
                            isAdded 
                              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 opacity-60"
                              : "bg-white/40 dark:bg-black/20 hover:bg-gray-100 dark:hover:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300"
                          }`}
                        >
                          <Plus size={12} />
                          <span>{presetRule}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom exit rule input */}
                <div>
                  <label className="block text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 font-bold mb-2">
                    Add Custom Exit / Profit Target Rule
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newExitRule}
                      onChange={(e) => setNewExitRule(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addExitRule(newExitRule);
                        }
                      }}
                      placeholder="e.g. 50% profit take at 1:1, trail stop-loss"
                      className="flex-1 bg-white dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => addExitRule(newExitRule)}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 rounded-xl transition-colors shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Exit Conditions List */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Your Exit Checklist ({exitConditions.length}):</span>
                  {exitConditions.length === 0 ? (
                    <div className="text-center p-8 bg-gray-50/50 dark:bg-black/10 border border-dashed border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-400 dark:text-gray-500">
                      No exit conditions added. Exits help you secure profits and remain disciplined.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                      {exitConditions.map((rule, idx) => (
                        <div 
                          key={idx}
                          className="flex items-center justify-between p-3 bg-white/40 dark:bg-black/20 border border-gray-100 dark:border-white/5 rounded-xl group hover:border-indigo-500/30 transition-all duration-200"
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-5 h-5 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center font-bold text-xs">
                              {idx + 1}
                            </div>
                            <span className="text-sm text-gray-800 dark:text-gray-200 font-medium leading-none">{rule}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeExitRule(idx)}
                            className="text-gray-400 hover:text-red-400 p-1 rounded-full hover:bg-red-500/10 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                className="space-y-6"
              >
                <div className="flex items-start space-x-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                  <ShieldAlert size={16} className="text-amber-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-400 leading-relaxed">
                    Mathematics is the ultimate edge in trading. Define your target parameters below to align with professional prop firm rules and risk metrics.
                  </p>
                </div>

                {/* Risk Parameters */}
                <div className="space-y-5">
                  <div className="p-4 bg-white/40 dark:bg-black/20 border border-gray-100 dark:border-white/5 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <TrendingUp size={16} className="text-blue-400" />
                        <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">Target Risk-Reward Ratio (R:R)</span>
                      </div>
                      <span className="text-blue-400 font-bold text-md">{riskRewardRatio.toFixed(1)}x</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="1.0"
                        max="8.0"
                        step="0.1"
                        value={riskRewardRatio}
                        onChange={(e) => setRiskRewardRatio(parseFloat(e.target.value))}
                        className="flex-1 accent-blue-500 h-1.5 rounded-full"
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-relaxed">
                      A target of 3.0x means a single win can offset three losses. High target R:R strategies often trade off lower win-rates.
                    </p>
                  </div>

                  <div className="p-4 bg-white/40 dark:bg-black/20 border border-gray-100 dark:border-white/5 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <Percent size={16} className="text-indigo-400" />
                        <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">Risk per Trade %</span>
                      </div>
                      <span className="text-indigo-400 font-bold text-md">{riskPerTradePercent.toFixed(2)}%</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="0.25"
                        max="5.0"
                        step="0.05"
                        value={riskPerTradePercent}
                        onChange={(e) => setRiskPerTradePercent(parseFloat(e.target.value))}
                        className="flex-1 accent-indigo-500 h-1.5 rounded-full"
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-relaxed">
                      Professional standard risk is between 0.5% and 2.0% per trade. Over-leveraging on any single setup is the most common cause of blowing accounts.
                    </p>
                  </div>

                  <div className="p-4 bg-white/40 dark:bg-black/20 border border-gray-100 dark:border-white/5 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <Sliders size={16} className="text-amber-400" />
                        <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">Max Daily Drawdown %</span>
                      </div>
                      <span className="text-amber-400 font-bold text-md">{maxDailyDrawdown.toFixed(1)}%</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="1.0"
                        max="10.0"
                        step="0.5"
                        value={maxDailyDrawdown}
                        onChange={(e) => setMaxDailyDrawdown(parseFloat(e.target.value))}
                        className="flex-1 accent-amber-500 h-1.5 rounded-full"
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-relaxed">
                      Aligns with funding evaluation boundaries. Stop trading for the day immediately once this threshold is breached.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div
                key="step5"
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                className="space-y-5"
              >
                <div className="text-center pb-2">
                  <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Sparkles size={24} className="animate-pulse" />
                  </div>
                  <h4 className="font-bold text-lg text-gray-900 dark:text-white">Verify Strategy Profile Card</h4>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Review your customized rules before saving as settings.</p>
                </div>

                {/* Profile Card Mock */}
                <div className="relative overflow-hidden bg-gradient-to-br from-gray-900 via-slate-900 to-indigo-950 border border-white/10 p-5 rounded-2xl shadow-xl text-white space-y-5">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
                  
                  {/* Card Header */}
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-bold tracking-widest uppercase text-blue-400 bg-blue-500/15 px-2 py-0.5 rounded border border-blue-500/20">
                        {CONCEPT_OPTIONS.find(o => o.id === conceptType)?.name.split(" ")[0]} Profile
                      </span>
                      <h4 className="text-xl font-display font-bold mt-2 tracking-tight">{profileName || "EMA Trend Rider"}</h4>
                    </div>
                    <LineChart className="text-blue-400 shrink-0" size={24} />
                  </div>

                  {/* Mathematical Specs */}
                  <div className="grid grid-cols-3 gap-3 border-y border-white/5 py-4">
                    <div className="text-center">
                      <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Target R:R</span>
                      <span className="text-lg font-bold text-white mt-1 block">{riskRewardRatio.toFixed(1)}x</span>
                    </div>
                    <div className="text-center border-x border-white/5">
                      <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Risk / Trade</span>
                      <span className="text-lg font-bold text-indigo-400 mt-1 block">{riskPerTradePercent.toFixed(2)}%</span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] uppercase tracking-wider text-gray-400 block">Max Drawdown</span>
                      <span className="text-lg font-bold text-amber-400 mt-1 block">{maxDailyDrawdown.toFixed(1)}%</span>
                    </div>
                  </div>

                  {/* Summarized Checklists */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block mb-2">Entry Conditions ({entryConditions.length})</span>
                      <ul className="space-y-1.5">
                        {entryConditions.slice(0, 3).map((rule, i) => (
                          <li key={i} className="flex items-start gap-2 text-gray-300">
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-1.5 shrink-0" />
                            <span className="line-clamp-1">{rule}</span>
                          </li>
                        ))}
                        {entryConditions.length > 3 && (
                          <li className="text-gray-500 italic pl-3.5">+ {entryConditions.length - 3} more checklist items</li>
                        )}
                      </ul>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block mb-2">Exit Parameters ({exitConditions.length})</span>
                      <ul className="space-y-1.5">
                        {exitConditions.slice(0, 3).map((rule, i) => (
                          <li key={i} className="flex items-start gap-2 text-gray-300">
                            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0" />
                            <span className="line-clamp-1">{rule}</span>
                          </li>
                        ))}
                        {exitConditions.length > 3 && (
                          <li className="text-gray-500 italic pl-3.5">+ {exitConditions.length - 3} more parameters</li>
                        )}
                      </ul>
                    </div>
                  </div>

                  {/* Notes snippet */}
                  {notes && (
                    <div className="bg-black/40 border border-white/5 rounded-lg p-2.5 text-xs text-gray-400 italic">
                      "{notes}"
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer controls */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/10 flex items-center justify-between bg-gray-50/50 dark:bg-white/5 shrink-0">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 1}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-white dark:bg-white/5 shadow-sm dark:shadow-none hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-white/10 text-sm font-semibold rounded-xl transition-all disabled:opacity-45"
          >
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>

          {step < totalSteps ? (
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center space-x-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-500/10 transition-all outline-none"
            >
              <span>Continue</span>
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="flex items-center space-x-1.5 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/10 transition-all outline-none"
            >
              <Check size={16} />
              <span>Save Strategy Profile</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
