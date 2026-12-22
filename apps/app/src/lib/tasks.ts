import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  DIFFICULTY_POINTS,
  buildMonthlyResult,
  completionDocId,
  getDayOfWeek,
  getMonthKey,
  getWeekKey,
  scoreChanges,
} from '@duotidy/domain';
import type { DayOfWeek, Difficulty, Points, ScoringMode } from '@duotidy/domain';
import { db } from './firebase';

export interface Task {
  id: string;
  name: string;
  days: DayOfWeek[];
  recurring: boolean;
  assignedTo: string;
  scoringMode: ScoringMode;
  difficulty: Difficulty;
  points: Points;
  completedBy: string | null;
  completedAt: Timestamp | null;
  archived: boolean;
  createdAt: Timestamp;
}

export interface TaskInput {
  name: string;
  days: DayOfWeek[];
  recurring: boolean;
  assignedTo: string;
  scoringMode: ScoringMode;
  difficulty: Difficulty;
}

export function tasksCollection(groupId: string) {
  return collection(db, 'groups', groupId, 'tasks');
}

export function subscribeTasks(
  groupId: string,
  onData: (tasks: Task[]) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    tasksCollection(groupId),
    (snapshot) => {
      onData(
        snapshot.docs
          .map((taskDoc) => ({ ...(taskDoc.data() as Omit<Task, 'id'>), id: taskDoc.id }))
          .filter((task) => !task.archived),
      );
    },
    onError,
  );
}

function taskDocPayload(input: TaskInput) {
  return {
    name: input.name.trim(),
    days: [...new Set(input.days)].sort((a, b) => a - b),
    recurring: input.recurring,
    assignedTo: input.assignedTo,
    scoringMode: input.scoringMode,
    difficulty: input.difficulty,
    points: DIFFICULTY_POINTS[input.difficulty],
    completedBy: null,
    completedAt: null,
    archived: false,
  };
}

export async function createTask(groupId: string, input: TaskInput): Promise<string> {
  const ref = doc(tasksCollection(groupId));
  await setDoc(ref, {
    ...taskDocPayload(input),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateTask(groupId: string, taskId: string, input: TaskInput): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId, 'tasks', taskId), {
    name: input.name.trim(),
    days: [...new Set(input.days)].sort((a, b) => a - b),
    recurring: input.recurring,
    assignedTo: input.assignedTo,
    scoringMode: input.scoringMode,
    difficulty: input.difficulty,
    points: DIFFICULTY_POINTS[input.difficulty],
  });
}

export async function archiveTask(groupId: string, taskId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const taskRef = doc(db, 'groups', groupId, 'tasks', taskId);
    const groupRef = doc(db, 'groups', groupId);
    const taskSnap = await transaction.get(taskRef);
    const groupSnap = await transaction.get(groupRef);
    if (!taskSnap.exists() || !groupSnap.exists()) throw new Error('missing-doc');
    const task = taskSnap.data() as Omit<Task, 'id'>;
    const group = groupSnap.data() as {
      memberUids: string[];
      members: Record<string, { name: string; score?: number }>;
      lastResetMonth?: string;
    };
    if (!task.recurring && task.completedBy) {
      const changes = scoreChanges(
        { assignedTo: task.assignedTo, scoringMode: task.scoringMode, points: task.points },
        task.completedBy,
        group.memberUids,
        -1,
      );
      const members = { ...group.members };
      for (const [uid, delta] of Object.entries(changes)) {
        if (members[uid]) members[uid] = { ...members[uid], score: (members[uid]?.score ?? 0) + delta };
      }
      transaction.update(groupRef, { members, updatedAt: serverTimestamp() });
    }
    transaction.update(taskRef, { archived: true });
  });
}

/**
 * Deletes a task and reverses the points of the completion being removed.
 * Legacy behavior: only the viewed week/day completion is reversed for recurring tasks.
 */
