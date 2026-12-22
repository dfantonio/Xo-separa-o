import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const PROJECT = 'duotidy-997d4';

async function verifyEmail(email: string) {
  const signIn = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  });
  const { localId } = (await signIn.json()) as { localId: string };
  await fetch(`${AUTH}/projects/${PROJECT}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId, emailVerified: true }),
  });
}

async function expectNoSeriousAxe(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

async function expectNoOverflow(page: import('@playwright/test').Page) {
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
  }
  await page.setViewportSize({ width: 375, height: 800 });
}

test('accessible and responsive across main screens', async ({ page, context }) => {
  const email = `a11y-${Date.now()}@example.com`;

  await page.goto('/login');
  await expectNoSeriousAxe(page);
  await expectNoOverflow(page);

  await page.goto('/signup');
  await expectNoSeriousAxe(page);

  await page.getByLabel('Name').fill('Alice');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByLabel('Confirm password').fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await verifyEmail(email);
  await page.getByRole('button', { name: 'I have verified my email' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  await expectNoSeriousAxe(page);

  await page.getByLabel('Group name').fill('Home');
  await page.getByRole('button', { name: 'Create group' }).click();
  await expect(page).toHaveURL(/\/app/);
  await expectNoSeriousAxe(page);
  await expectNoOverflow(page);

  await page.getByRole('button', { name: 'New task' }).click();
  await expectNoSeriousAxe(page);
  await page.getByLabel('Task name').fill('Wash dishes');
  await page.getByRole('button', { name: 'Mon' }).last().click();
  await page.getByRole('button', { name: /Easy/ }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Task created.')).toBeVisible();

  await page.getByRole('button', { name: 'New task' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await context.setOffline(true);
  await expect(page.getByText('You are offline')).toBeVisible();
  await expect(page.getByText('Wash dishes')).toBeVisible();
  await context.setOffline(false);

  await page.goto('/leaderboard');
  await expectNoSeriousAxe(page);
  await expectNoOverflow(page);

  await page.goto('/group');
  await expectNoSeriousAxe(page);
  await expectNoOverflow(page);

  await page.goto('/profile');
  await expectNoSeriousAxe(page);
  await expectNoOverflow(page);
});
