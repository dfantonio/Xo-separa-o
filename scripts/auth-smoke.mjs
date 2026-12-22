// End-to-end auth smoke against the Firebase Auth + Firestore emulators.
// Run via: firebase emulators:exec --only auth,firestore "pnpm auth:smoke"

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/duotidy-997d4/databases/(default)/documents';
const KEY = 'fake-api-key';
const email = `smoke-${Date.now()}@example.com`;
const password = 'secret123';
const newPassword = 'newsecret456';

async function post(url, body, headers = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${url} -> ${response.status} ${JSON.stringify(json)}`);
  return json;
}

function assert(condition, message) {
  if (!condition) throw new Error(`assertion failed: ${message}`);
}

// 1. Sign up
const created = await post(`${AUTH}/accounts:signUp?key=${KEY}`, {
  email,
  password,
  returnSecureToken: true,
});
assert(created.localId, 'signup returns localId');
assert(created.email === email, 'signup returns email');
const uid = created.localId;

// 2. Profile doc written like the app does, read with user token (rules apply)
await post(`${AUTH}/accounts:update?key=${KEY}`, { idToken: created.idToken, displayName: 'Smoke QA' });
const profileResponse = await fetch(`${FIRESTORE}/users/${uid}`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${created.idToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    fields: {
      displayName: { stringValue: 'Smoke QA' },
      email: { stringValue: email },
      locale: { stringValue: 'pt-BR' },
      timezone: { stringValue: 'America/Sao_Paulo' },
      groupId: { nullValue: null },
    },
  }),
});
assert(profileResponse.ok, 'owner can create profile under rules');
const profileRead = await fetch(`${FIRESTORE}/users/${uid}`, {
  headers: { Authorization: `Bearer ${created.idToken}` },
});
assert(profileRead.ok, 'owner can read profile under rules');

// 3. Verify email via admin API, then sign in and confirm verified flag
await post(
  `${AUTH}/projects/duotidy-997d4/accounts:update`,
  { localId: uid, emailVerified: true },
  { Authorization: 'Bearer owner' },
);
const signedIn = await post(`${AUTH}/accounts:signInWithPassword?key=${KEY}`, {
  email,
  password,
  returnSecureToken: true,
});
assert(signedIn.email === email, 'login works');
const lookup = await post(`${AUTH}/accounts:lookup?key=${KEY}`, { idToken: signedIn.idToken });
assert(lookup.users?.[0]?.emailVerified === true, 'email verified flag is set');

// 4. Password reset: request code, read emulator oobCodes, reset, sign in with the new password.
const resetRequest = await post(`${AUTH}/accounts:sendOobCode?key=${KEY}`, {
  requestType: 'PASSWORD_RESET',
  email,
});
assert(resetRequest.email === email, 'password reset request is accepted');
const codesResponse = await fetch(
  'http://127.0.0.1:9099/emulator/v1/projects/duotidy-997d4/oobCodes',
  { headers: { Authorization: 'Bearer owner' } },
);
const codes = await codesResponse.json();
const resetEntry = codes.oobCodes?.find(
  (entry) => entry.email === email && entry.requestType === 'PASSWORD_RESET',
);
assert(resetEntry?.oobCode, 'emulator exposes reset oobCode for QA');
await post(`${AUTH}/accounts:resetPassword?key=${KEY}`, {
  oobCode: resetEntry.oobCode,
  newPassword,
});
const afterReset = await post(`${AUTH}/accounts:signInWithPassword?key=${KEY}`, {
  email,
  password: newPassword,
  returnSecureToken: true,
});
assert(afterReset.idToken, 'login after reset works with new password');

// 5. Delete account removes the user
await post(
  `${AUTH}/projects/duotidy-997d4/accounts:delete`,
  { localId: uid },
  { Authorization: 'Bearer owner' },
);
const deletedResponse = await fetch(`${AUTH}/accounts:lookup?key=${KEY}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ idToken: signedIn.idToken }),
});
const deletedBody = await deletedResponse.json();
const deletedCount = deletedBody.users?.length ?? 0;
assert(deletedCount === 0, 'deleted account no longer resolves');

console.log('auth smoke OK: signup -> profile -> verify -> login -> reset -> login -> delete');
