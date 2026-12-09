import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { ADMIN_BOOTSTRAP_EMAIL } from '../lib/constants';
import { sanitizeMediaUrl } from '../lib/urlSafety';
import type { UserAccount, UserPreferences, UserProfile } from '../types/manhwa';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  account: UserAccount | null;
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  isAdmin: boolean;
  themeMode: 'dark' | 'light' | 'system';
  signInWithGoogle: () => Promise<{ isNewUser: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfileData: (updates: Partial<Pick<UserProfile, 'displayName' | 'username' | 'photoURL' | 'bio' | 'isPublic'>>) => Promise<void>;
  updateUserPreferencesData: (updates: Partial<UserPreferences>, markOnboarding?: { completed?: boolean; skipped?: boolean }) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  deleteAccountAndData: () => Promise<void>;
  refreshUserDocs: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeUsernameBase(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 22) : 'reader';
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled. You can try again anytime.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication > Settings > Authorized domains.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to authentication servers. Check your connection and retry.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify your credentials.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before completing this action.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const applyTheme = useCallback((mode: 'dark' | 'light' | 'system') => {
    const root = document.documentElement;
    if (mode === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', prefersDark);
    } else {
      root.classList.toggle('dark', mode === 'dark');
    }
  }, []);

  const ensureUserDocuments = useCallback(async (firebaseUser: User): Promise<boolean> => {
    const uid = firebaseUser.uid;
    const providerId = firebaseUser.providerData[0]?.providerId;
    const provider: UserAccount['provider'] =
      providerId === 'google.com' ? 'google.com' : providerId === 'password' ? 'password' : 'unknown';

    let createdNew = false;

    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        createdNew = true;
        const newAccount: Record<string, unknown> = {
          uid,
          email: firebaseUser.email || '',
          provider,
          emailVerified: firebaseUser.emailVerified,
          onboardingCompleted: false,
          onboardingSkipped: false,
          accountStatus: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newAccount);
      } else {
        const existingData = userSnap.data() as UserAccount;
        if (existingData.emailVerified !== firebaseUser.emailVerified) {
          await updateDoc(userRef, {
            emailVerified: firebaseUser.emailVerified,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const profileRef = doc(db, 'user_profiles', uid);
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) {
        const base = sanitizeUsernameBase(firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'reader');
        const suffix = uid.slice(0, 5).toLowerCase().replace(/[^a-z0-9]/g, 'x');
        const candidateUsername = `${base}_${suffix}`.slice(0, 30);

        await setDoc(doc(db, 'usernames', candidateUsername), {
          uid,
          username: candidateUsername,
          createdAt: serverTimestamp(),
        });

        await setDoc(profileRef, {
          uid,
          username: candidateUsername,
          displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Reader').slice(0, 60),
          photoURL: sanitizeMediaUrl(firebaseUser.photoURL).slice(0, 500),
          bio: '',
          favoriteGenres: [],
          favoriteManhwaIds: [],
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const prefRef = doc(db, 'user_preferences', uid);
      const prefSnap = await getDoc(prefRef);
      if (!prefSnap.exists()) {
        await setDoc(prefRef, {
          uid,
          favoriteGenres: [],
          favoriteManhwaIds: [],
          protagonistTypes: [],
          preferredThemes: [],
          romancePreference: 'no_preference',
          publicationPreference: 'both',
          readingMoods: [],
          themeMode: 'dark',
          inAppNotifications: true,
          emailNotifications: false,
          followedUpdatesNotifications: true,
          showReadingActivity: true,
          showReviews: true,
          updatedAt: serverTimestamp(),
        });
      }

      // Re-fetch resolved documents
      const [accRes, profRes, prefRes] = await Promise.all([
        getDoc(userRef),
        getDoc(profileRef),
        getDoc(prefRef),
      ]);

      setAccount(accRes.exists() ? (accRes.data() as UserAccount) : null);
      setProfile(profRes.exists() ? (profRes.data() as UserProfile) : null);
      const loadedPrefs = prefRes.exists() ? (prefRes.data() as UserPreferences) : null;
      setPreferences(loadedPrefs);
      applyTheme(loadedPrefs?.themeMode || 'dark');

      // Check admin role
      if (firebaseUser.email === ADMIN_BOOTSTRAP_EMAIL && firebaseUser.emailVerified) {
        setIsAdmin(true);
      } else {
        const adminSnap = await getDoc(doc(db, 'admin_roles', uid));
        setIsAdmin(adminSnap.exists());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }

    return createdNew;
  }, [applyTheme]);

  const refreshUserDocs = useCallback(async () => {
    if (!auth.currentUser) return;
    await ensureUserDocuments(auth.currentUser);
  }, [ensureUserDocuments]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await ensureUserDocuments(firebaseUser);
        } catch (err) {
          console.error('Error syncing user documents:', err);
        }
      } else {
        setAccount(null);
        setProfile(null);
        setPreferences(null);
        setIsAdmin(false);
        applyTheme('dark');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [applyTheme, ensureUserDocuments]);

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const isNewUser = await ensureUserDocuments(cred.user);
    return { isNewUser };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserDocuments(cred.user);
  };

  const signUpWithEmail = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 60) });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-fatal if verification rate limited
    }
    await ensureUserDocuments(cred.user);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUserProfileData = async (
    updates: Partial<Pick<UserProfile, 'displayName' | 'username' | 'photoURL' | 'bio' | 'isPublic'>>
  ) => {
    if (!auth.currentUser || !profile) return;
    const uid = auth.currentUser.uid;
    const profileRef = doc(db, 'user_profiles', uid);

    try {
      let nextUsername = profile.username;
      const oldUsernameLower = profile.username.toLowerCase();
      let claimedNewUsername = false;
      if (updates.username && updates.username.toLowerCase() !== oldUsernameLower) {
        const cleanLower = updates.username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,30}$/.test(cleanLower)) {
          throw new Error('Username must be 3-30 characters using only letters, numbers, and underscores.');
        }
        const claimRef = doc(db, 'usernames', cleanLower);
        const claimSnap = await getDoc(claimRef);
        if (claimSnap.exists() && claimSnap.data().uid !== uid) {
          throw new Error('That username is already taken. Please choose another.');
        }
        if (!claimSnap.exists()) {
          await setDoc(claimRef, {
            uid,
            username: cleanLower,
            createdAt: serverTimestamp(),
          });
          claimedNewUsername = true;
        }
        nextUsername = cleanLower;
      }

      const rawPhoto = updates.photoURL !== undefined ? updates.photoURL : profile.photoURL ?? '';
      const cleanPhoto = rawPhoto.trim() ? sanitizeMediaUrl(rawPhoto) : '';
      if (rawPhoto.trim() && !cleanPhoto) {
        throw new Error('Profile photo URL must start with https:// or http://.');
      }

      const payload: Record<string, unknown> = {
        username: nextUsername,
        displayName: (updates.displayName ?? profile.displayName).trim().slice(0, 60),
        photoURL: cleanPhoto.slice(0, 500),
        bio: (updates.bio ?? profile.bio ?? '').trim().slice(0, 400),
        isPublic: updates.isPublic ?? profile.isPublic,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(profileRef, payload);

      // Release previous username claim only after profile update succeeds
      if (claimedNewUsername && nextUsername !== oldUsernameLower) {
        const oldClaimRef = doc(db, 'usernames', oldUsernameLower);
        const oldSnap = await getDoc(oldClaimRef);
        if (oldSnap.exists() && oldSnap.data().uid === uid) {
          await deleteDoc(oldClaimRef).catch(() => undefined);
        }
      }

      if (updates.displayName) {
        await updateProfile(auth.currentUser, { displayName: String(payload.displayName) });
      }
      await refreshUserDocs();
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('Username') ||
          error.message.includes('username') ||
          error.message.includes('Profile photo URL'))
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${uid}`);
    }
  };

  const updateUserPreferencesData = async (
    updates: Partial<UserPreferences>,
    markOnboarding?: { completed?: boolean; skipped?: boolean }
  ) => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    try {
      const prefRef = doc(db, 'user_preferences', uid);
      const nextPayload: Record<string, unknown> = {
        ...updates,
        uid,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(prefRef, nextPayload);

      if (updates.favoriteGenres || updates.favoriteManhwaIds) {
        await updateDoc(doc(db, 'user_profiles', uid), {
          ...(updates.favoriteGenres ? { favoriteGenres: updates.favoriteGenres.slice(0, 15) } : {}),
          ...(updates.favoriteManhwaIds ? { favoriteManhwaIds: updates.favoriteManhwaIds.slice(0, 30) } : {}),
          updatedAt: serverTimestamp(),
        });
      }

      if (markOnboarding) {
        await updateDoc(doc(db, 'users', uid), {
          ...(markOnboarding.completed !== undefined ? { onboardingCompleted: markOnboarding.completed } : {}),
          ...(markOnboarding.skipped !== undefined ? { onboardingSkipped: markOnboarding.skipped } : {}),
          updatedAt: serverTimestamp(),
        });
      }

      if (updates.themeMode) {
        applyTheme(updates.themeMode);
      }

      await refreshUserDocs();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `user_preferences/${uid}`);
    }
  };

  const changePassword = async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Not signed in.');
    await updatePassword(auth.currentUser, newPassword);
  };

  const deleteAccountAndData = async () => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const currentProfile = profile;
    const userScopedCollections = [
      'user_library',
      'user_favorites',
      'user_bookmarks',
      'followed_titles',
      'reading_history',
      'notifications',
      'saved_searches',
      'recommendation_history',
      'ratings',
      'reviews',
      'review_likes',
      'user_collections',
    ];

    const deleteAllMatching = async (colName: string, fieldName: string) => {
      while (true) {
        const snap = await getDocs(query(collection(db, colName), where(fieldName, '==', uid), limit(100)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        if (snap.size < 100) break;
      }
    };

    try {
      for (const colName of userScopedCollections) {
        await deleteAllMatching(colName, 'userId');
      }
      await deleteAllMatching('reports', 'reporterId').catch(() => undefined);

      if (currentProfile?.username) {
        await deleteDoc(doc(db, 'usernames', currentProfile.username.toLowerCase())).catch(() => undefined);
      }
      await deleteDoc(doc(db, 'user_preferences', uid)).catch(() => undefined);
      await deleteDoc(doc(db, 'user_profiles', uid)).catch(() => undefined);
      await deleteDoc(doc(db, 'users', uid)).catch(() => undefined);
      await deleteUser(auth.currentUser);
    } catch (error) {
      if ((error as { code?: string })?.code === 'auth/requires-recent-login') {
        throw new Error(formatFirebaseAuthError(error));
      }
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        account,
        profile,
        preferences,
        isAdmin,
        themeMode: preferences?.themeMode || 'dark',
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
        resendVerification,
        logout,
        updateUserProfileData,
        updateUserPreferencesData,
        changePassword,
        deleteAccountAndData,
        refreshUserDocs,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
