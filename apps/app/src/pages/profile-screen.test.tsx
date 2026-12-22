import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';

const deleteAccountMock = vi.fn();
const signOutMock = vi.fn();
const updateNameMock = vi.fn();
const updatePrefsMock = vi.fn();
const changePasswordMock = vi.fn();
const deleteOwnAccountMock = vi.fn();
const exportDataMock = vi.fn();

vi.mock('../lib/auth', () => ({
  deleteAccount: (...args: unknown[]) => deleteAccountMock(...args),
  signOut: (...args: unknown[]) => signOutMock(...args),
  updateDisplayName: (...args: unknown[]) => updateNameMock(...args),
  updateProfilePreferences: (...args: unknown[]) => updatePrefsMock(...args),
}));

vi.mock('../lib/account', async () => {
  const actual = await vi.importActual<typeof import('../lib/account')>('../lib/account');
  return {
    ...actual,
    changePassword: (...args: unknown[]) => changePasswordMock(...args),
    deleteOwnAccount: (...args: unknown[]) => deleteOwnAccountMock(...args),
    exportOwnData: (...args: unknown[]) => exportDataMock(...args),
  };
});

const authState = {
  user: { uid: 'alice', email: 'alice@example.com', emailVerified: true, displayName: 'Alice' },
  loading: false,
  profile: {
    displayName: 'Alice',
    email: 'alice@example.com',
    locale: 'en' as const,
    timezone: 'America/Sao_Paulo',
    groupId: 'g1',
  },
};

vi.mock('../lib/AuthContext', () => ({ useAuth: () => authState }));

import { ToastProvider } from '../components/ui';
import { ProfileScreen } from './ProfileScreen';

function renderScreen() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <ProfileScreen />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    initI18n('en');
    window.localStorage.clear();
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
    deleteAccountMock.mockReset();
    signOutMock.mockReset();
    deleteOwnAccountMock.mockReset();
    exportDataMock.mockReset();
    Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:test'), configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
  });

  it('links to privacy, terms and support', () => {
    renderScreen();
    expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toContain('/privacy/');
    expect(screen.getByRole('link', { name: 'Terms of use' }).getAttribute('href')).toContain('/terms/');
    expect(screen.getByRole('link', { name: 'Support' }).getAttribute('href')).toContain('github.com');
  });

  it('explains admin-with-partner deletion restriction without wiping data', async () => {
    deleteOwnAccountMock.mockRejectedValue(new Error('admin-has-partner'));
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('You are the group admin');
    });
    expect(deleteOwnAccountMock).toHaveBeenCalledWith('alice');
  });

  it('lets the user withdraw or grant analytics consent in profile', () => {
    renderScreen();
    expect(screen.getByText('Not chosen yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allow' }));
    expect(window.localStorage.getItem('duotidy.analytics-consent')).toBe('granted');
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(window.localStorage.getItem('duotidy.analytics-consent')).toBe('denied');
  });
});
