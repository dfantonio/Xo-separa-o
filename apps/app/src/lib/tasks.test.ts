import { Timestamp } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  group: {
    adminUid: 'alice',
    memberUids: ['alice', 'bob'],
    members: {
      alice: { name: 'Alice', score: 0 },
      bob: { name: 'Bob', score: 0 },
    },
    timezone: 'America/Sao_Paulo',
    plan: 'free',
    lastResetMonth: '2026-03',
  },
  tasks: new Map<string, Record<string, unknown>>(),
  completions: new Map<string, Record<string, unknown>>(),
  results: new Map<string, Record<string, unknown>>(),
}));

vi.mock('./firebase', () => ({ db: { __mock: true } }));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  const makeRef = (path: string) => ({ path });
  return {
    ...actual,
    collection: (_db: unknown, ...segments: string[]) => ({
      __type: 'collection',
      path: segments.join('/'),
    }),
    doc: (first: unknown, ...rest: string[]) => {
      if (typeof first === 'object' && first !== null) return makeRef(rest.join('/'));
      return makeRef(rest.join('/'));
    },
    serverTimestamp: () => 'SERVER_TS',
    getDoc: async (ref: { path: string }) => ({
      exists: () => ref.path === 'groups/g1',
      data: () => state.group,
      id: 'g1',
    }),
    runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        get: async (ref: { path: string }) => {
          if (ref.path === 'groups/g1') return { exists: () => true, data: () => ({ ...state.group }) };
          if (ref.path.startsWith('groups/g1/tasks/')) {
            const task = state.tasks.get(ref.path);
            return { exists: () => Boolean(task), data: () => task, id: ref.path.split('/').pop() };
          }
          if (ref.path.startsWith('groups/g1/completions/')) {
            const completion = state.completions.get(ref.path);
            return { exists: () => Boolean(completion), data: () => completion };
          }
          if (ref.path.startsWith('groups/g1/monthlyResults/')) {
            const result = state.results.get(ref.path);
            return { exists: () => Boolean(result), data: () => result };
          }
          return { exists: () => false, data: () => undefined };
        },
        set: (ref: { path: string }, value: Record<string, unknown>) => {
          if (ref.path.includes('/completions/')) state.completions.set(ref.path, value);
          if (ref.path.includes('/monthlyResults/')) state.results.set(ref.path, value);
        },
        update: (ref: { path: string }, value: Record<string, unknown>) => {
          if (ref.path === 'groups/g1') Object.assign(state.group, value);
          if (ref.path.startsWith('groups/g1/tasks/')) {
            const current = state.tasks.get(ref.path) ?? {};
            state.tasks.set(ref.path, { ...current, ...value });
          }
        },
        delete: (ref: { path: string }) => {
          state.completions.delete(ref.path);
        },
      };
      return fn(tx);
    },
    Timestamp: actual.Timestamp,
  };
});

import { closeMonthIfNeeded, toggleTaskComplete } from './tasks';

const task = {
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
  createdAt: Timestamp.fromMillis(0),
};

describe('toggleTaskComplete', () => {
  it('completes and undoes a recurring split task without duplicating points', async () => {
    state.tasks.clear();
    state.completions.clear();
    state.tasks.set('groups/g1/tasks/t1', { ...task });

    const first = await toggleTaskComplete({
      groupId: 'g1',
      taskId: 't1',
      uid: 'alice',
      weekKey: '2026-W12',
      scheduledDay: 1,
    });
    expect(first).toEqual({ action: 'completed', points: 6 });
    expect(state.group.members.alice.score).toBe(3);
    expect(state.group.members.bob.score).toBe(3);
    expect(state.completions.size).toBe(1);

    const second = await toggleTaskComplete({
      groupId: 'g1',
      taskId: 't1',
      uid: 'bob',
      weekKey: '2026-W12',
      scheduledDay: 1,
    });
    expect(second).toEqual({ action: 'uncompleted', points: 6 });
    expect(state.group.members.alice.score).toBe(0);
    expect(state.group.members.bob.score).toBe(0);
    expect(state.completions.size).toBe(0);
  });

  it('two toggles of the same completion end balanced, never double points', async () => {
    state.tasks.clear();
    state.completions.clear();
    state.tasks.set('groups/g1/tasks/t1', { ...task });
    state.group.members.alice.score = 0;
    state.group.members.bob.score = 0;

    await Promise.all([
      toggleTaskComplete({ groupId: 'g1', taskId: 't1', uid: 'alice', weekKey: '2026-W12', scheduledDay: 1 }),
      toggleTaskComplete({ groupId: 'g1', taskId: 't1', uid: 'bob', weekKey: '2026-W12', scheduledDay: 1 }),
    ]);
    const completedDocs = state.completions.size;
    expect(completedDocs === 0 || completedDocs === 1).toBe(true);
    expect(state.group.members.alice.score).toBe(state.group.members.bob.score);
    expect(state.group.members.alice.score).toBe(completedDocs === 1 ? 3 : 0);
  });

  it('completer mode gives full points only to the completer', async () => {
    state.tasks.clear();
    state.completions.clear();
    state.group.members.alice.score = 0;
    state.group.members.bob.score = 0;
    state.tasks.set('groups/g1/tasks/t2', { ...task, scoringMode: 'completer', points: 10 });

    await toggleTaskComplete({
      groupId: 'g1',
      taskId: 't2',
      uid: 'bob',
      weekKey: '2026-W12',
      scheduledDay: 1,
    });
    expect(state.group.members.alice.score).toBe(0);
    expect(state.group.members.bob.score).toBe(10);
  });

  it('non-recurring task flips completedBy and score', async () => {
    state.tasks.clear();
    state.completions.clear();
    state.group.members.alice.score = 0;
    state.group.members.bob.score = 0;
    state.tasks.set('groups/g1/tasks/t3', {
      ...task,
      recurring: false,
      assignedTo: 'alice',
      scoringMode: 'split',
      points: 20,
    });

    await toggleTaskComplete({
      groupId: 'g1',
      taskId: 't3',
      uid: 'alice',
      weekKey: '2026-W12',
      scheduledDay: 1,
    });
    expect(state.tasks.get('groups/g1/tasks/t3')?.completedBy).toBe('alice');
    expect(state.group.members.alice.score).toBe(20);
    expect(state.group.members.bob.score).toBe(0);
  });
});

describe('closeMonthIfNeeded', () => {
  it('writes previous month snapshot once and resets scores', async () => {
    state.tasks.clear();
    state.completions.clear();
    state.results.clear();
    state.group.lastResetMonth = '2026-03';
    state.group.members.alice.score = 30;
    state.group.members.bob.score = 12;

    await closeMonthIfNeeded('g1', new Date('2026-04-02T12:00:00Z'));

    expect(state.group.lastResetMonth).toBe('2026-04');
    expect(state.results.get('groups/g1/monthlyResults/2026-03')).toMatchObject({
      month: '2026-03',
      members: { alice: { name: 'Alice', score: 30 }, bob: { name: 'Bob', score: 12 } },
      winnerUids: ['alice'],
      tie: false,
    });
    expect(state.group.members.alice.score).toBe(0);
    expect(state.group.members.bob.score).toBe(0);
  });

  it('does nothing when already in the current month', async () => {
    state.group.lastResetMonth = '2026-04';
    state.results.clear();
    state.group.members.alice.score = 5;

    await closeMonthIfNeeded('g1', new Date('2026-04-02T12:00:00Z'));
    expect(state.results.size).toBe(0);
    expect(state.group.members.alice.score).toBe(5);
  });
});

