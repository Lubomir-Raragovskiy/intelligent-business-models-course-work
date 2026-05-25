import React, { createContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { syncUserClaims } from '../services/authClaims';
import { fetchSignedAvatarUrl } from '../services/avatarUrl';

async function loadUserProfile(firebaseUser) {
  const base = await syncUserClaims(firebaseUser);
  let displayName = firebaseUser.displayName || '';
  let photoURL = firebaseUser.photoURL || null;
  let avatarStoragePath = null;

  try {
    const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
    if (snap.exists()) {
      const data = snap.data();
      if (data.displayName) displayName = data.displayName;
      avatarStoragePath = data.avatarStoragePath || null;

      const signedUrl = await fetchSignedAvatarUrl(await firebaseUser.getIdToken());
      if (signedUrl) {
        photoURL = signedUrl;
      } else if (data.photoURL) {
        photoURL = data.photoURL;
      }
    }
  } catch (err) {
    console.warn('Не вдалося завантажити профіль:', err.message);
  }

  return { ...base, displayName, photoURL, avatarStoragePath };
}

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        const profile = await loadUserProfile(currentUser);
        setUserProfile(profile);
      } else {
        setUserProfile(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const register = async (email, password) => {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const profile = await loadUserProfile(credential.user);
    setUserProfile(profile);
    return credential;
  };

  const login = async (email, password) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const profile = await loadUserProfile(credential.user);
    setUserProfile(profile);
    return credential;
  };

  const logout = () => signOut(auth);

  const role = userProfile?.role || 'user';
  const isAdmin = role === 'admin';
  const isUser = Boolean(user) && !isAdmin;

  const refreshClaims = async () => {
    if (!user) return null;
    const profile = await loadUserProfile(user);
    setUserProfile(profile);
    return profile;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        role,
        isAdmin,
        isUser,
        loading,
        register,
        login,
        logout,
        refreshClaims,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