export async function deleteTask(params: {
  groupId: string;
  taskId: string;
  uid: string;
  weekKey: string;
  scheduledDay: DayOfWeek;
}): Promise<void> {
  const { groupId, taskId, weekKey, scheduledDay } = params;
  const groupRef = doc(db, 'groups', groupId);
  const taskRef = doc(db, 'groups', groupId, 'tasks', taskId);
  const completionRef = doc(
    db,
    'groups',
    groupId,
    'completions',
    completionDocId(taskId, weekKey, scheduledDay),
  );

  await runTransaction(db, async (transaction) => {
    const taskSnap = await transaction.get(taskRef);
    if (!taskSnap.exists()) return;
    const groupSnap = await transaction.get(groupRef);
    if (!groupSnap.exists()) return;

    const task = taskSnap.data() as Omit<Task, 'id'>;
    const group = groupSnap.data() as {
      memberUids: string[];
      members: Record<string, { name: string; score?: number }>;
    };
    let completer: string | null = null;
    if (task.recurring) {
      const completionSnap = await transaction.get(completionRef);
      if (completionSnap.exists()) {
        completer = (completionSnap.data() as { by: string }).by;
        transaction.delete(completionRef);
      }
    } else if (task.completedBy) {
      completer = task.completedBy;
    }

    if (completer) {
      const changes = scoreChanges(
        { assignedTo: task.assignedTo, scoringMode: task.scoringMode, points: task.points },
        completer,
        group.memberUids,
        -1,
      );
      const members = { ...group.members };
      for (const [memberUid, delta] of Object.entries(changes)) {
        const member = members[memberUid];
        if (member) members[memberUid] = { ...member, score: (member.score ?? 0) + delta };
      }
      transaction.update(groupRef, { members, updatedAt: serverTimestamp() });
    }
    transaction.delete(taskRef);
  });
}

export async function listCompletionsForWeek(groupId: string, weekKey: string): Promise<Set<string>> {
  const snapshot = await getDocs(
    query(collection(db, 'groups', groupId, 'completions'), where('weekKey', '==', weekKey)),
  );
  return new Set(snapshot.docs.map((completionDoc) => completionDoc.id));
}

export function subscribeCompletionsForWeek(
  groupId: string,
  weekKey: string,
  onData: (ids: Set<string>) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'completions'), where('weekKey', '==', weekKey)),
    (snapshot) => onData(new Set(snapshot.docs.map((completionDoc) => completionDoc.id))),
    onError,
  );
}

export interface ToggleResult {
  action: 'completed' | 'uncompleted';
  points: number;
}

/**
 * Toggle completion inside a single transaction. Recurring tasks write to
 * `completions/{taskId__weekKey__day}` (task doc never grows); non-recurring
 * tasks flip `completedBy`. Scores are adjusted by the exact task points.
 */
