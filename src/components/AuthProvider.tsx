import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';

export interface GuestUser {
  uid: string;
  email: string;
  displayName: string;
  isGuest: boolean;
}

interface AuthContextType {
  user: User | GuestUser | null;
  loading: boolean;
  isPremium: boolean;
  premiumPlan: string | null;
  premiumActivatedAt: string | null;
  refreshPremiumStatus: () => Promise<void>;
  updatePremiumStatus: (isPremium: boolean, plan: string | null, activatedAt: string | null) => Promise<void>;
  checkPremiumAccess: (requiredPlan?: string) => boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isPremium: false,
  premiumPlan: null,
  premiumActivatedAt: null,
  refreshPremiumStatus: async () => {},
  updatePremiumStatus: async () => {},
  checkPremiumAccess: () => false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | GuestUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [premiumPlan, setPremiumPlan] = useState<string | null>(null);
  const [premiumActivatedAt, setPremiumActivatedAt] = useState<string | null>(null);

  const fetchPremiumStatus = async (currentUser: User | GuestUser | null) => {
    if (!currentUser) {
      setIsPremium(false);
      setPremiumPlan(null);
      setPremiumActivatedAt(null);
      return;
    }

    const isGuest = (currentUser as any).isGuest || currentUser.uid === 'guest_user_id';
    if (isGuest) {
      const guestPremium = localStorage.getItem('tradewhale_premium_active') === 'true';
      const guestPlan = localStorage.getItem('tradewhale_premium_plan');
      const guestActivated = localStorage.getItem('tradewhale_premium_activated');
      setIsPremium(guestPremium);
      setPremiumPlan(guestPlan);
      setPremiumActivatedAt(guestActivated);
    } else {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('../lib/firebase');
        const docRef = doc(db, `users/${currentUser.uid}/profile`, 'settings');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          setIsPremium(!!data.isPremium);
          setPremiumPlan(data.premiumPlan || null);
          setPremiumActivatedAt(data.premiumActivatedAt || null);
        } else {
          setIsPremium(false);
          setPremiumPlan(null);
          setPremiumActivatedAt(null);
        }
      } catch (e) {
        console.error("Error loading premium status in AuthProvider:", e);
        setIsPremium(false);
        setPremiumPlan(null);
        setPremiumActivatedAt(null);
      }
    }
  };

  const refreshPremiumStatus = async () => {
    await fetchPremiumStatus(user);
  };

  const updatePremiumStatus = async (newIsPremium: boolean, newPlan: string | null, newActivatedAt: string | null) => {
    setIsPremium(newIsPremium);
    setPremiumPlan(newPlan);
    setPremiumActivatedAt(newActivatedAt);
  };

  const checkPremiumAccess = (requiredPlan?: string): boolean => {
    if (!isPremium) return false;
    if (!requiredPlan) return true;

    // Hierarchy of plans: lifetime > 1year > 3month
    const planHierarchy: { [key: string]: number } = {
      '3month': 1,
      '1year': 2,
      'lifetime': 3
    };

    const userTier = planHierarchy[premiumPlan || ''] || 0;
    const requiredTier = planHierarchy[requiredPlan] || 0;

    return userTier >= requiredTier;
  };

  useEffect(() => {
    let unsubscribeFirebase: (() => void) | null = null;

    const checkAuthStatus = async () => {
      const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
      const cachedUserStr = localStorage.getItem('tradewhale_cached_user');

      if (isGuest) {
        const guestUser = {
          uid: 'guest_user_id',
          email: 'guest@tradewhale.io',
          displayName: localStorage.getItem('tradewhale_guest_displayName') || 'Guest Trader',
          isGuest: true
        } as GuestUser;
        await fetchPremiumStatus(guestUser);
        setUser(guestUser as any);
        setLoading(false);
        if (unsubscribeFirebase) {
          unsubscribeFirebase();
          unsubscribeFirebase = null;
        }
      } else if (!navigator.onLine && cachedUserStr) {
        try {
          const cached = JSON.parse(cachedUserStr);
          const cachedUser = {
            uid: cached.uid,
            email: cached.email,
            displayName: cached.displayName || 'Offline Trader',
            isOffline: true,
            isGuest: false,
          };
          await fetchPremiumStatus(cachedUser as any);
          setUser(cachedUser as any);
          setLoading(false);
          if (unsubscribeFirebase) {
            unsubscribeFirebase();
            unsubscribeFirebase = null;
          }
        } catch (e) {
          console.error("Error loading cached offline user:", e);
        }
      } else {
        if (!unsubscribeFirebase) {
          unsubscribeFirebase = onAuthStateChanged(auth, async (currentUser) => {
            const stillGuest = localStorage.getItem('tradewhale_guest') === 'true';
            if (!stillGuest) {
              if (currentUser) {
                localStorage.setItem('tradewhale_cached_user', JSON.stringify({
                  uid: currentUser.uid,
                  email: currentUser.email || '',
                  displayName: currentUser.displayName || 'Trader',
                }));
              }
              await fetchPremiumStatus(currentUser);
              setUser(currentUser);
              setLoading(false);
            }
          });
        }
      }
    };

    checkAuthStatus();

    const handleAuthEvent = () => {
      checkAuthStatus();
    };

    window.addEventListener('auth_state_changed', handleAuthEvent);

    import('firebase/auth').then(({ getRedirectResult }) => {
      getRedirectResult(auth).catch(err => {
        console.error("Firebase Redirect Error:", err);
      });
    });

    return () => {
      if (unsubscribeFirebase) unsubscribeFirebase();
      window.removeEventListener('auth_state_changed', handleAuthEvent);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      isPremium, 
      premiumPlan, 
      premiumActivatedAt, 
      refreshPremiumStatus, 
      updatePremiumStatus,
      checkPremiumAccess 
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
