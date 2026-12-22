// End-to-end group flow smoke against the Firestore + Auth emulators using the
// same Security Rules the app uses. Run via:
// firebase emulators:exec --only auth,firestore "node scripts/group-smoke.mjs"

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const BASE = 'http://127.0.0.1:8080/v1/projects/duotidy-997d4/databases/(default)/documents';
const KEY = 'fake-api-key';

async function post(url, body, headers = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${url} -> ${response.status} ${JSON.stringify(json)}`);
  return json;
}

async function patch(path, body, token, ok = true) {
  const response = await fetch(`${BASE}/${path}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: body }),
  });
  if ((response.status >= 200 && response.status < 300) !== ok) {
    const text = await response.text();
    throw new Error(`PATCH ${path} -> ${response.status} ${text} (expected ${ok ? 'ok' : 'fail'})`);
  }
  return response;
}

async function getDoc(path, token, ok = true) {
  const response = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if ((response.ok) !== ok) throw new Error(`GET ${path} -> ${response.status} (expected ${ok ? 'ok' : 'fail'})`);
  const json = await response.json().catch(() => ({}));
  return json.fields ?? json;
}

function assert(condition, message) {
  if (!condition) throw new Error(`assertion failed: ${message}`);
}

async function signUp(label) {
  const email = `${label}-${Date.now()}@example.com`;
  const created = await post(`${AUTH}/accounts:signUp?key=${KEY}`, {
    email,
    password: 'secret123',
    returnSecureToken: true,
  });
  const token = created.idToken;
  const uid = created.localId;
  await patch(
    `users/${uid}`,
    {
      displayName: { stringValue: label },
      email: { stringValue: email },
      locale: { stringValue: 'en' },
      timezone: { stringValue: 'America/Sao_Paulo' },
      groupId: { nullValue: null },
    },
    token,
  );
  return { uid, token, email };
}

const alice = await signUp('Alice');
const bob = await signUp('Bob');
const groupId = `g-${Date.now()}`;
const token = `t${Date.now()}${'x'.repeat(24)}`;

// 1. Alice creates the group as admin and links her profile.
await patch(
  `groups/${groupId}`,
  {
    name: { stringValue: 'Our home' },
    adminUid: { stringValue: alice.uid },
    memberUids: { arrayValue: { values: [{ stringValue: alice.uid }] } },
    members: {
      mapValue: {
        fields: {
          [alice.uid]: {
            mapValue: {
              fields: {
                name: { stringValue: 'Alice' },
                score: { integerValue: '0' },
              },
            },
          },
        },
      },
    },
    timezone: { stringValue: 'America/Sao_Paulo' },
    plan: { stringValue: 'free' },
  },
  alice.token,
);
await patch(`users/${alice.uid}`, {
  displayName: { stringValue: 'Alice' },
  email: { stringValue: alice.email },
  locale: { stringValue: 'en' },
  timezone: { stringValue: 'America/Sao_Paulo' },
  groupId: { stringValue: groupId },
}, alice.token);
assert((await getDoc(`groups/${groupId}`, alice.token)).name?.stringValue === 'Our home', 'admin sees group');

// 2. Bob cannot read the group yet.
await getDoc(`groups/${groupId}`, bob.token, false);

// 3. Alice creates an invite.
const expires = new Date(Date.now() + 7 * 86400000).toISOString();
await patch(
  `invites/${token}`,
  {
    groupId: { stringValue: groupId },
    createdBy: { stringValue: alice.uid },
    inviterName: { stringValue: 'Alice' },
    used: { booleanValue: false },
    expiresAt: { timestampValue: expires },
  },
  alice.token,
);

// 4. Bob reads invite and sends a join request.
assert((await getDoc(`invites/${token}`, bob.token)).groupId?.stringValue === groupId, 'invite readable');
await patch(
  `groups/${groupId}/joinRequests/${bob.uid}`,
  {
    uid: { stringValue: bob.uid },
    name: { stringValue: 'Bob' },
    token: { stringValue: token },
    status: { stringValue: 'pending' },
  },
  bob.token,
);

// 5. Alice approves: adds Bob, marks request approved, marks invite used.
await patch(
  `groups/${groupId}`,
  {
    name: { stringValue: 'Our home' },
    adminUid: { stringValue: alice.uid },
    memberUids: {
      arrayValue: { values: [{ stringValue: alice.uid }, { stringValue: bob.uid }] },
    },
    members: {
      mapValue: {
        fields: {
          [alice.uid]: {
            mapValue: { fields: { name: { stringValue: 'Alice' }, score: { integerValue: '0' } } },
          },
          [bob.uid]: {
            mapValue: { fields: { name: { stringValue: 'Bob' }, score: { integerValue: '0' } } },
          },
        },
      },
    },
    timezone: { stringValue: 'America/Sao_Paulo' },
    plan: { stringValue: 'free' },
  },
  alice.token,
);
await patch(
  `groups/${groupId}/joinRequests/${bob.uid}`,
  {
    uid: { stringValue: bob.uid },
    name: { stringValue: 'Bob' },
    token: { stringValue: token },
    status: { stringValue: 'approved' },
  },
  alice.token,
);
await patch(
  `invites/${token}`,
  {
    groupId: { stringValue: groupId },
    createdBy: { stringValue: alice.uid },
    inviterName: { stringValue: 'Alice' },
    used: { booleanValue: true },
    expiresAt: { timestampValue: expires },
  },
  alice.token,
);

// 6. Both see the group.
assert((await getDoc(`groups/${groupId}`, bob.token)).adminUid?.stringValue === alice.uid, 'member sees group');

// 7. Alice removes Bob; Bob loses read access.
await patch(
  `groups/${groupId}`,
  {
    name: { stringValue: 'Our home' },
    adminUid: { stringValue: alice.uid },
    memberUids: { arrayValue: { values: [{ stringValue: alice.uid }] } },
    members: {
      mapValue: {
        fields: {
          [alice.uid]: {
            mapValue: { fields: { name: { stringValue: 'Alice' }, score: { integerValue: '0' } } },
          },
        },
      },
    },
    timezone: { stringValue: 'America/Sao_Paulo' },
    plan: { stringValue: 'free' },
  },
  alice.token,
);
await getDoc(`groups/${groupId}`, bob.token, false);

console.log('group smoke OK: create -> invite -> request -> approve -> both see -> remove -> access revoked');
