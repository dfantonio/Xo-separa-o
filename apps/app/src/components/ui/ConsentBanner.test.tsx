import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';
import { ConsentBanner } from './ConsentBanner';

describe('ConsentBanner', () => {
  beforeEach(() => {
    initI18n('en');
    window.localStorage.clear();
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  });

  it('renders when configured and no choice stored, then persists choice', async () => {
    render(<ConsentBanner />);
    expect(screen.getByRole('region', { name: 'Help improve DuoTidy' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allow analytics' }));
    await waitFor(() => {
      expect(window.localStorage.getItem('duotidy.analytics-consent')).toBe('granted');
    });
    expect(screen.queryByRole('region', { name: 'Help improve DuoTidy' })).toBeNull();
  });

  it('stays hidden when no PostHog key is configured', () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    render(<ConsentBanner />);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('stays hidden after a previous decline', () => {
    window.localStorage.setItem('duotidy.analytics-consent', 'denied');
    render(<ConsentBanner />);
    expect(screen.queryByRole('region')).toBeNull();
  });
});
