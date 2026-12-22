import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getMonthKey } from '@duotidy/domain';
import { db } from './firebase';

export type MemberInfo = {
  name: string;
  joinedAt?: unknown;
  score?: number;
};

export type Group = {
  id: string;
  name: string;
  adminUid: string;
  memberUids: string[];
  members: Record<string, MemberInfo>;
  timezone: string;
  plan: 'free';
};

export type Invite = {
  token: string;
  groupId: string;
  createdBy: string;
  inviterName: string;
  used: boolean;
  usedBy?: string | null;
  expiresAt: Timestamp;
};

export type JoinRequest = {
  uid: string;
  name: string;
  token: string;
  status: 'pending' | 'approved' | 'rejected';
};

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function inviteExpiry(): Timestamp {
  return Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
}

export async function createGroup(name: string, timezone: string, uid: string, memberName: string) {
  const groupRef = doc(collection(db, 'groups'));
  const groupId = groupRef.id;
  const batch = writeBatch(db);
  batch.set(groupRef, {
    name,
    adminUid: uid,
    memberUids: [uid],
    members: { [uid]: { name: memberName, joinedAt: serverTimestamp(), score: 0 } },
    timezone,
    plan: 'free',
    lastResetMonth: getMonthKey(new Date(), timezone),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid), { groupId, updatedAt: serverTimestamp() });
  await batch.commit();
  return groupId;
}

export function subscribeGroup(
  groupId: string,
  onData: (group: Group | null) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    doc(db, 'groups', groupId),
    (snapshot) => {
      if (!snapshot.exists()) {
        // A cached miss before the server replies is not proof of revocation.
        if (snapshot.metadata.fromCache) return;
        onData(null);
        return;
      }
      onData({ id: snapshot.id, ...(snapshot.data() as Omit<Group, 'id'>) });
    },
    onError,
  );
}

export function subscribeJoinRequests(
  groupId: string,
  onData: (requests: JoinRequest[]) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    collection(db, 'groups', groupId, 'joinRequests'),
    (snapshot) => {
      onData(
        snapshot.docs.map((requestDoc) => ({
          ...(requestDoc.data() as Omit<JoinRequest, 'uid'>),
          uid: requestDoc.id,
        })),
      );
    },
    onError,
  );
}

export async function createInvite(groupId: string, inviterName: string, uid: string) {
  const token = randomToken();
  await setDoc(doc(db, 'invites', token), {
    groupId,
    createdBy: uid,
    inviterName,
    used: false,
    expiresAt: inviteExpiry(),
    createdAt: serverTimestamp(),
  });
  return token;
}

export async function listActiveInvites(groupId: string, uid: string): Promise<Invite[]> {
  const snapshot = await getDocs(
    query(
      collection(db, 'invites'),
      where('createdBy', '==', uid),
      where('groupId', '==', groupId),
      where('used', '==', false),
    ),
  );
  return snapshot.docs
    .map((inviteDoc) => ({ ...(inviteDoc.data() as Omit<Invite, 'token'>), token: inviteDoc.id }))
    .filter((invite) => invite.expiresAt.toMillis() > Date.now());
}

export async function revokeInvite(token: string) {
  await deleteDoc(doc(db, 'invites', token));
}

export async function getInvite(token: string): Promise<Invite | null> {
  const snapshot = await getDoc(doc(db, 'invites', token));
  if (!snapshot.exists()) return null;
  return { ...(snapshot.data() as Omit<Invite, 'token'>), token: snapshot.id };
}

