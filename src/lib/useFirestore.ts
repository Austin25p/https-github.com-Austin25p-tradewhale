import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Trade, DailySentiment, Task, StrategyProfile, PriceAlert, UserGamification } from './types';
import { onAuthStateChanged } from 'firebase/auth';
import { INITIAL_MOCK_TRADES, INITIAL_MOCK_SENTIMENTS, INITIAL_MOCK_TASKS, INITIAL_MOCK_STRATEGY_PROFILES } from './mockData';

export function useFirestore() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [sentiments, setSentiments] = useState<Record<string, DailySentiment>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [smcSettings, setSmcSettings] = useState<{ activeAsset: string, activeTimeframe: string } | null>(null);
  const [strategyProfiles, setStrategyProfiles] = useState<StrategyProfile[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [gamification, setGamification] = useState<UserGamification>({
    id: 'status',
    userId: '',
    xp: 0,
    level: 1,
    whaleTokens: 10,
    currentStreak: 0,
    longestStreak: 0,
    lastClaimedDate: '',
    unlockedAchievements: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeTrades: () => void;
    let unsubscribeSentiments: () => void;
    let unsubscribeTasks: () => void;
    let unsubscribeSmc: () => void;
    let unsubscribeProfiles: () => void;
    let unsubscribeAlerts: () => void;
    let unsubscribeGamification: () => void;

    const handleAuthChange = async (currentUser: any, isGuest: boolean) => {
      // Cleanup all existing listeners first
      if (unsubscribeTrades) unsubscribeTrades();
      if (unsubscribeSentiments) unsubscribeSentiments();
      if (unsubscribeTasks) unsubscribeTasks();
      if (unsubscribeSmc) unsubscribeSmc();
      if (unsubscribeProfiles) unsubscribeProfiles();
      if (unsubscribeAlerts) unsubscribeAlerts();
      if (unsubscribeGamification) unsubscribeGamification();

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

        const localProfiles = localStorage.getItem('tradewhale_guest_strategy_profiles');
        if (localProfiles) {
          setStrategyProfiles(JSON.parse(localProfiles));
        } else {
          setStrategyProfiles(INITIAL_MOCK_STRATEGY_PROFILES);
          localStorage.setItem('tradewhale_guest_strategy_profiles', JSON.stringify(INITIAL_MOCK_STRATEGY_PROFILES));
        }

        const localAlerts = localStorage.getItem('tradewhale_guest_price_alerts');
        if (localAlerts) {
          setPriceAlerts(JSON.parse(localAlerts));
        } else {
          setPriceAlerts([]);
        }

        const localGamification = localStorage.getItem('tradewhale_guest_gamification');
        if (localGamification) {
          setGamification(JSON.parse(localGamification));
        } else {
          const defaultGamification: UserGamification = {
            id: 'status',
            userId: 'guest',
            xp: 150,
            level: 1,
            whaleTokens: 25,
            currentStreak: 0,
            longestStreak: 0,
            lastClaimedDate: '',
            unlockedAchievements: []
          };
          setGamification(defaultGamification);
          localStorage.setItem('tradewhale_guest_gamification', JSON.stringify(defaultGamification));
        }

        setLoading(false);
      } else if (currentUser) {
        // --- FIREBASE SYNC ADAPTER ---
        setLoading(true);

        const cachedTrades = localStorage.getItem(`tradewhale_cache_trades_${currentUser.uid}`);
        const cachedSentiments = localStorage.getItem(`tradewhale_cache_sentiments_${currentUser.uid}`);
        const cachedTasks = localStorage.getItem(`tradewhale_cache_tasks_${currentUser.uid}`);
        const cachedSmc = localStorage.getItem(`tradewhale_cache_smc_${currentUser.uid}`);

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

        const cachedProfiles = localStorage.getItem(`tradewhale_cache_profiles_${currentUser.uid}`);
        if (cachedProfiles) {
          try { setStrategyProfiles(JSON.parse(cachedProfiles)); } catch (e) { setStrategyProfiles(INITIAL_MOCK_STRATEGY_PROFILES); }
        } else {
          setStrategyProfiles(INITIAL_MOCK_STRATEGY_PROFILES);
        }

        const cachedAlerts = localStorage.getItem(`tradewhale_cache_alerts_${currentUser.uid}`);
        if (cachedAlerts) {
          try { setPriceAlerts(JSON.parse(cachedAlerts)); } catch (e) { setPriceAlerts([]); }
        } else {
          setPriceAlerts([]);
        }

        const cachedGamification = localStorage.getItem(`tradewhale_cache_gamification_${currentUser.uid}`);
        if (cachedGamification) {
          try { setGamification(JSON.parse(cachedGamification)); } catch (e) { 
            setGamification({ id: 'status', userId: currentUser.uid, xp: 150, level: 1, whaleTokens: 25, currentStreak: 0, longestStreak: 0, lastClaimedDate: '', unlockedAchievements: [] });
          }
        } else {
          setGamification({ id: 'status', userId: currentUser.uid, xp: 150, level: 1, whaleTokens: 25, currentStreak: 0, longestStreak: 0, lastClaimedDate: '', unlockedAchievements: [] });
        }

        let fetchesComplete = 0;
        const checkReady = () => {
          fetchesComplete++;
          if (fetchesComplete >= 7) setLoading(false);
        };

        const smcRef = doc(db, `users/${currentUser.uid}/smc_settings/default`);
        unsubscribeSmc = onSnapshot(smcRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = {
               activeAsset: snapshot.data().activeAsset,
               activeTimeframe: snapshot.data().activeTimeframe
            };
            setSmcSettings(data);
            localStorage.setItem(`tradewhale_cache_smc_${currentUser.uid}`, JSON.stringify(data));
          }
          checkReady();
        }, (error) => {
          console.warn("Firestore SMC settings error, using local cache:", error);
          checkReady();
        });

        const tradesRef = collection(db, `users/${currentUser.uid}/trades`);
        unsubscribeTrades = onSnapshot(query(tradesRef, where('userId', '==', currentUser.uid)), (snapshot) => {
          const fetchedTrades: Trade[] = [];
          snapshot.forEach((d) => {
            fetchedTrades.push({ id: d.id, ...d.data() } as Trade);
          });
          setTrades(fetchedTrades);
          localStorage.setItem(`tradewhale_cache_trades_${currentUser.uid}`, JSON.stringify(fetchedTrades));
          checkReady();
        }, (error) => {
          console.warn("Firestore trades error, using local cache:", error);
          checkReady();
        });

        const sentimentsRef = collection(db, `users/${currentUser.uid}/sentiments`);
        unsubscribeSentiments = onSnapshot(query(sentimentsRef, where('userId', '==', currentUser.uid)), (snapshot) => {
          const fetchedSentiments: Record<string, DailySentiment> = {};
          snapshot.forEach((d) => {
            const data = d.data() as DailySentiment;
            fetchedSentiments[data.date] = data;
          });
          setSentiments(fetchedSentiments);
          localStorage.setItem(`tradewhale_cache_sentiments_${currentUser.uid}`, JSON.stringify(fetchedSentiments));
          checkReady();
        }, (error) => {
          console.warn("Firestore sentiments error, using local cache:", error);
          checkReady();
        });
          
        const tasksRef = collection(db, `users/${currentUser.uid}/tasks`);
        unsubscribeTasks = onSnapshot(query(tasksRef, where('userId', '==', currentUser.uid)), (taskSnapshot) => {
          const fetchedTasks: Task[] = [];
          taskSnapshot.forEach((d) => {
             fetchedTasks.push({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate()?.toISOString() || d.data().createdAt } as unknown as Task);
          });
          setTasks(fetchedTasks);
          localStorage.setItem(`tradewhale_cache_tasks_${currentUser.uid}`, JSON.stringify(fetchedTasks));
          checkReady();
        }, (error) => {
          console.warn("Firestore tasks error, using local cache:", error);
          checkReady();
        });

        const profilesRef = collection(db, `users/${currentUser.uid}/strategy_profiles`);
        unsubscribeProfiles = onSnapshot(query(profilesRef, where('userId', '==', currentUser.uid)), (snapshot) => {
          const fetchedProfiles: StrategyProfile[] = [];
          snapshot.forEach((d) => {
            const data = d.data();
            fetchedProfiles.push({
              id: d.id,
              userId: data.userId,
              profileName: data.profileName,
              conceptType: data.conceptType,
              entryConditions: data.entryConditions || [],
              exitConditions: data.exitConditions || [],
              riskRewardRatio: Number(data.riskRewardRatio || 0),
              riskPerTradePercent: Number(data.riskPerTradePercent || 0),
              maxDailyDrawdown: Number(data.maxDailyDrawdown || 0),
              isActive: !!data.isActive,
              notes: data.notes || '',
              createdAt: data.createdAt?.toDate()?.toISOString() || data.createdAt,
              updatedAt: data.updatedAt?.toDate()?.toISOString() || data.updatedAt,
            } as StrategyProfile);
          });
          setStrategyProfiles(fetchedProfiles);
          localStorage.setItem(`tradewhale_cache_profiles_${currentUser.uid}`, JSON.stringify(fetchedProfiles));
          checkReady();
        }, (error) => {
          console.warn("Firestore strategy profiles error, using local cache:", error);
          checkReady();
        });

        const alertsRef = collection(db, `users/${currentUser.uid}/price_alerts`);
        unsubscribeAlerts = onSnapshot(query(alertsRef, where('userId', '==', currentUser.uid)), (snapshot) => {
          const fetchedAlerts: PriceAlert[] = [];
          snapshot.forEach((d) => {
            const data = d.data();
            fetchedAlerts.push({
              id: d.id,
              userId: data.userId,
              symbol: data.symbol,
              condition: data.condition as 'above' | 'below',
              targetPrice: Number(data.targetPrice || 0),
              isTriggered: !!data.isTriggered,
              notes: data.notes || '',
              createdAt: data.createdAt?.toDate()?.toISOString() || data.createdAt,
              updatedAt: data.updatedAt?.toDate()?.toISOString() || data.updatedAt,
            } as PriceAlert);
          });
          setPriceAlerts(fetchedAlerts);
          localStorage.setItem(`tradewhale_cache_alerts_${currentUser.uid}`, JSON.stringify(fetchedAlerts));
          checkReady();
        }, (error) => {
          console.warn("Firestore price alerts listener error, using cache:", error);
          checkReady();
        });

        const gamificationRef = doc(db, `users/${currentUser.uid}/gamification/status`);
        unsubscribeGamification = onSnapshot(gamificationRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = { id: snapshot.id, ...snapshot.data() } as UserGamification;
            setGamification(data);
            localStorage.setItem(`tradewhale_cache_gamification_${currentUser.uid}`, JSON.stringify(data));
          } else {
            const defaultGamification: UserGamification = {
              id: 'status',
              userId: currentUser.uid,
              xp: 150,
              level: 1,
              whaleTokens: 25,
              currentStreak: 0,
              longestStreak: 0,
              lastClaimedDate: '',
              unlockedAchievements: []
            };
            setDoc(gamificationRef, {
              ...defaultGamification,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            }).catch(e => console.warn("Could not write initial gamification:", e));
          }
          checkReady();
        }, (error) => {
          console.warn("Firestore gamification error, using local cache:", error);
          checkReady();
        });

      } else {
        setTrades([]);
        setSentiments({});
        setTasks([]);
        setSmcSettings(null);
        setStrategyProfiles([]);
        setPriceAlerts([]);
        setGamification({
          id: 'status',
          userId: '',
          xp: 0,
          level: 1,
          whaleTokens: 0,
          currentStreak: 0,
          longestStreak: 0,
          lastClaimedDate: '',
          unlockedAchievements: []
        });
        setLoading(false);
      }
    };

    const checkState = () => {
      const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
      const cachedUserStr = localStorage.getItem('tradewhale_cached_user');

      if (isGuest) {
        handleAuthChange(null, true);
      } else if (auth.currentUser) {
        handleAuthChange(auth.currentUser, false);
      } else if (cachedUserStr) {
        try {
          const cached = JSON.parse(cachedUserStr);
          handleAuthChange({ uid: cached.uid, email: cached.email }, false);
        } catch (e) {
          handleAuthChange(null, false);
        }
      } else {
        handleAuthChange(null, false);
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
      if (unsubscribeProfiles) unsubscribeProfiles();
      if (unsubscribeAlerts) unsubscribeAlerts();
      if (unsubscribeGamification) unsubscribeGamification();
    };
  }, []);

  const getUserId = () => {
    if (auth.currentUser?.uid) return auth.currentUser.uid;
    const cachedUserStr = localStorage.getItem('tradewhale_cached_user');
    if (cachedUserStr) {
      try { return JSON.parse(cachedUserStr).uid; } catch (e) { return null; }
    }
    return null;
  };

  // --- WRITE / MUTATION ACTIONS ---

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

    // Optimistic state update
    setTrades((prev) => {
      const updated = [trade, ...prev.filter(t => t.id !== trade.id)];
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
        console.warn("Firestore write deferred:", error);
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
        console.warn("Firestore update deferred:", error);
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
        console.warn("Firestore delete deferred:", error);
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
        console.warn("Firestore sentiment write deferred:", error);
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
      const updated = [...prev.filter(t => t.id !== task.id), task];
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
        console.warn("Firestore task write deferred:", error);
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
        console.warn("Firestore task update deferred:", error);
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
         console.warn("Firestore task delete deferred:", error);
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
        console.warn("Firestore SMC update deferred:", error);
      }
    }
  };

  const addStrategyProfile = async (profile: StrategyProfile) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localProfiles = localStorage.getItem('tradewhale_guest_strategy_profiles');
      const profilesList: StrategyProfile[] = localProfiles ? JSON.parse(localProfiles) : [];
      const updated = [...profilesList.filter(p => p.id !== profile.id), profile];
      setStrategyProfiles(updated);
      localStorage.setItem('tradewhale_guest_strategy_profiles', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    // Optimistic state update
    setStrategyProfiles((prev) => {
      const updated = [...prev.filter(p => p.id !== profile.id), profile];
      localStorage.setItem(`tradewhale_cache_profiles_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const profileRef = doc(db, `users/${auth.currentUser.uid}/strategy_profiles`, profile.id);
        await setDoc(profileRef, {
          ...profile,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore write strategy profile deferred:", error);
      }
    }
  };

  const updateStrategyProfile = async (id: string, updates: Partial<StrategyProfile>) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localProfiles = localStorage.getItem('tradewhale_guest_strategy_profiles');
      const profilesList: StrategyProfile[] = localProfiles ? JSON.parse(localProfiles) : [];
      const updated = profilesList.map(p => p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p);
      setStrategyProfiles(updated);
      localStorage.setItem('tradewhale_guest_strategy_profiles', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setStrategyProfiles((prev) => {
      const updated = prev.map(p => p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p);
      localStorage.setItem(`tradewhale_cache_profiles_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const profileRef = doc(db, `users/${auth.currentUser.uid}/strategy_profiles`, id);
        await updateDoc(profileRef, {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore update strategy profile deferred:", error);
      }
    }
  };

  const deleteStrategyProfile = async (id: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localProfiles = localStorage.getItem('tradewhale_guest_strategy_profiles');
      const profilesList: StrategyProfile[] = localProfiles ? JSON.parse(localProfiles) : [];
      const updated = profilesList.filter(p => p.id !== id);
      setStrategyProfiles(updated);
      localStorage.setItem('tradewhale_guest_strategy_profiles', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setStrategyProfiles((prev) => {
      const updated = prev.filter(p => p.id !== id);
      localStorage.setItem(`tradewhale_cache_profiles_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const profileRef = doc(db, `users/${auth.currentUser.uid}/strategy_profiles`, id);
        await deleteDoc(profileRef);
      } catch (error) {
        console.warn("Firestore delete strategy profile deferred:", error);
      }
    }
  };

  const activateStrategyProfile = async (id: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localProfiles = localStorage.getItem('tradewhale_guest_strategy_profiles');
      const profilesList: StrategyProfile[] = localProfiles ? JSON.parse(localProfiles) : [];
      const updated = profilesList.map(p => ({
        ...p,
        isActive: p.id === id,
        updatedAt: new Date().toISOString()
      }));
      setStrategyProfiles(updated);
      localStorage.setItem('tradewhale_guest_strategy_profiles', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setStrategyProfiles((prev) => {
      const updated = prev.map(p => ({
        ...p,
        isActive: p.id === id,
        updatedAt: new Date().toISOString()
      }));
      localStorage.setItem(`tradewhale_cache_profiles_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const currentUid = auth.currentUser.uid;
        const profileRef = doc(db, `users/${currentUid}/strategy_profiles`, id);
        await updateDoc(profileRef, {
          isActive: true,
          updatedAt: serverTimestamp(),
        });
        
        strategyProfiles.forEach(async (p) => {
          if (p.id !== id && p.isActive) {
            const otherRef = doc(db, `users/${currentUid}/strategy_profiles`, p.id);
            await updateDoc(otherRef, {
              isActive: false,
              updatedAt: serverTimestamp(),
            });
          }
        });
      } catch (error) {
        console.warn("Firestore activate strategy profile error:", error);
      }
    }
  };

  const addPriceAlert = async (alert: PriceAlert) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localAlerts = localStorage.getItem('tradewhale_guest_price_alerts');
      const alertsList: PriceAlert[] = localAlerts ? JSON.parse(localAlerts) : [];
      const updated = [alert, ...alertsList];
      setPriceAlerts(updated);
      localStorage.setItem('tradewhale_guest_price_alerts', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setPriceAlerts((prev) => {
      const updated = [alert, ...prev.filter(a => a.id !== alert.id)];
      localStorage.setItem(`tradewhale_cache_alerts_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const alertRef = doc(db, `users/${auth.currentUser.uid}/price_alerts`, alert.id);
        await setDoc(alertRef, {
          ...alert,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore write price alert deferred:", error);
      }
    }
  };

  const updatePriceAlert = async (id: string, updates: Partial<PriceAlert>) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localAlerts = localStorage.getItem('tradewhale_guest_price_alerts');
      const alertsList: PriceAlert[] = localAlerts ? JSON.parse(localAlerts) : [];
      const updated = alertsList.map(a => a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a);
      setPriceAlerts(updated);
      localStorage.setItem('tradewhale_guest_price_alerts', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setPriceAlerts((prev) => {
      const updated = prev.map(a => a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a);
      localStorage.setItem(`tradewhale_cache_alerts_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const alertRef = doc(db, `users/${auth.currentUser.uid}/price_alerts`, id);
        await updateDoc(alertRef, {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn("Firestore update price alert deferred:", error);
      }
    }
  };

  const deletePriceAlert = async (id: string) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      const localAlerts = localStorage.getItem('tradewhale_guest_price_alerts');
      const alertsList: PriceAlert[] = localAlerts ? JSON.parse(localAlerts) : [];
      const updated = alertsList.filter(a => a.id !== id);
      setPriceAlerts(updated);
      localStorage.setItem('tradewhale_guest_price_alerts', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setPriceAlerts((prev) => {
      const updated = prev.filter(a => a.id !== id);
      localStorage.setItem(`tradewhale_cache_alerts_${uid}`, JSON.stringify(updated));
      return updated;
    });

    if (auth.currentUser && navigator.onLine) {
      try {
        const alertRef = doc(db, `users/${auth.currentUser.uid}/price_alerts`, id);
        await deleteDoc(alertRef);
      } catch (error) {
        console.warn("Firestore delete price alert deferred:", error);
      }
    }
  };

  const updateGamification = async (updated: UserGamification) => {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      setGamification(updated);
      localStorage.setItem('tradewhale_guest_gamification', JSON.stringify(updated));
      return;
    }

    const uid = getUserId();
    if (!uid) return;

    setGamification(updated);
    localStorage.setItem(`tradewhale_cache_gamification_${uid}`, JSON.stringify(updated));

    if (auth.currentUser && navigator.onLine) {
      try {
        const gamificationRef = doc(db, `users/${auth.currentUser.uid}/gamification/status`);
        const { id, userId, createdAt, ...data } = updated;
        await setDoc(gamificationRef, {
          ...data,
          userId: auth.currentUser.uid,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } catch (error) {
        console.warn("Firestore gamification update deferred:", error);
      }
    }
  };

  return {
    trades,
    sentiments,
    tasks,
    smcSettings,
    strategySettings: smcSettings,
    strategyProfiles,
    priceAlerts,
    gamification,
    loading,
    addTrade,
    updateTrade,
    deleteTrade,
    addSentiment,
    addTask,
    updateTask,
    deleteTask,
    updateSmcSettings,
    updateStrategySettings: updateSmcSettings,
    addStrategyProfile,
    updateStrategyProfile,
    deleteStrategyProfile,
    activateStrategyProfile,
    addPriceAlert,
    updatePriceAlert,
    deletePriceAlert,
    updateGamification
  };
}
