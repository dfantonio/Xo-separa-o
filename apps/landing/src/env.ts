const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

function trimSlash(value: string): string {
  return value.replace(/\/$/, '');
}

export const SITE_URL = trimSlash(env.PUBLIC_SITE_URL ?? env.SITE_URL ?? 'https://duotidy-landing.web.app');
export const APP_URL = trimSlash(env.PUBLIC_APP_URL ?? 'https://duotidy-app.web.app');
export const SUPPORT_URL =
  env.PUBLIC_SUPPORT_URL ?? 'https://github.com/dfantonio/Xo-separa-o/issues';
export const POSTHOG_KEY = env.PUBLIC_POSTHOG_KEY ?? '';
export const POSTHOG_HOST = trimSlash(env.PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com');
