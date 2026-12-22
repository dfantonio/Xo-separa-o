---
name: duotidy-task-domain
description: Core behavioral rules of DuoTidy tasks and scoring — week keys, accumulation, "both" split, leaderboard, monthly close. Use when implementing or changing task, completion, score, ranking or history logic.
---

# DuoTidy task domain

Pure logic belongs in `packages/domain` with tests. This skill is the contract.

## Days and accumulation
- ISO week, Monday→Sunday. `weekKey` keys the week; `getDayWeekKey` keys a day.
- A task can be scheduled on multiple days of the week.
- Incomplete weekly task accumulates to the next day within the same week; Monday never looks back; never accumulates into future days.
- Non-recurring task uses `completedBy`/`completedAt`.

## Points
- Difficulty → points: easy 6, medium 10, hard 20, heroic 40. All multiples of 2.
- "Both / split": exact half via `points/2`, so 6→3+3, 10→5+5, 20→10+10, 40→20+20. No `Math.round` creating points.
- "Both / completer": full points to whoever completes.

## Completions storage
- Collection `groups/{groupId}/completions`, doc id `{taskId}__{weekKey}__{scheduledDay}`.
- Toggle in a Firestore transaction so double-click/concurrency never double-counts.
- Task doc must not grow unbounded with weeks.
- Read only the weeks the screen shows.

## Leaderboard and monthly close
- Current month score per member; ties show both.
- On first access in a new month (no scheduled Cloud Function on Spark), close previous month into `monthlyResults/{YYYY-MM}` with frozen scores/winners, then reset current-month scores. Write exactly once.
- Timezone and month/week boundaries use `group.timezone`, not device timezone.
- Historical months survive member removal; only active members appear in current ranking.

## Verification
- Unit tests: week keys, accumulation across days, Monday boundary, multi-day, non-recurring, both modes, ranking, tie, monthly close.
- Integration (emulator): concurrent toggle transaction.
- Reference: `PLAN.md` §2 (data model), §5 items 1–2.
