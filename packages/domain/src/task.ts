export const DIFFICULTY_POINTS = {
  easy: 6,
  medium: 10,
  hard: 20,
  heroic: 40,
} as const;

export type Difficulty = keyof typeof DIFFICULTY_POINTS;
export type Points = (typeof DIFFICULTY_POINTS)[Difficulty];

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type ScoringMode = 'split' | 'completer';
export type AssignedTo = 'both' | string;

export interface TaskLike {
  id: string;
  days: DayOfWeek[];
  recurring: boolean;
  assignedTo: AssignedTo;
  scoringMode: ScoringMode;
  points: Points;
  completedBy?: string | null;
}

const WEEKDAY_INDEX: Record<string, DayOfWeek> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  weekday: DayOfWeek;
}

/** Calendar parts of an instant in the group's timezone (never device timezone). */
export function getZonedParts(date: Date, timezone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    year: Number(pick('year')),
    month: Number(pick('month')),
    day: Number(pick('day')),
    weekday: WEEKDAY_INDEX[pick('weekday')] ?? 0,
  };
}

export function isoWeekKeyFromParts(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayNumber = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** ISO week key ("2026-W12") computed in the group's timezone. */
export function getWeekKey(date: Date = new Date(), timezone = 'UTC'): string {
  const parts = getZonedParts(date, timezone);
  return isoWeekKeyFromParts(parts.year, parts.month, parts.day);
}

/** Month key ("2026-03") computed in the group's timezone. */
export function getMonthKey(date: Date = new Date(), timezone = 'UTC'): string {
  const parts = getZonedParts(date, timezone);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}`;
}

export function getDayOfWeek(date: Date = new Date(), timezone = 'UTC'): DayOfWeek {
  return getZonedParts(date, timezone).weekday;
}

export function getDayWeekKey(weekKey: string, day: DayOfWeek): string {
  return `${weekKey}-${day}`;
}

/** Deterministic completion doc id: `{taskId}__{weekKey}__{scheduledDay}`. */
export function completionDocId(taskId: string, weekKey: string, day: DayOfWeek): string {
  return `${taskId}__${weekKey}__${day}`;
}

/** ISO week order: Mon(1) ... Sun(0). */
export const ISO_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export function getWeekDaysUpTo(day: DayOfWeek): DayOfWeek[] {
  const index = ISO_ORDER.indexOf(day);
  return ISO_ORDER.slice(0, index + 1);
}

export interface VisibleTask<T extends TaskLike = TaskLike> {
  task: T;
  scheduledDay: DayOfWeek;
  accumulated: boolean;
}

export function isCompletedForDay(
  task: TaskLike,
  weekKey: string,
  scheduledDay: DayOfWeek,
  completedIds: ReadonlySet<string>,
): boolean {
  if (task.recurring) {
    return completedIds.has(completionDocId(task.id, weekKey, scheduledDay));
  }
  return task.completedBy !== null && task.completedBy !== undefined;
}

/**
 * Tasks visible on `viewDay`, including unfinished tasks from earlier days of
 * the same ISO week. Ported from the legacy app behavior:
 * - only accumulates up to today, never into future days; Monday never looks back;
 * - a task natively scheduled for `viewDay` is never duplicated as accumulated;
 * - only the most recent earlier scheduled day can accumulate; if it is completed,
 *   older days do not resurface.
 */
export function getVisibleTasks<T extends TaskLike>(
  tasks: T[],
  viewDay: DayOfWeek,
  today: DayOfWeek,
  weekKey: string,
  completedIds: ReadonlySet<string>,
): VisibleTask<T>[] {
  const daysUpToView = getWeekDaysUpTo(viewDay);
  const daysUpToToday = getWeekDaysUpTo(today);
  const viewIsReachable = daysUpToToday.includes(viewDay);
  const result: VisibleTask<T>[] = [];

  for (const task of tasks) {
    const nativelyScheduled = task.days.includes(viewDay);

    if (nativelyScheduled) {
      result.push({ task, scheduledDay: viewDay, accumulated: false });
    }

    if (nativelyScheduled || !viewIsReachable) continue;

    const earlierScheduledDays = task.days
      .filter((day) => daysUpToView.includes(day) && day !== viewDay)
      .sort((a, b) => daysUpToView.indexOf(a) - daysUpToView.indexOf(b));

    for (let index = earlierScheduledDays.length - 1; index >= 0; index--) {
      const scheduledDay = earlierScheduledDays[index];
      if (scheduledDay === undefined) continue;
      if (!isCompletedForDay(task, weekKey, scheduledDay, completedIds)) {
        result.push({ task, scheduledDay, accumulated: true });
      }
      break;
    }
  }

  return result;
}

/** Points credited per member for one completion (`sign = 1`) or undo (`-1`). */
export function scoreChanges(
  task: Pick<TaskLike, 'assignedTo' | 'scoringMode' | 'points'>,
  completerUid: string,
  memberUids: string[],
  sign: 1 | -1 = 1,
): Record<string, number> {
  if (task.assignedTo === 'both' && task.scoringMode === 'split') {
    const half = (task.points / 2) * sign;
    const changes: Record<string, number> = {};
    for (const uid of memberUids) changes[uid] = half;
    return changes;
  }
  return { [completerUid]: task.points * sign };
}

export function determineWinners(scores: Record<string, number>): {
  winnerUids: string[];
  tie: boolean;
} {
  const entries = Object.entries(scores);
  if (entries.length === 0) return { winnerUids: [], tie: false };
  const max = Math.max(...entries.map(([, score]) => score));
  const winnerUids = entries.filter(([, score]) => score === max).map(([uid]) => uid);
  return { winnerUids, tie: winnerUids.length > 1 };
}

export interface MonthlyResultMember {
  name: string;
  score: number;
}

export interface MonthlyResultDoc {
  month: string;
  members: Record<string, MonthlyResultMember>;
  winnerUids: string[];
  tie: boolean;
  closedAt: unknown;
}

/** Builds the immutable monthly snapshot from the current member scores. */
export function buildMonthlyResult(
  month: string,
  members: Record<string, { name: string; score?: number }>,
  memberUids: string[],
): Omit<MonthlyResultDoc, 'closedAt'> {
  const scores: Record<string, number> = {};
  const snapshotMembers: Record<string, MonthlyResultMember> = {};
  for (const uid of memberUids) {
    const score = members[uid]?.score ?? 0;
    scores[uid] = score;
    snapshotMembers[uid] = { name: members[uid]?.name ?? uid, score };
  }
  const { winnerUids, tie } = determineWinners(scores);
  return { month, members: snapshotMembers, winnerUids, tie };
}