export async function requestJoin(groupId: string, token: string, uid: string, name: string) {
  await setDoc(doc(db, 'groups', groupId, 'joinRequests', uid), {
    uid,
    name,
    token,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export function subscribeOwnJoinRequest(
  groupId: string,
  uid: string,
  onData: (request: JoinRequest | null) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    doc(db, 'groups', groupId, 'joinRequests', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData({ ...(snapshot.data() as Omit<JoinRequest, 'uid'>), uid: snapshot.id });
    },
    onError,
  );
}

export async function approveJoinRequest(groupId: string, request: JoinRequest) {
  const groupRef = doc(db, 'groups', groupId);
  const requestRef = doc(db, 'groups', groupId, 'joinRequests', request.uid);
  const inviteRef = doc(db, 'invites', request.token);
  await runTransaction(db, async (transaction) => {
    const groupSnapshot = await transaction.get(groupRef);
    const requestSnapshot = await transaction.get(requestRef);
    if (!groupSnapshot.exists() || !requestSnapshot.exists()) throw new Error('missing-doc');
    const groupData = groupSnapshot.data();
    if (groupData.memberUids.length >= 2) throw new Error('group-full');
    const requestData = requestSnapshot.data() as JoinRequest;
    if (requestData.status !== 'pending') throw new Error('not-pending');
    transaction.update(groupRef, {
      memberUids: [...groupData.memberUids, request.uid],
      [`members.${request.uid}`]: {
        name: request.name,
        joinedAt: serverTimestamp(),
        score: 0,
      },
      updatedAt: serverTimestamp(),
    });
    transaction.update(requestRef, { status: 'approved', updatedAt: serverTimestamp() });
    transaction.update(inviteRef, {
      used: true,
      usedBy: request.uid,
      usedAt: serverTimestamp(),
    });
  });
}

export async function rejectJoinRequest(groupId: string, uid: string) {
  await updateDoc(doc(db, 'groups', groupId, 'joinRequests', uid), {
    status: 'rejected',
    updatedAt: serverTimestamp(),
  });
}

export async function removeMember(groupId: string, adminUid: string, memberUid: string) {
  await runTransaction(db, async (transaction) => {
    const groupRef = doc(db, 'groups', groupId);
    const snapshot = await transaction.get(groupRef);
    if (!snapshot.exists()) throw new Error('missing-doc');
    const data = snapshot.data();
    if (data.adminUid !== adminUid) throw new Error('not-admin');
    if (memberUid === adminUid) throw new Error('admin-cannot-remove-self');
    const memberUids = (data.memberUids as string[]).filter((uid) => uid !== memberUid);
    const members = { ...(data.members as Record<string, MemberInfo>) };
    delete members[memberUid];
    transaction.update(groupRef, {
      memberUids,
      members,
      updatedAt: serverTimestamp(),
    });
    transaction.delete(doc(db, 'groups', groupId, 'joinRequests', memberUid));
  });
}

export async function leaveGroup(groupId: string, uid: string) {
  await runTransaction(db, async (transaction) => {
    const groupRef = doc(db, 'groups', groupId);
    const snapshot = await transaction.get(groupRef);
    if (!snapshot.exists()) throw new Error('missing-doc');
    const data = snapshot.data();
    if (data.adminUid === uid) throw new Error('admin-cannot-leave');
    const memberUids = (data.memberUids as string[]).filter((member) => member !== uid);
    const members = { ...(data.members as Record<string, MemberInfo>) };
    delete members[uid];
    transaction.update(groupRef, {
      memberUids,
      members,
      updatedAt: serverTimestamp(),
    });
  });
  await updateDoc(doc(db, 'users', uid), { groupId: null, updatedAt: serverTimestamp() });
}

export async function deleteGroup(groupId: string, adminUid: string) {
  const invites = await getDocs(
    query(collection(db, 'invites'), where('createdBy', '==', adminUid), where('groupId', '==', groupId)),
  );
  const batch = writeBatch(db);
  for (const inviteDoc of invites.docs) batch.delete(inviteDoc.ref);
  batch.delete(doc(db, 'groups', groupId));
  batch.update(doc(db, 'users', adminUid), { groupId: null, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function clearOwnGroupId(uid: string) {
  await updateDoc(doc(db, 'users', uid), { groupId: null, updatedAt: serverTimestamp() });
}

export async function setOwnGroupId(uid: string, groupId: string) {
  await updateDoc(doc(db, 'users', uid), {
    groupId,
    pendingJoinGroupId: null,
    updatedAt: serverTimestamp(),
  });
}
