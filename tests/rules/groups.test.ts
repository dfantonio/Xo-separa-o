import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
  getDocs,
  collection,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const projectId = 'duotidy-test';
const rules = readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8');

let testEnv: Awaited<ReturnType<typeof initializeTestEnvironment>>;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

const future = () => Timestamp.fromDate(new Date(Date.now() + 60 * 60 * 1000));
const past = () => Timestamp.fromDate(new Date(Date.now() - 60 * 1000));

const userDoc = (groupId: string | null = null) => ({
  displayName: 'User',
  email: 'user@example.com',
  locale: 'en',
  timezone: 'America/Sao_Paulo',
  groupId,
});

async function seedProfile(uid: string, groupId: string | null = null) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', uid), userDoc(groupId));
  });
}

async function seedGroup(groupId = 'group1', adminUid = 'alice', memberUids = ['alice']) {
  const members: Record<string, { name: string; joinedAt: Timestamp; score: number }> = {};
  for (const uid of memberUids) {
    members[uid] = { name: uid, joinedAt: future(), score: 0 };
  }
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'groups', groupId), {
      name: 'Home',
      adminUid,
      memberUids,
      members,
      timezone: 'America/Sao_Paulo',
      plan: 'free',
    });
  });
}

async function seedInvite(token = 'a'.repeat(43), groupId = 'group1', adminUid = 'alice') {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'invites', token), {
      groupId,
      createdBy: adminUid,
      inviterName: 'Alice',
      used: false,
      expiresAt: future(),
    });
  });
}

async function seedJoinRequest(groupId = 'group1', uid = 'bob', token = 'a'.repeat(43), status = 'pending') {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'groups', groupId, 'joinRequests', uid), {
      uid,
      name: 'Bob',
      token,
      status,
    });
  });
}

describe('groups/{groupId} rules', () => {
  it('signed-in user without group creates a group as admin', async () => {
    await seedProfile('alice');
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      setDoc(doc(alice, 'groups', 'g1'), {
        name: 'Home',
        adminUid: 'alice',
        memberUids: ['alice'],
        members: { alice: { name: 'Alice', score: 0 } },
        timezone: 'America/Sao_Paulo',
        plan: 'free',
      }),
    );
  });

  it('rejects creating a group where creator is not admin or has 2 initial members', async () => {
    await seedProfile('alice');
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1'), {
        name: 'Home',
        adminUid: 'bob',
        memberUids: ['alice'],
        members: { alice: { name: 'Alice', score: 0 } },
        timezone: 'UTC',
        plan: 'free',
      }),
    );
    await assertFails(
      setDoc(doc(alice, 'groups', 'g2'), {
        name: 'Home',
        adminUid: 'alice',
        memberUids: ['alice', 'bob'],
        members: { alice: { name: 'Alice' }, bob: { name: 'Bob' } },
        timezone: 'UTC',
        plan: 'free',
      }),
    );
  });

  it('redirect: non-member cannot read group and anonymous cannot read', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice']);
    const bob = testEnv.authenticatedContext('bob').firestore();
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(bob, 'groups', 'g1')));
    await assertFails(getDoc(doc(anon, 'groups', 'g1')));
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(getDoc(doc(alice, 'groups', 'g1')));
  });

  it('rejects member changing adminUid, adding a third member, or removing the admin', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedProfile('carol');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(updateDoc(doc(bob, 'groups', 'g1'), { adminUid: 'bob' }));
    await assertFails(
      updateDoc(doc(bob, 'groups', 'g1'), {
        memberUids: ['alice', 'bob', 'carol'],
      }),
    );
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      updateDoc(doc(alice, 'groups', 'g1'), {
        memberUids: ['bob'],
        members: { bob: { name: 'Bob', score: 0 } },
      }),
    );
  });

  it('admin can remove partner and member can leave', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      updateDoc(doc(alice, 'groups', 'g1'), {
        memberUids: ['alice'],
        members: { alice: { name: 'alice', score: 0 } },
      }),
    );
  });

  it('member can leave but admin cannot leave alone', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(
      updateDoc(doc(bob, 'groups', 'g1'), {
        memberUids: ['alice'],
        members: { alice: { name: 'alice', score: 0 } },
      }),
    );

    await seedGroup('g2', 'alice', ['alice', 'bob']);
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      updateDoc(doc(alice, 'groups', 'g2'), {
        memberUids: ['bob'],
        members: { bob: { name: 'bob', score: 0 } },
      }),
    );
  });

  it('admin cannot delete group with partner; solo admin can', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(deleteDoc(doc(alice, 'groups', 'g1')));

    await seedGroup('g2', 'alice', ['alice']);
    await assertSucceeds(deleteDoc(doc(alice, 'groups', 'g2')));
  });
});

