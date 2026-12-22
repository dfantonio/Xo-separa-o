import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const projectId = 'duotidy-test';
const rules = readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8');

let testEnv: Awaited<ReturnType<typeof initializeTestEnvironment>>;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

const profile = {
  displayName: 'Alex',
  email: 'alex@example.com',
  locale: 'en',
  timezone: 'America/Sao_Paulo',
  groupId: null,
};

describe('users/{uid} rules', () => {
  it('owner can create, read, update and delete their profile', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(alice, 'users/alice'), profile));
    await assertSucceeds(getDoc(doc(alice, 'users/alice')));
    await assertSucceeds(updateDoc(doc(alice, 'users/alice'), { displayName: 'Alex 2' }));
    await assertSucceeds(deleteDoc(doc(alice, 'users/alice')));
  });

  it('anonymous cannot read or write users', async () => {
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(anon, 'users/alice'), profile));
    await assertSucceeds(setDoc(doc(testEnv.authenticatedContext('alice').firestore(), 'users/alice'), profile));
    await assertFails(getDoc(doc(anon, 'users/alice')));
  });

  it('another signed-in user cannot read or write a profile', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(setDoc(doc(alice, 'users/alice'), profile));
    await assertFails(getDoc(doc(bob, 'users/alice')));
    await assertFails(updateDoc(doc(bob, 'users/alice'), { displayName: 'Mallory' }));
    await assertFails(deleteDoc(doc(bob, 'users/alice')));
  });

  it('rejects invalid profile shape and email mutation', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(alice, 'users/alice'), { ...profile, locale: 'fr' }));
    await assertFails(setDoc(doc(alice, 'users/alice'), { ...profile, email: 123 }));
    await assertSucceeds(setDoc(doc(alice, 'users/alice'), profile));
    await assertFails(updateDoc(doc(alice, 'users/alice'), { email: 'other@example.com' }));
    await assertSucceeds(updateDoc(doc(alice, 'users/alice'), { groupId: 'group-1' }));
  });
});
