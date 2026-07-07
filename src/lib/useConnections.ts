import { useState, useEffect, useCallback } from 'react';

export interface BrokerConnection {
  id: string;
  platformId: string;
  serverName: string;
  accountId: string;
  status: 'connected' | 'syncing' | 'error';
  balance: number;
  equity: number;
  margin: number;
  freeMargin: number;
  connectedAt: string;
  accountType?: 'real' | 'demo';
}

export interface SyncEngine {
  id: string;
  masterAccountId: string;
  slaves: { id: string; name: string; allocation: string }[];
  status: 'active' | 'paused';
}

export function useConnections() {
  const [brokers, setBrokers] = useState<BrokerConnection[]>([]);
  const [syncEngines, setSyncEngines] = useState<SyncEngine[]>([]);

  const loadFromStorage = useCallback(() => {
    let savedBrokers = localStorage.getItem('__tr_brokers');
    let savedEngines = localStorage.getItem('__tr_engines');
    
    if (!savedBrokers) {
      const initialBrokers: BrokerConnection[] = [
        {
          id: 'acc_1',
          platformId: 'mt4',
          serverName: 'VTMarkets-Live',
          accountId: '109438',
          status: 'connected',
          balance: 15420.50,
          equity: 15420.50,
          margin: 0,
          freeMargin: 15420.50,
          connectedAt: new Date().toISOString(),
          accountType: 'real'
        },
        {
          id: 'acc_2',
          platformId: 'mt5',
          serverName: 'FTMO-Server',
          accountId: '492301',
          status: 'connected',
          balance: 100000.00,
          equity: 100150.00,
          margin: 1200,
          freeMargin: 98950.00,
          connectedAt: new Date().toISOString(),
          accountType: 'demo'
        },
        {
          id: 'acc_3',
          platformId: 'bybit',
          serverName: 'Bybit Mainnet',
          accountId: 'bybit_real_823',
          status: 'connected',
          balance: 8250.00,
          equity: 8250.00,
          margin: 0,
          freeMargin: 8250.00,
          connectedAt: new Date().toISOString(),
          accountType: 'real'
        },
        {
          id: 'acc_4',
          platformId: 'ctrader',
          serverName: 'FundingPips-Demo',
          accountId: '89231',
          status: 'connected',
          balance: 50000.00,
          equity: 50000.00,
          margin: 0,
          freeMargin: 50000.00,
          connectedAt: new Date().toISOString(),
          accountType: 'demo'
        }
      ];
      localStorage.setItem('__tr_brokers', JSON.stringify(initialBrokers));
      savedBrokers = JSON.stringify(initialBrokers);
    }
    
    if (!savedEngines) {
      const initialEngines: SyncEngine[] = [
        {
          id: 'engine_1',
          masterAccountId: 'acc_1', // Live master account
          slaves: [
            { id: 'acc_2', name: 'FTMO Challenge (#492301)', allocation: '1.0' },
            { id: 'acc_4', name: 'FundingPips-Demo (#89231)', allocation: '0.5' }
          ],
          status: 'active'
        }
      ];
      localStorage.setItem('__tr_engines', JSON.stringify(initialEngines));
      savedEngines = JSON.stringify(initialEngines);
    }

    setBrokers(JSON.parse(savedBrokers));
    setSyncEngines(JSON.parse(savedEngines || '[]'));
  }, []);

  useEffect(() => {
    loadFromStorage();
    const handleUpdate = () => loadFromStorage();
    window.addEventListener('__tr_update', handleUpdate);
    return () => window.removeEventListener('__tr_update', handleUpdate);
  }, [loadFromStorage]);

  const addBroker = (b: BrokerConnection) => {
    const saved = localStorage.getItem('__tr_brokers');
    const current = saved ? JSON.parse(saved) : [];
    const next = [...current, b];
    localStorage.setItem('__tr_brokers', JSON.stringify(next));
    window.dispatchEvent(new Event('__tr_update'));
  };
  
  const removeBroker = (id: string) => {
    const saved = localStorage.getItem('__tr_brokers');
    const current = saved ? JSON.parse(saved) : [];
    const next = current.filter((x: BrokerConnection) => x.id !== id);
    localStorage.setItem('__tr_brokers', JSON.stringify(next));
    window.dispatchEvent(new Event('__tr_update'));
  };

  const addSyncEngine = (e: SyncEngine) => {
    const saved = localStorage.getItem('__tr_engines');
    const current = saved ? JSON.parse(saved) : [];
    const next = [...current, e];
    localStorage.setItem('__tr_engines', JSON.stringify(next));
    window.dispatchEvent(new Event('__tr_update'));
  };
  
  const removeSyncEngine = (id: string) => {
    const saved = localStorage.getItem('__tr_engines');
    const current = saved ? JSON.parse(saved) : [];
    const next = current.filter((x: SyncEngine) => x.id !== id);
    localStorage.setItem('__tr_engines', JSON.stringify(next));
    window.dispatchEvent(new Event('__tr_update'));
  };

  const toggleSyncEngine = (id: string) => {
    const saved = localStorage.getItem('__tr_engines');
    const current = saved ? JSON.parse(saved) : [];
    const next = current.map((x: SyncEngine) => x.id === id ? { ...x, status: x.status === 'active' ? 'paused' : 'active' as any } : x);
    localStorage.setItem('__tr_engines', JSON.stringify(next));
    window.dispatchEvent(new Event('__tr_update'));
  }

  return { brokers, addBroker, removeBroker, syncEngines, addSyncEngine, removeSyncEngine, toggleSyncEngine };
}
