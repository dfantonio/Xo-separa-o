import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { Button, Card, Input, useToast } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { createGroup } from '../lib/groups';
import { track } from '../lib/analytics';
import { authErrorKey } from '../lib/authErrors';
import styles from './Group.module.css';

export function OnboardingScreen() {
  const t = useTranslation();
  const toast = useToast();
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (profile?.groupId) {
    return <Navigate to="/app" replace />;
  }

  async function onCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setCreating(true);
    try {
      const memberName = name.trim() || user.email || 'User';
      const timezone = profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
      await createGroup(groupName.trim() || t('group.defaultName'), timezone, user.uid, memberName);
      track('group_created');
      toast.show(t('group.created'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setCreating(false);
    }
  }

  return (
    <main id="main" className={styles.page}>
      <Card className={styles.card}>
        <h1 className={styles.title}>{t('group.onboardingTitle')}</h1>
        <p className={styles.subtitle}>{t('group.onboardingSubtitle')}</p>
        <form className={styles.form} onSubmit={onCreate} noValidate>
          <Input
            label={t('group.yourName')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <Input
            label={t('group.groupName')}
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            required
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" loading={creating}>
            {creating ? t('group.creating') : t('group.create')}
          </Button>
        </form>
        <p className={styles.subtitle}>{t('group.haveInvite')}</p>
      </Card>
    </main>
  );
}
