---
name: duotidy-firebase-rules
description: Firestore Security Rules and auth/session rules for DuoTidy — writing rules, testing with the Firebase Emulator, and closing authorization holes. Use when adding a collection, changing member/admin/invite logic, or before any deploy.
---

# DuoTidy Firebase rules

Model: `users/{uid}`, `groups/{groupId}` with `adminUid`, `memberUids[]` (max 2), `members`, `timezone`, `plan`, `lastResetMonth`.
Subcollections: `groups/{groupId}/tasks/{taskId}`, `groups/{groupId}/completions/{taskId}__{weekKey}__{scheduledDay}`, `groups/{groupId}/monthlyResults/{YYYY-MM}`, `joinRequests/{uid}`; top-level `invites/{token}`.

## Must-hold rules
- Read/write group + subcollections only by authenticated user whose `uid` is in `group.memberUids`.
- `memberUids` size <= 2, enforced by rules (not only UI); `adminUid` immutable once set.
- Only admin can remove the other member; admin cannot leave with a partner still present.
- Invite token: >=128-bit random, expiry 7 days, single-use, admin can revoke, approval required; client sends token, rule verifies exists/not expired/not used/points to group.
- Join request: `request.uid == auth.uid`.
- Completion writes in a transaction with deterministic doc id → no double points.
- Never trust client `memberId`/`adminUid`/`score`; derive identity from `auth.uid`.
- `users/{uid}` writable only by that uid; `groupId` cleared when removed.

## Testing
- Rules unit tests against `@firebase/rules-unit-testing` + emulator.
- Cover: anonymous read denied, non-member read denied, >2 members denied, adminUid change denied, admin self-leave denied, expired/used token denied, duplicate completion idempotent.
- `pnpm rules:test` runs in CI before deploy.

## Before deploy
- No rule uses `if true` for authenticated paths.
- App Check configured; cannot use Spark-only features blindly (Blaze requires budget cap).
- See `PLAN.md` §2 (data model), §5 items 3–8.