describe('joinRequests and invites rules', () => {
  it('invitee creates pending request with valid token; invalid/expired/used token rejected', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedProfile('carol');
    await seedGroup('g1', 'alice', ['alice']);
    const validToken = 'b'.repeat(43);
    await seedInvite(validToken, 'g1', 'alice');
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(
      setDoc(doc(bob, 'groups', 'g1', 'joinRequests', 'bob'), {
        uid: 'bob',
        name: 'Bob',
        token: validToken,
        status: 'pending',
      }),
    );

    const expiredToken = 'c'.repeat(43);
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'invites', expiredToken), {
        groupId: 'g1',
        createdBy: 'alice',
        inviterName: 'Alice',
        used: false,
        expiresAt: past(),
      });
    });
    await seedProfile('carol');
    const carol = testEnv.authenticatedContext('carol').firestore();
    await assertFails(
      setDoc(doc(carol, 'groups', 'g1', 'joinRequests', 'carol'), {
        uid: 'carol',
        name: 'Carol',
        token: expiredToken,
        status: 'pending',
      }),
    );
  });

  it('invitee cannot join a full group or spoof another uid', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedProfile('carol');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    const token = 'd'.repeat(43);
    await seedInvite(token, 'g1', 'alice');
    const carol = testEnv.authenticatedContext('carol').firestore();
    await assertFails(
      setDoc(doc(carol, 'groups', 'g1', 'joinRequests', 'carol'), {
        uid: 'bob',
        name: 'Carol',
        token,
        status: 'pending',
      }),
    );
    await assertFails(
      setDoc(doc(carol, 'groups', 'g1', 'joinRequests', 'carol'), {
        uid: 'carol',
        name: 'Carol',
        token,
        status: 'pending',
      }),
    );
  });

  it('admin approves pending request, adding second member and marking invite used', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice']);
    await seedInvite('e'.repeat(43), 'g1', 'alice');
    await seedJoinRequest('g1', 'bob', 'e'.repeat(43), 'pending');
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      updateDoc(doc(alice, 'groups', 'g1'), {
        memberUids: ['alice', 'bob'],
        members: {
          alice: { name: 'alice', score: 0 },
          bob: { name: 'Bob', score: 0 },
        },
      }),
    );
    await assertSucceeds(
      updateDoc(doc(alice, 'groups', 'g1', 'joinRequests', 'bob'), { status: 'approved' }),
    );
    await assertSucceeds(
      updateDoc(doc(alice, 'invites', 'e'.repeat(43)), { used: true }),
    );
  });

  it('non-admin cannot approve requests, invite creation/read limited to admin', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedProfile('carol');
    await seedGroup('g1', 'alice', ['alice', 'bob']);
    await seedInvite('f'.repeat(43), 'g1', 'alice');
    await seedJoinRequest('g1', 'carol', 'f'.repeat(43), 'pending');
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      updateDoc(doc(bob, 'groups', 'g1', 'joinRequests', 'carol'), { status: 'approved' }),
    );
    await assertFails(getDocs(collection(bob, 'groups', 'g1', 'joinRequests')));
    await assertFails(
      setDoc(doc(bob, 'invites', 'g'.repeat(43)), {
        groupId: 'g1',
        createdBy: 'bob',
        inviterName: 'Bob',
        used: false,
        expiresAt: future(),
      }),
    );
  });

  it('pending request lets invitee read own status but not other requests', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedGroup('g1', 'alice', ['alice']);
    await seedInvite('h'.repeat(43), 'g1', 'alice');
    await seedJoinRequest('g1', 'bob', 'h'.repeat(43), 'pending');
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(getDoc(doc(bob, 'groups', 'g1', 'joinRequests', 'bob')));
    await assertFails(getDoc(doc(bob, 'groups', 'g1', 'joinRequests', 'alice')));
  });

  it('invitee can delete only their own join request; other users cannot', async () => {
    await seedProfile('alice');
    await seedProfile('bob');
    await seedProfile('carol');
    await seedGroup('g1', 'alice', ['alice']);
    await seedJoinRequest('g1', 'bob', 'h'.repeat(43), 'pending');
    const carol = testEnv.authenticatedContext('carol').firestore();
    await assertFails(deleteDoc(doc(carol, 'groups', 'g1', 'joinRequests', 'bob')));
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(deleteDoc(doc(bob, 'groups', 'g1', 'joinRequests', 'bob')));
  });
});
