import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Button, Input, Card } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { signUp } from '../lib/auth';
import { track } from '../lib/analytics';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import styles from './Auth.module.css';

export function SignUpScreen() {
  const t = useTranslation();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.passwordsMismatch'));
      return;
    }
    setSubmitting(true);
    track('signup_started');
    try {
      await signUp(email.trim(), password, displayName.trim());
      track('signup_completed');
      navigate('/verify-email', { replace: true });
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main" className={styles.page}>
      <div className={styles.topBar}>
        <h1 className={styles.brand}>{t('app.title')}</h1>
        <LanguageSwitcher />
      </div>
      <Card className={styles.card}>
        <h2 className={styles.title}>{t('auth.createAccountLink')}</h2>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <Input
            label={t('auth.displayName')}
            autoComplete="name"
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <Input
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label={t('auth.password')}
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Input
            label={t('auth.confirmPassword')}
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" loading={submitting}>
            {submitting ? t('auth.signingUp') : t('auth.signUp')}
          </Button>
        </form>
        <div className={styles.links}>
          <Link to="/login">{t('auth.haveAccount')}</Link>
        </div>
      </Card>
      <LegalLinks />
    </main>
  );
}
