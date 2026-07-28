import React, { useState } from 'react';
import { 
  Candle, FairValueGap, LiquiditySweep, 
  detectFairValueGaps, detectLiquiditySweeps 
} from '../lib/patterns';
import { Eye, Info, Layers, Compass, Target, ArrowDown, ArrowUp } from 'lucide-react';

interface PatternChartProps {
  candles: Candle[];
  analysis: {
    bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    supportLevels: number[];
    resistanceLevels: number[];
    tradeSetup: {
      entryRange: string;
      stopLoss: string;
      tp1: string;
      tp2: string;
      riskReward: string;
    };
    institutionalPatterns?: {
      fairValueGaps: FairValueGap[];
      liquiditySweeps: LiquiditySweep[];
    };
  } | null;
}

export function PatternChart({ candles, analysis }: PatternChartProps) {
  const [showFVG, setShowFVG] = useState(true);
  const [showSweeps, setShowSweeps] = useState(true);
  const [showSetup, setShowSetup] = useState(true);
  const [hoveredElement, setHoveredElement] = useState<string | null>(null);

  if (!candles || candles.length === 0) {
    return (
      <div className="bg-[#0e121e] border border-blue-500/10 rounded-2xl p-8 text-center text-gray-400 text-xs">
        No candlestick feed loaded. Execute technical scan to generate institutional snapshot.
      </div>
    );
  }

  // Calculate local programmatically detected patterns as fallbacks or enhancements
  const programFVGs = detectFairValueGaps(candles);
  const programSweeps = detectLiquiditySweeps(candles);

  // Merge Gemini patterns with programmatic patterns for absolute richness
  const fvgs: FairValueGap[] = [];
  const sweeps: LiquiditySweep[] = [];

  // Add Gemini patterns if they exist and are valid
  if (analysis?.institutionalPatterns?.fairValueGaps) {
    analysis.institutionalPatterns.fairValueGaps.forEach(g => {
      // Basic bounds check
      if (g.barIndex >= 0 && g.barIndex < candles.length) {
        fvgs.push(g);
      }
    });
  }
  if (analysis?.institutionalPatterns?.liquiditySweeps) {
    analysis.institutionalPatterns.liquiditySweeps.forEach(s => {
      if (s.barIndex >= 0 && s.barIndex < candles.length) {
        sweeps.push(s);
      }
    });
  }

  // Fallback to programmatic patterns if none returned by Gemini
  if (fvgs.length === 0) {
    fvgs.push(...programFVGs);
  }
  if (sweeps.length === 0) {
    sweeps.push(...programSweeps);
  }

  // Extract numeric setup levels if possible
  const sl = analysis?.tradeSetup?.stopLoss ? parseFloat(analysis.tradeSetup.stopLoss.replace(/[^0-9.]/g, '')) : NaN;
  const tp1 = analysis?.tradeSetup?.tp1 ? parseFloat(analysis.tradeSetup.tp1.replace(/[^0-9.]/g, '')) : NaN;
  const tp2 = analysis?.tradeSetup?.tp2 ? parseFloat(analysis.tradeSetup.tp2.replace(/[^0-9.]/g, '')) : NaN;
  
  // Try to parse entry range (take first number as entry anchor)
  const entryMatches = analysis?.tradeSetup?.entryRange ? analysis.tradeSetup.entryRange.match(/[0-9.]+/g) : null;
  const entryAnchor = entryMatches && entryMatches.length > 0 ? parseFloat(entryMatches[0]) : NaN;

  // Compile all key price coordinates to calculate responsive chart Y-bounds
  const allPrices: number[] = candles.flatMap(c => [c.high, c.low, c.open, c.close]);
  if (!isNaN(sl)) allPrices.push(sl);
  if (!isNaN(tp1)) allPrices.push(tp1);
  if (!isNaN(tp2)) allPrices.push(tp2);
  if (!isNaN(entryAnchor)) allPrices.push(entryAnchor);
  if (analysis?.supportLevels) allPrices.push(...analysis.supportLevels);
  if (analysis?.resistanceLevels) allPrices.push(...analysis.resistanceLevels);

  const maxPrice = Math.max(...allPrices);
  const minPrice = Math.min(...allPrices);
  const priceRange = maxPrice - minPrice || 1;
  const pad = priceRange * 0.08; // 8% padding
  const yMax = maxPrice + pad;
  const yMin = minPrice - pad;

  // SVG dimensions
  const svgWidth = 800;
  const svgHeight = 350;
  const padLeft = 60;
  const padRight = 60;
  const padTop = 30;
  const padBottom = 30;

  const widthDraw = svgWidth - padLeft - padRight;
  const heightDraw = svgHeight - padTop - padBottom;

  // Coordinate conversion helpers
  const valToY = (price: number) => {
    return svgHeight - padBottom - ((price - yMin) / (yMax - yMin)) * heightDraw;
  };

  const idxToX = (index: number) => {
    const candleWidth = widthDraw / candles.length;
    return padLeft + index * candleWidth + candleWidth / 2;
  };

  const candleW = Math.max(2, (widthDraw / candles.length) * 0.65);

  return (
    <div className="bg-white dark:bg-[#0c0f19] border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-xs space-y-4">
      {/* Chart Headers & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-white/5 pb-4">
        <div>
          <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-blue-500 animate-pulse" />
            Institutional Price Snapshot & Pattern Overlay
          </h3>
          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
            Visual proof mapping fair value gaps (FVG), liquidity sweeps, and calculated brackets over candle data.
          </p>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setShowFVG(!showFVG)}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
              showFVG 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                : 'bg-transparent text-gray-400 border-gray-200 dark:border-white/5 hover:text-gray-600'
            }`}
          >
            <Layers className="w-3 h-3" />
            FVG ({fvgs.length})
          </button>

          <button
            onClick={() => setShowSweeps(!showSweeps)}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
              showSweeps 
                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' 
                : 'bg-transparent text-gray-400 border-gray-200 dark:border-white/5 hover:text-gray-600'
            }`}
          >
            <Eye className="w-3 h-3" />
            Sweeps ({sweeps.length})
          </button>

          <button
            onClick={() => setShowSetup(!showSetup)}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
              showSetup 
                ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20' 
                : 'bg-transparent text-gray-400 border-gray-200 dark:border-white/5 hover:text-gray-600'
            }`}
          >
            <Target className="w-3 h-3" />
            Bracket Area
          </button>
        </div>
      </div>

      {/* SVG Canvas Container */}
      <div className="relative overflow-x-auto select-none">
        <svg 
          viewBox={`0 0 ${svgWidth} ${svgHeight}`} 
          className="w-full h-auto min-w-[650px] font-mono text-[9px]"
        >
          {/* Background Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
            const priceVal = yMin + ratio * (yMax - yMin);
            const y = valToY(priceVal);
            return (
              <g key={i} className="opacity-40">
                <line 
                  x1={padLeft} 
                  y1={y} 
                  x2={svgWidth - padRight} 
                  y2={y} 
                  stroke="rgba(148, 163, 184, 0.15)" 
                  strokeDasharray="2,4" 
                />
                <text 
                  x={padLeft - 5} 
                  y={y + 3} 
                  textAnchor="end" 
                  className="fill-gray-400 dark:fill-gray-500 text-[8px] font-semibold"
                >
                  {priceVal.toFixed(5)}
                </text>
              </g>
            );
          })}

          {/* Render Trade Setup Brackets (TP / SL Areas) */}
          {showSetup && analysis?.tradeSetup && !isNaN(entryAnchor) && (
            <g className="transition-all duration-300">
              {/* Take Profit target overlay (Emerald) */}
              {!isNaN(tp1) && (
                <path
                  d={`M ${padLeft} ${valToY(Math.max(entryAnchor, tp1))} 
                     L ${svgWidth - padRight} ${valToY(Math.max(entryAnchor, tp1))} 
                     L ${svgWidth - padRight} ${valToY(Math.min(entryAnchor, tp1))} 
                     L ${padLeft} ${valToY(Math.min(entryAnchor, tp1))} Z`}
                  fill="rgba(16, 185, 129, 0.04)"
                  className="dark:fill-emerald-500/[0.04]"
                />
              )}
              {/* Take Profit Max level */}
              {!isNaN(tp2) && (
                <path
                  d={`M ${padLeft} ${valToY(Math.max(entryAnchor, tp2))} 
                     L ${svgWidth - padRight} ${valToY(Math.max(entryAnchor, tp2))} 
                     L ${svgWidth - padRight} ${valToY(Math.min(entryAnchor, tp2))} 
                     L ${padLeft} ${valToY(Math.min(entryAnchor, tp2))} Z`}
                  fill="rgba(16, 185, 129, 0.02)"
                  className="dark:fill-emerald-500/[0.02]"
                />
              )}
              {/* Stop Loss target overlay (Rose) */}
              {!isNaN(sl) && (
                <path
                  d={`M ${padLeft} ${valToY(Math.max(entryAnchor, sl))} 
                     L ${svgWidth - padRight} ${valToY(Math.max(entryAnchor, sl))} 
                     L ${svgWidth - padRight} ${valToY(Math.min(entryAnchor, sl))} 
                     L ${padLeft} ${valToY(Math.min(entryAnchor, sl))} Z`}
                  fill="rgba(244, 63, 94, 0.04)"
                  className="dark:fill-rose-500/[0.04]"
                />
              )}

              {/* Setup Line Boundaries */}
              {!isNaN(entryAnchor) && (
                <g>
                  <line 
                    x1={padLeft} 
                    y1={valToY(entryAnchor)} 
                    x2={svgWidth - padRight} 
                    y2={valToY(entryAnchor)} 
                    stroke="#6366f1" 
                    strokeWidth="1" 
                    strokeDasharray="4,2"
                  />
                  <text 
                    x={svgWidth - padRight + 5} 
                    y={valToY(entryAnchor) + 3} 
                    className="fill-indigo-500 dark:fill-indigo-400 font-extrabold text-[8px]"
                  >
                    ENTRY
                  </text>
                </g>
              )}

              {!isNaN(tp1) && (
                <g>
                  <line 
                    x1={padLeft} 
                    y1={valToY(tp1)} 
                    x2={svgWidth - padRight} 
                    y2={valToY(tp1)} 
                    stroke="#10b981" 
                    strokeWidth="1"
                  />
                  <text 
                    x={svgWidth - padRight + 5} 
                    y={valToY(tp1) + 3} 
                    className="fill-emerald-500 dark:fill-emerald-400 font-extrabold text-[8px]"
                  >
                    TP1
                  </text>
                </g>
              )}

              {!isNaN(tp2) && (
                <g>
                  <line 
                    x1={padLeft} 
                    y1={valToY(tp2)} 
                    x2={svgWidth - padRight} 
                    y2={valToY(tp2)} 
                    stroke="#059669" 
                    strokeWidth="1" 
                    strokeDasharray="2,2"
                  />
                  <text 
                    x={svgWidth - padRight + 5} 
                    y={valToY(tp2) + 3} 
                    className="fill-emerald-600 dark:fill-emerald-400 font-extrabold text-[8px]"
                  >
                    TP2 (MAX)
                  </text>
                </g>
              )}

              {!isNaN(sl) && (
                <g>
                  <line 
                    x1={padLeft} 
                    y1={valToY(sl)} 
                    x2={svgWidth - padRight} 
                    y2={valToY(sl)} 
                    stroke="#f43f5e" 
                    strokeWidth="1.2"
                  />
                  <text 
                    x={svgWidth - padRight + 5} 
                    y={valToY(sl) + 3} 
                    className="fill-rose-500 dark:fill-rose-400 font-extrabold text-[8px]"
                  >
                    SL STOP
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Render Fair Value Gaps (Translucent Shaded Boxes) */}
          {showFVG && fvgs.map((f, idx) => {
            const xLeft = idxToX(f.barIndex) - candleW / 2;
            // Extend the FVG block across the right side of the chart to represent unfilled liquidity
            const xRight = svgWidth - padRight;
            const yTop = valToY(f.topPrice);
            const yBottom = valToY(f.bottomPrice);
            const hVal = Math.abs(yBottom - yTop);

            const isBullish = f.type === 'BULLISH';
            const fvgFill = isBullish ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)';
            const fvgBorder = isBullish ? 'rgba(16, 185, 129, 0.4)' : 'rgba(244, 63, 94, 0.4)';
            const fvgId = `fvg-${idx}`;

            return (
              <g 
                key={fvgId}
                onMouseEnter={() => setHoveredElement(fvgId)}
                onMouseLeave={() => setHoveredElement(null)}
                className="cursor-help transition-all duration-200"
              >
                <rect 
                  x={xLeft} 
                  y={Math.min(yTop, yBottom)} 
                  width={xRight - xLeft} 
                  height={hVal} 
                  fill={fvgFill} 
                  stroke={fvgBorder}
                  strokeWidth="1"
                  strokeDasharray="2,2"
                />
                <text
                  x={xLeft + 5}
                  y={Math.min(yTop, yBottom) + 12}
                  className={`${isBullish ? 'fill-emerald-600 dark:fill-emerald-400' : 'fill-rose-600 dark:fill-rose-400'} font-black text-[7px] tracking-tight`}
                >
                  FVG [{f.type}]
                </text>
              </g>
            );
          })}

          {/* Render Support & Resistance lines from expert thesis */}
          {analysis?.supportLevels?.map((sLvl, idx) => (
            <g key={`sup-${idx}`} className="opacity-75">
              <line 
                x1={padLeft} 
                y1={valToY(sLvl)} 
                x2={svgWidth - padRight} 
                y2={valToY(sLvl)} 
                stroke="#10b981" 
                strokeWidth="0.8" 
                strokeDasharray="3,3"
              />
              <text 
                x={padLeft + 10} 
                y={valToY(sLvl) - 4} 
                className="fill-emerald-600 dark:fill-emerald-400 text-[7px] font-bold"
              >
                SUPPORT LEVEL
              </text>
            </g>
          ))}

          {analysis?.resistanceLevels?.map((rLvl, idx) => (
            <g key={`res-${idx}`} className="opacity-75">
              <line 
                x1={padLeft} 
                y1={valToY(rLvl)} 
                x2={svgWidth - padRight} 
                y2={valToY(rLvl)} 
                stroke="#f43f5e" 
                strokeWidth="0.8" 
                strokeDasharray="3,3"
              />
              <text 
                x={padLeft + 10} 
                y={valToY(rLvl) - 4} 
                className="fill-rose-600 dark:fill-rose-400 text-[7px] font-bold"
              >
                RESISTANCE LEVEL
              </text>
            </g>
          ))}

          {/* Render Candlesticks */}
          {candles.map((c, idx) => {
            const x = idxToX(idx);
            const yOpen = valToY(c.open);
            const yClose = valToY(c.close);
            const yHigh = valToY(c.high);
            const yLow = valToY(c.low);

            const isGreen = c.close >= c.open;
            const strokeColor = isGreen ? '#10b981' : '#f43f5e';
            const bodyColor = isGreen ? 'rgba(16, 185, 129, 0.85)' : 'rgba(244, 63, 94, 0.85)';

            return (
              <g key={idx} className="hover:opacity-80 transition-opacity">
                {/* Wick */}
                <line 
                  x1={x} 
                  y1={yHigh} 
                  x2={x} 
                  y2={yLow} 
                  stroke={strokeColor} 
                  strokeWidth="1.2" 
                />
                {/* Body */}
                <rect 
                  x={x - candleW / 2} 
                  y={Math.min(yOpen, yClose)} 
                  width={candleW} 
                  height={Math.max(1, Math.abs(yClose - yOpen))} 
                  fill={bodyColor} 
                  stroke={strokeColor} 
                  strokeWidth="1"
                  rx="1"
                />
                
                {/* Vertical helper grid line for index */}
                {idx % 4 === 0 && (
                  <text 
                    x={x} 
                    y={svgHeight - 15} 
                    textAnchor="middle" 
                    className="fill-gray-400 dark:fill-gray-500 text-[7px] font-semibold"
                  >
                    Bar {idx + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* Render Liquidity Sweeps overlay indicators */}
          {showSweeps && sweeps.map((s, idx) => {
            const x = idxToX(s.barIndex);
            const yLine = valToY(s.sweptPriceLevel);
            const isBullish = s.type === 'BULLISH';
            const markerY = isBullish ? valToY(candles[s.barIndex].low) : valToY(candles[s.barIndex].high);
            const sweepId = `sweep-${idx}`;

            return (
              <g 
                key={sweepId}
                onMouseEnter={() => setHoveredElement(sweepId)}
                onMouseLeave={() => setHoveredElement(null)}
                className="cursor-help transition-all duration-200"
              >
                {/* Dotted sweep baseline level line */}
                <line 
                  x1={x - 25} 
                  y1={yLine} 
                  x2={x + 25} 
                  y2={yLine} 
                  stroke={isBullish ? '#10b981' : '#f43f5e'} 
                  strokeWidth="1" 
                  strokeDasharray="1,2"
                />
                {/* Indicator Point */}
                <circle 
                  cx={x} 
                  cy={markerY} 
                  r="4" 
                  fill={isBullish ? '#10b981' : '#f43f5e'} 
                  className="animate-ping opacity-60"
                />
                <circle 
                  cx={x} 
                  cy={markerY} 
                  r="3.2" 
                  fill={isBullish ? '#10b981' : '#f43f5e'} 
                />

                {/* Arrow pointing in reversal direction */}
                {isBullish ? (
                  <g transform={`translate(${x - 4}, ${markerY - 20})`}>
                    <line x1="4" y1="12" x2="4" y2="2" stroke="#10b981" strokeWidth="1.5" />
                    <polyline points="1,5 4,2 7,5" fill="none" stroke="#10b981" strokeWidth="1.5" />
                  </g>
                ) : (
                  <g transform={`translate(${x - 4}, ${markerY + 6})`}>
                    <line x1="4" y1="2" x2="4" y2="12" stroke="#f43f5e" strokeWidth="1.5" />
                    <polyline points="1,9 4,12 7,9" fill="none" stroke="#f43f5e" strokeWidth="1.5" />
                  </g>
                )}

                {/* Sweep Label */}
                <text 
                  x={x} 
                  y={isBullish ? markerY - 24 : markerY + 22} 
                  textAnchor="middle" 
                  className={`font-black text-[7px] tracking-tight ${isBullish ? 'fill-emerald-500 dark:fill-emerald-400' : 'fill-rose-500 dark:fill-rose-400'}`}
                >
                  {isBullish ? 'LIQ SWEEP (BUY)' : 'LIQ SWEEP (SELL)'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Detail Explanation Overlay for hovered patterns */}
      <div className="bg-gray-50 dark:bg-[#080b13] border border-gray-150 dark:border-white/5 rounded-xl p-3 flex gap-2.5 items-start">
        <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-[10px] font-bold text-gray-900 dark:text-white">Active Pattern Commentary</p>
          <div className="text-[10px] text-gray-500 dark:text-gray-400 leading-relaxed">
            {hoveredElement ? (
              (() => {
                if (hoveredElement.startsWith('fvg-')) {
                  const idx = parseInt(hoveredElement.split('-')[1]);
                  return <span className="text-gray-700 dark:text-gray-300 font-medium">{fvgs[idx]?.commentary}</span>;
                } else if (hoveredElement.startsWith('sweep-')) {
                  const idx = parseInt(hoveredElement.split('-')[1]);
                  return <span className="text-gray-700 dark:text-gray-300 font-medium">{sweeps[idx]?.commentary}</span>;
                }
                return null;
              })()
            ) : (
              <span>
                Hover over highlighted rectangles <strong className="font-semibold text-emerald-500">FVG</strong> or sweep indicators <strong className="font-semibold text-rose-500">LIQ SWEEP</strong> to inspect smart money parameters.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
