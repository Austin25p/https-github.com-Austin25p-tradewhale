import React, { useState, useEffect, useRef } from 'react';
import { Clock, Globe2, Sun, Moon, AlertCircle, Activity, Info, Bell, BellOff, Volume2, VolumeX, Trash2, Zap } from 'lucide-react';
import { clsx } from 'clsx';

type SessionConfig = {
  name: string;
  timezone: string;
  openUtc: number;
  closeUtc: number;
  color: string;
  darkColor: string;
  bgColor: string;
};

const FOREX_SESSIONS: SessionConfig[] = [
  { name: 'Sydney', timezone: 'AEST', openUtc: 22, closeUtc: 7, color: 'bg-purple-500', darkColor: 'text-purple-400', bgColor: 'bg-purple-500/20' },
  { name: 'Tokyo', timezone: 'JST', openUtc: 0, closeUtc: 9, color: 'bg-blue-500', darkColor: 'text-blue-400', bgColor: 'bg-blue-500/20' },
  { name: 'London', timezone: 'GMT', openUtc: 8, closeUtc: 17, color: 'bg-emerald-500', darkColor: 'text-emerald-400', bgColor: 'bg-emerald-500/20' },
  { name: 'New York', timezone: 'EST', openUtc: 13, closeUtc: 22, color: 'bg-orange-500', darkColor: 'text-orange-400', bgColor: 'bg-orange-500/20' },
];

function isWeekend(date: Date) {
  const day = date.getUTCDay();
  const hour = date.getUTCHours();
  // Forex is roughly closed from Friday 22:00 UTC to Sunday 22:00 UTC
  if (day === 5 && hour >= 22) return true; // Friday after 22:00
  if (day === 6) return true; // Saturday
  if (day === 0 && hour < 22) return true; // Sunday before 22:00
  return false;
}

function getSessionStatus(currentUtcHour: number, currentUtcMin: number, open: number, close: number) {
  const currentTotalMins = currentUtcHour * 60 + currentUtcMin;
  const openTotalMins = open * 60;
  const closeTotalMins = close * 60;
  
  let isOpen = false;
  if (open > close) {
    // Crosses midnight
    isOpen = currentTotalMins >= openTotalMins || currentTotalMins < closeTotalMins;
  } else {
    isOpen = currentTotalMins >= openTotalMins && currentTotalMins < closeTotalMins;
  }

  // Calculate time until flip (open to close, or close to open)
  let targetMins = isOpen ? closeTotalMins : openTotalMins;
  let remainingMins = targetMins - currentTotalMins;
  
  if (remainingMins < 0) {
    remainingMins += 24 * 60;
  }

  const rHours = Math.floor(remainingMins / 60);
  const rMins = remainingMins % 60;

  return {
    isOpen,
    timeRemaining: `${rHours}h ${rMins}m`
  };
}

// Session profiles for volatility monitoring
const SESSION_VOLATILITY_PROFILES = {
  'Sydney': { avgPips: 18, highImpact: false },
  'Tokyo': { avgPips: 24, highImpact: false },
  'London': { avgPips: 55, highImpact: true },
  'New York': { avgPips: 64, highImpact: true },
};

