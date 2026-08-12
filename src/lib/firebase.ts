import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, { experimentalForceLongPolling: true }, firebaseConfig.firestoreDatabaseId); // CRITICAL
export const auth = getAuth(app);
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();

export const loginWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    if (error.code === 'auth/popup-blocked') {
      console.warn("Popup blocked, falling back to signInWithRedirect");
      import('firebase/auth').then(({ signInWithRedirect }) => {
        signInWithRedirect(auth, googleProvider).catch(err => {
          console.error("Redirect fallback failed", err);
        });
      });
      return null;
    }
    console.error("Error signing in with Google", error);
    throw error;
  }
};

export const logoutUser = async () => {
  localStorage.removeItem('tradewhale_guest');
  localStorage.removeItem('tradewhale_cached_user');
  window.dispatchEvent(new Event('auth_state_changed'));
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out", error);
    throw error;
  }
};

import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

export const uploadFile = async (file: File, folder: string = 'screenshots'): Promise<string> => {
  const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
  if (isGuest) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
      reader.readAsDataURL(file);
    });
  }

  // --- FIREBASE STORAGE ---
  if (!auth.currentUser) throw new Error("Authentication required");
  const uniqueName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
  const fileRef = ref(storage, `users/${auth.currentUser.uid}/${folder}/${uniqueName}`);
  const snapshot = await uploadBytes(fileRef, file);
  return await getDownloadURL(snapshot.ref);
};

export const secureFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
  const headers = { ...(options.headers || {}) } as Record<string, string>;
  
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers['Authorization'] = `Bearer ${token}`;
    } catch (e) {
      console.error("Failed to get Firebase Auth ID Token:", e);
    }
  } else {
    const isGuest = localStorage.getItem('tradewhale_guest') === 'true';
    if (isGuest) {
      headers['X-Guest-User'] = 'true';
    }
  }
  
  return fetch(url, {
    ...options,
    headers
  });
};
