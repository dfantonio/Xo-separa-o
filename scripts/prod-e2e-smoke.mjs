import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const KEY = readFileSync('apps/app/.env', 'utf8').match(/VITE_FIREBASE_API_KEY=(.*)/)[1].trim();
const APP = 'https://duotidy-app.web.app';
const LANDING = 'https://duotidy-landing.web.app';
const AUTH = 'https://identitytoolkit.googleapis.com/v1';
const PROJECT = 'duotidy-997d4';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = process.env.FIREBASE_ADMIN_TOKEN;
if (!ADMIN) throw new Error('FIREBASE_ADMIN_TOKEN is required');
const adminHeaders = { Authorization: `Bearer ${ADMIN}`, 'Content-Type': 'application/json' };

const LOCALES = {
  en: {
    email: 'Email', password: 'Password', signIn: 'Sign in', groupName: 'Group name', createGroup: 'Create group',
    newTask: 'New task', taskName: 'Task name', easy: 'Easy', save: 'Save', taskCreated: 'Task created.',
    generateInvite: /Generate invite link/i, yourName: 'Your name', requestJoin: 'Request to join', approve: 'Approve',
    leaderboard: /Leaderboard/i, profile: /Profile/i, tasks: 'Tasks', language: 'Language',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
  'pt-BR': {
    email: 'E-mail', password: 'Senha', signIn: 'Entrar', groupName: 'Nome do grupo', createGroup: 'Criar grupo',
    newTask: 'Nova tarefa', taskName: 'Nome da tarefa', easy: 'Fácil', save: 'Salvar', taskCreated: 'Tarefa criada.',
    generateInvite: /Gerar link de convite/i, yourName: 'Seu nome', requestJoin: 'Solicitar entrada', approve: 'Aprovar',
    leaderboard: /Ranking/i, profile: /Perfil/i, tasks: 'Tarefas', language: 'Idioma',
    days: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  },
};

const createdUids = [];

async function createVerified(email) {
  const signUp = await fetch(`${AUTH}/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  });
  const created = await signUp.json();
  if (created.error) throw new Error(`signup ${email}: ${JSON.stringify(created.error)}`);
  const verify = await fetch(`${AUTH}/projects/${PROJECT}/accounts:update`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ADMIN}` },
    body: JSON.stringify({ localId: created.localId, emailVerified: true }),
  });
  if (!verify.ok) throw new Error(`verify failed ${verify.status}`);
  createdUids.push(created.localId);
  return { email, uid: created.localId };
}

