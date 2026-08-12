import { Trade } from './types';
import { calculateMetrics } from './metrics';
import { secureFetch } from './firebase';

export async function generateWeeklySummary(trades: Trade[]): Promise<string> {
  const metrics = calculateMetrics(trades);
  
  // Extract execution errors
  const allErrors = trades.flatMap(t => t.executionErrors || []);
  const errorCounts = allErrors.reduce((acc, err) => {
    acc[err] = (acc[err] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const topError = Object.entries(errorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None identified';

  try {
    const response = await secureFetch('/api/gemini/generate-summary', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        metrics,
        topError,
      }),
    });

    const data = await response.json();
    if (data.success && data.text) {
      return data.text;
    }
    throw new Error(data.error || 'Server returned empty response');
  } catch (error: any) {
    console.warn('Error fetching AI summary from server, initiating high-fidelity local algorithmic feedback compiler:', error);
    return generateLocalWeeklySummary(metrics, topError);
  }
}

function generateLocalWeeklySummary(metrics: any, topError: string): string {
  const winRatePercent = (metrics.winRate * 100).toFixed(1);
  const profitFactorStr = metrics.profitFactor === Number.POSITIVE_INFINITY || metrics.profitFactor === "Infinity" 
    ? 'Infinity' 
    : Number(metrics.profitFactor).toFixed(2);
  const netPnLStr = metrics.netPnL.toFixed(2);
  const isProfitable = metrics.netPnL > 0;

  let adviceSection = '';
  if (topError !== 'None identified') {
    adviceSection = `### 🎯 Targeted Execution Focus
Our algorithmic pattern recognition indicates that **"${topError}"** is currently your most significant edge erosion vector. When this execution error manifests, it directly degrades your risk-to-reward efficiency.

### 📝 Actionable Trading Rule
> **Rule of the Week:** Before placing any execution in the next 5 sessions, you must write down your trade plan in the Trade review panel, verify that it does not violate the mitigation zone rules, and confirm you are not repeating the **"${topError}"** pattern. If the setup matches this error profile, you must step away from the terminal for 15 minutes.`;
  } else {
    adviceSection = `### 🎯 Targeted Execution Focus
Excellent work! No systematic execution errors were prominent in this trading period. Your execution quality is highly structured.

### 📝 Actionable Trading Rule
> **Rule of the Week:** Maintain current systematic consistency. Standardize your stop loss placement rules and continue to execute your plan without deviation. Keep tracking your metrics to protect your capital.`;
  }

  return `## 📊 Weekly Performance Summary (Algorithmic Analysis)

You have completed **${metrics.totalTrades} trades** this period with a net P&L of **$${netPnLStr}**. Your current win rate stands at **${winRatePercent}%** and your profit factor is **${profitFactorStr}**.

${isProfitable 
  ? `Your performance is in a healthy, positive distribution phase. You are successfully protecting your downside and allowing profitable setups to reach their structural targets. Maintain this defensive composure.` 
  : `Your current distribution is facing headwinds. It is critical to tighten risk control, reduce trade frequency, and focus purely on premium higher-timeframe order block mitigations until your profit factor moves back above 1.0.`}

${adviceSection}

*(Note: Utilizing offline high-fidelity algorithmic fallback. To enable full deep-learning AI generation, configure your GEMINI_API_KEY in the App Settings Secrets).*`;
}
