import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAnalyticsConsent,
  isAnalyticsConfigured,
  setAnalyticsConsent,
  track,
} from './analytics';

const fetchMock = vi.fn();

describe('analytics', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://eu.i.posthog.com');
  });

  it('does not send anything before consent', () => {
    expect(isAnalyticsConfigured()).toBe(true);
    expect(getAnalyticsConsent()).toBeNull();
    track('signup_completed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays a no-op when provider is not configured', () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    setAnalyticsConsent('granted');
    expect(isAnalyticsConfigured()).toBe(false);
    track('task_created');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends one anonymous event after consent with allowlisted properties only', async () => {
    setAnalyticsConsent('granted');
    track('task_created', { plan: 'free', taskName: 'Wash dishes' } as never);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://eu.i.posthog.com/i/v1/analytics/events');
    const body = JSON.parse(String(init.body)) as {
      batch: Array<{ event: string; options: Record<string, unknown>; properties: Record<string, unknown> }>;
    };
    expect(body.batch).toHaveLength(1);
    expect(body.batch[0]?.event).toBe('task_created');
    expect(body.batch[0]?.options.process_person_profile).toBe(false);
    expect(body.batch[0]?.properties.plan).toBe('free');
    expect(body.batch[0]?.properties).not.toHaveProperty('taskName');
  });

  it('stops sending after consent is declined', () => {
    setAnalyticsConsent('granted');
    track('login_completed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setAnalyticsConsent('denied');
    track('login_completed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('duotidy.analytics-visitor')).toBeNull();
  });
});
