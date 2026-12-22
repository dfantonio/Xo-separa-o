import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { Button, Card, Input, useToast } from '../components/ui';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useAuth } from '../lib/AuthContext';
import { getInvite, requestJoin, setOwnGroupId, subscribeOwnJoinRequest } from '../lib/groups';
import { updateProfilePreferences } from '../lib/auth';
import { track } from '../lib/analytics';
import type { Invite } from '../lib/groups';
import styles from './Group.module.css';

type InviteState = 'loading' | 'invalid' | 'valid';

export function JoinScreen() {
  const t = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [state, setState] = useState<InviteState>('loading');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [name, setName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState(false);
  const [requestStatus, setRequestStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) {
      setState('invalid');
      return;
    }
    void getInvite(token)
      .then((found) => {
        if (!active) return;
        if (!found || found.used || found.expiresAt.toMillis() <= Date.now()) {
          setState('invalid');
          return;
        }
        setInvite(found);
        setState('valid');
      })
      .catch(() => {
        if (active) setState('invalid');
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/join?token=${token}`)}`, { replace: true });
    }
  }, [user, token, navigate]);

  useEffect(() => {
    if (!invite || !user) return;
    return subscribeOwnJoinRequest(
      invite.groupId,
      user.uid,
      (request) => {
        setRequestStatus(request?.status ?? null);
        if (request?.status === 'approved' && invite) {
          void setOwnGroupId(user.uid, invite.groupId)
            .then(() => {
              track('member_joined');
              toast.show(t('group.joined'), 'success');
              navigate('/app', { replace: true });
            })
            .catch(() => undefined);
        }
      },
      () => undefined,
    );
  }, [invite, user, navigate, t, toast]);

  async function onRequestJoin(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invite || !user) return;
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setError(t('group.nameRequired'));
      return;
    }
    setSending(true);
    try {
      await requestJoin(invite.groupId, invite.token, user.uid, trimmed);
      await updateProfilePreferences({ pendingJoinGroupId: invite.groupId });
      track('join_request_sent');
      setPending(true);
      toast.show(t('group.requestSent'), 'success');
    } catch {
      setError(t('group.requestFailed'));
    } finally {
      setSending(false);
    }
  }

  return (
    <main id="main" className={styles.page}>
      <div className={styles.memberRow}>
        <h1 className={styles.title}>{t('app.title')}</h1>
        <LanguageSwitcher />
      </div>
      <Card className={styles.card}>
        {state === 'loading' && <p role="status">{t('common.loading')}</p>}
        {state === 'invalid' && (
          <>
            <h2 className={styles.title}>{t('group.inviteInvalidTitle')}</h2>
            <p className={styles.subtitle}>{t('group.inviteInvalid')}</p>
            <Link to="/app">{t('common.back')}</Link>
          </>
        )}
        {state === 'valid' && invite && (
          <>
            <h2 className={styles.title}>{t('group.inviteTo', { name: invite.inviterName })}</h2>
            {requestStatus === 'rejected' && (
              <p className={styles.error} role="status">
                {t('group.requestRejected')}
              </p>
            )}
            {pending || requestStatus === 'pending' ? (
              <p className={styles.subtitle} role="status">
                {t('group.requestPending')}
              </p>
            ) : (
              <form className={styles.form} onSubmit={onRequestJoin} noValidate>
                <Input
                  label={t('group.yourName')}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" loading={sending}>
                  {sending ? t('group.sendingRequest') : t('group.requestJoin')}
                </Button>
              </form>
            )}
          </>
        )}
      </Card>
    </main>
  );
}
