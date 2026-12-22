import {
  applyActionCode,
  confirmPasswordReset,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, db } from './firebase';
import { deleteAccount } from './auth';
import { clearOwnGroupId, deleteGroup, leaveGroup } from './groups';

export async function completeEmailVerification(oobCode: string): Promise<void> {
  await applyActionCode(auth, oobCode);
  await auth.currentUser?.reload();
}

export async function validateResetCode(oobCode: string): Promise<string> {
  return verifyPasswordResetCode(auth, oobCode);
}

export async function resetPasswordWithCode(oobCode: string, newPassword: string): Promise<void> {
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email) throw new Error('no-current-user');
  const credential = EmailAuthProvider.credential(current.email, currentPassword);
  await reauthenticateWithCredential(current, credential);
  await updatePassword(current, newPassword);
}

export async function removeOwnAccountData(uid: string): Promise<void> {
  const profileRef = doc(db, 'users', uid);
  const profileSnap = await getDoc(profileRef);
  const profile = profileSnap.exists()
    ? (profileSnap.data() as { groupId?: string | null; pendingJoinGroupId?: string | null })
    : null;

  if (profile?.groupId) {
    const groupRef = doc(db, 'groups', profile.groupId);
    const groupSnap = await getDoc(groupRef);
    if (!groupSnap.exists()) {
      await clearOwnGroupId(uid);
    } else {
      const group = groupSnap.data() as { adminUid: string; memberUids: string[] };
      if (group.adminUid === uid) {
        if (group.memberUids.length > 1) throw new Error('admin-has-partner');
        await deleteGroup(profile.groupId, uid);
      } else {
        await leaveGroup(profile.groupId, uid);
      }
    }
  }

  if (profile?.pendingJoinGroupId) {
    await deleteDoc(doc(db, 'groups', profile.pendingJoinGroupId, 'joinRequests', uid));
  }

  await deleteDoc(profileRef);
}

export async function deleteOwnAccount(uid: string): Promise<void> {
  await removeOwnAccountData(uid);
  await deleteAccount();
}

function serializeExport(_key: string, value: unknown): unknown {
  if (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return value;
}

export function stringifyExport(data: unknown): string {
  return JSON.stringify(data, serializeExport, 2);
}

export async function exportOwnData(uid: string): Promise<Record<string, unknown>> {
  const profileSnap = await getDoc(doc(db, 'users', uid));
  const profile = profileSnap.exists() ? profileSnap.data() : null;
  const exported: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    profile,
  };
  const groupId = (profile as { groupId?: string | null } | null)?.groupId ?? null;
  if (!groupId) return exported;

  const groupSnap = await getDoc(doc(db, 'groups', groupId));
  if (!groupSnap.exists()) return exported;

  const [tasks, completions, monthlyResults] = await Promise.all([
    getDocs(collection(db, 'groups', groupId, 'tasks')),
    getDocs(collection(db, 'groups', groupId, 'completions')),
    getDocs(collection(db, 'groups', groupId, 'monthlyResults')),
  ]);
  exported.group = { id: groupSnap.id, ...groupSnap.data() };
  exported.tasks = tasks.docs.map((item) => ({ id: item.id, ...item.data() }));
  exported.completions = completions.docs.map((item) => ({ id: item.id, ...item.data() }));
  exported.monthlyResults = monthlyResults.docs.map((item) => ({ id: item.id, ...item.data() }));
  return exported;
}
