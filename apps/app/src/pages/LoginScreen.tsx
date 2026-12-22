import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Button, Input, Card } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { signIn } from '../lib/auth';
import { track } from '../lib/analytics';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import styles from './Auth.module.css';

export function LoginScreen() {
  const t = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      track('login_completed');
      const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/app';
      navigate(target, { replace: true });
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
        <h2 className={styles.title}>{t('auth.loginTitle')}</h2>
        <p className={styles.subtitle}>{t('auth.loginSubtitle')}</p>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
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
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" loading={submitting}>
            {submitting ? t('auth.signingIn') : t('auth.signIn')}
          </Button>
        </form>
        <div className={styles.links}>
          <Link to="/forgot-password">{t('auth.forgotPassword')}</Link>
          <Link to="/signup">{t('auth.createAccountLink')}</Link>
        </div>
      </Card>
      <LegalLinks />
    </main>
  );
}