async function listDocs(path) {
  const out = [];
  let pageToken;
  do {
    const response = await fetch(`${FS}/${path}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`, {
      headers: { Authorization: `Bearer ${ADMIN}` },
    });
    const data = await response.json();
    out.push(...(data.documents ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return out;
}

async function deleteDoc(name) {
  await fetch(`https://firestore.googleapis.com/v1/${name}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${ADMIN}` },
  });
}

async function cleanup(uids) {
  if (uids.length > 0) {
    await fetch(`${AUTH}/projects/${PROJECT}/accounts:batchDelete`, {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({ localIds: uids }),
    });
  }
  const groups = (await listDocs('groups')).filter((doc) => uids.includes(doc.fields?.adminUid?.stringValue));
  const groupNames = new Set();
  for (const group of groups) {
    const id = group.name.split('/').pop();
    groupNames.add(group.name);
    for (const sub of ['tasks', 'completions', 'monthlyResults', 'joinRequests']) {
      for (const doc of await listDocs(`groups/${id}/${sub}`)) await deleteDoc(doc.name);
    }
    await deleteDoc(group.name);
  }
  for (const doc of await listDocs('invites')) {
    if (groupNames.has(doc.fields?.groupId?.stringValue)) await deleteDoc(doc.name);
  }
  for (const doc of await listDocs('users')) {
    if (uids.includes(doc.name.split('/').pop())) await deleteDoc(doc.name);
  }
}

async function runFlow(locale, browser) {
  const L = LOCALES[locale];
  const stamp = `${Date.now()}-${locale.replace('-', '')}`;
  const a = await createVerified(`prod-a-${stamp}@example.com`);
  const b = await createVerified(`prod-b-${stamp}@example.com`);
  const errors = [];
  const ctxA = await browser.newContext({ viewport: { width: 375, height: 800 }, locale });
  const page = await ctxA.newPage();
  await page.goto(`${APP}/login`, { waitUntil: 'domcontentloaded' });
  if (locale === 'pt-BR') await page.getByLabel(L.language).selectOption(locale);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`A console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`A pageerror: ${e.message}`));

  await page.getByLabel(L.email).fill(a.email);
  await page.getByLabel(L.password, { exact: true }).fill('secret123');
  await page.getByRole('button', { name: L.signIn }).click();
  await page.waitForURL(/\/onboarding/, { timeout: 20000 });
  await page.getByLabel(L.groupName).fill(`Prod Home ${locale}`);
  await page.getByRole('button', { name: L.createGroup }).click();
  await page.waitForURL(/\/app/, { timeout: 20000 });

  await page.getByRole('button', { name: L.newTask }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(L.taskName).fill(locale === 'pt-BR' ? 'Lavar louça' : 'Wash dishes');
  await dialog.getByRole('button', { name: L.days[new Date().getDay()], exact: true }).click();
  await dialog.getByRole('button', { name: new RegExp(`^${L.easy}`) }).click();
  await dialog.getByRole('button', { name: L.save }).click();
  await page.getByText(L.taskCreated).waitFor({ timeout: 10000 });

  const checkbox = page.getByRole('checkbox').first();
  await checkbox.waitFor({ timeout: 10000 });
  await checkbox.click();
  await page.waitForTimeout(3000);
  if ((await page.getByRole('checkbox').first().getAttribute('aria-checked')) !== 'true') {
    throw new Error(`${locale}: task did not complete`);
  }

  await page.goto(`${APP}/group`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: `Prod Home ${locale}` }).waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: L.generateInvite }).first().click();
  await page.getByTestId('invite-link').waitFor({ timeout: 15000 });
  const link = (await page.getByTestId('invite-link').innerText()).trim();
  if (!link.includes('/join?token=')) throw new Error(`${locale}: invite link missing`);

  const ctxB = await browser.newContext({ viewport: { width: 375, height: 800 }, locale });
  const pageB = await ctxB.newPage();
  pageB.on('console', (m) => { if (m.type() === 'error') errors.push(`B console: ${m.text()}`); });
  pageB.on('pageerror', (e) => errors.push(`B pageerror: ${e.message}`));
  await pageB.goto(link, { waitUntil: 'domcontentloaded' });
  await pageB.waitForURL(/\/login\?next=/, { timeout: 20000 });
  if (locale === 'pt-BR') await pageB.getByLabel(L.language).selectOption(locale);
  await pageB.getByLabel(L.email).fill(b.email);
  await pageB.getByLabel(L.password, { exact: true }).fill('secret123');
  await pageB.getByRole('button', { name: L.signIn }).click();
  await pageB.waitForURL(/\/join\?token=/, { timeout: 20000 });
  await pageB.getByRole('button', { name: L.requestJoin }).waitFor({ timeout: 20000 });
  await pageB.getByLabel(L.yourName).fill('Bob');
  await pageB.getByRole('button', { name: L.requestJoin }).click();
  await pageB.waitForTimeout(2500);

  await page.goto(`${APP}/group`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: L.approve }).first().waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: L.approve }).first().click();
  await pageB.waitForURL(/\/app/, { timeout: 20000 });

  await page.goto(`${APP}/leaderboard`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: L.leaderboard }).waitFor({ timeout: 20000 });
  await page.goto(`${APP}/profile`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: L.profile }).waitFor({ timeout: 20000 });

  await ctxA.close();
  await ctxB.close();
  console.log(`[${locale}] flow OK (login->group->task->complete->invite->join->approve->leaderboard->profile) errors=${JSON.stringify(errors)}`);
  if (errors.length > 0) throw new Error(`${locale}: console errors ${JSON.stringify(errors)}`);
}

const browser = await chromium.launch();
try {
  await runFlow('en', browser);
  await runFlow('pt-BR', browser);

  const pageL = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await pageL.goto(`${LANDING}/`, { waitUntil: 'domcontentloaded' });
  await pageL.getByRole('heading', { name: 'Home, together.' }).waitFor();
  console.log('landing CTA ->', await pageL.locator('a.btn-primary').first().getAttribute('href'));
  await pageL.goto(`${LANDING}/pt/`, { waitUntil: 'domcontentloaded' });
  await pageL.getByRole('heading', { name: 'A casa em dia, a dois.' }).waitFor();
  console.log('landing pt-BR heading OK');
} finally {
  await browser.close();
  try {
    await cleanup(createdUids);
    console.log(`cleanup: removed ${createdUids.length} test accounts and their groups/invites`);
  } catch (error) {
    console.error('cleanup failed:', error);
  }
}
