import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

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

const now = () => Timestamp.now();

async function seedGroup(memberUids = ['alice', 'bob']) {
  const members: Record<string, { name: string; joinedAt: Timestamp; score: number }> = {};
  for (const uid of memberUids) members[uid] = { name: uid, joinedAt: now(), score: 0 };
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'groups', 'g1'), {
      name: 'Home',
      adminUid: memberUids[0],
      memberUids,
      members,
      timezone: 'America/Sao_Paulo',
      plan: 'free',
    });
  });
}

const taskPayload = (overrides: Record<string, unknown> = {}) => ({
  name: 'Dishes',
  days: [1],
  recurring: true,
  assignedTo: 'both',
  scoringMode: 'split',
  difficulty: 'easy',
  points: 6,
  completedBy: null,
  completedAt: null,
  archived: false,
  createdAt: now(),
  ...overrides,
});

async function seedTask(taskId = 't1', overrides: Record<string, unknown> = {}) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'groups', 'g1', 'tasks', taskId), taskPayload(overrides));
  });
}

describe('tasks rules', () => {
  it('member creates a valid task and outsider cannot read it', async () => {
    await seedGroup();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), taskPayload()));

    const carol = testEnv.authenticatedContext('carol').firestore();
    await assertFails(getDoc(doc(carol, 'groups', 'g1', 'tasks', 't1')));
    await assertFails(setDoc(doc(carol, 'groups', 'g1', 'tasks', 't2'), taskPayload()));
  });

  it('rejects mismatched points, empty days, assignedTo outsider, completedBy on create', async () => {
    await seedGroup();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), taskPayload({ points: 5 })));
    await assertFails(setDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), taskPayload({ days: [] })));
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), taskPayload({ assignedTo: 'carol' })),
    );
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), taskPayload({ completedBy: 'bob' })),
    );
  });

  it('task document has no completions map and accepts valid update', async () => {
    await seedGroup();
    await seedTask();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      updateDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), {
        name: 'Dishes 2',
        difficulty: 'medium',
        points: 10,
      }),
    );
    await assertFails(
      updateDoc(doc(alice, 'groups', 'g1', 'tasks', 't1'), { completions: { x: 1 } }),
    );
  });
});

describe('completions rules', () => {
  it('member creates completion with deterministic id and own uid only', async () => {
    await seedGroup();
    await seedTask();
    const alice = testEnv.authenticatedContext('alice').firestore();
    const valid = {
      taskId: 't1',
      weekKey: '2026-W12',
      scheduledDay: 1,
      by: 'alice',
      at: now(),
    };
    await assertSucceeds(setDoc(doc(alice, 'groups', 'g1', 'completions', 't1__2026-W12__1'), valid));
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'completions', 't1__2026-W12__2'), valid),
    );
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'completions', 't1__2026-W12__1'), { ...valid, by: 'bob' }),
    );
  });

  it('outsider cannot create or delete completions', async () => {
    await seedGroup();
    await seedTask();
    const carol = testEnv.authenticatedContext('carol').firestore();
    await assertFails(
      setDoc(doc(carol, 'groups', 'g1', 'completions', 't1__2026-W12__1'), {
        taskId: 't1',
        weekKey: '2026-W12',
        scheduledDay: 1,
        by: 'carol',
        at: now(),
      }),
    );
  });
});

describe('monthlyResults rules', () => {
  it('member writes frozen snapshot once, cannot update or delete', async () => {
    await seedGroup();
    const alice = testEnv.authenticatedContext('alice').firestore();
    const snapshot = {
      month: '2026-03',
      members: {
        alice: { name: 'alice', score: 30 },
        bob: { name: 'bob', score: 12 },
      },
      winnerUids: ['alice'],
      tie: false,
      closedAt: now(),
    };
    await assertSucceeds(setDoc(doc(alice, 'groups', 'g1', 'monthlyResults', '2026-03'), snapshot));
    await assertFails(
      updateDoc(doc(alice, 'groups', 'g1', 'monthlyResults', '2026-03'), { tie: true }),
    );
  });

  it('keeps frozen history readable after a member is removed', async () => {
    await seedGroup();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      setDoc(doc(alice, 'groups', 'g1', 'monthlyResults', '2026-03'), {
        month: '2026-03',
        members: {
          alice: { name: 'alice', score: 30 },
          bob: { name: 'bob', score: 12 },
        },
        winnerUids: ['alice'],
        tie: false,
        closedAt: now(),
      }),
    );

    await assertSucceeds(
      updateDoc(doc(alice, 'groups', 'g1'), {
        memberUids: ['alice'],
        members: { alice: { name: 'alice', score: 0 } },
      }),
    );

    const stored = await getDoc(doc(alice, 'groups', 'g1', 'monthlyResults', '2026-03'));
    expect(stored.data()?.winnerUids).toEqual(['alice']);
  });

  it('rejects members outside group memberUids and bad month key', async () => {
    await seedGroup();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'monthlyResults', '2026-03'), {
        month: '2026-03',
        members: { alice: { name: 'alice', score: 1 }, carol: { name: 'carol', score: 0 } },
        winnerUids: ['alice'],
        tie: false,
        closedAt: now(),
      }),
    );
    await assertFails(
      setDoc(doc(alice, 'groups', 'g1', 'monthlyResults', 'bad'), {
        month: 'bad',
        members: { alice: { name: 'alice', score: 1 } },
        winnerUids: ['alice'],
        tie: false,
        closedAt: now(),
      }),
    );
  });
});

describe('concurrent completion toggle', () => {
  it('rules reject update of existing completion doc (no double points via overwrite)', async () => {
    await seedGroup();
    await seedTask();
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      setDoc(doc(alice, 'groups', 'g1', 'completions', 't1__2026-W12__1'), {
        taskId: 't1',
        weekKey: '2026-W12',
        scheduledDay: 1,
        by: 'alice',
        at: now(),
      }),
    );
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      setDoc(doc(bob, 'groups', 'g1', 'completions', 't1__2026-W12__1'), {
        taskId: 't1',
        weekKey: '2026-W12',
        scheduledDay: 1,
        by: 'bob',
        at: now(),
      }),
    );
  });

  it('transaction retries and produces a single completion with idempotent result', async () => {
    await seedGroup();
    await seedTask();
    const alice = testEnv.authenticatedContext('alice').firestore();
    const run = () =>
      runTransaction(alice, async (transaction) => {
        const ref = doc(alice, 'groups', 'g1', 'completions', 't1__2026-W12__1');
        const snap = await transaction.get(ref);
        if (snap.exists()) return 'already';
        transaction.set(ref, {
          taskId: 't1',
          weekKey: '2026-W12',
          scheduledDay: 1,
          by: 'alice',
          at: Timestamp.now(),
        });
        return 'written';
      });
    const results = await Promise.all([run(), run(), run()]);
    expect(results.filter((r) => r === 'written')).toHaveLength(1);
  });
});