export function MarketSessions() {
  const [now, setNow] = useState(new Date());

  // State for alert system
  const [monitoredSessions, setMonitoredSessions] = useState<string[]>(['London', 'New York']);
  const [volatilityThreshold, setVolatilityThreshold] = useState<number>(1.5); // x historical average
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [alerts, setAlerts] = useState<Array<{
    id: string;
    timestamp: string;
    sessionName: string;
    currentVal: number;
    avgVal: number;
    multiplier: number;
    message: string;
  }>>([]);
  
  // Real-time live volatility tracking state (simulated)
  const [liveVolatilities, setLiveVolatilities] = useState<Record<string, number>>({
    'Sydney': 16,
    'Tokyo': 21,
    'London': 50,
    'New York': 58,
  });

  const lastAlertTimesRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentUtcHour = now.getUTCHours();
  const currentUtcMin = now.getUTCMinutes();
  const currentUtcSec = now.getUTCSeconds();
  const isMarketWeekend = isWeekend(now);

  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 high-pitch notification beep
      
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      console.warn("Audio Context failed to play", e);
    }
  };

  useEffect(() => {
    if (isMarketWeekend) return;

    const interval = setInterval(() => {
      setLiveVolatilities(prev => {
        const next = { ...prev };
        
        FOREX_SESSIONS.forEach(session => {
          const status = getSessionStatus(currentUtcHour, currentUtcMin, session.openUtc, session.closeUtc);
          const profile = SESSION_VOLATILITY_PROFILES[session.name as keyof typeof SESSION_VOLATILITY_PROFILES];
          if (!profile) return;
          
          if (status.isOpen) {
            const base = profile.avgPips;
            const isSpike = Math.random() < 0.05;
            const fluctuation = 0.8 + Math.random() * 0.4;
            
            if (isSpike) {
              next[session.name] = Math.round(base * (1.4 + Math.random() * 1.0)); // 1.4x to 2.4x
            } else {
              const current = prev[session.name] || base;
              next[session.name] = Math.max(5, Math.round(current * 0.8 + (base * fluctuation) * 0.2));
            }
          } else {
            const current = prev[session.name] || 5;
            next[session.name] = Math.max(3, Math.round(current * 0.9 + (3 + Math.random() * 3) * 0.1));
          }
        });

        // Check alerts
        FOREX_SESSIONS.forEach(session => {
          if (!monitoredSessions.includes(session.name)) return;
          
          const status = getSessionStatus(currentUtcHour, currentUtcMin, session.openUtc, session.closeUtc);
          if (!status.isOpen) return;

          const currentVol = next[session.name];
          const profile = SESSION_VOLATILITY_PROFILES[session.name as keyof typeof SESSION_VOLATILITY_PROFILES];
          if (!profile) return;
          const thresholdVal = profile.avgPips * volatilityThreshold;

          if (currentVol >= thresholdVal) {
            const nowMs = Date.now();
            const lastAlertTime = lastAlertTimesRef.current[session.name] || 0;
            
            if (nowMs - lastAlertTime > 15000) {
              lastAlertTimesRef.current[session.name] = nowMs;
              
              const multiplier = Number((currentVol / profile.avgPips).toFixed(2));
              const newAlert = {
                id: Math.random().toString(36).substring(2, 9),
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                sessionName: session.name,
                currentVal: currentVol,
                avgVal: profile.avgPips,
                multiplier,
                message: `Volatility alert: ${session.name} session volatility surged to ${currentVol} pips (${multiplier}x historical average of ${profile.avgPips} pips)!`
              };

              setAlerts(prevAlerts => [newAlert, ...prevAlerts].slice(0, 50));
              playAlertSound();
            }
          }
        });

        return next;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [monitoredSessions, volatilityThreshold, currentUtcHour, currentUtcMin, isMarketWeekend, soundEnabled]);

  const triggerManualSpike = () => {
    const active = FOREX_SESSIONS.filter(s => {
      const status = getSessionStatus(currentUtcHour, currentUtcMin, s.openUtc, s.closeUtc);
      return status.isOpen;
    });

    if (active.length === 0) {
      alert("No active sessions currently to spike! The global forex market is in a weekend pause or transitional quiet period.");
      return;
    }

    const targetSession = active[Math.floor(Math.random() * active.length)];
    const profile = SESSION_VOLATILITY_PROFILES[targetSession.name as keyof typeof SESSION_VOLATILITY_PROFILES];
    if (!profile) return;
    
    const spikeMultiplier = volatilityThreshold + 0.3 + Math.random() * 0.4;
    const spikedVol = Math.round(profile.avgPips * spikeMultiplier);

    setLiveVolatilities(prev => ({
      ...prev,
      [targetSession.name]: spikedVol
    }));

    const multiplier = Number((spikedVol / profile.avgPips).toFixed(2));
    const newAlert = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      sessionName: targetSession.name,
      currentVal: spikedVol,
      avgVal: profile.avgPips,
      multiplier,
      message: `Manual Spike Triggered: ${targetSession.name} volatility skyrocketed to ${spikedVol} pips (${multiplier}x historical average of ${profile.avgPips} pips)!`
    };

    setAlerts(prevAlerts => [newAlert, ...prevAlerts].slice(0, 50));
    playAlertSound();
  };

  const openSessionsCount = isMarketWeekend 
    ? 0 
    : FOREX_SESSIONS.filter(s => getSessionStatus(currentUtcHour, currentUtcMin, s.openUtc, s.closeUtc).isOpen).length;

  let marketStatusText = 'Closed (Weekend)';
  let marketStatusColor = 'text-red-400';
  if (!isMarketWeekend) {
    if (openSessionsCount >= 2) {
      marketStatusText = 'High Volatility (Overlap)';
      marketStatusColor = 'text-emerald-400';
    } else if (openSessionsCount === 1) {
      marketStatusText = 'Normal Volatility';
      marketStatusColor = 'text-blue-400';
    } else {
      marketStatusText = 'Low Volatility (Transition)';
      marketStatusColor = 'text-gray-400 dark:text-gray-500 dark:text-gray-400';
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto h-full flex flex-col">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-2 flex items-center space-x-3">
          <Globe2 className="text-blue-400" />
          <span>Market Sessions</span>
        </h1>
        <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400">Track active global trading sessions, overlaps, and market volatility.</p>
      </header>

      {/* Top Status Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel p-6 flex flex-col items-center justify-center text-center space-y-2">
          <Clock className="w-8 h-8 text-gray-400 dark:text-gray-500 dark:text-gray-400 mb-2" />
          <div className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">Your Local Time</div>
          <div className="text-3xl font-mono text-gray-900 dark:text-white font-bold">
            {now.toLocaleTimeString([], { hour12: false })}
          </div>
          <div className="text-sm text-gray-400 dark:text-gray-500">{now.toLocaleDateString()}</div>
        </div>

        <div className="glass-panel p-6 flex flex-col items-center justify-center text-center space-y-2">
          <Globe2 className="w-8 h-8 text-blue-400 mb-2" />
          <div className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">UTC Time</div>
          <div className="text-3xl font-mono text-gray-900 dark:text-white font-bold">
            {now.toISOString().substring(11, 19)}
          </div>
          <div className="text-sm text-gray-400 dark:text-gray-500">Standard forex base time</div>
        </div>

        <div className="glass-panel p-6 flex flex-col items-center justify-center text-center space-y-2 relative overflow-hidden">
          <div className={clsx("absolute -top-10 -right-10 w-32 h-32 rounded-full blur-3xl opacity-20", marketStatusColor.replace('text', 'bg'))}></div>
          <Activity className={clsx("w-8 h-8 mb-2", marketStatusColor)} />
          <div className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">Global Market Status</div>
          <div className={clsx("text-xl font-bold", marketStatusColor)}>
            {marketStatusText}
          </div>
          <div className="text-sm text-gray-400 dark:text-gray-500">
            {isMarketWeekend ? 'Market resumes Sunday 22:00 UTC' : `${openSessionsCount} Active Sessions`}
          </div>
        </div>
      </div>

      {/* 24-Hour Timeline */}
      <div className="glass-panel p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center space-x-2">
            <Clock className="text-gray-400 dark:text-gray-500 dark:text-gray-400" />
            <span>24-Hour Session Overlap (UTC)</span>
          </h2>
          <div className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400 flex items-center space-x-2">
            <Info size={16} />
            <span>Overlaps usually mean higher liquidity & volume.</span>
          </div>
        </div>

        <div className="relative pt-8 pb-4">
          {/* Time markers */}
          <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 absolute top-0 left-0 right-0 px-[2%]">
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => (
              <span key={h} className="translate-x-[-50%]">{h}:00</span>
            ))}
          </div>

          <div className="relative h-48 bg-gray-900/50 rounded-xl border border-gray-100 dark:border-white/5 mx-[2%] overflow-hidden">
            {/* Hour grid lines */}
            <div className="absolute inset-0 flex justify-between">
              {[...Array(25)].map((_, i) => (
                <div key={i} className="h-full w-px bg-white dark:bg-white/5 shadow-sm dark:shadow-none"></div>
              ))}
            </div>

            {/* Current Time Indicator */}
            <div 
              className="absolute top-0 bottom-0 w-px bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)] z-20 flex flex-col items-center justify-start transform -translate-x-1/2 transition-all duration-1000 ease-linear"
              style={{ left: `${((currentUtcHour + currentUtcMin / 60) / 24) * 100}%` }}
            >
              <div className="bg-red-500 text-gray-900 dark:text-white text-[10px] font-bold px-1.5 py-0.5 rounded-b-md">
                NOW
              </div>
            </div>

            {/* Session Blocks */}
            <div className="absolute inset-0 flex flex-col justify-around py-4">
              {FOREX_SESSIONS.map(session => {
                let left = (session.openUtc / 24) * 100;
                let width = ((session.closeUtc < session.openUtc ? session.closeUtc + 24 - session.openUtc : session.closeUtc - session.openUtc) / 24) * 100;
                let isSplit = left + width > 100;

                return (
                  <div key={session.name} className="relative h-8 w-full">
                    {!isSplit ? (
                      <div 
                        className={clsx("absolute top-0 bottom-0 rounded-md backdrop-blur-sm shadow-sm flex items-center px-3", session.bgColor, session.color.replace('bg-', 'border-l-4 border-'))}
                        style={{ left: `${left}%`, width: `${width}%` }}
                      >
                        <span className={clsx("text-xs font-bold whitespace-nowrap", session.darkColor)}>{session.name}</span>
                      </div>
                    ) : (
                      <>
                        <div 
                          className={clsx("absolute top-0 bottom-0 rounded-l-md backdrop-blur-sm shadow-sm flex items-center px-3", session.bgColor, session.color.replace('bg-', 'border-l-4 border-'))}
                          style={{ left: `${left}%`, width: `${100 - left}%` }}
                        >
                          <span className={clsx("text-xs font-bold whitespace-nowrap", session.darkColor)}>{session.name}</span>
                        </div>
                        <div 
                          className={clsx("absolute top-0 bottom-0 rounded-r-md backdrop-blur-sm shadow-sm", session.bgColor)}
                          style={{ left: '0%', width: `${width - (100 - left)}%` }}
                        >
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Session Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {FOREX_SESSIONS.map(session => {
          const status = getSessionStatus(currentUtcHour, currentUtcMin, session.openUtc, session.closeUtc);
          const isCurrentlyOpen = !isMarketWeekend && status.isOpen;

          return (
            <div key={session.name} className={clsx(
              "rounded-2xl border p-5 transition-all duration-300 relative overflow-hidden",
              isCurrentlyOpen ? "bg-gray-800/80 border-gray-600 shadow-lg" : "bg-gray-900/50 border-gray-800 opacity-60 grayscale-[50%]"
            )}>
              {/* Highlight bar at top */}
              <div className={clsx("absolute top-0 left-0 right-0 h-1", session.color)}></div>

              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{session.name}</h3>
                  <p className="text-xs text-gray-400 dark:text-gray-500 font-medium tracking-wider">{session.timezone}</p>
                </div>
                <div className={clsx("px-2.5 py-1 rounded-full text-xs font-bold border", 
                  isCurrentlyOpen 
                    ? `bg-emerald-500/10 text-emerald-400 border-emerald-500/20` 
                    : `bg-gray-500/10 text-gray-400 dark:text-gray-500 dark:text-gray-400 border-gray-500/20`
                )}>
                  {isMarketWeekend ? 'WEEKEND' : isCurrentlyOpen ? 'OPEN' : 'CLOSED'}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <div className="flex flex-col">
                    <span className="text-gray-400 dark:text-gray-500 text-xs">Open (UTC)</span>
                    <span className="text-gray-600 dark:text-gray-300 font-mono">{session.openUtc.toString().padStart(2, '0')}:00</span>
                  </div>
                  <div className="w-8 h-[1px] bg-gray-700"></div>
                  <div className="flex flex-col text-right">
                    <span className="text-gray-400 dark:text-gray-500 text-xs">Close (UTC)</span>
                    <span className="text-gray-600 dark:text-gray-300 font-mono">{session.closeUtc.toString().padStart(2, '0')}:00</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-800/50">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400 dark:text-gray-500 dark:text-gray-400">
                      {isMarketWeekend ? 'Resumes in:' : isCurrentlyOpen ? 'Closes in:' : 'Opens in:'}
                    </span>
                    <span className="font-mono text-sm font-bold text-gray-900 dark:text-white">
                      {isMarketWeekend ? '--h --m' : status.timeRemaining}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Volatility Monitor & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4">
        {/* Volatility controls & levels (Span 2) */}
        <div className="lg:col-span-2 glass-panel p-6 border border-gray-100 dark:border-white/5 rounded-2xl flex flex-col space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center space-x-2">
              <Activity className="text-indigo-400" />
              <span>Session Volatility Tracker</span>
            </h2>
            <span className="text-[10px] bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Simulated Feeder</span>
          </div>
          
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Automated monitoring compares real-time estimated hour-range (pips) against historical session averages. Alerts are generated when levels exceed your set threshold.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Monitor controls */}
            <div className="space-y-4 bg-black/10 p-4 rounded-xl border border-gray-200 dark:border-white/5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Alert Settings</h3>
              
              <div>
                <label className="text-xs text-gray-400 dark:text-gray-500 flex justify-between mb-1">
                  <span>Trigger Threshold</span>
                  <span className="font-bold text-indigo-400">{volatilityThreshold}x historical average</span>
                </label>
                <input 
                  type="range" 
                  min="1.2" 
                  max="3.0" 
                  step="0.1" 
                  value={volatilityThreshold} 
                  onChange={(e) => setVolatilityThreshold(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                  <span>1.2x (Highly Sensitive)</span>
                  <span>3.0x (Extreme Surges)</span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-gray-400 dark:text-gray-500 block">Monitored Sessions</span>
                <div className="flex flex-wrap gap-2">
                  {FOREX_SESSIONS.map(s => {
                    const isMonitored = monitoredSessions.includes(s.name);
                    return (
                      <button
                        key={s.name}
                        onClick={() => {
                          setMonitoredSessions(prev => 
                            isMonitored ? prev.filter(name => name !== s.name) : [...prev, s.name]
                          );
                        }}
                        className={clsx(
                          "px-2.5 py-1 rounded-full text-xs font-semibold transition-all border cursor-pointer",
                          isMonitored 
                            ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/40" 
                            : "bg-black/40 text-gray-400 dark:text-gray-500 border-gray-800 hover:border-gray-700"
                        )}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-800/50">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="p-1.5 bg-gray-800 hover:bg-gray-700 rounded text-gray-400 dark:text-gray-500 hover:text-white transition-colors cursor-pointer"
                    title={soundEnabled ? "Mute audio alerts" : "Unmute audio alerts"}
                  >
                    {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  </button>
                  <span className="text-xs text-gray-400 dark:text-gray-500">Audio Alerts</span>
                </div>

                <button
                  onClick={triggerManualSpike}
                  disabled={isMarketWeekend}
                  className="px-3 py-1.5 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-bold text-xs rounded transition-all shadow-md shadow-red-500/10 hover:shadow-red-500/20 cursor-pointer flex items-center space-x-1"
                >
                  <Zap size={12} />
                  <span>Test Volatility Spike</span>
                </button>
              </div>
            </div>

            {/* Current levels comparison list */}
            <div className="space-y-4 bg-black/10 p-4 rounded-xl border border-gray-200 dark:border-white/5 flex flex-col justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Active Volatility Metrics</h3>
              
              <div className="space-y-3 flex-1 overflow-y-auto">
                {FOREX_SESSIONS.map(session => {
                  const status = getSessionStatus(currentUtcHour, currentUtcMin, session.openUtc, session.closeUtc);
                  const isCurrentlyOpen = !isMarketWeekend && status.isOpen;
                  const currentVol = liveVolatilities[session.name] || 0;
                  const profile = SESSION_VOLATILITY_PROFILES[session.name as keyof typeof SESSION_VOLATILITY_PROFILES];
                  if (!profile) return null;
                  const ratio = currentVol / profile.avgPips;
                  const isSurged = ratio >= volatilityThreshold;

                  return (
                    <div key={session.name} className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center space-x-1.5">
                          <span className={clsx("w-2 h-2 rounded-full", isCurrentlyOpen ? session.color : "bg-gray-700")} />
                          <span className="font-semibold text-gray-900 dark:text-white">{session.name}</span>
                          {!isCurrentlyOpen && <span className="text-[9px] text-gray-400 dark:text-gray-500">(Closed)</span>}
                        </div>
                        <div className="font-mono text-gray-400 dark:text-gray-500">
                          <span className={clsx("font-bold", isCurrentlyOpen ? (isSurged ? "text-red-400 font-bold" : "text-emerald-400") : "text-gray-600")}>
                            {currentVol} pips
                          </span> 
                          <span className="text-gray-600"> / avg {profile.avgPips}</span>
                        </div>
                      </div>
                      <div className="relative h-2 bg-gray-900 rounded overflow-hidden">
                        {/* Historical average marker */}
                        <div className="absolute top-0 bottom-0 w-0.5 bg-yellow-500/50 z-10" style={{ left: `${Math.min(100, (profile.avgPips / 100) * 100)}%` }} title="Historical Avg" />
                        
                        {/* Current level fill */}
                        <div 
                          className={clsx(
                            "absolute top-0 bottom-0 rounded transition-all duration-1000",
                            isCurrentlyOpen ? (isSurged ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" : "bg-emerald-500") : "bg-gray-800"
                          )}
                          style={{ width: `${Math.min(100, (currentVol / 100) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Live Alerts panel (Span 1) */}
        <div className="glass-panel p-6 border border-gray-100 dark:border-white/5 rounded-2xl flex flex-col h-[340px] lg:h-auto overflow-hidden">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center space-x-2">
              <Bell className="text-red-400" />
              <span>Real-Time Alerts</span>
            </h2>
            {alerts.length > 0 && (
              <button 
                onClick={() => setAlerts([])}
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-red-400 cursor-pointer flex items-center space-x-1"
              >
                <Trash2 size={12} />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-hide">
            {alerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 dark:text-gray-500 opacity-60 space-y-2 py-8">
                <BellOff size={32} />
                <div>
                  <p className="text-sm font-bold">No Alerts Triggered</p>
                  <p className="text-[11px]">Volatility is currently stable or sessions are closed.</p>
                </div>
              </div>
            ) : (
              alerts.map(alert => (
                <div key={alert.id} className="bg-black/30 border border-red-500/20 p-3 rounded-xl relative overflow-hidden transition-all duration-300">
                  <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
                  <div className="flex justify-between items-start mb-1 text-xs font-sans">
                    <span className="font-bold text-red-400 uppercase tracking-wide flex items-center gap-1">
                      <AlertCircle size={12} />
                      {alert.sessionName} Session Surge
                    </span>
                    <span className="font-mono text-[10px] text-gray-400 dark:text-gray-500">{alert.timestamp}</span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 font-medium leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
