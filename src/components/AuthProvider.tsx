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
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true });

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | GuestUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeFirebase: (() => void) | null = null;

    const checkAuthStatus = () => {
      const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
      const cachedUserStr = localStorage.getItem('tradewhale_cached_user');

      if (isGuest) {
        setUser({
          uid: 'guest_user_id',
          email: 'guest@tradewhale.io',
          displayName: 'Guest Trader',
          isGuest: true
        } as GuestUser as any);
        setLoading(false);
        if (unsubscribeFirebase) {
          unsubscribeFirebase();
          unsubscribeFirebase = null;
        }
      } else if (!navigator.onLine && cachedUserStr) {
        try {
          const cached = JSON.parse(cachedUserStr);
          setUser({
            uid: cached.uid,
            email: cached.email,
            displayName: cached.displayName || 'Offline Trader',
            isOffline: true,
            isGuest: false,
          } as any);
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
          unsubscribeFirebase = onAuthStateChanged(auth, (currentUser) => {
            const stillGuest = localStorage.getItem('tradewhale_guest') === 'true';
            if (!stillGuest) {
              if (currentUser) {
                localStorage.setItem('tradewhale_cached_user', JSON.stringify({
                  uid: currentUser.uid,
                  email: currentUser.email || '',
                  displayName: currentUser.displayName || 'Trader',
                }));
              }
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
    <AuthContext.Provider value={{ user, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
