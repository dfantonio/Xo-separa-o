// Zero-cost Firestore backup/restore helper for the Spark plan.
// Uses the Firebase CLI's cached access token, so it needs no Cloud Storage billing.
// Usage:
//   node scripts/backup-firestore.mjs export backups/firestore-YYYYMMDD.json
//   node scripts/backup-firestore.mjs import backups/firestore-YYYYMMDD.json
// Requires `firebase login` once (token auto-refreshed by the CLI cache if valid).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { homedir } from 'node:os';

const PROJECT = 'duotidy-997d4';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const TOKEN = JSON.parse(
  readFileSync(`${homedir()}/.config/configstore/firebase-tools.json`, 'utf8'),
).tokens.access_token;

async function api(path, init = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  return response.json();
}

async function listCollection(collectionPath) {
  const docs = [];
  let pageToken;
  do {
    const query = pageToken ? `?pageSize=300&pageToken=${pageToken}` : '?pageSize=300';
    const page = await api(`/${collectionPath}${query}`);
    docs.push(...(page.documents ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return docs;
}

async function exportAll() {
  const data = {};
  const roots = ['users', 'groups', 'invites'];
  const groupChildren = ['tasks', 'completions', 'monthlyResults', 'joinRequests'];
  const queue = [...roots];
  while (queue.length > 0) {
    const collectionPath = queue.shift();
    const docs = await listCollection(collectionPath);
    data[collectionPath] = docs;
    if (collectionPath.startsWith('groups/') && collectionPath.split('/').length === 2) {
      const groupId = collectionPath.split('/')[1];
      for (const child of groupChildren) queue.push(`groups/${groupId}/${child}`);
    }
  }
  return data;
}

async function importAll(data) {
  let written = 0;
  for (const [collectionPath, docs] of Object.entries(data)) {
    for (const document of docs) {
      const id = document.name.split('/').pop();
      await api(`/${collectionPath}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ fields: document.fields ?? {} }),
      });
      written += 1;
    }
  }
  return written;
}

const [mode, file] = process.argv.slice(2);
if (mode === 'export') {
  const data = await exportAll();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2));
  const count = Object.values(data).reduce((total, docs) => total + docs.length, 0);
  console.log(`Exported ${count} documents across ${Object.keys(data).length} collections to ${file}`);
} else if (mode === 'import') {
  const written = await importAll(JSON.parse(readFileSync(file, 'utf8')));
  console.log(`Imported ${written} documents from ${file}`);
} else {
  console.error('Usage: node scripts/backup-firestore.mjs export|import <file>');
  process.exit(1);
}
