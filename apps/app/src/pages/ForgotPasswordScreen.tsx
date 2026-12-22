import { Link } from 'react-router-dom';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Button, Input, Card } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { requestPasswordReset } from '../lib/auth';
import { track } from '../lib/analytics';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import styles from './Auth.module.css';

export function ForgotPasswordScreen() {
  const t = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      track('password_reset_requested');
      setSent(true);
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
        <h2 className={styles.title}>{t('auth.forgotTitle')}</h2>
        <p className={styles.subtitle}>{t('auth.forgotInstructions')}</p>
        {sent ? (
          <p className={styles.success} role="status">
            {t('auth.resetSent')}
          </p>
        ) : (
          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <Input
              label={t('auth.email')}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <Button type="submit" loading={submitting}>
              {submitting ? t('auth.sendingReset') : t('auth.sendReset')}
            </Button>
          </form>
        )}
        <div className={styles.links}>
          <Link to="/login">{t('auth.backToSignIn')}</Link>
        </div>
      </Card>
    </main>
  );
}
