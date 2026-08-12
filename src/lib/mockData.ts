import { Trade, DailySentiment, Task, StrategyProfile } from './types';

export const INITIAL_MOCK_TRADES: Trade[] = [
  {
    id: 't1',
    assetClass: 'Crypto',
    symbol: 'BTC/USDT',
    direction: 'Long',
    entryDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    exitDate: new Date(Date.now() - 2.9 * 24 * 60 * 60 * 1000).toISOString(),
    entryPrice: 65200,
    exitPrice: 67150,
    stopLossPrice: 64500,
    takeProfitPrice: 68000,
    quantity: 0.5,
    fees: 15.5,
    rMultiple: 2.7,
    setup: 'SMC Order Block Bounce',
    netPnL: 959.5,
    executionErrors: [],
    thesis: 'Price swept the previous day low and tapped into a 4H bullish order block with strong displacement.',
    notes: 'Perfect execution. Waited for the 15m change of character before entering.',
    marketSession: 'New York'
  },
  {
    id: 't2',
    assetClass: 'Stocks',
    symbol: 'AAPL',
    direction: 'Short',
    entryDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
    exitDate: new Date(Date.now() - 4.8 * 24 * 60 * 60 * 1000).toISOString(),
    entryPrice: 182.5,
    exitPrice: 178.2,
    stopLossPrice: 184.0,
    takeProfitPrice: 176.0,
    quantity: 100,
    fees: 4.99,
    rMultiple: 2.8,
    setup: 'Liquidity Grab',
    netPnL: 425.01,
    executionErrors: [],
    thesis: 'Swept local highs pre-market. Shorted on the open with stop above pre-market high.',
    notes: 'Took partials at 179.5. Trend remained weak all day.',
    marketSession: 'New York'
  },
  {
    id: 't3',
    assetClass: 'Forex',
    symbol: 'EUR/USD',
    direction: 'Long',
    entryDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
    exitDate: new Date(Date.now() - 0.95 * 24 * 60 * 60 * 1000).toISOString(),
    entryPrice: 1.08520,
    exitPrice: 1.08110,
    stopLossPrice: 1.08350,
    takeProfitPrice: 1.09100,
    quantity: 100000,
    fees: 7.0,
    rMultiple: -1.0,
    setup: 'SMC Breaker Block',
    netPnL: -410.0,
    executionErrors: ['Felt FOMO / Overtraded'],
    thesis: 'Retest of breaker block on 1H chart. Entered early before clear market structure shift.',
    notes: 'Mistake was entering too early. Stopped out. I should have waited for the London close or actual confirmation.',
    marketSession: 'London'
  },
  {
    id: 't4',
    assetClass: 'Crypto',
    symbol: 'ETH/USDT',
    direction: 'Long',
    entryDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    exitDate: new Date(Date.now() - 9.9 * 24 * 60 * 60 * 1000).toISOString(),
    entryPrice: 3450,
    exitPrice: 3580,
    stopLossPrice: 3400,
    takeProfitPrice: 3650,
    quantity: 3,
    fees: 12.0,
    rMultiple: 2.6,
    setup: 'Bull Flag Breakout',
    netPnL: 378.0,
    executionErrors: [],
    thesis: 'Consolidation near previous resistance breakout. Entered on clean pull-back.',
    notes: 'Smooth trade, trailed stop to break-even once first target was reached.',
    marketSession: 'London'
  },
  {
    id: 't5',
    assetClass: 'Forex',
    symbol: 'GBP/USD',
    direction: 'Short',
    entryDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    exitDate: new Date(Date.now() - 6.9 * 24 * 60 * 60 * 1000).toISOString(),
    entryPrice: 1.26800,
    exitPrice: 1.26150,
    stopLossPrice: 1.27100,
    takeProfitPrice: 1.25800,
    quantity: 150000,
    fees: 9.5,
    rMultiple: 2.1,
    setup: 'Fair Value Gap Fill',
    netPnL: 965.5,
    executionErrors: [],
    thesis: 'Price rebalanced a large 4H Fair Value Gap on a news event, followed by a bearish engulfing candle on 15m.',
    notes: 'Kept risk managed perfectly. Targeted London session lows.',
    marketSession: 'London'
  }
];

export const INITIAL_MOCK_SENTIMENTS: Record<string, DailySentiment> = {
  [new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]]: {
    date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    mood: 'Disciplined',
    notes: 'Waited for setups, executed seamlessly. High discipline day!'
  },
  [new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]]: {
    date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    mood: 'Confident',
    notes: 'Apple short played out perfectly according to plan.'
  },
  [new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]]: {
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    mood: 'FOMO',
    notes: 'Entered EUR/USD early due to fear of missing out. Need to stick to rules.'
  }
};

export const INITIAL_MOCK_TASKS: Task[] = [
  {
    id: 'tsk1',
    title: 'Perform weekend market review',
    project: 'SMC Strategy',
    priority: 'High',
    dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    repeat: 'Weekly',
    completed: false
  },
  {
    id: 'tsk2',
    title: 'Journal and screenshot today\'s trades',
    project: 'Discipline',
    priority: 'Medium',
    dueDate: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    repeat: 'Daily',
    completed: true
  },
  {
    id: 'tsk3',
    title: 'Read 3 chapters of Trading in the Zone',
    project: 'Psychology',
    priority: 'Low',
    dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    repeat: 'None',
    completed: false
  }
];

export const INITIAL_MOCK_STRATEGY_PROFILES: StrategyProfile[] = [
  {
    id: 'sp1',
    userId: 'guest_user_id',
    profileName: 'EMA Trend Rider',
    conceptType: 'indicators',
    entryConditions: ['Price is above 200 EMA', '9 EMA crosses above 21 EMA', 'MACD Histogram turns positive'],
    exitConditions: ['Price closes below 21 EMA', 'Trailing Stop Loss hit'],
    riskRewardRatio: 2.5,
    riskPerTradePercent: 1.5,
    maxDailyDrawdown: 4,
    isActive: true,
    notes: 'Classic momentum strategy built on moving average crossovers. Best used in trending markets.',
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'sp2',
    userId: 'guest_user_id',
    profileName: 'SMC Fair Value Gap Reversal',
    conceptType: 'smc',
    entryConditions: ['Market Structure Shift (MSS)', 'Price taps into premium/discount FVG', 'Liquidity sweep of session high/low'],
    exitConditions: ['Opposing Order Block reached', 'Stop Loss below swing high/low'],
    riskRewardRatio: 3.5,
    riskPerTradePercent: 1.0,
    maxDailyDrawdown: 5,
    isActive: false,
    notes: 'Institutional orderflow strategy utilizing Fair Value Gaps and Market Structure Shifts.',
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'sp3',
    userId: 'guest_user_id',
    profileName: 'Volume Breakout Trader',
    conceptType: 'volume',
    entryConditions: ['Consolidation range boundary break', 'Volume is > 1.5x average volume', 'RSI is between 50 and 65'],
    exitConditions: ['Volume dries up', 'Fixed Take Profit target hit'],
    riskRewardRatio: 2.0,
    riskPerTradePercent: 2.0,
    maxDailyDrawdown: 5,
    isActive: false,
    notes: 'Designed for high-volatility breakouts from consolidated zones.',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  }
];

