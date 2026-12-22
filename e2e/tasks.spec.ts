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

test('signup -> verify -> group -> task in Portuguese and English', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/signup');
  await page.getByLabel('Name').fill('Alice');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByLabel('Confirm password').fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/verify-email/);
  await verifyEmail(email);
  await page.getByRole('button', { name: 'I have verified my email' }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel('Group name').fill('Home');
  await page.getByRole('button', { name: 'Create group' }).click();

  await expect(page).toHaveURL(/\/app/);
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Task name').fill('Wash dishes');
  await page.getByRole('button', { name: 'Mon' }).last().click();
  await page.getByRole('button', { name: /Easy/ }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Task created.')).toBeVisible();

  await page.getByLabel('Language').selectOption('pt-BR');
  await expect(page.getByRole('heading', { name: 'Tarefas' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova tarefa' }).click();
  await expect(page.getByRole('dialog', { name: 'Nova tarefa' })).toBeVisible();
});
