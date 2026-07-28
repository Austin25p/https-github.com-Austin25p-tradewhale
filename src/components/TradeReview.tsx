import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Trade } from '../lib/types';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday, addMonths, subMonths, isSameDay } from 'date-fns';
import { ChevronLeft, ChevronRight, Calculator as CalcIcon, Target, CalendarDays, BarChart2, Hash, FileText, ArrowUpRight, ArrowDownRight, Save, Image as ImageIcon, Sparkles, Brain, Upload, X, Cpu, Tag, RefreshCw, AlertTriangle, FileUp, Info } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { useHaptic } from '../lib/haptic';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Italic, List, ListOrdered } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface TradeReviewProps {
  trades: Trade[];
  onUpdateTrade?: (trade: Trade) => void;
  onDeleteTrade?: (tradeId: string) => void;
}

const MenuBar = ({ editor }: { editor: any }) => {
  if (!editor) return null;
  return (
    <div className="flex flex-wrap gap-2 p-2 bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/5 text-sm justify-start items-center">
      <button onClick={() => editor.chain().focus().toggleBold().run()} className={clsx('p-1.5 rounded transition-colors', editor.isActive('bold') ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-white/10 dark:text-gray-400')}><Bold size={14} /></button>
      <button onClick={() => editor.chain().focus().toggleItalic().run()} className={clsx('p-1.5 rounded transition-colors', editor.isActive('italic') ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-white/10 dark:text-gray-400')}><Italic size={14} /></button>
      <div className="w-[1px] h-4 bg-gray-300 dark:bg-white/10 mx-1"></div>
      <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={clsx('p-1.5 rounded transition-colors', editor.isActive('bulletList') ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-white/10 dark:text-gray-400')}><List size={14} /></button>
      <button onClick={() => editor.chain().focus().toggleOrderedList().run()} className={clsx('p-1.5 rounded transition-colors', editor.isActive('orderedList') ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-white/10 dark:text-gray-400')}><ListOrdered size={14} /></button>
    </div>
  )
}

const TiptapEditor = ({ value, onChange }: { value: string, onChange: (val: string) => void }) => {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    onUpdate: ({ editor }) => { onChange(editor.getHTML()); },
    editorProps: {
      attributes: { class: 'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[150px] p-4 text-gray-800 dark:text-gray-200' }
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) { editor.commands.setContent(value); }
  }, [value, editor]);

  return (
    <div className="flex flex-col border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 rounded-xl overflow-hidden shadow-sm w-full">
      <MenuBar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}

// Generates a realistic, highly detailed candlestick chart base64 image dynamically on an HTML5 canvas
function generateMockChart(trade: Trade): string {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 450;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = '#090c15';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Gridlines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 50; i < canvas.height; i += 50) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(canvas.width - 75, i);
    ctx.stroke();
  }
  for (let i = 100; i < canvas.width - 75; i += 100) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, canvas.height);
    ctx.stroke();
  }

  // Price Axis Area background
  ctx.fillStyle = '#0c101f';
  ctx.fillRect(canvas.width - 75, 0, 75, canvas.height);

  // Title / Asset Ticker on Chart
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`${trade.symbol || 'EURUSD'}`, 25, 40);

  ctx.fillStyle = '#475569';
  ctx.font = '11px sans-serif';
  ctx.fillText(`${trade.assetClass?.toUpperCase() || 'FOREX'} • ${trade.direction?.toUpperCase() || 'LONG'} POSITION • ${trade.setup || 'SMC Breakout'}`, 25, 60);

  // Determine pricing metrics
  const entryP = trade.entryPrice || 1.0850;
  const exitP = trade.exitPrice || 1.0935;
  const minPrice = Math.min(entryP, exitP) * 0.996;
  const maxPrice = Math.max(entryP, exitP) * 1.004;
  const priceRange = maxPrice - minPrice;

  // Draw prices on Y-Axis
  ctx.fillStyle = '#64748b';
  ctx.font = '10px monospace';
  for (let i = 0; i < 6; i++) {
    const y = 80 + i * 60;
    const priceVal = maxPrice - (y / canvas.height) * priceRange;
    ctx.fillText(priceVal.toFixed(4), canvas.width - 68, y);
  }

  // Draw 16 realistic candlesticks
  const numCandles = 16;
  const candleWidth = 22;
  const spacing = 18;
  const startX = 60;

  let currentPrice = entryP * 0.998;
  const entryIdx = 4;
  const exitIdx = 12;

  for (let i = 0; i < numCandles; i++) {
    const x = startX + i * (candleWidth + spacing);
    
    // Simulate trend paths
    let change = (Math.random() - 0.48) * (priceRange * 0.08);
    if (i > entryIdx && i < exitIdx) {
      const step = (exitP - entryP) / (exitIdx - entryIdx);
      change = step * (0.8 + Math.random() * 0.4);
    } else if (i === entryIdx) {
      currentPrice = entryP;
      change = (exitP - entryP) * 0.1;
    } else if (i === exitIdx) {
      currentPrice = exitP;
      change = (Math.random() - 0.5) * (priceRange * 0.04);
    }
    
    const open = currentPrice;
    const close = currentPrice + change;
    currentPrice = close;

    const isGreen = close >= open;
    const high = Math.max(open, close) + Math.random() * (priceRange * 0.015);
    const low = Math.min(open, close) - Math.random() * (priceRange * 0.015);

    const mapY = (price: number) => {
      return 80 + (1 - (price - minPrice) / priceRange) * 280;
    };

    const yOpen = mapY(open);
    const yClose = mapY(close);
    const yHigh = mapY(high);
    const yLow = mapY(low);

    // Draw Wick
    ctx.strokeStyle = isGreen ? '#10b981' : '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + candleWidth / 2, yHigh);
    ctx.lineTo(x + candleWidth / 2, yLow);
    ctx.stroke();

    // Draw Body
    ctx.fillStyle = isGreen ? '#10b981' : '#ef4444';
    const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));
    ctx.fillRect(x, Math.min(yOpen, yClose), candleWidth, bodyHeight);

    // Entry annotation indicator
    if (i === entryIdx) {
      const entryY = mapY(entryP);
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(x + candleWidth / 2, entryY, 6, 0, 2 * Math.PI);
      ctx.fill();

      ctx.fillStyle = '#3b82f6';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(`BUY ENTRY: ${entryP.toFixed(4)}`, x - 35, entryY - 14);
      
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x + candleWidth / 2, entryY);
      ctx.lineTo(canvas.width - 75, entryY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Exit annotation indicator
    if (i === exitIdx) {
      const exitY = mapY(exitP);
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(x + candleWidth / 2, exitY, 6, 0, 2 * Math.PI);
      ctx.fill();

      ctx.fillStyle = '#e11d48';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(`SELL EXIT: ${exitP.toFixed(4)}`, x - 35, exitY + 18);

      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x + candleWidth / 2, exitY);
      ctx.lineTo(canvas.width - 75, exitY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Background watermark
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ALGO JOURNAL', canvas.width / 2, canvas.height / 2 + 25);

  return canvas.toDataURL('image/png');
}

export function TradeReview({ trades, onUpdateTrade, onDeleteTrade }: TradeReviewProps) {
  const haptic = useHaptic();
  
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [dailyNote, setDailyNote] = useState<string>('');

  // AI Journal & Analysis State Variables
  const [activeTrade, setActiveTrade] = useState<Trade | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [tradeNotes, setTradeNotes] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const firstDay = startOfMonth(currentMonth);
  const lastDay = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: firstDay, end: lastDay });
  const startingDayIndex = getDay(firstDay);

  // Group trades by date string 'yyyy-MM-dd'
  const tradesByDate = useMemo(() => {
    const map = new Map<string, Trade[]>();
    trades.forEach(t => {
      const dateStr = format(new Date(t.exitDate), 'yyyy-MM-dd');
      if (!map.has(dateStr)) map.set(dateStr, []);
      map.get(dateStr)!.push(t);
    });
    return map;
  }, [trades]);

  const monthTrades = useMemo(() => {
    return trades.filter(t => isSameMonth(new Date(t.exitDate), currentMonth));
  }, [trades, currentMonth]);

  const monthStats = useMemo(() => {
    const total = monthTrades.length;
    const wins = monthTrades.filter(t => t.netPnL > 0).length;
    const winRate = total > 0 ? (wins / total) * 100 : 0;
    const netPnL = monthTrades.reduce((sum, t) => sum + t.netPnL, 0);
    const profitFactor = (() => {
       const grossWin = monthTrades.filter(t => t.netPnL > 0).reduce((sum, t) => sum + t.netPnL, 0);
       const grossLoss = monthTrades.filter(t => t.netPnL < 0).reduce((sum, t) => sum + Math.abs(t.netPnL), 0);
       return grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99 : 0;
    })();
    return { total, winRate, netPnL, profitFactor };
  }, [monthTrades]);

  // Handle selected day trades & notes
  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  const selectedDayTrades = tradesByDate.get(selectedDateStr) || [];
  const selectedDayPnL = selectedDayTrades.reduce((sum, t) => sum + t.netPnL, 0);

  // Load/Save daily notes
  useEffect(() => {
    const stored = localStorage.getItem(`dailyNote_${selectedDateStr}`);
    setDailyNote(stored || '');
  }, [selectedDateStr]);

  const handleSaveNote = () => {
    haptic('light');
    localStorage.setItem(`dailyNote_${selectedDateStr}`, dailyNote);
    toast.success("Daily note saved!");
  };

  const getDayColor = (pnl: number, tradeCount: number) => {
    if (tradeCount === 0) return 'bg-white/50 dark:bg-white/[0.02] border-gray-100 dark:border-white/5';
    if (pnl > 0) return 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20';
    if (pnl < 0) return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20';
    return 'bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10';
  };

  // Sync activeTrade notes to local editor state when a trade is selected
  useEffect(() => {
    if (activeTrade) {
      setTradeNotes(activeTrade.notes || '');
    }
  }, [activeTrade?.id]);

  // Save Trade notes changes to main state
  const handleSaveTradeNotes = () => {
    if (activeTrade && onUpdateTrade) {
      const updated = { ...activeTrade, notes: tradeNotes };
      onUpdateTrade(updated);
      setActiveTrade(updated);
      toast.success("Trade notes updated successfully.");
    }
  };

  // Drag & drop file upload handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error("Invalid file format. Please upload an image chart screenshot.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      if (activeTrade && onUpdateTrade) {
        const updated = { ...activeTrade, screenshotUrl: base64String };
        onUpdateTrade(updated);
        setActiveTrade(updated);
        toast.success("Screenshot uploaded! You can now analyze it with AI.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
    }
  };

  // Triggers local canvas-rendered mock chart generation to allow effortless testing without personal files
  const handleGenerateTestChart = () => {
    if (!activeTrade) return;
    haptic('light');
    const mockBase64 = generateMockChart(activeTrade);
    if (onUpdateTrade) {
      const updated = { ...activeTrade, screenshotUrl: mockBase64 };
      onUpdateTrade(updated);
      setActiveTrade(updated);
      toast.success("Generated high-fidelity mock chart screenshot!");
    }
  };

  // AI Trigger handler to analyze uploaded screenshot (OCR entries & auto-tag psychology)
  const handleAIAnalyze = async () => {
    if (!activeTrade || !activeTrade.screenshotUrl) {
      toast.error("Please upload or generate a trading chart screenshot first.");
      return;
    }

    setIsAnalyzing(true);
    const tid = toast.loading("AI Engine ingesting screenshot & OCRing trade points...");

    try {
      const response = await fetch("/api/gemini/journal-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: activeTrade.screenshotUrl,
          notes: tradeNotes
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to analyze trade journal");
      }

      const parsed = result.data;
      const updated: Trade = {
        ...activeTrade,
        notes: tradeNotes,
        sentimentTags: parsed.sentimentTags || [],
        analysis: parsed.analysis || "",
      };

      // Auto-apply OCR entries if they were null or missing
      if (parsed.entryPrice && (!activeTrade.entryPrice || activeTrade.entryPrice === 0)) {
        updated.entryPrice = parsed.entryPrice;
      }
      if (parsed.exitPrice && (!activeTrade.exitPrice || activeTrade.exitPrice === 0)) {
        updated.exitPrice = parsed.exitPrice;
      }
      if (parsed.symbol && (!activeTrade.symbol || activeTrade.symbol === '')) {
        updated.symbol = parsed.symbol;
      }
      if (parsed.direction && (!activeTrade.direction)) {
        updated.direction = parsed.direction as 'Long' | 'Short';
      }

      if (onUpdateTrade) {
        onUpdateTrade(updated);
        setActiveTrade(updated);
        toast.success("Trade review completed! OCR values & psychological tags updated.", { id: tid });
      }
    } catch (error: any) {
      console.error(error);
      toast.error(`Auto-journaling failed: ${error.message || error}`, { id: tid });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Aesthetic pill styling mapping for psychological sentiment tags
  const getTagStyles = (tag: string) => {
    const t = tag.toLowerCase();
    if (t.includes('fomo') || t.includes('tilt') || t.includes('greed') || t.includes('revenge') || t.includes('loss') || t.includes('anxious') || t.includes('fear')) {
      return "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-500/20";
    }
    if (t.includes('disciplined') || t.includes('patience') || t.includes('confident') || t.includes('rule') || t.includes('calm')) {
      return "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-500/20";
    }
    return "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-500/20";
  };

  return (
    <div className="h-full flex flex-col font-sans space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 pb-20 md:pb-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 dark:border-white/5 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center space-x-2">
            <CalendarDays className="text-blue-500" size={24} />
            <span>Trade Journal</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Daily overview, performance metrics, and focused journaling.</p>
        </div>

        <div className="flex items-center space-x-4 bg-white dark:bg-[#151516] p-1.5 rounded-xl border border-gray-200 dark:border-white/5 shadow-sm">
           <button onClick={() => { haptic('light'); setCurrentMonth(subMonths(currentMonth, 1)); }} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg text-gray-600 dark:text-gray-400 transition-colors">
             <ChevronLeft size={18} />
           </button>
           <div className="w-[140px] text-center font-bold text-gray-900 dark:text-white text-sm tracking-wide">
             {format(currentMonth, 'MMMM yyyy')}
           </div>
           <button onClick={() => { haptic('light'); setCurrentMonth(addMonths(currentMonth, 1)); }} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg text-gray-600 dark:text-gray-400 transition-colors">
             <ChevronRight size={18} />
           </button>
        </div>
      </header>

      {/* Overview Stats for the Month */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#151516] p-4 rounded-xl border border-gray-200 dark:border-white/5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Net PnL</p>
            <p className={clsx("text-2xl font-display font-bold", monthStats.netPnL >= 0 ? "text-emerald-500" : "text-rose-500")}>
              {monthStats.netPnL >= 0 ? '+' : ''}${monthStats.netPnL.toFixed(2)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-500"><BarChart2 size={20} /></div>
        </div>
        <div className="bg-white dark:bg-[#151516] p-4 rounded-xl border border-gray-200 dark:border-white/5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Win Rate</p>
            <p className="text-2xl font-display font-bold text-gray-900 dark:text-white">{monthStats.winRate.toFixed(1)}%</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-500"><Target size={20} /></div>
        </div>
        <div className="bg-white dark:bg-[#151516] p-4 rounded-xl border border-gray-200 dark:border-white/5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Profit Factor</p>
            <p className="text-2xl font-display font-bold text-gray-900 dark:text-white">{monthStats.profitFactor.toFixed(2)}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center text-purple-500"><CalcIcon size={20} /></div>
        </div>
        <div className="bg-white dark:bg-[#151516] p-4 rounded-xl border border-gray-200 dark:border-white/5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Total Trades</p>
            <p className="text-2xl font-display font-bold text-gray-900 dark:text-white">{monthStats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-500"><Hash size={20} /></div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 xl:grid-cols-3 gap-6 min-h-[600px] mb-8">
        
        {/* Calendar View */}
        <div className="xl:col-span-2 bg-white dark:bg-[#151516] rounded-xl border border-gray-200 dark:border-white/5 shadow-sm p-4 md:p-6 flex flex-col">
          <div className="grid grid-cols-7 gap-2 md:gap-3 mb-3">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div key={day} className="text-right text-[10px] md:text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2 md:gap-3 flex-1">
            {Array.from({ length: startingDayIndex === 0 ? 6 : startingDayIndex - 1 }).map((_, i) => (
              <div key={"padding-" + i} className="rounded-xl border border-dashed border-gray-100 dark:border-white/5 bg-transparent opacity-50 min-h-[70px] md:min-h-[100px]" />
            ))}
            
            {daysInMonth.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const dayTrades = tradesByDate.get(dateStr) || [];
              const dayPnL = dayTrades.reduce((sum, t) => sum + t.netPnL, 0);
              const isSelected = isSameDay(day, selectedDate);
              const isTodayDate = isToday(day);
              
              return (
                <div 
                  key={dateStr}
                  onClick={() => { haptic('light'); setSelectedDate(day); }}
                  className={clsx(
                    'rounded-xl border p-2 flex flex-col min-h-[70px] md:min-h-[100px] transition-all cursor-pointer group shadow-sm',
                    getDayColor(dayPnL, dayTrades.length),
                    isSelected ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-[#f7f9ff] dark:ring-offset-[#151516] scale-105 z-10' : 'hover:scale-[1.02]',
                    !isSameMonth(day, currentMonth) && 'opacity-40'
                  )}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className={clsx("text-[11px] md:text-xs font-bold w-5 h-5 md:w-6 md:h-6 flex items-center justify-center rounded-full", isTodayDate ? "bg-blue-500 text-white shadow-md shadow-blue-500/20" : "text-gray-600 dark:text-gray-400")}>
                      {format(day, 'd')}
                    </span>
                    {dayTrades.length > 0 && (
                      <span className="text-[9px] md:text-[10px] font-bold text-gray-500 dark:text-gray-400 bg-white/80 dark:bg-black/20 px-1.5 py-0.5 rounded-full border border-gray-100 dark:border-white/5 shadow-sm">
                        {dayTrades.length} <span className="hidden md:inline">trades</span>
                      </span>
                    )}
                  </div>
                  
                  {dayTrades.length > 0 && (
                    <div className="mt-auto flex flex-col items-end">
                      <span className={clsx("text-xs md:text-sm font-bold font-mono tracking-tight", dayPnL >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                        {dayPnL >= 0 ? '+' : ''}${Math.abs(dayPnL).toFixed(0)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="xl:col-span-1 bg-white dark:bg-[#151516] rounded-xl border border-gray-200 dark:border-white/5 shadow-sm p-5 flex flex-col overflow-hidden max-h-[1000px] xl:max-h-[calc(100vh-140px)]">
           <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100 dark:border-white/5">
              <div>
                 <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                   <span>{format(selectedDate, 'EEEE, d MMMM')}</span>
                 </h2>
                 <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-mono tracking-widest uppercase font-bold">
                   {selectedDayTrades.length} Trades Completed
                 </p>
              </div>
              <div className="text-right">
                 <p className={clsx("text-2xl font-display font-bold drop-shadow-sm", selectedDayPnL > 0 ? "text-emerald-500" : selectedDayPnL < 0 ? "text-rose-500" : "text-gray-400")}>
                   {selectedDayPnL >= 0 && selectedDayPnL !== 0 ? '+' : ''}${selectedDayPnL.toFixed(2)}
                 </p>
              </div>
           </div>

           <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pr-1 pb-4">
              {/* Daily Journal Note */}
              <div className="space-y-3">
                 <div className="flex justify-between items-center">
                    <h3 className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                       <FileText size={14} className="mr-1.5" /> Daily Note
                    </h3>
                    <button 
                      onClick={handleSaveNote}
                      className="text-[10px] font-bold tracking-widest text-blue-500 hover:text-blue-600 bg-blue-50 dark:bg-blue-500/10 px-2.5 py-1.5 rounded-md transition-colors"
                    >
                       SAVE NOTE
                    </button>
                 </div>
                 
                 <TiptapEditor value={dailyNote} onChange={setDailyNote} />
              </div>

              {/* Day's Trades */}
              <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-white/5">
                 <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                       Execution Log
                    </h3>
                    <span className="text-[10px] text-gray-400 italic">Click card to AI Journal</span>
                 </div>

                 {selectedDayTrades.length === 0 ? (
                    <div className="bg-gray-50 dark:bg-white/[0.02] border border-dashed border-gray-200 dark:border-white/10 rounded-xl p-6 text-center text-gray-400">
                       <p className="text-sm font-medium">No executions recorded on this day.</p>
                    </div>
                 ) : (
                    <div className="space-y-3">
                      {selectedDayTrades.map(trade => (
                        <div 
                          key={trade.id} 
                          onClick={() => { haptic('light'); setActiveTrade(trade); }}
                          className="bg-gray-50/50 hover:bg-white dark:bg-[#1A1A1B] border border-gray-200 dark:border-white/5 rounded-xl p-3 hover:border-blue-400/50 shadow-sm transition-colors group cursor-pointer"
                        >
                           <div className="flex justify-between items-center mb-2">
                              <div className="flex items-center space-x-2">
                                 <span className={clsx("flex items-center justify-center p-1 rounded-md", trade.direction === 'Long' ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500" : "bg-rose-50 dark:bg-rose-500/10 text-rose-500")}>
                                   {trade.direction === 'Long' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                                 </span>
                                 <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-sm">{trade.symbol}</span>
                              </div>
                              <span className={clsx("font-mono font-bold text-sm", trade.netPnL >= 0 ? "text-emerald-500" : "text-rose-500")}>
                                {trade.netPnL >= 0 ? '+' : ''}${trade.netPnL.toFixed(2)}
                              </span>
                           </div>
                           
                           {/* Display sentiment tags directly if analyzed */}
                           {trade.sentimentTags && trade.sentimentTags.length > 0 && (
                             <div className="flex flex-wrap gap-1 mb-2 mt-1">
                               {trade.sentimentTags.slice(0, 3).map((tag, i) => (
                                 <span key={i} className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-indigo-50/50 dark:bg-indigo-500/10 text-indigo-500 border border-indigo-100/50 dark:border-indigo-500/10">
                                   {tag}
                                 </span>
                               ))}
                               {trade.sentimentTags.length > 3 && (
                                 <span className="text-[8px] text-gray-400 font-bold self-center">+{trade.sentimentTags.length - 3}</span>
                               )}
                             </div>
                           )}

                           <div className="flex justify-between items-center text-[11px] mt-3 pt-3 border-t border-gray-100 dark:border-white/5">
                              <span className="text-gray-500 dark:text-gray-400 font-mono font-medium">
                                 {format(new Date(trade.entryDate), 'HH:mm')} - {format(new Date(trade.exitDate), 'HH:mm')}
                              </span>
                              <div className="flex items-center space-x-2">
                                 <select 
                                   value={trade.marketSession || ''}
                                   onChange={(e) => {
                                     e.stopPropagation();
                                     if (onUpdateTrade) {
                                       onUpdateTrade({ ...trade, marketSession: e.target.value });
                                     }
                                   }}
                                   onClick={(e) => e.stopPropagation()}
                                   className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded px-1.5 py-0.5 text-[9px] text-gray-600 dark:text-gray-300 font-bold uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                 >
                                   <option value="">No Session</option>
                                   <option value="Asian">Asian</option>
                                   <option value="London">London</option>
                                   <option value="NY Overlap">NY Overlap</option>
                                   <option value="New York">New York</option>
                                   <option value="Sydney">Sydney</option>
                                 </select>
                                 <span className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/5 px-2 py-0.5 rounded text-gray-600 dark:text-gray-300 font-bold max-w-[120px] truncate uppercase tracking-wider text-[9px]">
                                    {trade.setup || 'No Setup'}
                                 </span>
                              </div>
                           </div>
                        </div>
                      ))}
                    </div>
                 )}
              </div>
           </div>
        </div>
      </div>

      {/* AI Automated Journaling & OCR Modal */}
      <AnimatePresence>
        {activeTrade && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-[#151516] rounded-2xl border border-gray-200 dark:border-white/10 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-gray-900 dark:text-white"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
                    <Brain size={18} />
                  </div>
                  <div>
                    <h2 className="text-md font-bold flex items-center space-x-2">
                      <span>AI Trade Journaling & Mindset Review</span>
                      <span className="bg-blue-500/15 text-blue-500 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                        Gemini-3.6 Active
                      </span>
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">OCR screenshot entry/exit values and auto-tag psychological sentiment.</p>
                  </div>
                </div>
                <button
                  onClick={() => { haptic('light'); setActiveTrade(null); }}
                  className="p-1.5 rounded-xl hover:bg-gray-150 dark:hover:bg-white/5 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Main Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                
                {/* Upper row: Trade Overview Details */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-150 dark:border-white/5">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Asset & Setup</p>
                    <p className="text-sm font-bold tracking-wider">{activeTrade.symbol} ({activeTrade.direction})</p>
                    <p className="text-[10px] font-mono text-gray-500 mt-0.5">{activeTrade.setup || 'No Setup Listed'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-150 dark:border-white/5">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Net Outcome</p>
                    <p className={clsx("text-sm font-display font-bold", activeTrade.netPnL >= 0 ? "text-emerald-500" : "text-rose-500")}>
                      {activeTrade.netPnL >= 0 ? '+' : ''}${activeTrade.netPnL.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-gray-500 mt-0.5">Fees: ${activeTrade.fees || '0.00'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-150 dark:border-white/5">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Entry Price (Current)</p>
                    <p className="text-sm font-bold font-mono text-gray-700 dark:text-gray-300">
                      {activeTrade.entryPrice ? activeTrade.entryPrice.toFixed(4) : '—'}
                    </p>
                    <p className="text-[10px] text-gray-400 italic">Will OCR if missing</p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-150 dark:border-white/5">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Exit Price (Current)</p>
                    <p className="text-sm font-bold font-mono text-gray-700 dark:text-gray-300">
                      {activeTrade.exitPrice ? activeTrade.exitPrice.toFixed(4) : '—'}
                    </p>
                    <p className="text-[10px] text-gray-400 italic">Will OCR if missing</p>
                  </div>
                </div>

                {/* Grid Layout: Left Column (Screenshot & OCR), Right Column (Trader Notes, Sentiment, Analysis) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Left: Drag & Drop Screenshot Panel */}
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1 flex items-center">
                        <ImageIcon size={14} className="mr-1.5" /> Trading Chart Screenshot
                      </h3>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">Load a screenshot of your execution platform.</p>
                    </div>

                    {!activeTrade.screenshotUrl ? (
                      <div
                        onDragEnter={handleDrag}
                        onDragOver={handleDrag}
                        onDragLeave={handleDrag}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={clsx(
                          "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center h-64",
                          dragActive 
                            ? "border-blue-500 bg-blue-500/5" 
                            : "border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] hover:border-blue-400/50 hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                        )}
                      >
                        <Upload className="w-10 h-10 text-gray-400 mb-3 animate-pulse" />
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-300">Drag & drop your chart here</span>
                        <span className="text-xs text-gray-500 dark:text-gray-500 mt-1">or click to browse local files</span>
                        
                        <div className="w-[1px] h-3 bg-gray-200 dark:bg-white/10 my-2"></div>
                        
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleGenerateTestChart(); }}
                          className="text-[11px] font-bold text-blue-500 hover:text-blue-600 bg-blue-50 dark:bg-blue-500/10 px-3 py-1.5 rounded-lg flex items-center space-x-1 transition-all"
                        >
                          <Sparkles size={11} />
                          <span>Generate Demo Chart Screenshot</span>
                        </button>
                      </div>
                    ) : (
                      <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-white/15 bg-black h-64 group flex items-center justify-center">
                        <img 
                          src={activeTrade.screenshotUrl} 
                          alt="Trade chart analysis" 
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-white hover:bg-gray-100 text-gray-800 text-xs font-bold px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-colors"
                          >
                            <FileUp size={13} />
                            <span>Replace File</span>
                          </button>
                          <button
                            onClick={() => {
                              if (onUpdateTrade) {
                                const updated = { ...activeTrade, screenshotUrl: undefined };
                                onUpdateTrade(updated);
                                setActiveTrade(updated);
                                toast.success("Screenshot removed.");
                              }
                            }}
                            className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-colors"
                          >
                            <X size={13} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelectChange}
                      accept="image/*"
                      className="hidden"
                    />

                    {/* OCR Results Badge indicators */}
                    {activeTrade.screenshotUrl && (
                      <div className="p-3 bg-blue-500/5 border border-blue-500/10 rounded-xl flex items-start space-x-2.5">
                        <Info size={14} className="text-blue-500 mt-0.5 shrink-0" />
                        <div className="text-[11px] text-gray-600 dark:text-gray-400 space-y-0.5">
                          <p className="font-bold text-gray-800 dark:text-gray-300">Ready for AI Extraction</p>
                          <p>Gemini will scan this image to OCR values and cross-match them with your notes below.</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Trader Notes, Sentiment, Analysis */}
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1 flex items-center">
                        <FileText size={14} className="mr-1.5" /> Trader Notes & Feelings
                      </h3>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">Describe your thoughts, setup rules, or emotional states during entry/exit.</p>
                    </div>

                    <div className="space-y-2">
                      <textarea
                        value={tradeNotes}
                        onChange={(e) => setTradeNotes(e.target.value)}
                        placeholder="e.g., Felt slightly anxious about entering near the resistance, but the volume sweep looked extremely clean on the 15m chart. Took the trade with strict stops, remained disciplined, and closed at the target profit block without panic..."
                        className="w-full h-32 p-3 text-sm bg-gray-50 dark:bg-white/[0.01] border border-gray-250 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans text-gray-800 dark:text-gray-200"
                      />
                      <div className="flex justify-between items-center text-[10px] text-gray-400">
                        <span>Minimizes emotional errors through expressive journaling</span>
                        <button
                          onClick={handleSaveTradeNotes}
                          className="font-bold text-blue-500 hover:text-blue-600"
                        >
                          SAVE NOTES Standalone
                        </button>
                      </div>
                    </div>

                    {/* AI Review Results (Displays psychological sentiment tags and summary analysis) */}
                    {(activeTrade.sentimentTags || activeTrade.analysis) && (
                      <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-4">
                        {activeTrade.sentimentTags && activeTrade.sentimentTags.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center">
                              <Tag size={12} className="mr-1" /> Psychological Mindset Tags
                            </h4>
                            <div className="flex flex-wrap gap-1.5">
                              {activeTrade.sentimentTags.map((tag, i) => (
                                <span key={i} className={clsx("px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider", getTagStyles(tag))}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {activeTrade.analysis && (
                          <div className="space-y-1.5">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center">
                              <Sparkles size={12} className="mr-1 text-yellow-500" /> Technical & Mindset Analysis
                            </h4>
                            <div className="p-3 bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 rounded-xl text-xs leading-relaxed text-gray-700 dark:text-gray-300">
                              {activeTrade.analysis}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Action Footer */}
              <div className="p-4 border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.01] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-[10px] text-gray-500 dark:text-gray-400 text-center sm:text-left">
                  Using high-precision Multimodal Gemini OCR to audit and tags trade setups.
                </p>
                <div className="flex items-center space-x-2 w-full sm:w-auto">
                  <button
                    onClick={() => { haptic('light'); setActiveTrade(null); }}
                    className="flex-1 sm:flex-none px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors"
                  >
                    Close Review
                  </button>
                  <button
                    onClick={handleAIAnalyze}
                    disabled={isAnalyzing || !activeTrade.screenshotUrl}
                    className="flex-1 sm:flex-none px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 dark:disabled:bg-white/10 disabled:text-gray-600 dark:disabled:text-gray-500 disabled:cursor-not-allowed shadow-md hover:shadow-lg transition-all flex items-center justify-center space-x-1.5"
                  >
                    {isAnalyzing ? (
                      <>
                        <Cpu className="w-3.5 h-3.5 animate-spin" />
                        <span>AI OCR Processing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Analyze & Auto-Journal with AI</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
