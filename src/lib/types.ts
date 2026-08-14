export interface TradeInsight {
  successCorrelationScore: number;
  strengths: string[];
  weaknesses: string[];
  cognitiveBiases: string[];
  improvementSuggestions: string[];
}

export interface Trade {
  id: string;
  assetClass: 'Stocks' | 'Crypto' | 'Forex';
  symbol: string;
  direction: 'Long' | 'Short';
  entryDate: string; // ISO string
  exitDate: string; // ISO string
  entryTimestamp?: number;
  exitTimestamp?: number;
  entryPrice: number;
  exitPrice: number;
  stopLossPrice?: number;
  takeProfitPrice?: number;
  quantity: number;
  fees: number;
  rMultiple: number;
  setup: string;
  netPnL: number;
  executionErrors: string[];
  thesis?: string;
  screenshotUrl?: string;
  notes?: string;
  marketSession?: string;
  sentimentTags?: string[];
  analysis?: string;
  aiInsight?: TradeInsight;
}

export interface DailySentiment {
  date: string; // YYYY-MM-DD
  mood: 'Disciplined' | 'FOMO' | 'Tilted' | 'Confident' | 'Anxious';
  notes: string;
}

export interface Task {
  id: string;
  title: string;
  project: string; // can be used for colour coding or grouping
  priority: 'Low' | 'Medium' | 'High';
  dueDate: string; // ISO string
  createdAt: string; // ISO string
  repeat: 'None' | 'Daily' | 'Weekly' | 'Monthly';
  completed: boolean;
}

export interface AppState {
  trades: Trade[];
  sentiments: Record<string, DailySentiment>;
  tasks: Task[];
}

export interface StrategyProfile {
  id: string;
  userId: string;
  profileName: string;
  conceptType: string;
  entryConditions: string[];
  exitConditions: string[];
  riskRewardRatio: number;
  riskPerTradePercent: number;
  maxDailyDrawdown: number;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PriceAlert {
  id: string;
  userId: string;
  symbol: string;
  condition: 'above' | 'below';
  targetPrice: number;
  isTriggered: boolean;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
}

export interface UserGamification {
  id: string;
  userId: string;
  xp: number;
  level: number;
  whaleTokens: number;
  currentStreak: number;
  longestStreak: number;
  lastClaimedDate?: string; // YYYY-MM-DD
  unlockedAchievements: string[];
  createdAt?: string;
  updatedAt?: string;
}

