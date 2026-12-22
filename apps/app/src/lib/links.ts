const trimSlash = (value: string) => value.replace(/\/$/, '');

export const APP_URL = trimSlash(
  (import.meta.env.VITE_APP_URL as string | undefined) ?? window.location.origin,
);

export const SITE_URL = trimSlash(
  (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://duotidy-landing.web.app',
);

export const SUPPORT_URL =
  (import.meta.env.VITE_SUPPORT_URL as string | undefined) ??
  'https://github.com/dfantonio/Xo-separa-o/issues';

export function inviteLink(token: string): string {
  return `${APP_URL}/join?token=${encodeURIComponent(token)}`;
}

export function legalUrl(page: 'privacy' | 'terms', locale: string): string {
  const prefix = locale === 'pt-BR' ? '/pt' : '';
  return `${SITE_URL}${prefix}/${page}/`;
}
