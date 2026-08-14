import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import yahooFinanceLib from 'yahoo-finance2';
import NodeCache from "node-cache";
import dotenv from "dotenv";
import { WebSocketServer } from "ws";
import { createServer } from "http";
import * as admin from "firebase-admin";
import fs from "fs";
import Stripe from "stripe";

import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

// Load dynamic project configuration
let projectId = "ai-studio-74f5b64e-bb2f-40df-9e6e-426075c20170"; // Default workspace ID
try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    if (config.projectId) {
      projectId = config.projectId;
    }
  }
} catch (e) {
  console.warn("Failed to dynamically load firebase-applet-config.json:", e);
}

// Initialize Firebase Admin SDK safely
try {
  if (admin.apps.length === 0) {
    admin.initializeApp({
      projectId: projectId
    });
    console.log(`Firebase Admin initialized successfully with Project ID: ${projectId}`);
  } else {
    console.log("Firebase Admin already initialized.");
  }
} catch (e) {
  console.warn("Firebase Admin SDK initialization warning/fallback:", e);
}

// Authentication/Verification Middleware for secure backend endpoints
const authenticateRequest = async (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  const isGuest = req.headers['x-guest-user'] === 'true';

  if (isGuest) {
    req.user = { uid: "guest_user_id", isGuest: true };
    return next();
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized access: Bearer token is missing" });
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = { uid: decodedToken.uid, email: decodedToken.email, isGuest: false };
    next();
  } catch (error: any) {
    console.error("Firebase ID Token verification failed:", error);
    return res.status(403).json({ error: "Forbidden access: Invalid or expired auth token" });
  }
};

