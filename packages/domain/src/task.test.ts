import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_POINTS,
  buildMonthlyResult,
  completionDocId,
  determineWinners,
  getDayOfWeek,
  getDayWeekKey,
  getMonthKey,
  getVisibleTasks,
  getWeekKey,
  isCompletedForDay,
  scoreChanges,
} from './index';
import type { TaskLike } from './index';

const baseTask = (overrides: Partial<TaskLike> = {}): TaskLike => ({
  id: 't1',
  days: [1],
  recurring: true,
  assignedTo: 'both',
  scoringMode: 'split',
  points: 6,
  completedBy: null,
  ...overrides,
});

const noCompletions = new Set<string>();

describe('difficulty points', () => {
  it('are all even so both-member split stays exact', () => {
    for (const value of Object.values(DIFFICULTY_POINTS)) {
      expect(value % 2).toBe(0);
    }
  });

  it('split and completer produce exact points for every difficulty', () => {
    for (const points of Object.values(DIFFICULTY_POINTS)) {
      expect(scoreChanges({ assignedTo: 'both', scoringMode: 'split', points }, 'alice', ['alice', 'bob'])).toEqual({
        alice: points / 2,
        bob: points / 2,
      });
      expect(scoreChanges({ assignedTo: 'both', scoringMode: 'completer', points }, 'alice', ['alice', 'bob'])).toEqual({
        alice: points,
      });
      expect(scoreChanges({ assignedTo: 'bob', scoringMode: 'split', points }, 'bob', ['alice', 'bob'])).toEqual({
        bob: points,
      });
    }
  });
});

describe('week and day keys', () => {
  it('computes ISO week key at year boundary', () => {
    // 2025-12-29 is Monday of ISO week 2026-W01.
    expect(getWeekKey(new Date('2025-12-29T12:00:00Z'), 'UTC')).toBe('2026-W01');
    expect(getWeekKey(new Date('2026-01-04T12:00:00Z'), 'UTC')).toBe('2026-W01');
    expect(getWeekKey(new Date('2026-01-05T12:00:00Z'), 'UTC')).toBe('2026-W02');
  });

  it('uses the group timezone, not UTC, at boundaries', () => {
    // 2026-03-16 02:00 UTC is still Sunday 2026-03-15 in São Paulo (W11).
    const instant = new Date('2026-03-16T02:00:00Z');
    expect(getWeekKey(instant, 'America/Sao_Paulo')).toBe('2026-W11');
    expect(getDayOfWeek(instant, 'America/Sao_Paulo')).toBe(0);
    expect(getDayOfWeek(instant, 'UTC')).toBe(1);
    expect(getMonthKey(new Date('2026-04-01T02:00:00Z'), 'America/Sao_Paulo')).toBe('2026-03');
    expect(getMonthKey(new Date('2026-04-01T02:00:00Z'), 'UTC')).toBe('2026-04');
  });

  it('derives deterministic completion doc id and day key', () => {
    expect(getDayWeekKey('2026-W12', 3)).toBe('2026-W12-3');
    expect(completionDocId('task1', '2026-W12', 3)).toBe('task1__2026-W12__3');
  });
});

describe('visible tasks and accumulation', () => {
  it('shows natively scheduled task and accumulates unfinished from earlier day', () => {
    const task = baseTask({ days: [1, 3] });
    const monday = getVisibleTasks([task], 1, 3, '2026-W12', noCompletions);
    expect(monday).toEqual([{ task, scheduledDay: 1, accumulated: false }]);

    const tuesday = getVisibleTasks([task], 2, 3, '2026-W12', noCompletions);
    expect(tuesday).toEqual([{ task, scheduledDay: 1, accumulated: true }]);

    const wednesday = getVisibleTasks([task], 3, 3, '2026-W12', noCompletions);
    expect(wednesday).toEqual([{ task, scheduledDay: 3, accumulated: false }]);
  });

  it('completing Monday stops accumulation on Tuesday', () => {
    const task = baseTask({ days: [1] });
    const completed = new Set([completionDocId(task.id, '2026-W12', 1)]);
    expect(getVisibleTasks([task], 2, 2, '2026-W12', completed)).toEqual([]);
  });

  it('does not accumulate into future days and Monday never looks back', () => {
    const task = baseTask({ days: [1] });
    expect(getVisibleTasks([task], 2, 1, '2026-W12', noCompletions)).toEqual([]);
    expect(getVisibleTasks([task], 1, 0, '2026-W12', noCompletions)).toEqual([
      { task, scheduledDay: 1, accumulated: false },
    ]);
  });

  it('completed most recent scheduled day does not resurface older pending day', () => {
    const task = baseTask({ days: [1, 3] });
    const completed = new Set([completionDocId(task.id, '2026-W12', 3)]);
    // Thursday: latest scheduled day is Wed(3), completed → no accumulation from Mon(1).
    expect(getVisibleTasks([task], 4, 4, '2026-W12', completed)).toEqual([]);
  });

  it('non-recurring task uses completedBy independently of week', () => {
    const open = baseTask({ recurring: false, days: [1], completedBy: null });
    const done = baseTask({ recurring: false, days: [1], completedBy: 'alice' });
    expect(isCompletedForDay(open, '2026-W12', 1, noCompletions)).toBe(false);
    expect(isCompletedForDay(done, '2026-W12', 1, noCompletions)).toBe(true);
    expect(getVisibleTasks([open], 2, 2, '2026-W12', noCompletions)).toEqual([
      { task: open, scheduledDay: 1, accumulated: true },
    ]);
    expect(getVisibleTasks([done], 2, 2, '2026-W12', noCompletions)).toEqual([]);
  });
});

describe('ranking and monthly close', () => {
  it('detects leader and tie', () => {
    expect(determineWinners({ a: 10, b: 4 })).toEqual({ winnerUids: ['a'], tie: false });
    expect(determineWinners({ a: 10, b: 10 })).toEqual({ winnerUids: ['a', 'b'], tie: true });
  });

  it('freezes scores and winners into a monthly snapshot', () => {
    const result = buildMonthlyResult(
      '2026-03',
      { a: { name: 'Alice', score: 30 }, b: { name: 'Bob', score: 12 } },
      ['a', 'b'],
    );
    expect(result).toEqual({
      month: '2026-03',
      members: { a: { name: 'Alice', score: 30 }, b: { name: 'Bob', score: 12 } },
      winnerUids: ['a'],
      tie: false,
    });
  });
});
