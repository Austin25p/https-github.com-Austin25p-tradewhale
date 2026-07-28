export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface FairValueGap {
  type: 'BULLISH' | 'BEARISH';
  barIndex: number;
  topPrice: number;
  bottomPrice: number;
  commentary: string;
}

export interface LiquiditySweep {
  type: 'BULLISH' | 'BEARISH';
  barIndex: number;
  sweptPriceLevel: number;
  reversalTarget: number;
  commentary: string;
}

export interface InstitutionalPatterns {
  fairValueGaps: FairValueGap[];
  liquiditySweeps: LiquiditySweep[];
}

/**
 * Programmatically detects Fair Value Gaps (FVG) in a 3-candle sequence.
 * Bullish FVG: Current bar's Low (Bar 3) > High of Bar 1 (2 bars ago)
 * Bearish FVG: Current bar's High (Bar 3) < Low of Bar 1 (2 bars ago)
 */
export function detectFairValueGaps(candles: Candle[]): FairValueGap[] {
  const fvgs: FairValueGap[] = [];
  if (candles.length < 3) return fvgs;

  // Calculate average candle body to identify significant moves
  let totalBody = 0;
  for (const c of candles) {
    totalBody += Math.abs(c.close - c.open);
  }
  const avgBody = totalBody / candles.length;

  for (let i = 2; i < candles.length; i++) {
    const prev2 = candles[i - 2];
    const prev1 = candles[i - 1];
    const curr = candles[i];

    const bodySize = Math.abs(prev1.close - prev1.open);
    
    // We want a significant body size to represent institutional movement
    if (bodySize < avgBody * 0.7) continue;

    // Bullish FVG (Gap created by rapid upward move)
    if (prev1.close > prev1.open && curr.low > prev2.high) {
      fvgs.push({
        type: 'BULLISH',
        barIndex: i - 1,
        topPrice: curr.low,
        bottomPrice: prev2.high,
        commentary: `Bullish FVG: Strong upward expansion on Bar ${i} left an unfilled liquidity inefficiency between ${prev2.high.toFixed(5)} and ${curr.low.toFixed(5)}.`
      });
    }
    // Bearish FVG (Gap created by rapid downward move)
    else if (prev1.close < prev1.open && curr.high < prev2.low) {
      fvgs.push({
        type: 'BEARISH',
        barIndex: i - 1,
        topPrice: prev2.low,
        bottomPrice: curr.high,
        commentary: `Bearish FVG: High volume selloff on Bar ${i} left a sell-side imbalance between ${prev2.low.toFixed(5)} and ${curr.high.toFixed(5)}.`
      });
    }
  }
  return fvgs;
}

/**
 * Programmatically detects Liquidity Sweeps.
 * Sweeps check if a candle pierces the high or low of the previous 5 bars,
 * but closes back within the body range, leaving a massive wick (representing stop-run absorption).
 */
export function detectLiquiditySweeps(candles: Candle[]): LiquiditySweep[] {
  const sweeps: LiquiditySweep[] = [];
  if (candles.length < 6) return sweeps;

  for (let i = 5; i < candles.length; i++) {
    const curr = candles[i];
    const range = curr.high - curr.low;
    if (range === 0) continue;

    const windowBars = candles.slice(i - 5, i);
    const windowMinLow = Math.min(...windowBars.map(b => b.low));
    const windowMaxHigh = Math.max(...windowBars.map(b => b.high));

    const bodyTop = Math.max(curr.open, curr.close);
    const bodyBottom = Math.min(curr.open, curr.close);
    const lowerWick = bodyBottom - curr.low;
    const upperWick = curr.high - bodyTop;

    // Bullish Sweep: Pierce support, reject, close in upper 50%
    if (curr.low < windowMinLow && lowerWick > range * 0.4 && curr.close > curr.low + range * 0.3) {
      sweeps.push({
        type: 'BULLISH',
        barIndex: i,
        sweptPriceLevel: windowMinLow,
        reversalTarget: curr.high + (curr.high - curr.low),
        commentary: `Sell-Side Sweep: Cleared stops under swing low ${windowMinLow.toFixed(5)} with deep wick rejection.`
      });
    }
    // Bearish Sweep: Pierce resistance, reject, close in lower 50%
    else if (curr.high > windowMaxHigh && upperWick > range * 0.4 && curr.close < curr.high - range * 0.3) {
      sweeps.push({
        type: 'BEARISH',
        barIndex: i,
        sweptPriceLevel: windowMaxHigh,
        reversalTarget: curr.low - (curr.high - curr.low),
        commentary: `Buy-Side Sweep: Hunted buy stops above swing high ${windowMaxHigh.toFixed(5)} before rapid selloff.`
      });
    }
  }
  return sweeps;
}
