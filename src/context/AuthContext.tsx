import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { MarketplaceMode, UserPrivateAccount, UserPublicProfile } from '../types/marketplace';
import firebaseConfig from '../../firebase-applet-config.json';

const BOOTSTRAP_ADMIN_EMAIL = 'gunjanpatilk@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserPublicProfile | null;
  privateAccount: UserPrivateAccount | null;
  isAdmin: boolean;
  loading: boolean;
  emailProviderSetupHint: string | null;
  clearEmailProviderHint: () => void;
  getIdToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  switchMode: (mode: MarketplaceMode) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateAccount, setPrivateAccount] = useState<UserPrivateAccount | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [emailProviderSetupHint, setEmailProviderSetupHint] = useState<string | null>(null);

  const ensureUserDocuments = useCallback(async (user: User, fallbackName?: string) => {
    const publicRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users_private', user.uid);
    const isBootAdmin =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;

    try {
      const [pubSnap, privSnap] = await Promise.all([
        getDoc(publicRef),
        getDoc(privateRef),
      ]);

      if (!pubSnap.exists()) {
        const displayName = (fallbackName || user.displayName || user.email?.split('@')[0] || 'Campus Student')
          .trim()
          .slice(0, 80);
        const safeName = displayName.length >= 2 ? displayName : 'Campus Student';
        await setDoc(publicRef, {
          uid: user.uid,
          fullName: safeName,
          avatarUrl: user.photoURL || '',
          college: 'Pending Campus Onboarding',
          course: '',
          branch: '',
          graduationYear: 2027,
          skills: [],
          bio: '',
          githubUrl: '',
          linkedinUrl: '',
          portfolioItems: [],
          activeMode: 'buyer',
          isSellerEnabled: false,
          onboardingComplete: false,
          isSuspended: false,
          avgRating: 0,
          reviewCount: 0,
          completedOrders: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid: user.uid,
          email: user.email || '',
          role: isBootAdmin ? 'admin' : 'user',
          emailVerified: user.emailVerified,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (privSnap.data().emailVerified !== user.emailVerified) {
        await updateDoc(privateRef, {
          emailVerified: user.emailVerified,
          updatedAt: serverTimestamp(),
        });
      }

      if (isBootAdmin) {
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            email: user.email || BOOTSTRAP_ADMIN_EMAIL,
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    let unsubPublic: (() => void) | undefined;
    let unsubPrivate: (() => void) | undefined;
    let unsubAdmin: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubPublic?.();
      unsubPrivate?.();
      unsubAdmin?.();

      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setPrivateAccount(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        await ensureUserDocuments(user);
      } catch {
        // Error already logged cleanly via handleFirestoreError
      }

      unsubPublic = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          setProfile(snap.exists() ? (snap.data() as UserPublicProfile) : null);
          setLoading(false);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${user.uid}`)
      );

      unsubPrivate = onSnapshot(
        doc(db, 'users_private', user.uid),
        (snap) => {
          setPrivateAccount(snap.exists() ? (snap.data() as UserPrivateAccount) : null);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users_private/${user.uid}`)
      );

      unsubAdmin = onSnapshot(
        doc(db, 'admins', user.uid),
        (snap) => {
          const bootAdmin =
            user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
          setIsAdmin(snap.exists() || bootAdmin);
        },
        () => {
          const bootAdmin =
            user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
          setIsAdmin(bootAdmin);
        }
      );
    });

    return () => {
      unsubAuth();
      unsubPublic?.();
      unsubPrivate?.();
      unsubAdmin?.();
    };
  }, [ensureUserDocuments]);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setEmailProviderSetupHint(null);

    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await ensureUserDocuments(cred.user);
    } catch (error: any) {
      if (
        error.code === 'auth/popup-blocked' ||
        error.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, googleAuthProvider);
        return;
      }

      throw error;
    }
  }, [ensureUserDocuments]);

  const handleEmailAuthError = (err: unknown): never => {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/operation-not-allowed') {
      setEmailProviderSetupHint(
        `Email/Password sign-in is not yet enabled in Firebase Console for project "${firebaseConfig.projectId}". Enable it under Authentication -> Sign-in method -> Email/Password, or use Google Sign-In immediately.`
      );
    }
    throw err;
  };

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setEmailProviderSetupHint(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await ensureUserDocuments(cred.user);
      } catch (err) {
        handleEmailAuthError(err);
      }
    },
    [ensureUserDocuments]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, fullName: string) => {
      setEmailProviderSetupHint(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 80) });
        }
        await sendEmailVerification(cred.user);
        await ensureUserDocuments(cred.user, fullName.trim());
      } catch (err) {
        handleEmailAuthError(err);
      }
    },
    [ensureUserDocuments]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setEmailProviderSetupHint(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      handleEmailAuthError(err);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = auth.currentUser.emailVerified;
    setFirebaseUser({ ...auth.currentUser });
    if (verified) {
      await ensureUserDocuments(auth.currentUser);
    }
    return verified;
  }, [ensureUserDocuments]);

  const switchMode = useCallback(async (mode: MarketplaceMode) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        activeMode: mode,
        isSellerEnabled: mode === 'seller' ? true : profile?.isSellerEnabled ?? false,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  }, [profile?.isSellerEnabled]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateAccount,
        isAdmin,
        loading,
        emailProviderSetupHint,
        clearEmailProviderHint: () => setEmailProviderSetupHint(null),
        getIdToken,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshVerificationStatus,
        switchMode,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
