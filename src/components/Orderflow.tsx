import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Flame, TrendingUp, TrendingDown, Volume2, Activity, Play, Pause, 
  Settings, ChevronRight, RefreshCw, BarChart2, ShieldAlert, ArrowDown, ArrowUp 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useHaptic } from '../lib/haptic';

interface FootprintBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  rows: {
    price: number;
    bidVol: number;
    askVol: number;
    isPoc: boolean;
    imbalanceType: 'none' | 'buying' | 'selling';
  }[];
  pocPrice: number;
  totalVolume: number;
  delta: number;
}

interface OrderBookRow {
  price: number;
  size: number;
  depthPct: number;
  cumulativeSize: number;
}

interface TradeTicket {
  id: string;
  time: string;
  price: number;
  size: number;
  side: 'BUY' | 'SELL';
  isBlockTrade: boolean;
}

export function Orderflow() {
  const haptic = useHaptic();
  const [selectedSymbol, setSelectedSymbol] = useState<'BTCUSD' | 'EURUSD' | 'XAUUSD'>('BTCUSD');
  const [timeframe, setTimeframe] = useState<'1m' | '5m'>('1m');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [tickSpeed, setTickSpeed] = useState<number>(1000); // ms
  const [imbalanceRatio, setImbalanceRatio] = useState<number>(3); // 300%

  // Simulation states
  const [candles, setCandles] = useState<FootprintBar[]>([]);
  const [bids, setBids] = useState<OrderBookRow[]>([]);
  const [asks, setAsks] = useState<OrderBookRow[]>([]);
  const [tradesStream, setTradesStream] = useState<TradeTicket[]>([]);
  const [cvdData, setCvdData] = useState<{ time: string; cvd: number; delta: number }[]>([]);
  const [imbalanceAlerts, setImbalanceAlerts] = useState<{ id: string; msg: string; time: string }[]>([]);
  const [cvdSubTab, setCvdSubTab] = useState<'chart' | 'heatmap'>('chart');
  const [priceLevelCvd, setPriceLevelCvd] = useState<Record<number, { delta: number, volume: number }>>({});

  // Base price configs for simulation
  const symbolConfigs = {
    BTCUSD: { basePrice: 67250, tickSize: 5.0, volumeMultiplier: 1.2 },
    EURUSD: { basePrice: 1.0854, tickSize: 0.0001, volumeMultiplier: 100 },
    XAUUSD: { basePrice: 2384.50, tickSize: 0.1, volumeMultiplier: 10 }
  };

  const currentPriceRef = useRef<number>(symbolConfigs[selectedSymbol].basePrice);
  const cvdAccumulatorRef = useRef<number>(12400);

  // Initialize data
  useEffect(() => {
    currentPriceRef.current = symbolConfigs[selectedSymbol].basePrice;
    cvdAccumulatorRef.current = selectedSymbol === 'BTCUSD' ? 12400 : selectedSymbol === 'XAUUSD' ? 4500 : 850;
    
    // Generate historical candles
    const initialCandles: FootprintBar[] = [];
    const initialCvd: { time: string; cvd: number; delta: number }[] = [];
    let price = currentPriceRef.current;
    
    for (let i = 8; i >= 0; i--) {
      const timeStr = new Date(Date.now() - i * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const change = (Math.random() - 0.48) * symbolConfigs[selectedSymbol].tickSize * 12;
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) + Math.random() * symbolConfigs[selectedSymbol].tickSize * 4;
      const low = Math.min(open, close) - Math.random() * symbolConfigs[selectedSymbol].tickSize * 4;
      price = close;

      const footprintRows = generateFootprintRows(low, high, open, close, symbolConfigs[selectedSymbol].tickSize, symbolConfigs[selectedSymbol].volumeMultiplier);
      const totalVol = footprintRows.reduce((acc, r) => acc + r.bidVol + r.askVol, 0);
      const delta = footprintRows.reduce((acc, r) => acc + (r.askVol - r.bidVol), 0);
      
      cvdAccumulatorRef.current += delta;

      initialCandles.push({
        time: timeStr,
        open: parseFloat(open.toFixed(selectedSymbol === 'EURUSD' ? 4 : 1)),
        high: parseFloat(high.toFixed(selectedSymbol === 'EURUSD' ? 4 : 1)),
        low: parseFloat(low.toFixed(selectedSymbol === 'EURUSD' ? 4 : 1)),
        close: parseFloat(close.toFixed(selectedSymbol === 'EURUSD' ? 4 : 1)),
        rows: footprintRows,
        pocPrice: findPocPrice(footprintRows),
        totalVolume: Math.round(totalVol),
        delta: Math.round(delta)
      });

      initialCvd.push({
        time: timeStr,
        cvd: cvdAccumulatorRef.current,
        delta: Math.round(delta)
      });
    }

    setCandles(initialCandles);
    setCvdData(initialCvd);
    currentPriceRef.current = price;

    // Seed price level CVD for heatmap
    const initialPriceLevelCvd: Record<number, { delta: number, volume: number }> = {};
    const tick = symbolConfigs[selectedSymbol].tickSize;
    const decimals = selectedSymbol === 'EURUSD' ? 4 : 1;
    for (let k = -12; k <= 12; k++) {
      const p = parseFloat((price + k * tick).toFixed(decimals));
      const seedVol = Math.round((Math.random() * 400 + 50) * (selectedSymbol === 'BTCUSD' ? 0.3 : selectedSymbol === 'XAUUSD' ? 4 : 150));
      const seedDelta = Math.round((Math.random() - 0.48) * seedVol * 0.6);
      initialPriceLevelCvd[p] = { delta: seedDelta, volume: seedVol };
    }
    setPriceLevelCvd(initialPriceLevelCvd);

    // Initial Order Book Depth
    updateOrderBook(price);

    // Initial Time & Sales
    const initialTrades: TradeTicket[] = [];
    for (let k = 0; k < 12; k++) {
      initialTrades.push(generateRandomTrade(price));
    }
    setTradesStream(initialTrades);
    setImbalanceAlerts([]);
  }, [selectedSymbol]);

  // Helper: Create Footprint Row data
  const generateFootprintRows = (low: number, high: number, open: number, close: number, tickSize: number, volMult: number) => {
    const rows = [];
    const minPrice = Math.floor(low / tickSize) * tickSize;
    const maxPrice = Math.ceil(high / tickSize) * tickSize;
    let maxRowVol = 0;
    let pocPriceIndex = 0;

    for (let p = minPrice; p <= maxPrice; p += tickSize) {
      const isInsideBody = p >= Math.min(open, close) && p <= Math.max(open, close);
      const baseVol = isInsideBody ? 100 : 30;
      const bidVol = Math.round((Math.random() * baseVol + 5) * volMult);
      const askVol = Math.round((Math.random() * baseVol + 5) * volMult);
      
      let imbalanceType: 'none' | 'buying' | 'selling' = 'none';
      if (askVol > bidVol * imbalanceRatio) imbalanceType = 'buying';
      else if (bidVol > askVol * imbalanceRatio) imbalanceType = 'selling';

      rows.push({
        price: parseFloat(p.toFixed(selectedSymbol === 'EURUSD' ? 4 : 1)),
        bidVol,
        askVol,
        isPoc: false,
        imbalanceType
      });

      const tot = bidVol + askVol;
      if (tot > maxRowVol) {
        maxRowVol = tot;
        pocPriceIndex = rows.length - 1;
      }
    }

    if (rows[pocPriceIndex]) {
      rows[pocPriceIndex].isPoc = true;
    }

    return rows.reverse(); // highest price first
  };

  const findPocPrice = (rows: any[]) => {
    const pocRow = rows.find(r => r.isPoc);
    return pocRow ? pocRow.price : rows[0]?.price || 0;
  };

  const generateRandomTrade = (price: number): TradeTicket => {
    const tick = symbolConfigs[selectedSymbol].tickSize;
    const offset = (Math.floor(Math.random() * 3) - 1) * tick;
    const finalPrice = parseFloat((price + offset).toFixed(selectedSymbol === 'EURUSD' ? 4 : 1));
    const size = selectedSymbol === 'BTCUSD' 
      ? parseFloat((Math.random() * 2.5 + 0.01).toFixed(2))
      : selectedSymbol === 'XAUUSD'
      ? Math.floor(Math.random() * 80 + 5)
      : Math.floor(Math.random() * 200000 + 10000);
      
    const isBlockTrade = (selectedSymbol === 'BTCUSD' && size >= 1.0) || 
                         (selectedSymbol === 'XAUUSD' && size >= 50) || 
                         (selectedSymbol === 'EURUSD' && size >= 120000);

    return {
      id: Math.random().toString(36).substring(2, 7),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      price: finalPrice,
      size,
      side: Math.random() > 0.49 ? 'BUY' : 'SELL',
      isBlockTrade
    };
  };

  const updateOrderBook = (centerPrice: number) => {
    const tick = symbolConfigs[selectedSymbol].tickSize;
    const decimals = selectedSymbol === 'EURUSD' ? 4 : 1;
    const buyLevels: OrderBookRow[] = [];
    const sellLevels: OrderBookRow[] = [];
    
    let cumBuy = 0;
    let cumSell = 0;

    // Bids (Buy limits below center price)
    for (let i = 1; i <= 10; i++) {
      const price = parseFloat((centerPrice - i * tick).toFixed(decimals));
      // Add fake institutional "walls" randomly
      const isWall = i === 4 || i === 8;
      const size = Math.round((Math.random() * (isWall ? 800 : 150) + 20) * (selectedSymbol === 'BTCUSD' ? 0.2 : selectedSymbol === 'XAUUSD' ? 5 : 80));
      cumBuy += size;
      buyLevels.push({ price, size, depthPct: 0, cumulativeSize: cumBuy });
    }

    // Asks (Sell limits above center price)
    for (let i = 1; i <= 10; i++) {
      const price = parseFloat((centerPrice + i * tick).toFixed(decimals));
      const isWall = i === 3 || i === 7;
      const size = Math.round((Math.random() * (isWall ? 850 : 160) + 20) * (selectedSymbol === 'BTCUSD' ? 0.2 : selectedSymbol === 'XAUUSD' ? 5 : 80));
      cumSell += size;
      sellLevels.push({ price, size, depthPct: 0, cumulativeSize: cumSell });
    }

    // Normalize depth percentages
    const maxBuyCum = Math.max(...buyLevels.map(b => b.size));
    const maxSellCum = Math.max(...sellLevels.map(s => s.size));
    const overallMax = Math.max(maxBuyCum, maxSellCum);

    setBids(buyLevels.map(b => ({ ...b, depthPct: (b.size / overallMax) * 100 })));
    setAsks(sellLevels.map(s => ({ ...s, depthPct: (s.size / overallMax) * 100 })));
  };

  // Live simulation tick engine
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const config = symbolConfigs[selectedSymbol];
      // Random walk price
      const change = (Math.random() - 0.5) * config.tickSize * 2;
      const newPrice = parseFloat((currentPriceRef.current + change).toFixed(selectedSymbol === 'EURUSD' ? 4 : 1));
      currentPriceRef.current = newPrice;

      // Update Order Book center price
      updateOrderBook(newPrice);

      // Generate 1-3 new transaction events
      const count = Math.floor(Math.random() * 3) + 1;
      const newTrades: TradeTicket[] = [];
      let deltaChange = 0;

      for (let t = 0; t < count; t++) {
        const trade = generateRandomTrade(newPrice);
        newTrades.push(trade);
        
        // Add to Delta (aggressive Buy adds positive delta, Sell adds negative delta)
        const tradeWeight = selectedSymbol === 'BTCUSD' ? trade.size * 200 : selectedSymbol === 'XAUUSD' ? trade.size * 5 : trade.size / 1000;
        deltaChange += trade.side === 'BUY' ? tradeWeight : -tradeWeight;

        // Visual trigger alert for big block trades or imbalance
        if (trade.isBlockTrade) {
          haptic('medium');
          setImbalanceAlerts(prev => [
            {
              id: Math.random().toString(),
              msg: `🚨 BLOCK TRADE: ${trade.side} order of ${trade.size} detected on ${selectedSymbol} at $${trade.price}`,
              time: trade.time
            },
            ...prev.slice(0, 4)
          ]);
        }
      }

      // Update CVD tracking
      cvdAccumulatorRef.current = Math.round(cvdAccumulatorRef.current + deltaChange);
      setCvdData(prev => {
        const next = [...prev];
        if (next.length > 25) next.shift();
        next.push({
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          cvd: cvdAccumulatorRef.current,
          delta: Math.round(deltaChange)
        });
        return next;
      });

      // Update trades feed list
      setTradesStream(prev => [
        ...newTrades,
        ...prev.slice(0, 15)
      ]);

      // Update priceLevelCvd heatmap state
      setPriceLevelCvd(prev => {
        const next = { ...prev };
        newTrades.forEach(t => {
          const decimals = selectedSymbol === 'EURUSD' ? 4 : 1;
          const roundedPrice = parseFloat(t.price.toFixed(decimals));
          const current = next[roundedPrice] || { delta: 0, volume: 0 };
          const change = t.side === 'BUY' ? t.size : -t.size;
          next[roundedPrice] = {
            delta: parseFloat((current.delta + change).toFixed(decimals)),
            volume: parseFloat((current.volume + t.size).toFixed(decimals))
          };
        });
        return next;
      });

      // Apply ticks directly into the active footprint candle (last bar)
      setCandles(prev => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const activeBar = { ...next[next.length - 1] };
        
        // Update high/low
        if (newPrice > activeBar.high) activeBar.high = newPrice;
        if (newPrice < activeBar.low) activeBar.low = newPrice;
        activeBar.close = newPrice;

        // Apply trade sizes to the correct footprint level row
        newTrades.forEach(t => {
          let row = activeBar.rows.find(r => r.price === t.price);
          if (!row) {
            // Price broke beyond current high/low bounds, inject dynamic row
            row = {
              price: t.price,
              bidVol: 0,
              askVol: 0,
              isPoc: false,
              imbalanceType: 'none'
            };
            activeBar.rows.push(row);
          }

          if (t.side === 'BUY') {
            row.askVol += Math.round(t.size * (selectedSymbol === 'BTCUSD' ? 50 : 1));
          } else {
            row.bidVol += Math.round(t.size * (selectedSymbol === 'BTCUSD' ? 50 : 1));
          }

          // Imbalance calculation on row
          if (row.askVol > row.bidVol * imbalanceRatio) {
            row.imbalanceType = 'buying';
          } else if (row.bidVol > row.askVol * imbalanceRatio) {
            row.imbalanceType = 'selling';
          } else {
            row.imbalanceType = 'none';
          }
        });

        // Re-sort prices descending
        activeBar.rows.sort((a, b) => b.price - a.price);

        // Recalculate POC & total volume
        let maxVol = 0;
        activeBar.rows.forEach(r => {
          r.isPoc = false;
          const tot = r.bidVol + r.askVol;
          if (tot > maxVol) {
            maxVol = tot;
          }
        });

        activeBar.rows.forEach(r => {
          if (r.bidVol + r.askVol === maxVol && maxVol > 0) {
            r.isPoc = true;
          }
        });

        activeBar.pocPrice = findPocPrice(activeBar.rows);
        activeBar.totalVolume = Math.round(activeBar.rows.reduce((sum, r) => sum + r.bidVol + r.askVol, 0));
        activeBar.delta = Math.round(activeBar.rows.reduce((sum, r) => sum + (r.askVol - r.bidVol), 0));

        next[next.length - 1] = activeBar;
        return next;
      });

    }, tickSpeed);

    return () => clearInterval(interval);
  }, [isPlaying, selectedSymbol, tickSpeed, imbalanceRatio]);

  // Create a new empty candle bar every 60 seconds (simulated)
  useEffect(() => {
    if (!isPlaying) return;

    const barInterval = setInterval(() => {
      setCandles(prev => {
        if (prev.length === 0) return prev;
        const lastBar = prev[prev.length - 1];
        const newOpen = lastBar.close;
        const newTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        const emptyRows = generateFootprintRows(
          newOpen - symbolConfigs[selectedSymbol].tickSize * 2,
          newOpen + symbolConfigs[selectedSymbol].tickSize * 2,
          newOpen,
          newOpen,
          symbolConfigs[selectedSymbol].tickSize,
          symbolConfigs[selectedSymbol].volumeMultiplier
        );

        const next = [...prev];
        if (next.length > 5) next.shift(); // keep 5 candles visible on footprint chart
        
        next.push({
          time: newTime,
          open: newOpen,
          high: newOpen,
          low: newOpen,
          close: newOpen,
          rows: emptyRows,
          pocPrice: newOpen,
          totalVolume: 0,
          delta: 0
        });
        return next;
      });
    }, timeframe === '1m' ? 60000 : 300000);

    return () => clearInterval(barInterval);
  }, [isPlaying, selectedSymbol, timeframe]);

  // Total volume profile statistics of current session
  const volumeProfileMap = useMemo(() => {
    const profile: { [price: number]: number } = {};
    candles.forEach(c => {
      c.rows.forEach(r => {
        profile[r.price] = (profile[r.price] || 0) + r.bidVol + r.askVol;
      });
    });

    const list = Object.entries(profile).map(([priceStr, vol]) => ({
      price: parseFloat(priceStr),
      volume: vol
    })).sort((a, b) => b.price - a.price);

    const maxVol = Math.max(...list.map(l => l.volume), 1);
    return list.map(l => ({ ...l, pct: (l.volume / maxVol) * 100 }));
  }, [candles]);

  const triggerManualImbalance = () => {
    haptic('heavy');
    const side = Math.random() > 0.5 ? 'BUY' : 'SELL';
    const fakePrice = currentPriceRef.current;
    setImbalanceAlerts(prev => [
      {
        id: Math.random().toString(),
        msg: `🚨 STRATEGIC IMBALANCE: Aggressive market ${side === 'BUY' ? 'buying pressure' : 'selling pressure'} exceeded ${imbalanceRatio}00% on ${selectedSymbol} at $${fakePrice}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      },
      ...prev.slice(0, 4)
    ]);
  };

  const heatmapRows = useMemo(() => {
    const prices = Object.keys(priceLevelCvd)
      .map(Number)
      .sort((a, b) => b - a);
    
    const center = currentPriceRef.current;
    const closest = [...prices]
      .sort((a, b) => Math.abs(a - center) - Math.abs(b - center))
      .slice(0, 10)
      .sort((a, b) => b - a);
      
    const maxAbsDelta = Math.max(...closest.map(p => Math.abs(priceLevelCvd[p]?.delta || 1)), 1);
    const maxVol = Math.max(...closest.map(p => priceLevelCvd[p]?.volume || 1), 1);

    return closest.map(p => {
      const data = priceLevelCvd[p] || { delta: 0, volume: 0 };
      const deltaRatio = Math.min(1, Math.abs(data.delta) / maxAbsDelta);
      const volRatio = Math.min(1, data.volume / maxVol);
      return {
        price: p,
        delta: data.delta,
        volume: data.volume,
        deltaRatio,
        volRatio
      };
    });
  }, [priceLevelCvd, selectedSymbol]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" id="orderflow-view">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 font-mono tracking-wider uppercase flex items-center gap-1">
              <Flame className="w-3 h-3 text-rose-500 animate-pulse" />
              Institutional DOM Engine
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            Order Flow & Liquidity Heatmap
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Analyze bid/ask micro-volumes, tracking cumulative delta, footprint reversals, and real-time order-book resting blocks.
          </p>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Symbol Select */}
          <div className="flex bg-white dark:bg-white/5 border border-gray-200 dark:border-white/5 p-1 rounded-xl shadow-xs">
            {(['BTCUSD', 'EURUSD', 'XAUUSD'] as const).map(sym => (
              <button
                key={sym}
                onClick={() => { haptic('light'); setSelectedSymbol(sym); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${selectedSymbol === sym ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5'}`}
              >
                {sym}
              </button>
            ))}
          </div>

          {/* Timeframe Select */}
          <div className="flex bg-white dark:bg-white/5 border border-gray-200 dark:border-white/5 p-1 rounded-xl shadow-xs">
            {(['1m', '5m'] as const).map(tf => (
              <button
                key={tf}
                onClick={() => { haptic('light'); setTimeframe(tf); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${timeframe === tf ? 'bg-[#151a26] dark:bg-white/10 text-gray-900 dark:text-white shadow-xs' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5'}`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Controls */}
          <div className="flex gap-1.5">
            <button
              onClick={() => { haptic('medium'); setIsPlaying(!isPlaying); }}
              className={`p-2 rounded-xl border border-gray-200 dark:border-white/5 transition-all flex items-center justify-center cursor-pointer ${isPlaying ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'}`}
              title={isPlaying ? "Pause Stream" : "Start Live Feed"}
            >
              {isPlaying ? <Pause className="w-4 h-4 animate-pulse" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={triggerManualImbalance}
              className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              title="Manually force buying/selling volume blocks to test system alerts"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Inject Imbalance Block
            </button>
          </div>
        </div>
      </div>

      {/* Grid Layout: Main Analytical Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Footprint Chart (7 columns) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 shadow-xs flex flex-col h-[650px] overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3 mb-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-500" />
                <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Bid / Ask Vol Footprint Candles</h3>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-gray-400">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-emerald-500/20 rounded" /> Ask Imbalance</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-rose-500/20 rounded" /> Bid Imbalance</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-yellow-500/20 border border-yellow-500/40 rounded" /> POC</span>
              </div>
            </div>

            {/* Footprint Scrollable area */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden flex gap-4 items-end pb-3 custom-scrollbar">
              {candles.length === 0 ? (
                <div className="h-full w-full flex items-center justify-center text-xs text-gray-400">
                  Booting Orderflow buffers...
                </div>
              ) : (
                candles.map((candle, cIdx) => (
                  <div key={candle.time} className="w-[170px] flex-shrink-0 flex flex-col h-full bg-[#fafbfc] dark:bg-[#090b10] rounded-xl border border-gray-200 dark:border-white/5 overflow-hidden">
                    {/* Candle Header stats */}
                    <div className="p-2 border-b border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/20 flex flex-col text-[10px] space-y-0.5 flex-shrink-0">
                      <div className="flex justify-between font-bold text-gray-800 dark:text-white font-mono">
                        <span>{candle.time}</span>
                        <span className={candle.close >= candle.open ? 'text-emerald-500' : 'text-rose-500'}>
                          {candle.close >= candle.open ? '▲' : '▼'}
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-500 dark:text-gray-400 font-medium">
                        <span>Tot Vol:</span>
                        <span className="font-mono text-gray-700 dark:text-gray-200 font-bold">{candle.totalVolume}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 dark:text-gray-400 font-medium">
                        <span>Delta:</span>
                        <span className={`font-mono font-bold ${candle.delta >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {candle.delta >= 0 ? `+${candle.delta}` : candle.delta}
                        </span>
                      </div>
                    </div>

                    {/* Footprint Cell rows scrollable inside candle */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-1 space-y-0.5 flex flex-col">
                      {candle.rows.map((row, rIdx) => (
                        <div 
                          key={rIdx} 
                          className={`flex items-center text-[10px] font-mono h-[20px] rounded transition-colors ${
                            row.isPoc 
                              ? 'bg-yellow-500/10 border border-yellow-500/40' 
                              : 'bg-transparent'
                          }`}
                        >
                          {/* Left (Bids) */}
                          <div 
                            className={`flex-1 text-right pr-1 font-bold ${
                              row.imbalanceType === 'selling' 
                                ? 'bg-rose-500/20 text-rose-500 rounded-l' 
                                : 'text-gray-500 dark:text-gray-400'
                            }`}
                          >
                            {row.bidVol}
                          </div>
                          
                          {/* Center Price tag */}
                          <div className={`px-1.5 text-center font-bold font-sans tracking-tight shrink-0 select-none text-[8.5px] ${row.isPoc ? 'text-yellow-500' : 'text-gray-400 dark:text-gray-500'}`}>
                            {row.price}
                          </div>

                          {/* Right (Asks) */}
                          <div 
                            className={`flex-1 text-left pl-1 font-bold ${
                              row.imbalanceType === 'buying' 
                                ? 'bg-emerald-500/20 text-emerald-500 rounded-r' 
                                : 'text-gray-500 dark:text-gray-400'
                            }`}
                          >
                            {row.askVol}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* DOM Depth & Order Book Panel (4 columns) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 shadow-xs flex flex-col h-[650px] overflow-hidden">
            <div className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-3 mb-4 flex-shrink-0">
              <Flame className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Depth of Market (DOM)</h3>
            </div>

            {/* DOM table */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col justify-between text-xs font-mono pr-1 select-none">
              
              {/* Asks (Sell limits) - reverse descending */}
              <div className="space-y-[2px] flex flex-col-reverse">
                {asks.map((ask, idx) => (
                  <div key={`ask-${idx}`} className="flex items-center h-[24px] relative group hover:bg-white/5 rounded">
                    {/* Visual size progress bar */}
                    <div 
                      className="absolute right-0 top-0 bottom-0 bg-rose-500/10 dark:bg-rose-500/5 transition-all duration-300"
                      style={{ width: `${ask.depthPct}%` }}
                    />
                    <div className="w-1/3 text-rose-500 font-bold z-10 pl-2">{ask.price}</div>
                    <div className="w-1/3 text-right text-gray-700 dark:text-gray-300 z-10 font-bold">{ask.size}</div>
                    <div className="w-1/3 text-right text-gray-400 dark:text-gray-500 z-10 pr-2">{ask.cumulativeSize}</div>
                  </div>
                ))}
              </div>

              {/* Spread / Current price separator */}
              <div className="py-2 my-1 border-y border-dashed border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 flex justify-between items-center px-3 flex-shrink-0">
                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Spread / Mid Price</span>
                <span className="font-extrabold text-gray-900 dark:text-white text-sm animate-pulse">{currentPriceRef.current}</span>
              </div>

              {/* Bids (Buy limits) - standard ascending */}
              <div className="space-y-[2px] flex flex-col">
                {bids.map((bid, idx) => (
                  <div key={`bid-${idx}`} className="flex items-center h-[24px] relative group hover:bg-white/5 rounded">
                    {/* Visual size progress bar */}
                    <div 
                      className="absolute left-0 top-0 bottom-0 bg-emerald-500/10 dark:bg-emerald-500/5 transition-all duration-300"
                      style={{ width: `${bid.depthPct}%` }}
                    />
                    <div className="w-1/3 text-emerald-500 font-bold z-10 pl-2">{bid.price}</div>
                    <div className="w-1/3 text-right text-gray-700 dark:text-gray-300 z-10 font-bold">{bid.size}</div>
                    <div className="w-1/3 text-right text-gray-400 dark:text-gray-500 z-10 pr-2">{bid.cumulativeSize}</div>
                  </div>
                ))}
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* CVD Chart, Time & Sales & Alerts section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* CVD Divergences (5 columns) */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 shadow-xs flex flex-col h-[350px] overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3 mb-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Cumulative Volume Delta</h3>
              </div>
              
              {/* Heatmap switcher */}
              <div className="flex bg-gray-100 dark:bg-white/5 p-0.5 rounded-lg border border-gray-200 dark:border-white/10">
                <button
                  onClick={() => setCvdSubTab('chart')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${cvdSubTab === 'chart' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                  Trend
                </button>
                <button
                  onClick={() => setCvdSubTab('heatmap')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${cvdSubTab === 'heatmap' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                  Heatmap
                </button>
              </div>
            </div>
            
            {cvdSubTab === 'chart' ? (
              <>
                <div className="flex-1 w-full min-h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={cvdData}>
                      <defs>
                        <linearGradient id="cvdGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" hide />
                      <YAxis domain={['auto', 'auto']} hide />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0c0f17', border: '1px solid rgba(255,255,255,0.1)' }}
                        labelStyle={{ color: '#9ef', fontWeight: 'bold' }}
                        itemStyle={{ color: '#fff', fontSize: '11px' }}
                      />
                      <Area type="monotone" dataKey="cvd" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#cvdGradient)" name="Cumulative Delta" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 p-3 bg-blue-500/5 rounded-xl border border-blue-500/10 flex justify-between items-center text-xs flex-shrink-0">
                  <span className="text-gray-400 font-semibold">Active Delta state:</span>
                  <span className={`font-mono font-bold ${cvdAccumulatorRef.current >= 10000 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {cvdAccumulatorRef.current} contracts
                  </span>
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 select-none font-mono text-[10px] custom-scrollbar">
                <div className="flex text-gray-400 font-bold border-b border-gray-100 dark:border-white/5 pb-1 mb-1.5">
                  <div className="w-1/4">Price Level</div>
                  <div className="w-1/2 text-center">CVD Heatmap Distribution</div>
                  <div className="w-1/4 text-right">Delta (Vol)</div>
                </div>
                
                {heatmapRows.map((row) => {
                  const isPositive = row.delta >= 0;
                  // Determine background color opacity
                  const bgOpacity = Math.max(0.05, row.deltaRatio * 0.3);
                  const bgStyle = isPositive 
                    ? `rgba(16, 185, 129, ${bgOpacity})` 
                    : `rgba(239, 68, 68, ${bgOpacity})`;
                  
                  return (
                    <div 
                      key={row.price}
                      className="flex items-center h-[22px] rounded relative overflow-hidden transition-all duration-300"
                      style={{ backgroundColor: bgStyle }}
                    >
                      {/* Price */}
                      <div className="w-1/4 pl-2 font-bold text-gray-950 dark:text-gray-100 z-10 flex items-center">
                        {row.price}
                      </div>

                      {/* Horizontal double-sided progress bar indicator */}
                      <div className="w-1/2 flex items-center justify-center relative h-full z-10 px-2">
                        {/* Cumulative Volume subtle fill */}
                        <div 
                          className="absolute top-0 bottom-0 bg-blue-500/5 left-0" 
                          style={{ width: `${row.volRatio * 100}%` }}
                        />
                        
                        {/* Delta center slider bar */}
                        <div className="w-full flex items-center h-1 bg-gray-200 dark:bg-white/10 rounded-full relative">
                          <div className="absolute left-1/2 w-0.5 h-2 bg-gray-400 dark:bg-gray-600 -translate-x-1/2" />
                          {isPositive ? (
                            <div 
                              className="absolute left-1/2 h-full bg-emerald-400 rounded-r" 
                              style={{ width: `${(row.deltaRatio * 50)}%` }}
                            />
                          ) : (
                            <div 
                              className="absolute right-1/2 h-full bg-rose-400 rounded-l" 
                              style={{ width: `${(row.deltaRatio * 50)}%` }}
                            />
                          )}
                        </div>
                      </div>

                      {/* Delta Value & Total Volume */}
                      <div className="w-1/4 text-right pr-2 z-10 font-bold">
                        <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                          {isPositive ? '+' : ''}{row.delta}
                        </span>
                        <span className="text-[9px] text-gray-500 dark:text-gray-500 font-medium ml-1">
                          ({row.volume})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Time & Sales Trade Stream (4 columns) */}
        <div className="lg:col-span-4">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 shadow-xs flex flex-col h-[350px] overflow-hidden">
            <div className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-3 mb-3 flex-shrink-0">
              <Activity className="w-4 h-4 text-blue-500" />
              <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Live Time & Sales</h3>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar text-[11px] font-mono space-y-1">
              <div className="flex text-gray-400 font-bold border-b border-gray-100 dark:border-white/5 pb-1 mb-1.5 select-none shrink-0">
                <div className="w-1/4">Time</div>
                <div className="w-1/4">Price</div>
                <div className="w-1/4 text-right">Size</div>
                <div className="w-1/4 text-right">Side</div>
              </div>

              <div className="space-y-[3px] overflow-y-auto">
                {tradesStream.map((trade) => (
                  <div 
                    key={trade.id} 
                    className={`flex items-center py-0.5 rounded transition-colors ${
                      trade.isBlockTrade 
                        ? 'bg-yellow-500/10 text-yellow-500 border-l-2 border-yellow-500 font-bold pl-1' 
                        : 'text-gray-700 dark:text-gray-300 hover:bg-white/5'
                    }`}
                  >
                    <div className="w-1/4 text-gray-400">{trade.time}</div>
                    <div className="w-1/4">{trade.price}</div>
                    <div className="w-1/4 text-right">{trade.size}</div>
                    <div className={`w-1/4 text-right font-bold ${trade.side === 'BUY' ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {trade.side}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Order Flow Alerts & Reversals (3 columns) */}
        <div className="lg:col-span-3">
          <div className="bg-white dark:bg-[#0c0f17] rounded-2xl border border-gray-200 dark:border-white/5 p-5 shadow-xs flex flex-col h-[350px] overflow-hidden">
            <div className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-3 mb-4 flex-shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Imbalance & Block Alerts</h3>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3">
              <AnimatePresence>
                {imbalanceAlerts.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-gray-400">
                    Listening to micro-liquidity sweeps...
                  </div>
                ) : (
                  imbalanceAlerts.map((alert) => (
                    <motion.div 
                      key={alert.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-100 dark:border-white/10 space-y-1 relative overflow-hidden"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] font-bold text-amber-500 uppercase tracking-widest">Aggressive Block</span>
                        <span className="text-[9px] text-gray-400 font-mono">{alert.time}</span>
                      </div>
                      <p className="text-[10px] text-gray-600 dark:text-gray-300 font-medium leading-normal">
                        {alert.msg}
                      </p>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
