import { useEffect, useState } from 'react';
import { getLocale } from '@duotidy/i18n';

export type AnalyticsEvent =
  | 'signup_started'
  | 'signup_completed'
  | 'login_completed'
  | 'password_reset_requested'
  | 'group_created'
  | 'invite_created'
  | 'join_request_sent'
  | 'member_joined'
  | 'member_removed'
  | 'task_created'
  | 'task_completed'
  | 'task_uncompleted'
  | 'task_deleted'
  | 'leaderboard_viewed'
  | 'locale_changed'
  | 'pwa_installed';

export type AnalyticsConsent = 'granted' | 'denied';
export type AnalyticsConsentState = AnalyticsConsent | null;

export interface AnalyticsEventProps {
  locale?: string;
  platform?: 'web' | 'pwa';
  isPWA?: boolean;
  plan?: string;
  page?: string;
  cta?: string;
}

const CONSENT_KEY = 'duotidy.analytics-consent';
const VISITOR_KEY = 'duotidy.analytics-visitor';
const CONSENT_EVENT = 'duotidy:analytics-consent';
const SDK_INFO = 'duotidy-web/0.1.0';
const ALLOWED_PROPERTY_KEYS = ['locale', 'platform', 'isPWA', 'plan', 'page', 'cta'] as const;

function analyticsConfig(): { token: string; host: string } | null {
  const token = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
  if (!token) return null;
  const host = ((import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://eu.i.posthog.com').replace(/\/$/, '');
  return { token, host };
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const media = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return media || iosStandalone;
}

export function isAnalyticsConfigured(): boolean {
  return analyticsConfig() !== null;
}

export function getAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(decision: AnalyticsConsent): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_KEY, decision);
    if (decision === 'denied') window.localStorage.removeItem(VISITOR_KEY);
  } catch {
    // Storage unavailable (private mode); the preference applies to this session only.
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function subscribeAnalyticsConsent(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener(CONSENT_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CONSENT_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function useAnalyticsConsent(): AnalyticsConsentState {
  const [consent, setConsent] = useState<AnalyticsConsentState>(getAnalyticsConsent);
  useEffect(
    () => subscribeAnalyticsConsent(() => setConsent(getAnalyticsConsent())),
    [],
  );
  return consent;
}

function visitorId(): string {
  const existing = window.localStorage.getItem(VISITOR_KEY);
  if (existing) return existing;
  const created = uuid();
  window.localStorage.setItem(VISITOR_KEY, created);
  return created;
}

export function track(event: AnalyticsEvent, props: AnalyticsEventProps = {}): void {
  if (typeof window === 'undefined') return;
  const config = analyticsConfig();
  if (!config || getAnalyticsConsent() !== 'granted') return;

  let distinctId: string;
  try {
    distinctId = visitorId();
  } catch {
    return;
  }

  const standalone = isStandalone();
  const properties: Record<string, unknown> = {
    locale: getLocale(),
    platform: standalone ? 'pwa' : 'web',
    isPWA: standalone,
  };
  // Only allowlisted, non-identifying properties leave the browser.
  for (const key of ALLOWED_PROPERTY_KEYS) {
    const value = props[key];
    if (value !== undefined) properties[key] = value;
  }

  const timestamp = new Date().toISOString();
  const requestId = uuid();
  const body = {
    created_at: timestamp,
    batch: [
      {
        event,
        uuid: uuid(),
        distinct_id: distinctId,
        timestamp,
        options: { process_person_profile: false },
        properties,
      },
    ],
  };

  void fetch(`${config.host}/i/v1/analytics/events`, {
    method: 'POST',
    keepalive: true,
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
      'PostHog-Sdk-Info': SDK_INFO,
      'PostHog-Request-Id': requestId,
      'PostHog-Attempt': '1',
      'PostHog-Request-Timestamp': timestamp,
    },
    body: JSON.stringify(body),
  }).catch(() => undefined);
}

let pwaListenerAttached = false;

export function listenForPwaInstall(): void {
  if (typeof window === 'undefined' || pwaListenerAttached) return;
  pwaListenerAttached = true;
  window.addEventListener('appinstalled', () => track('pwa_installed'));
}
