import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, getDocs, getDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Trade, DailySentiment, Task } from './types';
import { onAuthStateChanged } from 'firebase/auth';
import { INITIAL_MOCK_TRADES, INITIAL_MOCK_SENTIMENTS, INITIAL_MOCK_TASKS } from './mockData';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function useFirestore() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [sentiments, setSentiments] = useState<Record<string, DailySentiment>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [smcSettings, setSmcSettings] = useState<{ activeAsset: string, activeTimeframe: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeTrades: () => void;
    let unsubscribeSentiments: () => void;
    let unsubscribeTasks: () => void;
    let unsubscribeSmc: () => void;

    const handleAuthChange = (user: any, isGuest: boolean) => {
      if (isGuest) {
        setLoading(true);
        const localTrades = localStorage.getItem('tradewhale_guest_trades');
        const localSentiments = localStorage.getItem('tradewhale_guest_sentiments');
        const localTasks = localStorage.getItem('tradewhale_guest_tasks');
        const localSmc = localStorage.getItem('tradewhale_guest_smc');

        if (localTrades) {
          setTrades(JSON.parse(localTrades));
        } else {
          setTrades(INITIAL_MOCK_TRADES);
          localStorage.setItem('tradewhale_guest_trades', JSON.stringify(INITIAL_MOCK_TRADES));
        }

        if (localSentiments) {
          setSentiments(JSON.parse(localSentiments));
        } else {
          setSentiments(INITIAL_MOCK_SENTIMENTS);
          localStorage.setItem('tradewhale_guest_sentiments', JSON.stringify(INITIAL_MOCK_SENTIMENTS));
        }

        if (localTasks) {
          setTasks(JSON.parse(localTasks));
        } else {
          setTasks(INITIAL_MOCK_TASKS);
          localStorage.setItem('tradewhale_guest_tasks', JSON.stringify(INITIAL_MOCK_TASKS));
        }

        if (localSmc) {
          setSmcSettings(JSON.parse(localSmc));
        } else {
          const defaultSmc = { activeAsset: 'BTC/USDT', activeTimeframe: '15m' };
          setSmcSettings(defaultSmc);
          localStorage.setItem('tradewhale_guest_smc', JSON.stringify(defaultSmc));
        }
        setLoading(false);
      } else if (user) {
        setLoading(true);

        // Immediate cache loading for instant offline and loading-free user experience
        const cachedTrades = localStorage.getItem(`tradewhale_cache_trades_${user.uid}`);
        const cachedSentiments = localStorage.getItem(`tradewhale_cache_sentiments_${user.uid}`);
        const cachedTasks = localStorage.getItem(`tradewhale_cache_tasks_${user.uid}`);
        const cachedSmc = localStorage.getItem(`tradewhale_cache_smc_${user.uid}`);

        if (cachedTrades) {
          try { setTrades(JSON.parse(cachedTrades)); } catch (e) { setTrades(INITIAL_MOCK_TRADES); }
        } else {
          setTrades(INITIAL_MOCK_TRADES);
        }

        if (cachedSentiments) {
          try { setSentiments(JSON.parse(cachedSentiments)); } catch (e) { setSentiments(INITIAL_MOCK_SENTIMENTS); }
        } else {
          setSentiments(INITIAL_MOCK_SENTIMENTS);
        }

        if (cachedTasks) {
          try { setTasks(JSON.parse(cachedTasks)); } catch (e) { setTasks(INITIAL_MOCK_TASKS); }
        } else {
          setTasks(INITIAL_MOCK_TASKS);
        }

        if (cachedSmc) {
          try { setSmcSettings(JSON.parse(cachedSmc)); } catch (e) { setSmcSettings({ activeAsset: 'BTC/USDT', activeTimeframe: '15m' }); }
        } else {
          setSmcSettings({ activeAsset: 'BTC/USDT', activeTimeframe: '15m' });
        }

        let fetchesComplete = 0;
        const checkReady = () => {
          fetchesComplete++;
          if (fetchesComplete >= 4) setLoading(false);
        };

        const smcRef = doc(db, `users/${user.uid}/smc_settings/default`);
        unsubscribeSmc = onSnapshot(smcRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = {
               activeAsset: snapshot.data().activeAsset,
               activeTimeframe: snapshot.data().activeTimeframe
            };
            setSmcSettings(data);
            localStorage.setItem(`tradewhale_cache_smc_${user.uid}`, JSON.stringify(data));
          }
          checkReady();
        }, (error) => {
          console.warn("Firestore SMC settings error, using local cache:", error);
          checkReady();
        });

        const tradesRef = collection(db, `users/${user.uid}/trades`);
        unsubscribeTrades = onSnapshot(query(tradesRef, where('userId', '==', user.uid)), (snapshot) => {
          const fetchedTrades: Trade[] = [];
          snapshot.forEach((d) => {
            fetchedTrades.push({ id: d.id, ...d.data() } as Trade);
          });
          setTrades(fetchedTrades);
          localStorage.setItem(`tradewhale_cache_trades_${user.uid}`, JSON.stringify(fetchedTrades));
          checkReady();
        }, (error) => {
          console.warn("Firestore trades error, using local cache:", error);
          checkReady();
        });

        const sentimentsRef = collection(db, `users/${user.uid}/sentiments`);
        unsubscribeSentiments = onSnapshot(query(sentimentsRef, where('userId', '==', user.uid)), (snapshot) => {
          const fetchedSentiments: Record<string, DailySentiment> = {};
          snapshot.forEach((d) => {
            const data = d.data() as DailySentiment;
            fetchedSentiments[data.date] = data;
          });
          setSentiments(fetchedSentiments);
          localStorage.setItem(`tradewhale_cache_sentiments_${user.uid}`, JSON.stringify(fetchedSentiments));
          checkReady();
        }, (error) => {
          console.warn("Firestore sentiments error, using local cache:", error);
          checkReady();
        });
          
        const tasksRef = collection(db, `users/${user.uid}/tasks`);
        unsubscribeTasks = onSnapshot(query(tasksRef, where('userId', '==', user.uid)), (taskSnapshot) => {
          const fetchedTasks: Task[] = [];
          taskSnapshot.forEach((d) => {
             fetchedTasks.push({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate()?.toISOString() || d.data().createdAt } as unknown as Task);
          });
          setTasks(fetchedTasks);
          localStorage.setItem(`tradewhale_cache_tasks_${user.uid}`, JSON.stringify(fetchedTasks));
          checkReady();
        }, (error) => {
          console.warn("Firestore tasks error, using local cache:", error);
          checkReady();
        });

      } else {
        setTrades([]);
        setSentiments({});
        setTasks([]);
        setSmcSettings(null);
        setLoading(false);
        if (unsubscribeTrades) unsubscribeTrades();
        if (unsubscribeSentiments) unsubscribeSentiments();
        if (unsubscribeTasks) unsubscribeTasks();
        if (unsubscribeSmc) unsubscribeSmc();
      }
    };

    const checkState = () => {
      const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
      if (isGuest) {
        handleAuthChange(null, true);
      }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
      if (!isGuest) {
        handleAuthChange(user, false);
      }
    });

    checkState();

    const handleAuthEvent = () => {
      checkState();
    };
    window.addEventListener('auth_state_changed', handleAuthEvent);

    return () => {
      unsubscribeAuth();
      window.removeEventListener('auth_state_changed', handleAuthEvent);
      if (unsubscribeTrades) unsubscribeTrades();
      if (unsubscribeSentiments) unsubscribeSentiments();
      if (unsubscribeTasks) unsubscribeTasks();
      if (unsubscribeSmc) unsubscribeSmc();
    };
  }, []);

  const getUserId = () => {
    if (auth.currentUser?.uid) return auth.currentUser.uid;
    const cachedUserStr = localStorage.getItem('tradewhale_cached_user');
    if (cachedUserStr) {
      try {
        return JSON.parse(cachedUserStr).uid;
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  const addTrade = async (trade: Trade) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTrades = localStorage.getItem('tradewhale_guest_trades');
      const tradesList: Trade[] = localTrades ? JSON.parse(localTrades) : [];
      const updated = [trade, ...tradesList];
      setTrades(updated);
      localStorage.setItem('tradewhale_guest_trades', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTrades((prev) => {
      const updated = [trade, ...prev];
      localStorage.setItem(`tradewhale_cache_trades_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const tradeRef = doc(db, `users/${auth.currentUser.uid}/trades`, trade.id);
        await setDoc(tradeRef, {
          ...trade,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore write deferred (offline mode):", error);
      }
    }
  };

  const updateTrade = async (trade: Trade) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTrades = localStorage.getItem('tradewhale_guest_trades');
      const tradesList: Trade[] = localTrades ? JSON.parse(localTrades) : [];
      const updated = tradesList.map(t => t.id === trade.id ? trade : t);
      setTrades(updated);
      localStorage.setItem('tradewhale_guest_trades', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTrades((prev) => {
      const updated = prev.map(t => t.id === trade.id ? trade : t);
      localStorage.setItem(`tradewhale_cache_trades_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const tradeRef = doc(db, `users/${auth.currentUser.uid}/trades`, trade.id);
        const { id, userId, createdAt, ...updateData } = trade as any;
        await updateDoc(tradeRef, {
          ...updateData,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore update deferred (offline mode):", error);
      }
    }
  };

  const deleteTrade = async (id: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTrades = localStorage.getItem('tradewhale_guest_trades');
      const tradesList: Trade[] = localTrades ? JSON.parse(localTrades) : [];
      const updated = tradesList.filter(t => t.id !== id);
      setTrades(updated);
      localStorage.setItem('tradewhale_guest_trades', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTrades((prev) => {
      const updated = prev.filter(t => t.id !== id);
      localStorage.setItem(`tradewhale_cache_trades_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const tradeRef = doc(db, `users/${auth.currentUser.uid}/trades`, id);
        await deleteDoc(tradeRef);
      } catch (error) {
        console.warn("Firestore delete deferred (offline mode):", error);
      }
    }
  };

  const addSentiment = async (sentiment: DailySentiment) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localSentiments = localStorage.getItem('tradewhale_guest_sentiments');
      const sentimentsMap: Record<string, DailySentiment> = localSentiments ? JSON.parse(localSentiments) : {};
      sentimentsMap[sentiment.date] = sentiment;
      setSentiments({ ...sentimentsMap });
      localStorage.setItem('tradewhale_guest_sentiments', JSON.stringify(sentimentsMap));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setSentiments((prev) => {
      const updated = { ...prev, [sentiment.date]: sentiment };
      localStorage.setItem(`tradewhale_cache_sentiments_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const sentimentRef = doc(db, `users/${auth.currentUser.uid}/sentiments`, sentiment.date);
        await setDoc(sentimentRef, {
          ...sentiment,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore sentiment write deferred (offline mode):", error);
      }
    }
  };

  const addTask = async (task: Task) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTasks = localStorage.getItem('tradewhale_guest_tasks');
      const tasksList: Task[] = localTasks ? JSON.parse(localTasks) : [];
      const updated = [...tasksList, task];
      setTasks(updated);
      localStorage.setItem('tradewhale_guest_tasks', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTasks((prev) => {
      const updated = [...prev, task];
      localStorage.setItem(`tradewhale_cache_tasks_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const { id, createdAt, ...data } = task;
        const taskRef = doc(db, `users/${auth.currentUser.uid}/tasks`, id);
        await setDoc(taskRef, {
          ...data,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore task write deferred (offline mode):", error);
      }
    }
  };

  const updateTask = async (task: Task) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTasks = localStorage.getItem('tradewhale_guest_tasks');
      const tasksList: Task[] = localTasks ? JSON.parse(localTasks) : [];
      const updated = tasksList.map(t => t.id === task.id ? task : t);
      setTasks(updated);
      localStorage.setItem('tradewhale_guest_tasks', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTasks((prev) => {
      const updated = prev.map(t => t.id === task.id ? task : t);
      localStorage.setItem(`tradewhale_cache_tasks_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const { id, userId, createdAt, ...updateData } = task as any;
        const taskRef = doc(db, `users/${auth.currentUser.uid}/tasks`, id);
        await updateDoc(taskRef, {
          ...updateData,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore task update deferred (offline mode):", error);
      }
    }
  };

  const deleteTask = async (id: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localTasks = localStorage.getItem('tradewhale_guest_tasks');
      const tasksList: Task[] = localTasks ? JSON.parse(localTasks) : [];
      const updated = tasksList.filter(t => t.id !== id);
      setTasks(updated);
      localStorage.setItem('tradewhale_guest_tasks', JSON.stringify(updated));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    setTasks((prev) => {
      const updated = prev.filter(t => t.id !== id);
      localStorage.setItem(`tradewhale_cache_tasks_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const taskRef = doc(db, `users/${auth.currentUser.uid}/tasks`, id);
        await deleteDoc(taskRef);
      } catch (error) {
         console.warn("Firestore task delete deferred (offline mode):", error);
      }
    }
  };

  const updateSmcSettings = async (activeAsset: string, activeTimeframe: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const newSettings = { activeAsset, activeTimeframe };
      setSmcSettings(newSettings);
      localStorage.setItem('tradewhale_guest_smc', JSON.stringify(newSettings));
      return;
    }
    const uid = getUserId();
    if (!uid) return;

    const newSettings = { activeAsset, activeTimeframe };
    setSmcSettings(newSettings);
    localStorage.setItem(`tradewhale_cache_smc_${uid}`, JSON.stringify(newSettings));

    if (auth.currentUser && navigator.onLine) {
      try {
        const smcRef = doc(db, `users/${auth.currentUser.uid}/smc_settings/default`);
        
        const docSnap = await getDoc(smcRef);
        if (docSnap.exists()) {
          await updateDoc(smcRef, {
            activeAsset,
            activeTimeframe,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(smcRef, {
            userId: auth.currentUser.uid,
            activeAsset,
            activeTimeframe,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        console.warn("Firestore SMC update deferred (offline mode):", error);
      }
    }
  };

  return {
    trades,
    sentiments,
    tasks,
    smcSettings,
    loading,
    addTrade,
    updateTrade,
    deleteTrade,
    addSentiment,
    addTask,
    updateTask,
    deleteTask,
    updateSmcSettings
  };
}
