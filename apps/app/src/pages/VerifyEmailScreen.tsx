import { useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Button, Card } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { resendVerification } from '../lib/auth';
import { completeEmailVerification } from '../lib/account';
import { useAuth } from '../lib/AuthContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import styles from './Auth.module.css';

export function VerifyEmailScreen() {
  const t = useTranslation();
  const navigate = useNavigate();
  const { user, loading, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') ?? '';
  const [verifiedByLink, setVerifiedByLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    if (!oobCode) return;
    completeEmailVerification(oobCode)
      .then(() => {
        if (active) setVerifiedByLink(true);
      })
      .catch((err) => {
        if (active) setError(t(authErrorKey(err)));
      });
    return () => {
      active = false;
    };
  }, [oobCode, t]);

  useEffect(() => {
    if (!loading && !user) navigate('/login', { replace: true });
    if (!loading && user?.emailVerified) navigate('/app', { replace: true });
  }, [loading, user, navigate]);

  async function onResend() {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      await resendVerification();
      setMessage(t('auth.emailSent'));
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setSubmitting(false);
    }
  }

  async function onCheck() {
    setError(null);
    setMessage(null);
    setChecking(true);
    try {
      const updated = await refreshUser();
      if (updated?.emailVerified) {
        navigate('/app', { replace: true });
      } else {
        setError(t('auth.emailNotVerified'));
      }
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setChecking(false);
    }
  }

  return (
    <main id="main" className={styles.page}>
      <div className={styles.topBar}>
        <h1 className={styles.brand}>{t('app.title')}</h1>
        <LanguageSwitcher />
      </div>
      <Card className={styles.card}>
        <h2 className={styles.title}>{t('auth.verifyTitle')}</h2>
        {verifiedByLink ? (
          <p className={styles.success} role="status">
            {t('auth.checkEmail')}
          </p>
        ) : (
          <>
            <p className={styles.subtitle}>
              {t('auth.verifyInstructions', { email: user?.email ?? '' })}
            </p>
            {message && (
              <p className={styles.success} role="status">
                {message}
              </p>
            )}
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.form}>
              <Button onClick={onResend} loading={submitting} variant="secondary">
                {submitting ? t('auth.resendingEmail') : t('auth.resendEmail')}
              </Button>
              <Button onClick={onCheck} loading={checking}>
                {t('auth.checkEmail')}
              </Button>
            </div>
          </>
        )}
      </Card>
    </main>
  );
}
