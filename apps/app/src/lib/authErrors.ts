export type AuthErrorKey =
  | 'auth.errors.invalidCredential'
  | 'auth.errors.invalidEmail'
  | 'auth.errors.emailInUse'
  | 'auth.errors.weakPassword'
  | 'auth.errors.tooManyRequests'
  | 'auth.errors.network'
  | 'auth.errors.requiresRecentLogin'
  | 'auth.errors.generic';

const CODE_MAP: Record<string, AuthErrorKey> = {
  'auth/invalid-credential': 'auth.errors.invalidCredential',
  'auth/wrong-password': 'auth.errors.invalidCredential',
  'auth/user-not-found': 'auth.errors.invalidCredential',
  'auth/invalid-email': 'auth.errors.invalidEmail',
  'auth/email-already-in-use': 'auth.errors.emailInUse',
  'auth/weak-password': 'auth.errors.weakPassword',
  'auth/too-many-requests': 'auth.errors.tooManyRequests',
  'auth/network-request-failed': 'auth.errors.network',
  'auth/requires-recent-login': 'auth.errors.requiresRecentLogin',
};

export function authErrorKey(error: unknown): AuthErrorKey {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    return CODE_MAP[code] ?? 'auth.errors.generic';
  }
  return 'auth.errors.generic';
}
