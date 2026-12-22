import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Button, Input, Card } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { resetPasswordWithCode, validateResetCode } from '../lib/account';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import styles from './Auth.module.css';

export function ResetPasswordScreen() {
  const t = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') ?? '';
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!oobCode) {
      setChecking(false);
      setValid(false);
      return;
    }
    validateResetCode(oobCode)
      .then(() => {
        if (active) setValid(true);
      })
      .catch(() => {
        if (active) setValid(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [oobCode]);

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
    try {
      await resetPasswordWithCode(oobCode, password);
      navigate('/login', { replace: true });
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
        <h2 className={styles.title}>{t('auth.resetTitle')}</h2>
        {checking ? (
          <p>{t('common.loading')}</p>
        ) : !valid ? (
          <p className={styles.error} role="alert">
            {t('auth.resetLinkInvalid')}
          </p>
        ) : (
          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <Input
              label={t('auth.newPassword')}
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
              {submitting ? t('auth.updatingPassword') : t('auth.updatePassword')}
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