let aiClient: GoogleGenAI | null = null;
function getGenAI() {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is missing. Please add it via Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const YFClass = (yahooFinanceLib as any).default || yahooFinanceLib;
const yahooFinance = new YFClass({
  validation: {
    logErrors: false,
    logOptionsErrors: false,
    allowAdditionalProps: true
  }
});

// Set up a cache with a default TTL of 60 seconds and check period of 120 seconds
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

async function startServer() {
  const app = express();
  const PORT = 3000;
  app.use(express.json());

  // Create HTTP server
  const server = createServer(app);

  // Setup WebSocket Server
  const wss = new WebSocketServer({ server });
  
  let connectedClients = 0;
  wss.on("connection", (ws) => {
    connectedClients++;
    console.log(`WebSocket client connected. Total: ${connectedClients}`);
    
    // Simulate live data updates
    const interval = setInterval(() => {
      ws.send(JSON.stringify({ 
        type: 'live_update',
        data: {
          balance: 10000 + (Math.random() * 50 - 25),
          margin: Math.random() * 5,
          equity: 10050 + (Math.random() * 60 - 30),
          timestamp: Date.now()
        }
      }));

      // Simulate Whale Algo Live Events
      if (Math.random() > 0.7) {
        const type = Math.random() > 0.5 ? 'iFVG' : 'Liquidity Grab';
        const direction = Math.random() > 0.5 ? 'Bullish' : 'Bearish';
        const asset = ['EUR/USD', 'GBP/USD', 'BTC/USD', 'XAU/USD', 'USD/JPY'][Math.floor(Math.random()*5)];
        ws.send(JSON.stringify({
          type: 'smc_event',
          data: {
            asset,
            type,
            direction,
            timestamp: Date.now(),
          }
        }));
      }
    }, 2000);

    ws.on("close", () => {
      connectedClients--;
      clearInterval(interval);
      console.log(`WebSocket client disconnected. Total: ${connectedClients}`);
    });
  });

  // Trust proxy is required when running behind a reverse proxy (like in cloud environments)
  app.set("trust proxy", 1);

  // Apply basic security headers but allow Vite dev assets
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));

  // Rate limiting to prevent abuse
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    validate: { trustProxy: false, xForwardedForHeader: false } // Disable validation warnings
  });

  app.use(cors());
  app.use('/api/', apiLimiter);

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Secure all subsequent /api/ routes
  app.use('/api/', authenticateRequest);

  app.post("/api/gemini/generate-pinescript", async (req, res) => {
    try {
      const { indicatorType, timeframe, customRules } = req.body;
      const ai = getGenAI();
      const prompt = `Generate a fully functional, highly optimized PineScript v5 indicator or strategy for TradingView based on the following specifications:
- Indicator Type: ${indicatorType}
- Timeframe Alignment: ${timeframe || 'Any'}
- Custom Rules / Conditions: ${customRules || 'None'}

Please ensure the generated PineScript:
1. Uses Pine Script v5 (starts with "//@version=5").
2. Is syntactically perfect, without compile errors or undeclared variables.
3. Includes helpful comments explaining the logic (like Order Blocks, FVG, swing high/low).
4. Plots relevant signals on the chart, including buy/sell shapes or labels.
5. Is complete, well-structured, and ready to paste directly into TradingView.

Return only the PineScript code block enclosed in \`\`\`pinescript ... \`\`\` tags, along with a brief explanation of how to add it in TradingView and a summary of how the indicator works.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({
        success: true,
        text: response.text
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to generate PineScript"
      });
    }
  });

  app.post("/api/gemini/generate-bot", async (req, res) => {
    try {
      const { platform, description, settings } = req.body;
      if (!platform || !description) {
        return res.status(400).json({ success: false, error: "Missing platform or description" });
      }

      const ai = getGenAI();
      const prompt = `
You are the absolute master of trading bot systems. You write production-grade, syntactically perfect automated trading robot scripts for various terminals.
The user wants to build the following bot:
Platform / Language: ${platform}
Human Strategy Description: "${description}"
Advanced Parameters:
- Stop Loss Pips: ${settings?.stopLossPips || "Auto / dynamic"}
- Take Profit Pips: ${settings?.takeProfitPips || "Auto / dynamic"}
- Trailing Stop: ${settings?.trailingStopEnabled ? `Active trailing of ${settings?.trailingStopPips} pips` : 'Disabled'}
- Break-Even SL Locking: ${settings?.breakEvenEnabled ? 'Enabled (lock entry at 1:1 risk-to-reward)' : 'Disabled'}
- Sizing Mode: ${settings?.riskMode === 'pct' ? `${settings?.riskPct}% dynamic balance risk` : `Fixed ${settings?.fixedLots || 0.1} Lots`}
- Trading Session hours: ${settings?.sessionFilter || 'All sessions / 24h'}

Ensure that your compiled script:
1. Is completely written out (NO placeholders, NO "write your code here" notes, NO partial scripts). It must build immediately upon pasting!
2. Contains rigorous risk calculations, pip-to-point translations (handles 3 & 5 decimal brokers), order counting, and magic number separation to prevent messing with other strategies.
3. Uses modern, fully standard APIs:
   - If 'mql4': Use standard MQL4 MT4 EA format with OnTick, OnInit, OnDeinit, OrderSend, OrderModify, etc.
   - If 'mql5': Use modern MQL5 MT5 EA format utilizing #include <Trade\\Trade.mqh> and the CTrade class, position modification, etc.
   - If 'ctrader': Use cTrader cBot API in C# (namespace cAlgo.Robots, override OnStart, OnTick, etc.)
   - If 'pinescript': Use TradingView PineScript v5 (using strategy() function, strategy.entry, strategy.exit, strategy.close, etc.)
   - If 'python': Use Python 3.x with pandas, numpy, and a backtesting-ready framework like backtesting.py or ccxt/vectorbt, complete with standard websocket or polling execution structures.
4. Explains clearly how to load and launch the script.

Return a JSON object containing:
- "code": The full, complete source code.
- "explanation": Step-by-step documentation on how to deploy this exact code and how it implements the strategy description.
- "compilationStatus": "SUCCESS" (since you are compiling it perfectly).
- "warnings": Any technical risks with the strategy description (e.g. "high volatility during news, suggest disabling martingale").
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              code: { type: Type.STRING, description: "The complete, ready-to-run source code" },
              explanation: { type: Type.STRING, description: "Detailed guide on compiling and deploying this bot" },
              compilationStatus: { type: Type.STRING, description: "SUCCESS or WARNING" },
              warnings: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of technical alerts/warnings" }
            },
            required: ["code", "explanation", "compilationStatus", "warnings"]
          }
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      res.json({
        success: true,
        data: parsed
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to compile AI trading bot"
      });
    }
  });

  app.post("/api/gemini/analyze-chart", async (req, res) => {
    try {
      const { symbol, timeframe, recentData } = req.body;
      if (!symbol || !recentData || !Array.isArray(recentData)) {
        return res.status(400).json({ success: false, error: "Missing required fields symbol or recentData" });
      }

      const ai = getGenAI();

      // Format recent candles to a readable table
      const formattedCandles = recentData.map((c, idx) => 
        `Bar ${idx + 1} (Time: ${c.time}): Open: ${c.open}, High: ${c.high}, Low: ${c.low}, Close: ${c.close}`
      ).join("\n");

      const prompt = `
You are an expert financial market analyst with 20+ years of institutional trading experience.
Analyze the following asset market data:
Asset Symbol: ${symbol}
Timeframe: ${timeframe || 'Daily'}

Recent Candlestick Data (past several periods, oldest to newest):
${formattedCandles}

Perform a rigorous technical analysis of the trend, price action patterns, support/resistance zones, and overall market structure.
Specifically, scan the daily/recent price action to identify:
1. "Fair Value Gaps" (FVG): Occurs in 3-bar sequences where the first bar's wick does not overlap the third bar's wick.
2. "Liquidity Sweeps": Spikes above previous highs or below previous lows that reverse sharply to close back in the range (sweeping buy-side or sell-side liquidity pools).

Provide:
1. Overall bias: BULLISH, BEARISH, or NEUTRAL.
2. Bias strength (confidence value as integer from 0 to 100).
3. Market structure style (e.g., "Bullish Breakout", "Double Bottom Reversal", "Range Consolidation", "Bearish Trend continuation").
4. Identify 2-3 precise key support levels and resistance levels based on high/low pivot prices.
5. Provide a calculated trade setup: Entry price range, Stop Loss, Target Profit 1, Target Profit 2, Risk-to-Reward ratio.
6. A detailed professional explanation/commentary (2-3 paragraphs) analyzing the price action, potential volume expansion, and market context.
7. Institutional patterns list of any detected Fair Value Gaps or Liquidity Sweeps in the 1-indexed bar sequence.

Ensure all outputs are mathematically sound and align with typical trading confluences. Stop Loss and Take Profit levels must match your bias.
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bias: { type: Type.STRING, description: "BULLISH or BEARISH or NEUTRAL" },
              biasStrength: { type: Type.INTEGER, description: "Strength from 0 to 100" },
              marketStructure: { type: Type.STRING, description: "e.g., Bullish Breakout, Bearish Distribution, Consolidation Range" },
              supportLevels: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Array of 2-3 key support price levels" },
              resistanceLevels: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Array of 2-3 key resistance price levels" },
              tradeSetup: {
                type: Type.OBJECT,
                properties: {
                  entryRange: { type: Type.STRING, description: "Recommended entry price range" },
                  stopLoss: { type: Type.STRING, description: "Recommended stop loss price level" },
                  tp1: { type: Type.STRING, description: "Recommended Take Profit 1 price level" },
                  tp2: { type: Type.STRING, description: "Recommended Take Profit 2 price level" },
                  riskReward: { type: Type.STRING, description: "Calculated risk-to-reward ratio e.g. 1:2.5" },
                  confluences: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of 3 technical reasons or confluences for this setup" }
                },
                required: ["entryRange", "stopLoss", "tp1", "tp2", "riskReward", "confluences"]
              },
              institutionalPatterns: {
                type: Type.OBJECT,
                properties: {
                  fairValueGaps: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: { type: Type.STRING, description: "BULLISH or BEARISH" },
                        barIndex: { type: Type.INTEGER, description: "0-indexed bar number of the main FVG bar in the sequence" },
                        topPrice: { type: Type.NUMBER, description: "Top boundary price of the gap" },
                        bottomPrice: { type: Type.NUMBER, description: "Bottom boundary price of the gap" },
                        commentary: { type: Type.STRING, description: "Short description of the FVG significance" }
                      },
                      required: ["type", "barIndex", "topPrice", "bottomPrice", "commentary"]
                    }
                  },
                  liquiditySweeps: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: { type: Type.STRING, description: "BULLISH or BEARISH" },
                        barIndex: { type: Type.INTEGER, description: "0-indexed bar number where sweep occurred" },
                        sweptPriceLevel: { type: Type.NUMBER, description: "Key price level that was swept" },
                        reversalTarget: { type: Type.NUMBER, description: "Estimated target price of reversal" },
                        commentary: { type: Type.STRING, description: "Short description of liquidity swept" }
                      },
                      required: ["type", "barIndex", "sweptPriceLevel", "reversalTarget", "commentary"]
                    }
                  }
                },
                required: ["fairValueGaps", "liquiditySweeps"]
              },
              detailedExplanation: { type: Type.STRING, description: "A detailed professional analyst commentary about the trend, candlestick patterns, and market sentiment" }
            },
            required: ["bias", "biasStrength", "marketStructure", "supportLevels", "resistanceLevels", "tradeSetup", "institutionalPatterns", "detailedExplanation"]
          }
        }
      });

      const parsedResult = JSON.parse(response.text || "{}");
      res.json({
        success: true,
        data: parsedResult
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to analyze chart"
      });
    }
  });

  app.post("/api/gemini/enhance-prompt", async (req, res) => {
    try {
      const { description } = req.body;
      if (!description) {
        return res.status(400).json({ success: false, error: "Missing description" });
      }

      const ai = getGenAI();
      const prompt = `
You are an institutional trading systems architect. Your job is to take a raw, simple, or basic trading bot description from a human trader, and transform it into a hyper-detailed, highly professional algorithmic specification prompt.
The output prompt should contain precise entry/exit conditions, indicators, risk management safeguards (trailing stops, broker spread limits, margin guards), and modular structure.

Raw user description: "${description}"

Return ONLY the enhanced, highly technical algorithmic specification prompt (2-3 paragraphs max) in plain text. Do not include any preambles, introductory comments, or markdown code blocks. Start directly with the enhanced description.
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({
        success: true,
        enhancedText: response.text?.trim()
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to enhance prompt"
      });
    }
  });

  app.post("/api/gemini/generate-summary", async (req, res) => {
    try {
      const { metrics, topError } = req.body;
      const ai = getGenAI();

      const prompt = `
You are an expert, no-nonsense trading coach analyzing a trader's recent performance.

Here are the stats for their recent trades:
- Total Trades: ${metrics?.totalTrades ?? 0}
- Win Rate: ${((metrics?.winRate ?? 0) * 100).toFixed(1)}%
- Profit Factor: ${metrics?.profitFactor === "Infinity" || metrics?.profitFactor === null || typeof metrics?.profitFactor === "undefined" ? "Infinity" : Number(metrics.profitFactor).toFixed(2)}
- Net PnL: $${(metrics?.netPnL ?? 0).toFixed(2)}
- Top Execution Error this period: "${topError || 'None identified'}"

Generate a short "Weekly Performance Summary" (max 3 concise paragraphs).
It must specifically highlight the "Top Execution Error" and provide exactly ONE actionable trading rule they should change or focus on to fix this for the following week.
Use a professional, encouraging but direct tone.
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({
        success: true,
        text: response.text
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to generate weekly summary"
      });
    }
  });

  app.post("/api/gemini/journal-screenshot", async (req, res) => {
    try {
      const { image, notes } = req.body;
      if (!image) {
        return res.status(400).json({ success: false, error: "Missing required parameter 'image' (base64 string)" });
      }

      const ai = getGenAI();

      let base64Data = image;
      let mimeType = "image/png";

      if (base64Data.includes(";base64,")) {
        const parts = base64Data.split(";base64,");
        const match = parts[0].match(/data:(image\/[a-zA-Z+]+)/);
        if (match) {
          mimeType = match[1];
        }
        base64Data = parts[1];
      }

      const imagePart = {
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      };

      const textPart = {
        text: `You are an advanced AI trade journaling assistant. Your job is to:
1. Examine the provided chart screenshot of a trade. OCR or identify the asset symbol, the direction of the trade (Long or Short), the entry price, and the exit price if visible.
2. Carefully read the trader's notes: "${notes || ""}".
3. Formulate psychological sentiment tags based on the trader's notes and the trade outcome. Examples of valid tags: 'Disciplined', 'FOMO', 'Tilted', 'Confident', 'Anxious', 'Patience', 'Greed', 'Fear of Loss', 'Revenge Trading', 'Over-leveraging'.
4. Write a concise 1-2 sentence technical analysis and psychological summary of the trade based on the screenshot and trader notes.

Return the result as JSON matching the exact schema provided.`
      };

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: { parts: [imagePart, textPart] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              entryPrice: { type: Type.NUMBER, description: "The entry price identified in the chart screenshot, if visible. Otherwise null." },
              exitPrice: { type: Type.NUMBER, description: "The exit price identified in the chart screenshot, if visible. Otherwise null." },
              direction: { type: Type.STRING, description: "The trade direction: 'Long' or 'Short' if identified on the chart or notes. Otherwise null." },
              symbol: { type: Type.STRING, description: "The asset symbol identified on the chart (e.g., EURUSD, BTCUSD, AAPL, etc.). Otherwise null." },
              sentimentTags: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "Psychological sentiment tags representing the trader's mindset, like 'Disciplined', 'FOMO', 'Tilted', 'Confident', 'Anxious', 'Patience', 'Greed', 'Fear of Loss', etc. derived from the notes and trade execution patterns." 
              },
              analysis: { type: Type.STRING, description: "A concise 1-2 sentence technical analysis and psychological summary of the trade based on the screenshot and trader notes." }
            },
            required: ["entryPrice", "exitPrice", "direction", "symbol", "sentimentTags", "analysis"]
          }
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      res.json({
        success: true,
        data: parsed
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to analyze trade journal screenshot"
      });
    }
  });

  app.post("/api/gemini/predict-outcome", async (req, res) => {
    try {
      const { newSetup, historicalTrades } = req.body;
      if (!newSetup) {
        return res.status(400).json({ success: false, error: "Missing required parameter 'newSetup'." });
      }

      const ai = getGenAI();

      const tradesContext = (historicalTrades || []).map((t: any) => ({
        symbol: t.symbol,
        assetClass: t.assetClass,
        direction: t.direction,
        setup: t.setup,
        marketSession: t.marketSession,
        netPnL: t.netPnL,
        sentimentTags: t.sentimentTags || [],
        notes: t.notes || "",
        entryPrice: t.entryPrice,
        exitPrice: t.exitPrice,
        outcome: t.netPnL > 0 ? "WIN" : t.netPnL < 0 ? "LOSS" : "BREAKEVEN"
      }));

      const prompt = `You are an elite quantitative trading bot and machine learning model specializing in Smarter Money Concepts (SMC) and behavioral trading analysis.
Your task is to predict the win/loss probability and expected value of a NEW trade setup, by analyzing the user's historical performance patterns logged in Firestore.

NEW SETUP TO PREDICT:
- Asset Class: ${newSetup.assetClass || "N/A"}
- Symbol: ${newSetup.symbol || "N/A"}
- Direction: ${newSetup.direction || "N/A"}
- Target Entry Price: ${newSetup.entryPrice || "N/A"}
- Setup Strategy: ${newSetup.setup || "N/A"}
- Market Session: ${newSetup.marketSession || "N/A"}
- Expected Risk-to-Reward (R-Multiple): ${newSetup.rMultiple || "N/A"}
- Current Mood/Sentiment: ${newSetup.mood || "N/A"}
- Mental Notes: "${newSetup.notes || ""}"

HISTORICAL TRADE RECORDS FROM FIRESTORE:
${JSON.stringify(tradesContext, null, 2)}

Instructions:
1. Carefully analyze historical win/loss patterns for similar assets, setups, and sessions.
2. Examine psychological correlation: did the user historically lose when trading under negative emotional states (like "FOMO", "Anxious", or "Tilted")? Does their current mental note suggest disciplined execution or emotional rushing?
3. Calculate the Win/Loss probability (should sum to 100%). If history is empty, utilize baseline standard probabilities for the strategy/market session, while making sure to mention that you are supplementing with general quantitative baselines.
4. Formulate the Expected Value (EV) in R-multiple or percentage based on their history (e.g. "+1.2R Expected Value" or "Negative expectancy due to historical FOMO bias").
5. Return a rating badge (e.g. "HIGH PROBABILITY WIN", "A-GRADE SETUP", "MODERATE / VOLATILE", "HIGH PSYCHOLOGICAL RISK", "FOMO WARNING").
6. Provide a targeted 3-dimensional analysis (setupMatching, sessionAssetFactor, psychologicalFactor) and 2-3 specific recommendations.

Return the result as JSON matching the exact schema provided.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              winProbability: { type: Type.INTEGER, description: "Calculated probability of the trade winning (0-100) based on historical setup patterns." },
              lossProbability: { type: Type.INTEGER, description: "Calculated probability of the trade losing (0-100)." },
              expectedValue: { type: Type.STRING, description: "Estimated financial/R expectancy (e.g., '+1.5R Expected Value' or 'Negative Expectancy (-0.4R)')." },
              predictionRating: { type: Type.STRING, description: "Setup rating badge, e.g. 'HIGH PROBABILITY WIN', 'A-GRADE SETUP', 'MODERATE / VOLATILE', 'HIGH PSYCHOLOGICAL RISK', 'FOMO WARNING'." },
              dimensionAnalysis: {
                type: Type.OBJECT,
                properties: {
                  setupMatching: { type: Type.STRING, description: "A detailed 1-2 sentence breakdown of how this specific setup has performed historically in your journal." },
                  sessionAssetFactor: { type: Type.STRING, description: "A detailed 1-2 sentence analysis of this symbol's performance during this specific session." },
                  psychologicalFactor: { type: Type.STRING, description: "Analysis of the trader's current emotional state vs past trades with similar emotions." }
                },
                required: ["setupMatching", "sessionAssetFactor", "psychologicalFactor"]
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-3 highly specific, actionable recommendations for this trade setup (e.g., 'Reduce position size by 50% due to FOMO signs', 'Wait for NY open liquidity sweep before entering')."
              }
            },
            required: ["winProbability", "lossProbability", "expectedValue", "predictionRating", "dimensionAnalysis", "recommendations"]
          }
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      res.json({
        success: true,
        data: parsed
      });
    } catch (error: any) {
      console.error("Predict outcome error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to predict trade setup outcome."
      });
    }
  });

  app.post("/api/gemini/analyze-trade-insight", async (req, res) => {
    try {
      const { targetTrade, successfulTrades } = req.body;
      if (!targetTrade) {
        return res.status(400).json({ success: false, error: "Missing targetTrade parameters." });
      }

      const ai = getGenAI();

      const successTradesContext = (successfulTrades || []).map((t: any) => ({
        symbol: t.symbol,
        assetClass: t.assetClass,
        direction: t.direction,
        setup: t.setup,
        marketSession: t.marketSession,
        netPnL: t.netPnL,
        sentimentTags: t.sentimentTags || [],
        notes: t.notes || "",
        entryPrice: t.entryPrice,
        exitPrice: t.exitPrice,
        rMultiple: t.rMultiple
      }));

      const targetTradeContext = {
        symbol: targetTrade.symbol,
        assetClass: targetTrade.assetClass,
        direction: targetTrade.direction,
        setup: targetTrade.setup,
        marketSession: targetTrade.marketSession,
        netPnL: targetTrade.netPnL,
        sentimentTags: targetTrade.sentimentTags || [],
        notes: targetTrade.notes || "",
        entryPrice: targetTrade.entryPrice,
        exitPrice: targetTrade.exitPrice,
        rMultiple: targetTrade.rMultiple
      };

      const prompt = `You are a world-class behavioral trading psychologist and quantitative performance analyst.
Your task is to analyze a selected trade and suggest potential improvements based on common patterns found in the user's successful trades (wins).

SELECTED TRADE TO ANALYZE:
${JSON.stringify(targetTradeContext, null, 2)}

USER'S HISTORICAL SUCCESSFUL TRADES (WINS):
${JSON.stringify(successTradesContext, null, 2)}

Instructions:
1. Compare this selected trade with the patterns found in the user's successful trades. Consider features like market session, setups, risk-reward ratios, sentiment tags, and emotional control.
2. Identify strengths: What did they do right in this trade? (e.g. alignment with session, solid execution).
3. Identify weaknesses: What fell short? (e.g. took a trade in an inactive session, negative emotions like FOMO, closed too early, poor risk-reward relative to their typical wins).
4. Provide highly specific, actionable suggestions for improvement based on these comparisons.
5. Identify any cognitive or behavioral biases displayed in their notes (e.g., FOMO, Loss Aversion, Overconfidence, Revenge Trading).
6. Calculate a "Success CorrelationScore" (0-100) representing how closely this trade's parameters and execution align with their peak-performance (successful) trade patterns.

Note: If the historical successful trades list is empty, analyze this trade on its own merits using top-tier Smarter Money Concepts (SMC) guidelines and general quantitative trading best practices, and mention that as more wins are logged, your analysis will automatically tailor to their custom success patterns.

Return the result as JSON matching the exact schema provided.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              successCorrelationScore: { type: Type.INTEGER, description: "Score from 0 to 100 on how closely this trade matches successful patterns." },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Strengths identified in this trade." },
              weaknesses: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Weaknesses or execution issues identified in this trade." },
              cognitiveBiases: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Cognitive biases identified in notes or execution (e.g., FOMO, Recency Bias, Loss Aversion)." },
              improvementSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Actionable improvement suggestions based on successful trade patterns or standard best practices."
              }
            },
            required: ["successCorrelationScore", "strengths", "weaknesses", "cognitiveBiases", "improvementSuggestions"]
          }
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      res.json({
        success: true,
        data: parsed
      });
    } catch (error: any) {
      console.error("Analyze trade insight error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to analyze trade insight."
      });
    }
  });

  // Stripe Connection and Payments API
  app.post("/api/stripe/verify", async (req, res) => {
    try {
      const { secretKey } = req.body;
      const keyToUse = secretKey || process.env.STRIPE_SECRET_KEY;
      if (!keyToUse) {
        return res.status(400).json({ success: false, error: "Stripe Secret Key is required to verify connection." });
      }

      // Lazy initialization of Stripe to prevent crashing if keys are missing
      const stripeClient = new Stripe(keyToUse);

      // Verify key by retrieving account balance (real API call)
      const balance = await stripeClient.balance.retrieve();
      res.json({
        success: true,
        message: "Stripe payment account connected and verified successfully!",
        livemode: balance.livemode
      });
    } catch (error: any) {
      console.error("Stripe verification error:", error);
      res.status(400).json({
        success: false,
        error: error.message || "Failed to verify Stripe connection. Please check your Secret Key."
      });
    }
  });

  app.post("/api/stripe/create-checkout", async (req, res) => {
    try {
      const { secretKey, amount, currency, planName, successUrl, cancelUrl } = req.body;
      const keyToUse = secretKey || process.env.STRIPE_SECRET_KEY;
      if (!keyToUse) {
        return res.status(400).json({ success: false, error: "Stripe Secret Key is missing. Please configure it under Connections." });
      }

      const stripeClient = new Stripe(keyToUse);
      const unitAmount = Math.round((parseFloat(amount) || 29) * 100);

      const session = await stripeClient.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: currency || "usd",
              product_data: {
                name: planName || "Tradewhale Premium Tier",
                description: "Access to elite institutional signals, live orderflow depth, and premium algorithmic bots.",
              },
              unit_amount: unitAmount,
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: successUrl || `${req.headers.referer || 'http://localhost:3000/'}?payment=success`,
        cancel_url: cancelUrl || `${req.headers.referer || 'http://localhost:3000/'}?payment=cancelled`,
      });

      res.json({
        success: true,
        url: session.url
      });
    } catch (error: any) {
      console.error("Stripe Checkout creation error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to create Stripe checkout session."
      });
    }
  });

  app.post("/api/validate-keys", async (req, res) => {
    try {
      const { platform, server, login, password } = req.body;
      if (!platform || !login || !password) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Simulate a ping to specific broker API to check read-only
      await new Promise(resolve => setTimeout(resolve, 1500)); // Simulating network latency

      // Add dummy logic mimicking explicitly verified "Withdrawal" permissions check
      if (password.toLowerCase().includes("withdrawal") || password.toLowerCase().includes("admin")) {
         return res.status(403).json({ error: "Validation Failed: These API keys have withdrawal permissions enabled. For your security, please provide entirely Read-Only API keys." });
      }

      res.json({ status: "success", message: `Connected to ${platform} successfully.` });
    } catch (e) {
      res.status(500).json({ error: "API Validation Error" });
    }
  });

  app.post("/api/trade/execute", async (req, res) => {
    try {
      const { symbol, side, qty, sl, tp, platform } = req.body;
      if (!symbol || !side || !qty) return res.status(400).json({ error: "Missing parameters" });

      // Mock integration firing direct commands
      await new Promise(resolve => setTimeout(resolve, 800)); // Simulate propagation

      res.json({ 
        status: "success", 
        message: `Order Executed: ${side.toUpperCase()} ${qty} ${symbol} via ${platform || 'Connected Broker'}`,
        orderId: `ORD-${Math.random().toString(36).substring(7).toUpperCase()}`
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "Failed to execute trade" });
    }
  });

  app.get("/api/oauth/connect/:provider", (req, res) => {
    // This mocks the OAuth redirect for Bybit / Binance
    const { provider } = req.params;
    // In real app, build OAuth URL and redirect
    res.json({ redirectUrl: `https://oauth.${provider}.com/authorize?client_id=fake_id&response_type=code` });
  });

  app.get("/api/news", async (req, res) => {
    const rawQ = (req.query.q as string) || "markets";
    const q = rawQ.replace(/[^a-zA-Z0-9\s\-]/g, '').trim();
    const cacheKey = `news_${q}`;

    const fallbackNews = [
      {
        id: "f1",
        title: "Fed Minutes Signal Continued Caution on Interest Rate Adjustments",
        url: "https://bloomberg.com",
        source: "Bloomberg",
        published_on: Math.floor(Date.now() / 1000) - 1800,
        imageurl: "",
        body: "Federal Reserve officials noted that while inflation continues to cool, they require more confidence in sustainable progress before initiating aggressive rate cuts.",
        categories: "markets",
        impact: "High",
        eventType: "Macroeconomic",
        affectedAssets: ["USD", "EUR"]
      },
      {
        id: "f2",
        title: "Eurozone PMI Data Shows Unexpected Resilience in Services Sector",
        url: "https://reuters.com",
        source: "Reuters",
        published_on: Math.floor(Date.now() / 1000) - 3600,
        imageurl: "",
        body: "The Flash Eurozone PMI composite output index ticked up to 51.2, beating analyst expectations and suggesting economic recovery is gaining minor traction.",
        categories: "markets",
        impact: "Medium",
        eventType: "Economic Data",
        affectedAssets: ["EUR"]
      },
      {
        id: "f3",
        title: "Gold Tests New All-Time Highs Amid Rising Geopolitical Tensions",
        url: "https://ft.com",
        source: "Financial Times",
        published_on: Math.floor(Date.now() / 1000) - 7200,
        imageurl: "",
        body: "Spot gold surged past $2,420 an ounce as safe-haven purchasing intensifies on back of escalating regional uncertainties and central bank treasury expansion.",
        categories: "markets",
        impact: "High",
        eventType: "Macroeconomic",
        affectedAssets: ["XAU", "USD"]
      },
      {
        id: "f4",
        title: "Bitcoin Consolidates Above Support as Exchange Inflows Slow Down",
        url: "https://coindesk.com",
        source: "CoinDesk",
        published_on: Math.floor(Date.now() / 1000) - 10800,
        imageurl: "",
        body: "Crypto analysts point to a sharp decrease in active BTC deposits across major platforms, a sign of holding behavior preceding the options expiry.",
        categories: "crypto",
        impact: "Medium",
        eventType: "Industry Specific",
        affectedAssets: ["BTC"]
      },
      {
        id: "f5",
        title: "US Unemployment Claims Drop to Multi-Month Low",
        url: "https://reuters.com",
        source: "Reuters",
        published_on: Math.floor(Date.now() / 1000) - 14400,
        imageurl: "",
        body: "Initial jobless claims decreased by 12,000 to a seasonally adjusted 210,000, confirming the underlying strength of the domestic labor market.",
        categories: "markets",
        impact: "Medium",
        eventType: "Economic Data",
        affectedAssets: ["USD"]
      },
      {
        id: "f6",
        title: "Crude Prices Edge Higher as OPEC+ Reaffirms Production Cuts",
        url: "https://bloomberg.com",
        source: "Bloomberg",
        published_on: Math.floor(Date.now() / 1000) - 21600,
        imageurl: "",
        body: "OPEC delegates confirmed that voluntary daily cuts of 2.2 million barrels will be extended through the quarter to balance rising non-OPEC production.",
        categories: "markets",
        impact: "Medium",
        eventType: "Macroeconomic",
        affectedAssets: ["USOIL"]
      }
    ];

    try {
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const result = await yahooFinance.search(q, { newsCount: 20 });
      if (!result || !result.news) {
        throw new Error("Empty search response from Yahoo Finance");
      }

      const articles = result.news.map((item: any) => {
        let published_on = 0;
        if (item.providerPublishTime) {
          if (item.providerPublishTime instanceof Date) published_on = Math.floor(item.providerPublishTime.getTime() / 1000);
          else if (typeof item.providerPublishTime === 'number') published_on = item.providerPublishTime;
          else if (typeof item.providerPublishTime === 'string') published_on = Math.floor(new Date(item.providerPublishTime).getTime() / 1000);
        }
        
        const titleLower = (item.title || '').toLowerCase();
        let impact = 'Low';
        let eventType = 'General News';
        if (titleLower.match(/rate|fed|inflation|cpi|interest|war|crisis/)) {
          impact = 'High';
          eventType = 'Macroeconomic';
        } else if (titleLower.match(/earnings|sales|growth|gdp|unemployment/)) {
          impact = 'Medium';
          eventType = 'Economic Data';
        } else if (titleLower.match(/crypto|bitcoin|sec|lawsuit/)) {
          eventType = 'Industry Specific';
          impact = titleLower.includes('sec') ? 'High' : 'Medium';
        }

        const affectedAssets = [];
        if (titleLower.match(/usd|fed|powell|cpi/)) affectedAssets.push('USD');
        if (titleLower.match(/eur|ecb|lagarde/)) affectedAssets.push('EUR');
        if (titleLower.match(/gbp|boe/)) affectedAssets.push('GBP');
        if (titleLower.match(/jpy|boj/)) affectedAssets.push('JPY');
        if (titleLower.match(/crypto|bitcoin|btc/)) affectedAssets.push('BTC');
        if (titleLower.match(/gold|xau/)) affectedAssets.push('XAU');
        if (titleLower.match(/oil|wti/)) affectedAssets.push('USOIL');
        if (affectedAssets.length === 0) affectedAssets.push('Global');

        return {
          id: item.uuid || item.id || String(Math.random()),
          title: item.title,
          url: item.link,
          source: item.publisher,
          published_on,
          imageurl: item.thumbnail?.resolutions?.[0]?.url || "",
          body: item.title,
          categories: q,
          impact,
          eventType,
          affectedAssets
        };
      });
      
      cache.set(cacheKey, articles, 300); // cache news for 5 mins
      res.json(articles);
    } catch (error: any) {
      console.warn("Yahoo Finance search query failed, utilizing core fallback macroeconomic data stream:", error.message || error);
      const matched = fallbackNews.filter(
        item => item.categories === q || q === "markets" || item.title.toLowerCase().includes(q.toLowerCase()) || item.body.toLowerCase().includes(q.toLowerCase())
      );
      const responseFeed = matched.length > 0 ? matched : fallbackNews;
      res.json(responseFeed);
    }
  });

  app.get("/api/quote", async (req, res) => {
    try {
      const { symbol, provider } = req.query;
      if (!symbol || typeof symbol !== 'string') return res.status(400).json({ error: "Missing or invalid symbol" });
      
      const cleanSymbol = symbol.replace(/[^a-zA-Z0-9/\-=.^]/g, '').trim();
      if (!cleanSymbol) return res.status(400).json({ error: "Invalid symbol characters" });
      
      const cacheKey = `quote_${cleanSymbol}_${provider || 'default'}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const sSymbol = cleanSymbol.toUpperCase();
      let reqProvider = (provider as string) || 'yahoo';

      if ((!provider || provider === 'binance') && (sSymbol === 'BTCUSD' || sSymbol === 'ETHUSD')) {
         reqProvider = 'binance';
      }

      if (reqProvider === 'binance') {
         const binanceSymbol = sSymbol === 'BTCUSD' ? 'BTCUSDT' : (sSymbol === 'ETHUSD' ? 'ETHUSDT' : sSymbol);
         const bRes = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(binanceSymbol)}`);
         if (!bRes.ok) throw new Error("Binance API error");
         const bData = await bRes.json();
         const result = { price: parseFloat(bData.price) };
         cache.set(cacheKey, result, 10); // cache for 10 seconds
         return res.json(result);
      }

      if (reqProvider === 'twelvedata') {
         const keyToUse = process.env.TWELVEDATA_API_KEY;
         if (!keyToUse) return res.status(400).json({error: "API key required for Twelve Data"});
         const tdRes = await fetch(`https://api.twelvedata.com/price?symbol=${encodeURIComponent(sSymbol)}&apikey=${encodeURIComponent(keyToUse as string)}`);
         if (!tdRes.ok) throw new Error("Twelve Data API error");
         const tdData = await tdRes.json();
         if (tdData.price) {
           const result = { price: parseFloat(tdData.price) };
           cache.set(cacheKey, result, 15);
           return res.json(result);
         }
         return res.status(400).json({ error: "Invalid Twelve Data response" });
      }

      if (reqProvider === 'polygon') {
         const keyToUse = process.env.POLYGON_API_KEY;
         if (!keyToUse) return res.status(400).json({error: "API key required for Polygon.io"});
         let polySymbol = sSymbol;
         if (['EURUSD', 'GBPUSD'].includes(sSymbol)) polySymbol = `C:${sSymbol}`;
         else if (['BTCUSD', 'ETHUSD'].includes(sSymbol)) polySymbol = `X:${sSymbol}`;
         
         const pRes = await fetch(`https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(polySymbol)}/prev?adjusted=true&apiKey=${encodeURIComponent(keyToUse as string)}`);
         if (!pRes.ok) throw new Error("Polygon API error");
         const pData = await pRes.json();
         if (pData.results && pData.results.length > 0) {
            const result = { price: pData.results[0].c };
            cache.set(cacheKey, result, 60);
            return res.json(result);
         }
         return res.status(404).json({ error: "No data from Polygon" });
      }

      // Default Yahoo Finance route
      const symbolMap: Record<string, string> = {
        'EURUSD': 'EURUSD=X',
        'GBPUSD': 'GBPUSD=X',
        'USDJPY': 'JPY=X',
        'BTCUSD': 'BTC-USD',
        'ETHUSD': 'ETH-USD',
        'SPX500': '^GSPC',
        'NAS100': '^NDX',
        'US30': '^DJI',
        'XAUUSD': 'GC=F',
        'AAPL': 'AAPL',
        'TSLA': 'TSLA',
        'MSFT': 'MSFT',
      };
      
      const qSymbol = symbolMap[sSymbol] || sSymbol;
      const yUrl = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${qSymbol}`;
      const yRes = await fetch(yUrl);
      if (!yRes.ok) throw new Error("Yahoo Finance Fetch Error");
      const yData = await yRes.json();
      if (yData.quoteResponse && yData.quoteResponse.result && yData.quoteResponse.result.length > 0) {
         const result = { price: yData.quoteResponse.result[0].regularMarketPrice };
         cache.set(cacheKey, result, 15); // Yahoo finance doesn't have same strict rate limits, 15s cache
         return res.json(result);
      }
      return res.status(404).json({ error: "Price not found" });

    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch quote" });
    }
  });

  app.get("/api/historical", async (req, res) => {
    try {
      const { symbol, start, end, interval, provider } = req.query;
      if (!symbol || typeof symbol !== 'string' || !start || !end) {
        return res.status(400).json({ error: "Missing required parameters" });
      }

      const cleanSymbol = symbol.replace(/[^a-zA-Z0-9/\-=.^]/g, '').trim();
      if (!cleanSymbol) return res.status(400).json({ error: "Invalid symbol characters" });

      const cacheKey = `hist_${cleanSymbol}_${start}_${end}_${interval}_${provider || 'default'}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const sSymbol = cleanSymbol.toUpperCase();
      let reqProvider = (provider as string) || 'yahoo';

      // Use Binance automatically for crypto if no provider explicitly requested or if it's the free option
      if ((!provider || provider === 'binance') && (sSymbol === 'BTCUSD' || sSymbol === 'ETHUSD')) {
         reqProvider = 'binance';
      }

      if (reqProvider === 'binance') {
         const binanceSymbol = sSymbol === 'BTCUSD' ? 'BTCUSDT' : (sSymbol === 'ETHUSD' ? 'ETHUSDT' : sSymbol);
         let bInterval = '1d';
         if (interval === '60m' || interval === '1h') bInterval = '1h';
         else if (interval === '1m') bInterval = '1m';
         else if (interval === '5m') bInterval = '5m';
         else if (interval === '15m') bInterval = '15m';

         const startMs = new Date(start as string).getTime();
         const endMs = new Date(end as string).getTime();
         
         const bRes = await fetch(`https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(binanceSymbol)}&interval=${encodeURIComponent(bInterval)}&startTime=${startMs}&endTime=${endMs}&limit=1000`);
         if (!bRes.ok) throw new Error("Binance API error");
         const bData = await bRes.json();
         const formattedData = bData
            .filter((k: any) => 
               k && k[0] !== null && k[0] !== undefined &&
               k[1] !== null && k[1] !== undefined &&
               k[2] !== null && k[2] !== undefined &&
               k[3] !== null && k[3] !== undefined &&
               k[4] !== null && k[4] !== undefined &&
               !isNaN(parseFloat(k[1])) && !isNaN(parseFloat(k[2])) &&
               !isNaN(parseFloat(k[3])) && !isNaN(parseFloat(k[4]))
            )
            .map((k: any) => ({
                time: Math.floor(Number(k[0]) / 1000),
                open: parseFloat(k[1]),
                high: parseFloat(k[2]),
                low: parseFloat(k[3]),
                close: parseFloat(k[4])
            }));
         cache.set(cacheKey, formattedData, 60);
         return res.json(formattedData);
      }

      if (reqProvider === 'polygon') {
         const keyToUse = process.env.POLYGON_API_KEY;
         if (!keyToUse) return res.status(400).json({error: "API key required for Polygon.io"});
         let multiplier = '1';
         let timespan = 'day';
         if (interval === '60m' || interval === '1h') { multiplier = '1'; timespan = 'hour'; }
         else if (interval === '15m') { multiplier = '15'; timespan = 'minute'; }
         else if (interval === '5m') { multiplier = '5'; timespan = 'minute'; }
         else if (interval === '1m') { multiplier = '1'; timespan = 'minute'; }
         
         let polySymbol = sSymbol;
         if (['EURUSD', 'GBPUSD'].includes(sSymbol)) polySymbol = `C:${sSymbol}`;
         else if (['BTCUSD', 'ETHUSD'].includes(sSymbol)) polySymbol = `X:${sSymbol}`;
         
         const sDate = new Date(start as string).toISOString().split('T')[0];
         const eDate = new Date(end as string).toISOString().split('T')[0];

         const pUrl = `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(polySymbol)}/range/${encodeURIComponent(multiplier)}/${encodeURIComponent(timespan)}/${encodeURIComponent(sDate)}/${encodeURIComponent(eDate)}?adjusted=true&sort=asc&limit=5000&apiKey=${encodeURIComponent(keyToUse as string)}`;
         const pRes = await fetch(pUrl);
         if (!pRes.ok) throw new Error("Polygon API error");
         const pData = await pRes.json();
         if (!pData.results) return res.status(404).json({error: "No data from Polygon"});
         const formattedData = pData.results
            .filter((r: any) => 
               r && r.t !== null && r.t !== undefined &&
               r.o !== null && r.o !== undefined &&
               r.h !== null && r.h !== undefined &&
               r.l !== null && r.l !== undefined &&
               r.c !== null && r.c !== undefined &&
               !isNaN(Number(r.o)) && !isNaN(Number(r.h)) &&
               !isNaN(Number(r.l)) && !isNaN(Number(r.c))
            )
            .map((r: any) => ({
               time: Math.floor(r.t / 1000),
               open: Number(r.o),
               high: Number(r.h),
               low: Number(r.l),
               close: Number(r.c)
            }));
         cache.set(cacheKey, formattedData, 300);
         return res.json(formattedData);
      }

      if (reqProvider === 'twelvedata') {
         const keyToUse = process.env.TWELVEDATA_API_KEY;
         if (!keyToUse) return res.status(400).json({error: "API key required for Twelve Data"});
         let tdInterval = '1day';
         if (interval === '60m' || interval === '1h') tdInterval = '1h';
         else if (interval === '15m') tdInterval = '15min';
         else if (interval === '5m') tdInterval = '5min';
         else if (interval === '1m') tdInterval = '1min';

         // Format: YYYY-MM-DD HH:MM:SS
         const formatDate = (dateString: string) => new Date(dateString).toISOString().replace('T', ' ').substring(0, 19);
         const startStr = formatDate(start as string);
         const endStr = formatDate(end as string);

         const tdUrl = `https://api.twelvedata.com/time_series?symbol=${sSymbol}&interval=${tdInterval}&start_date=${encodeURIComponent(startStr)}&end_date=${encodeURIComponent(endStr)}&apikey=${keyToUse}&outputsize=5000&format=JSON`;
         const tdRes = await fetch(tdUrl);
         if (!tdRes.ok) throw new Error("Twelve Data API error");
         const tdData = await tdRes.json();
         if (tdData.status === 'error' || !tdData.values) return res.status(400).json({error: tdData.message || "No data from Twelve Data"});
         const formattedData = tdData.values
            .filter((v: any) => 
               v && v.datetime !== null && v.datetime !== undefined &&
               v.open !== null && v.open !== undefined &&
               v.high !== null && v.high !== undefined &&
               v.low !== null && v.low !== undefined &&
               v.close !== null && v.close !== undefined &&
               !isNaN(parseFloat(v.open)) && !isNaN(parseFloat(v.high)) &&
               !isNaN(parseFloat(v.low)) && !isNaN(parseFloat(v.close))
            )
            .map((v: any) => ({
               time: Math.floor(new Date(v.datetime + 'Z').getTime() / 1000),
               open: parseFloat(v.open),
               high: parseFloat(v.high),
               low: parseFloat(v.low),
               close: parseFloat(v.close)
            })).reverse(); // twelve data returns descending order
         
         cache.set(cacheKey, formattedData, 300);
         return res.json(formattedData);
      }

      // Default Yahoo Finance route
      const symbolMap: Record<string, string> = {
        'EURUSD': 'EURUSD=X',
        'GBPUSD': 'GBPUSD=X',
        'USDJPY': 'JPY=X',
        'BTCUSD': 'BTC-USD',
        'ETHUSD': 'ETH-USD',
        'SPX500': '^GSPC',
        'NAS100': '^NDX',
        'US30': '^DJI',
        'XAUUSD': 'GC=F',
        'AAPL': 'AAPL',
        'TSLA': 'TSLA',
        'MSFT': 'MSFT',
      };
      const qSymbol = symbolMap[sSymbol] || sSymbol;

      let finalStart = start as string;
      const cleanInterval = (interval as string) || '1d';
      const startDateObj = new Date(finalStart);
      const now = new Date();
      const diffMs = now.getTime() - startDateObj.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      if (cleanInterval === '1m' && diffDays > 5) {
        finalStart = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      } else if ((cleanInterval === '5m' || cleanInterval === '15m' || cleanInterval === '30m') && diffDays > 28) {
        finalStart = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      } else if ((cleanInterval === '1h' || cleanInterval === '60m') && diffDays > 300) {
        finalStart = new Date(now.getTime() - 300 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      }

      const queryOptions: any = {
        period1: finalStart,
        period2: end as string,
        interval: cleanInterval === '1h' ? '1h' : cleanInterval,
      };

      const result = await yahooFinance.chart(qSymbol, queryOptions);
      
      if (!result || !result.quotes || result.quotes.length === 0) {
         return res.status(404).json({ error: "No data found for the given parameters" });
      }

      const formattedData = result.quotes
         .filter((q: any) => 
            q && q.date !== null && q.date !== undefined &&
            q.open !== null && q.open !== undefined &&
            q.high !== null && q.high !== undefined &&
            q.low !== null && q.low !== undefined &&
            q.close !== null && q.close !== undefined &&
            !isNaN(Number(q.open)) && !isNaN(Number(q.high)) &&
            !isNaN(Number(q.low)) && !isNaN(Number(q.close))
         )
         .map((q: any) => ({
            time: Math.floor(new Date(q.date).getTime() / 1000),
            open: Number(q.open),
            high: Number(q.high),
            low: Number(q.low),
            close: Number(q.close),
         }));

      cache.set(cacheKey, formattedData, 60);
      res.json(formattedData);
    } catch (error: any) {
      // Intentionally suppress console.error here to avoid log noise from Yahoo Finance API bounds limits, 
      // since the frontend falls back gracefully to generated data.
      res.status(500).json({ error: error.message || "Failed to fetch data" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
