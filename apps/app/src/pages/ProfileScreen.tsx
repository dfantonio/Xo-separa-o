import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { Avatar, Button, Card, Input, Modal, useToast } from '../components/ui';
import { authErrorKey } from '../lib/authErrors';
import { signOut, updateDisplayName, updateProfilePreferences } from '../lib/auth';
import { changePassword, deleteOwnAccount, exportOwnData, stringifyExport } from '../lib/account';
import {
  isAnalyticsConfigured,
  setAnalyticsConsent,
  useAnalyticsConsent,
} from '../lib/analytics';
import { useAuth } from '../lib/AuthContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import styles from './Auth.module.css';
import profileStyles from './ProfileScreen.module.css';

export function ProfileScreen() {
  const t = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'UTC');
  const [saving, setSaving] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changing, setChanging] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const analyticsConsent = useAnalyticsConsent();

  async function onSaveProfile(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateDisplayName(displayName.trim());
      await updateProfilePreferences({ timezone });
      toast.show(t('auth.profileSaved'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setSaving(false);
    }
  }

  async function onChangePassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    setChanging(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast.show(t('auth.passwordChanged'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setChanging(false);
    }
  }

  async function onDeleteAccount() {
    if (!user) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteOwnAccount(user.uid);
      navigate('/login', { replace: true });
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'message' in err ? String(err.message) : '';
      setError(t(code === 'admin-has-partner' ? 'auth.errors.adminHasPartner' : authErrorKey(err)));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  async function onExport() {
    if (!user) return;
    setError(null);
    setExporting(true);
    try {
      const data = await exportOwnData(user.uid);
      const blob = new Blob([stringifyExport(data)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'duotidy-export.json';
      link.click();
      URL.revokeObjectURL(url);
      toast.show(t('auth.exportDone'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setExporting(false);
    }
  }

  async function onSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  if (!user) return null;

  return (
    <main id="main" className={styles.page}>
      <div className={styles.topBar}>
        <h1 className={styles.brand}>{t('app.title')}</h1>
        <LanguageSwitcher />
      </div>
      <Card className={styles.card}>
        <div className={profileStyles.header}>
          <Avatar name={displayName || user.email || 'U'} />
          <div>
            <h2 className={styles.title}>{t('auth.profileTitle')}</h2>
            <p className={styles.subtitle}>{t('auth.profileSubtitle')}</p>
          </div>
        </div>
        <form className={styles.form} onSubmit={onSaveProfile} noValidate>
          <Input
            label={t('auth.displayName')}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
          <Input
            label={t('auth.timezone')}
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" loading={saving}>
            {saving ? t('auth.saving') : t('auth.saveProfile')}
          </Button>
        </form>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.title}>{t('auth.account')}</h2>
        <form className={styles.form} onSubmit={onChangePassword} noValidate>
          <Input
            label={t('auth.currentPassword')}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <Input
            label={t('auth.newPassword')}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <Button type="submit" loading={changing} variant="secondary">
            {changing ? t('auth.changingPassword') : t('auth.changePassword')}
          </Button>
        </form>
        <div className={profileStyles.actions}>
          <Button variant="secondary" loading={exporting} onClick={() => void onExport()}>
            {t('auth.exportData')}
          </Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            {t('auth.deleteAccount')}
          </Button>
          <Button variant="ghost" onClick={() => void onSignOut()}>
            {t('auth.signOut')}
          </Button>
        </div>
      </Card>

      {isAnalyticsConfigured() && (
        <Card className={styles.card}>
          <h2 className={styles.title}>{t('analytics.settingsTitle')}</h2>
          <p className={styles.subtitle}>{t('analytics.settingsBody')}</p>
          <p className={styles.subtitle}>
            {analyticsConsent === 'granted'
              ? t('analytics.statusGranted')
              : analyticsConsent === 'denied'
                ? t('analytics.statusDenied')
                : t('analytics.statusUnset')}
          </p>
          <div className={profileStyles.actions}>
            <Button
              variant="secondary"
              disabled={analyticsConsent === 'granted'}
              onClick={() => setAnalyticsConsent('granted')}
            >
              {t('analytics.allow')}
            </Button>
            <Button
              variant="secondary"
              disabled={analyticsConsent === 'denied'}
              onClick={() => setAnalyticsConsent('denied')}
            >
              {t('analytics.deny')}
            </Button>
          </div>
          <p className={styles.subtitle}>{t('analytics.privacyNote')}</p>
        </Card>
      )}

      <LegalLinks />

      <Link to="/app" className={profileStyles.back}>
        {t('common.back')}
      </Link>

      <Modal
        open={deleteOpen}
        title={t('auth.deleteAccount')}
        closeLabel={t('common.close')}
        onClose={() => setDeleteOpen(false)}
      >
        <p>{t('auth.deleteWarning')}</p>
        <div className={profileStyles.actions}>
          <Button variant="danger" loading={deleting} onClick={() => void onDeleteAccount()}>
            {deleting ? t('auth.deleting') : t('auth.deleteConfirm')}
          </Button>
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Modal>
    </main>
  );
}
