import { expect, test } from '@playwright/test';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const BASE = 'http://127.0.0.1:8080/v1/projects/duotidy-997d4/databases/(default)/documents';
const PROJECT = 'duotidy-997d4';

async function verifyEmail(email: string): Promise<{ uid: string; token: string }> {
  const signIn = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  });
  const { localId, idToken } = (await signIn.json()) as { localId: string; idToken: string };
  await fetch(`${AUTH}/projects/${PROJECT}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId, emailVerified: true }),
  });
  return { uid: localId, token: idToken };
}

async function seedMonthlyResult(groupId: string, month: string, members: Record<string, { name: string; score: number }>, winnerUids: string[], tie: boolean) {
  const fields: Record<string, unknown> = {
    month: { stringValue: month },
    winnerUids: { arrayValue: { values: winnerUids.map((uid) => ({ stringValue: uid })) } },
    tie: { booleanValue: tie },
    closedAt: { timestampValue: new Date().toISOString() },
    members: {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(members).map(([uid, member]) => [
            uid,
            {
              mapValue: {
                fields: {
                  name: { stringValue: member.name },
                  score: { integerValue: String(member.score) },
                },
              },
            },
          ]),
        ),
      },
    },
  };
  const response = await fetch(`${BASE}/groups/${groupId}/monthlyResults/${month}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) throw new Error(`seed monthlyResult failed: ${response.status}`);
}

test('leaderboard shows current month and seeded history on mobile', async ({ page }) => {
  const email = `leaderboard-${Date.now()}@example.com`;

  await page.goto('/signup');
  await page.getByLabel('Name').fill('Alice');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByLabel('Confirm password').fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/verify-email/);
  const { uid } = await verifyEmail(email);
  await page.getByRole('button', { name: 'I have verified my email' }).click();
  await expect(page).toHaveURL(/\/onboarding/);

  await page.getByLabel('Group name').fill('Home');
  await page.getByRole('button', { name: 'Create group' }).click();
  await expect(page).toHaveURL(/\/app/);

  // Resolve the group id from the user's profile through the emulator REST API.
  const profileResponse = await fetch(`${BASE}/users/${uid}`, {
    headers: { Authorization: 'Bearer owner' },
  });
  const profile = (await profileResponse.json()) as { fields?: { groupId?: { stringValue?: string } } };
  const groupId = profile.fields?.groupId?.stringValue;
  expect(groupId).toBeTruthy();

  await seedMonthlyResult(
    groupId as string,
    '2026-02',
    { [uid]: { name: 'Alice', score: 30 }, bob: { name: 'Bob', score: 30 } },
    [uid, 'bob'],
    true,
  );

  // 320px mobile viewport: no horizontal overflow.
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/leaderboard');
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible();
  await expect(page.getByText('This month')).toBeVisible();
  await expect(page.getByText('Alice, Bob tied')).toBeVisible();
  await expect(page.getByText('Past months')).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  await page.getByLabel('Language').selectOption('pt-BR');
  await expect(page.getByRole('heading', { name: 'Ranking' })).toBeVisible();
});
