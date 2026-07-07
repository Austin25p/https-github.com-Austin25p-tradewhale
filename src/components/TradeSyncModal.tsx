import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Copy, Link, Activity, Play, Plus, Server } from 'lucide-react';
import { clsx } from 'clsx';

interface TradeSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

import { useConnections } from '../lib/useConnections';

export function TradeSyncModal({ isOpen, onClose }: TradeSyncModalProps) {
  const { brokers, addSyncEngine } = useConnections();
  const [masterAccount, setMasterAccount] = useState('');
  const [slaves, setSlaves] = useState<{ id: number; name: string; allocation: string; brokerId: string }[]>([
    { id: 1, name: '', allocation: '1.0', brokerId: '' }
  ]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] Engine standby... ready for master connection.`
  ]);

  // Simulated Trade States
  const [testSymbol, setTestSymbol] = useState('EURUSD');
  const [testSide, setTestSide] = useState<'BUY' | 'SELL'>('BUY');
  const [testVolume, setTestVolume] = useState('1.0');
  const [isSimulatingTrade, setIsSimulatingTrade] = useState(false);

  // Auto-populate defaults when brokers list is available
  React.useEffect(() => {
    if (brokers.length > 0 && !masterAccount) {
      setMasterAccount(brokers[0].id);
    }
  }, [brokers, masterAccount]);

  React.useEffect(() => {
    if (brokers.length > 1 && slaves.length === 1 && slaves[0].brokerId === '') {
      setSlaves([
        { id: 1, name: `${brokers[1].serverName} (${brokers[1].accountId})`, allocation: '1.0', brokerId: brokers[1].id }
      ]);
    }
  }, [brokers, slaves]);

  const handleStartSync = () => {
    if (!isSyncing) {
      if (!masterAccount) {
        alert("Please select a Master account to begin.");
        return;
      }
      
      const activeSlaves = slaves.filter(s => s.brokerId !== '');
      if (activeSlaves.length === 0) {
        alert("Please configure at least one active Slave Account.");
        return;
      }

      setIsSyncing(true);
      
      const masterObj = brokers.find(b => b.id === masterAccount);
      const masterLabel = masterObj ? `${masterObj.serverName} (${masterObj.accountId})` : 'Master';
      const masterType = masterObj?.accountType === 'real' ? 'REAL / LIVE' : 'DEMO';

      const initialLogs = [
        `[${new Date().toLocaleTimeString()}] 初始化 TradeSync Engine v2.4 (MVP Core)...`,
        `[${new Date().toLocaleTimeString()}] 🌎 Connected to Master Node: ${masterLabel} [Type: ${masterType}]`,
      ];

      activeSlaves.forEach((s, idx) => {
        const slaveObj = brokers.find(b => b.id === s.brokerId);
        const slaveLabel = slaveObj ? `${slaveObj.serverName} (${slaveObj.accountId})` : `Slave Node ${idx + 1}`;
        const slaveType = slaveObj?.accountType === 'real' ? 'REAL / LIVE' : 'DEMO';
        initialLogs.push(
          `[${new Date().toLocaleTimeString()}] 🔗 Replicated Node Connected [Slave #${idx + 1}]: ${slaveLabel} [Type: ${slaveType}] [Lot Multiplier: ${s.allocation}x]`
        );
      });

      initialLogs.push(`[${new Date().toLocaleTimeString()}] ⚡ Synced tunnel active. Ready! Try executing a master trade using the simulation tool below.`);
      setLogs(initialLogs);

      addSyncEngine({
        id: Math.random().toString(36).substring(7),
        masterAccountId: masterAccount,
        slaves: activeSlaves.map(s => ({ id: s.brokerId, name: s.name, allocation: s.allocation })),
        status: 'active'
      });
      window.dispatchEvent(new CustomEvent('tradesync_connected'));
    } else {
      setIsSyncing(false);
      setLogs([`[${new Date().toLocaleTimeString()}] Engine standby... ready for master connection.`]);
    }
  };

  const triggerSimulatedTrade = () => {
    if (!isSyncing || isSimulatingTrade) return;
    setIsSimulatingTrade(true);

    const masterObj = brokers.find(b => b.id === masterAccount);
    const masterLabel = masterObj ? `${masterObj.serverName} (${masterObj.accountId})` : 'Master';

    setLogs(prev => [
      ...prev,
      `---`,
      `[${new Date().toLocaleTimeString()}] 🔔 [Master Event Captured] ${testSide} order triggered on ${masterLabel} for ${testSymbol} (Volume: ${testVolume} lots)`
    ]);

    const activeSlaves = slaves.filter(s => s.brokerId !== '');

    activeSlaves.forEach((s, idx) => {
      setTimeout(() => {
        const slaveObj = brokers.find(b => b.id === s.brokerId);
        const slaveLabel = slaveObj ? `${slaveObj.serverName} (${slaveObj.accountId})` : `Slave #${idx + 1}`;
        const replicatedVolume = (parseFloat(testVolume) * parseFloat(s.allocation)).toFixed(2);
        
        setLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] ⚡ [Replicated to ${slaveObj?.accountType === 'real' ? 'REAL' : 'DEMO'}] Placed ${testSide} ${replicatedVolume} ${testSymbol} on ${slaveLabel} (Latency: ${Math.floor(Math.random() * 12) + 4}ms)`
        ]);
      }, (idx + 1) * 300);
    });

    setTimeout(() => {
      setIsSimulatingTrade(false);
      setLogs(prev => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] ✅ Sync cycle successfully propagated.`
      ]);
    }, activeSlaves.length * 300 + 100);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-5xl bg-white dark:bg-[#151516] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="p-6 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-gray-50 dark:bg-white/[0.01]">
            <div>
              <h2 className="text-2xl font-bold text-blue-600 dark:text-blue-500 flex items-center gap-2">
                 Trade Sync Engine
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Mirror your demo challenges and real accounts seamlessly inside a single terminal with customizable allocations.</p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors">
              <X size={20} className="text-gray-500" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-8 bg-[#f5f7f9] dark:bg-black/20">
            {/* Guide Steps */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#1A1A1C]/80 border border-gray-200/50 dark:border-white/5 rounded-xl p-4 shadow-sm relative overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm mb-3">1</div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-1 text-sm">Pick Master Node</h3>
                <p className="text-xs text-gray-500">Real or demo account that acts as source.</p>
              </div>
              
              <div className="bg-white dark:bg-[#1A1A1C]/80 border border-gray-200/50 dark:border-white/5 rounded-xl p-4 shadow-sm relative overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm mb-3">2</div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-1 text-sm">Add Slave Nodes</h3>
                <p className="text-xs text-gray-500">Demo challenges or real prop accounts.</p>
              </div>
              
              <div className="bg-white dark:bg-[#1A1A1C]/80 border border-gray-200/50 dark:border-white/5 rounded-xl p-4 shadow-sm relative overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm mb-3">3</div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-1 text-sm">Set Multipliers</h3>
                <p className="text-xs text-gray-500">Risk ratio (e.g. 0.5x, 2.0x of master size).</p>
              </div>
              
              <div className="bg-white dark:bg-[#1A1A1C]/80 border border-gray-200/50 dark:border-white/5 rounded-xl p-4 shadow-sm relative overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm mb-3">4</div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-1 text-sm">Sync Active</h3>
                <p className="text-xs text-gray-500">Lightning-fast direct execution tunnel.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
               {/* Setup Area */}
               <div className="space-y-6">
                 <div>
                   <h3 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2"><Server size={18} className="text-[#1e88e5]" /> Master Account</h3>
                   <select 
                     value={masterAccount}
                     onChange={e => setMasterAccount(e.target.value)}
                     className="w-full bg-white dark:bg-[#151516] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white outline-none focus:border-[#1e88e5] shadow-sm"
                   >
                     <option value="">Select Master Account...</option>
                     {brokers.map(b => (
                       <option key={b.id} value={b.id}>
                         {b.serverName} ({b.accountType === 'real' ? 'Real / Live' : 'Demo'}) - #{b.accountId} (${b.balance.toLocaleString()})
                       </option>
                     ))}
                   </select>
                 </div>
                 
                 <div>
                   <div className="flex justify-between items-center mb-3">
                     <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2"><Link size={18} className="text-[#1e88e5]" /> Slave Accounts</h3>
                     <button 
                       onClick={() => setSlaves([...slaves, { id: Date.now(), name: '', allocation: '1.0', brokerId: '' }])}
                       className="text-xs font-bold text-[#1e88e5] hover:text-[#1565c0] flex items-center gap-1 bg-blue-50 dark:bg-blue-500/10 px-2.5 py-1.5 rounded-lg"
                     >
                       <Plus size={14} /> Add Slave Account
                     </button>
                   </div>
                   
                   <div className="space-y-3">
                     {slaves.map((slave, i) => (
                       <div key={slave.id} className="flex gap-2">
                         <select 
                           value={slave.brokerId}
                           onChange={e => {
                             const selectedBroker = brokers.find(b => b.id === e.target.value);
                             const updated = slaves.map(s => s.id === slave.id ? { 
                               ...s, 
                               brokerId: e.target.value,
                               name: selectedBroker ? `${selectedBroker.serverName} (${selectedBroker.accountId})` : ''
                             } : s);
                             setSlaves(updated);
                           }}
                           className="flex-1 bg-white dark:bg-[#151516] border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-[#1e88e5] shadow-sm"
                         >
                           <option value="">Select Slave Account...</option>
                           {brokers.filter(b => b.id !== masterAccount).map(b => (
                             <option key={b.id} value={b.id}>
                               {b.serverName} ({b.accountType === 'real' ? 'Real / Live' : 'Demo'}) - #{b.accountId}
                             </option>
                           ))}
                         </select>
                         <div className="w-28 relative flex items-center">
                           <span className="absolute right-3 text-gray-500 text-xs pointer-events-none">x</span>
                           <input 
                             type="number" 
                             value={slave.allocation}
                             onChange={e => {
                               const updated = slaves.map(s => s.id === slave.id ? { ...s, allocation: e.target.value } : s);
                               setSlaves(updated);
                             }}
                             step="0.1"
                             min="0.1"
                             className="w-full bg-white dark:bg-[#151516] border border-gray-200 dark:border-white/10 rounded-xl pl-3 pr-6 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-[#1e88e5] shadow-sm text-right font-mono"
                           />
                         </div>
                         {slaves.length > 1 && (
                           <button onClick={() => setSlaves(slaves.filter(s => s.id !== slave.id))} className="px-3 hover:bg-red-50 dark:hover:bg-red-500/10 text-red-500 rounded-xl transition-colors shrink-0">
                             <X size={16} />
                           </button>
                         )}
                       </div>
                     ))}
                   </div>
                 </div>
               </div>

               {/* System Log Console */}
               <div className="flex flex-col bg-gray-950 rounded-xl border border-white/10 text-gray-300 font-mono text-xs relative overflow-hidden shadow-inner h-[320px]">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500"></div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-black/40">
                    <span className="flex items-center gap-2 font-bold text-gray-400">
                      <Activity size={14} className={isSyncing ? "text-emerald-400 animate-pulse" : "text-gray-500"} /> 
                      Execution Console Log
                    </span>
                    {isSyncing && (
                      <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-sans font-bold tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        LIVE
                      </span>
                    )}
                  </div>
                  
                  <div className="flex-1 p-4 overflow-y-auto space-y-1.5 custom-scrollbar font-mono text-gray-300">
                    {logs.map((log, idx) => (
                      <div key={idx} className={clsx(
                        log.startsWith('---') ? 'opacity-30 my-1' : '',
                        log.includes('🚀') ? 'text-blue-400 font-bold' : '',
                        log.includes('⚡') ? 'text-emerald-400/90' : '',
                        log.includes('✅') ? 'text-teal-400 font-bold' : '',
                        log.includes('🔗') ? 'text-indigo-300' : '',
                        log.includes('Engine standby') ? 'opacity-50' : ''
                      )}>
                        {log}
                      </div>
                    ))}
                  </div>

                  {/* Simulator Trigger panel */}
                  {isSyncing && (
                    <div className="p-3 bg-black/60 border-t border-white/10 flex flex-col gap-2 font-sans">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Test Execution Sandbox</div>
                      <div className="flex gap-2 items-center">
                        <select 
                          value={testSymbol}
                          onChange={e => setTestSymbol(e.target.value)}
                          className="bg-[#1A1A1C] border border-white/10 rounded px-2 py-1 text-xs outline-none text-white focus:border-blue-500"
                        >
                          <option value="EURUSD">EUR/USD (Forex)</option>
                          <option value="XAUUSD">XAU/USD (Gold)</option>
                          <option value="BTCUSD">BTC/USD (Crypto)</option>
                          <option value="GBPUSD">GBP/USD (Forex)</option>
                        </select>

                        <select 
                          value={testSide}
                          onChange={e => setTestSide(e.target.value as any)}
                          className="bg-[#1A1A1C] border border-white/10 rounded px-2 py-1 text-xs outline-none text-white focus:border-blue-500"
                        >
                          <option value="BUY">BUY</option>
                          <option value="SELL">SELL</option>
                        </select>

                        <div className="flex items-center gap-1 bg-[#1A1A1C] border border-white/10 rounded px-2 py-1 text-xs">
                          <span className="text-gray-500">Lot</span>
                          <input 
                            type="number" 
                            step="0.1" 
                            min="0.1"
                            value={testVolume} 
                            onChange={e => setTestVolume(e.target.value)}
                            className="bg-transparent text-white w-10 text-center outline-none"
                          />
                        </div>

                        <button
                          onClick={triggerSimulatedTrade}
                          disabled={isSimulatingTrade}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded py-1 px-3 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <Play size={12} /> Send Trade
                        </button>
                      </div>
                    </div>
                  )}
               </div>
            </div>
          </div>
          
          <div className="p-4 border-t border-gray-100 dark:border-white/5 bg-white dark:bg-[#151516] flex justify-end gap-3 rounded-b-2xl">
            <button onClick={onClose} className="px-5 py-2.5 rounded-xl font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
              Close
            </button>
            <button 
              onClick={handleStartSync} 
              className={clsx(
                "px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg flex items-center gap-2",
                isSyncing 
                  ? "bg-red-500 hover:bg-red-600 shadow-red-500/20 text-white" 
                  : "bg-[#1e88e5] hover:bg-[#1565c0] shadow-blue-500/20 text-white"
              )}
            >
              {isSyncing ? <><X size={18} /> Stop Sync Engine</> : <><Play size={18} /> Start Syncing</>}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