export async function toggleTaskComplete(params: {
  groupId: string;
  taskId: string;
  uid: string;
  weekKey: string;
  scheduledDay: DayOfWeek;
}): Promise<ToggleResult> {
  const { groupId, taskId, uid, weekKey, scheduledDay } = params;
  const groupRef = doc(db, 'groups', groupId);
  const taskRef = doc(db, 'groups', groupId, 'tasks', taskId);
  const completionRef = doc(
    db,
    'groups',
    groupId,
    'completions',
    completionDocId(taskId, weekKey, scheduledDay),
  );

  return runTransaction(db, async (transaction) => {
    const groupSnap = await transaction.get(groupRef);
    const taskSnap = await transaction.get(taskRef);
    if (!groupSnap.exists() || !taskSnap.exists()) throw new Error('missing-doc');

    const group = groupSnap.data() as {
      memberUids: string[];
      members: Record<string, { name: string; score?: number }>;
    };
    const task = { id: taskSnap.id, ...(taskSnap.data() as Omit<Task, 'id'>) };
    const completionSnap = task.recurring ? await transaction.get(completionRef) : null;

    let completer: string;
    let action: ToggleResult['action'];
    if (task.recurring) {
      if (completionSnap?.exists()) {
        completer = (completionSnap.data() as { by: string }).by;
        transaction.delete(completionRef);
        action = 'uncompleted';
      } else {
        completer = uid;
        transaction.set(completionRef, {
          taskId,
          weekKey,
          scheduledDay,
          by: uid,
          at: serverTimestamp(),
        });
        action = 'completed';
      }
    } else if (task.completedBy) {
      completer = task.completedBy;
      transaction.update(taskRef, { completedBy: null, completedAt: null });
      action = 'uncompleted';
    } else {
      completer = uid;
      transaction.update(taskRef, { completedBy: uid, completedAt: serverTimestamp() });
      action = 'completed';
    }

    const changes = scoreChanges(
      { assignedTo: task.assignedTo, scoringMode: task.scoringMode, points: task.points },
      completer,
      group.memberUids,
      action === 'completed' ? 1 : -1,
    );
    const members = { ...group.members };
    for (const [memberUid, delta] of Object.entries(changes)) {
      const member = members[memberUid];
      if (member) members[memberUid] = { ...member, score: (member.score ?? 0) + delta };
    }
    transaction.update(groupRef, { members, updatedAt: serverTimestamp() });

    return { action, points: task.points };
  });
}

export interface MonthlyResult {
  id: string;
  month: string;
  members: Record<string, { name: string; score: number }>;
  winnerUids: string[];
  tie: boolean;
  closedAt: Timestamp | null;
}

export function subscribeMonthlyResults(
  groupId: string,
  onData: (results: MonthlyResult[]) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(
    collection(db, 'groups', groupId, 'monthlyResults'),
    (snapshot) => {
      onData(
        snapshot.docs
          .map((resultDoc) => ({
            ...(resultDoc.data() as Omit<MonthlyResult, 'id' | 'closedAt'> & { closedAt?: Timestamp }),
            closedAt: (resultDoc.data().closedAt as Timestamp | undefined) ?? null,
            id: resultDoc.id,
          }))
          .sort((a, b) => b.month.localeCompare(a.month)),
      );
    },
    onError,
  );
}

/**
 * Closes the previous month on first access of a new month (no scheduled
 * Function on Spark). Writes `monthlyResults/{lastResetMonth}` once and resets
 * current member scores in the same transaction. Uses the group's timezone.
 */
export async function closeMonthIfNeeded(groupId: string, now: Date = new Date()): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  const snapshot = await getDoc(groupRef);
  if (!snapshot.exists()) return;

  const data = snapshot.data() as {
    timezone: string;
    memberUids: string[];
    members: Record<string, { name: string; score?: number }>;
    lastResetMonth?: string;
  };
  const currentMonth = getMonthKey(now, data.timezone);
  if (data.lastResetMonth === currentMonth) return;

  await runTransaction(db, async (transaction) => {
    const txSnap = await transaction.get(groupRef);
    if (!txSnap.exists()) return;
    const group = txSnap.data() as typeof data;
    if (group.lastResetMonth === currentMonth) return;

    if (group.lastResetMonth) {
      const resultRef = doc(db, 'groups', groupId, 'monthlyResults', group.lastResetMonth);
      const existing = await transaction.get(resultRef);
      if (!existing.exists()) {
        const result = buildMonthlyResult(group.lastResetMonth, group.members, group.memberUids);
        transaction.set(resultRef, { ...result, closedAt: serverTimestamp() });
      }
    }

    const members: Record<string, { name: string; score?: number }> = {};
    for (const [uid, member] of Object.entries(group.members)) {
      members[uid] = { ...member, score: 0 };
    }
    transaction.update(groupRef, {
      members,
      lastResetMonth: currentMonth,
      updatedAt: serverTimestamp(),
    });
  });
}

export { getDayOfWeek, getMonthKey, getWeekKey };
