import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';
import type { ReactNode } from 'react';

const signInMock = vi.fn();
const signUpMock = vi.fn();
const requestResetMock = vi.fn();
const resetWithCodeMock = vi.fn();
const validateResetMock = vi.fn();

vi.mock('../lib/auth', () => ({
  signIn: (...args: unknown[]) => signInMock(...args),
  signUp: (...args: unknown[]) => signUpMock(...args),
  requestPasswordReset: (...args: unknown[]) => requestResetMock(...args),
}));

vi.mock('../lib/account', () => ({
  resetPasswordWithCode: (...args: unknown[]) => resetWithCodeMock(...args),
  validateResetCode: (...args: unknown[]) => validateResetMock(...args),
}));

vi.mock('../lib/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false, profile: null }),
}));

import { LoginScreen } from './LoginScreen';
import { SignUpScreen } from './SignUpScreen';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { ResetPasswordScreen } from './ResetPasswordScreen';
import { authErrorKey } from '../lib/authErrors';

function renderWithRouter(element: ReactNode, initialEntry = '/') {
  return render(<MemoryRouter initialEntries={[initialEntry]}>{element}</MemoryRouter>);
}

describe('auth screens', () => {
  beforeEach(() => {
    initI18n('en');
    signInMock.mockReset();
    signUpMock.mockReset();
    requestResetMock.mockReset();
    resetWithCodeMock.mockReset();
    validateResetMock.mockReset();
  });

  it('maps invalid credentials to translated message without revealing whether email exists', async () => {
    signInMock.mockRejectedValue({ code: 'auth/invalid-credential' });
    renderWithRouter(<LoginScreen />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Incorrect email or password.');
    });
  });

  it('blocks sign up when passwords mismatch', async () => {
    renderWithRouter(<SignUpScreen />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'secret2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Passwords do not match.');
    });
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it('shows neutral confirmation after requesting reset', async () => {
    requestResetMock.mockResolvedValue(undefined);
    renderWithRouter(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('If an account exists');
    });
  });

  it('rejects invalid reset link', async () => {
    validateResetMock.mockRejectedValue({ code: 'auth/expired-action-code' });
    renderWithRouter(<ResetPasswordScreen />, '/reset-password?oobCode=bad');
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('This reset link is invalid or expired.');
    });
  });

  it('maps auth error codes to keys', () => {
    expect(authErrorKey({ code: 'auth/too-many-requests' })).toBe('auth.errors.tooManyRequests');
    expect(authErrorKey(new Error('boom'))).toBe('auth.errors.generic');
  });
});
