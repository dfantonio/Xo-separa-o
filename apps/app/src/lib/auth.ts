import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, db } from './firebase';
import { APP_URL } from './links';

export type Profile = {
  displayName: string;
  email: string;
  locale: 'en' | 'pt-BR';
  timezone: string;
  groupId: string | null;
  pendingJoinGroupId?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
};

export type AuthUser = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
};

export function toAuthUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    displayName: user.displayName,
  };
}

function profileDefaults(user: User): Profile {
  return {
    displayName: user.displayName ?? '',
    email: user.email ?? '',
    locale: typeof navigator !== 'undefined' && navigator.language.startsWith('pt') ? 'pt-BR' : 'en',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    groupId: null,
  };
}

async function ensureProfile(user: User): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      ...profileDefaults(user),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (firebaseUser) => {
      setUser(toAuthUser(firebaseUser));
      setLoading(false);
      if (firebaseUser) {
        void ensureProfile(firebaseUser);
      } else {
        setProfile(null);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      if (snapshot.exists()) setProfile(snapshot.data() as Profile);
    });
  }, [user]);

  async function refreshUser(): Promise<AuthUser | null> {
    const current = auth.currentUser;
    if (!current) return null;
    await current.reload();
    const updated = toAuthUser(auth.currentUser ?? current);
    if (updated) setUser(updated);
    return updated;
  }

  return { user, loading, profile, refreshUser };
}

export async function signUp(email: string, password: string, displayName: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName });
  await setDoc(doc(db, 'users', credential.user.uid), {
    ...profileDefaults(credential.user),
    displayName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await sendEmailVerification(credential.user, actionCodeSettings('/verify-email'));
  return credential.user;
}

function actionCodeSettings(path: string) {
  return { url: `${APP_URL}${path}`, handleCodeInApp: true };
}

export async function signIn(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function requestPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email, actionCodeSettings('/reset-password'));
}

export async function resendVerification(): Promise<void> {
  if (!auth.currentUser) throw new Error('no-current-user');
  await sendEmailVerification(auth.currentUser, actionCodeSettings('/verify-email'));
}

export async function signOut() {
  await firebaseSignOut(auth);
}

export async function updateDisplayName(displayName: string) {
  const current = auth.currentUser;
  if (!current) throw new Error('no-current-user');
  await updateProfile(current, { displayName });
  await updateDoc(doc(db, 'users', current.uid), {
    displayName,
    updatedAt: serverTimestamp(),
  });
}

export async function updateProfilePreferences(prefs: {
  locale?: 'en' | 'pt-BR';
  timezone?: string;
  pendingJoinGroupId?: string | null;
}) {
  const current = auth.currentUser;
  if (!current) throw new Error('no-current-user');
  await updateDoc(doc(db, 'users', current.uid), {
    ...prefs,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAccount() {
  const current = auth.currentUser;
  if (!current) throw new Error('no-current-user');
  await deleteUser(current);
}
