import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { Avatar, Button, Card, Modal, useToast } from '../components/ui';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../lib/AuthContext';
import { useGroup } from '../lib/GroupContext';
import { Timestamp } from 'firebase/firestore';
import { signOut } from '../lib/auth';
import {
  approveJoinRequest,
  createInvite,
  deleteGroup,
  leaveGroup,
  listActiveInvites,
  rejectJoinRequest,
  removeMember,
  revokeInvite,
  subscribeJoinRequests,
} from '../lib/groups';
import type { Invite, JoinRequest } from '../lib/groups';
import { inviteLink } from '../lib/links';
import { track } from '../lib/analytics';
import { authErrorKey } from '../lib/authErrors';
import styles from './Group.module.css';

export function HomeScreen() {
  const t = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { group, loading, accessRevoked } = useGroup();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = Boolean(user && group && group.adminUid === user.uid);

  useEffect(() => {
    if (!group || !user || !isAdmin) {
      setInvite(null);
      setRequests([]);
      return;
    }
    let active = true;
    void listActiveInvites(group.id, user.uid)
      .then((invites) => {
        if (active) setInvite(invites[0] ?? null);
      })
      .catch(() => undefined);
    const unsubscribe = subscribeJoinRequests(
      group.id,
      (items) => {
        if (active) setRequests(items.filter((item) => item.status === 'pending'));
      },
      () => undefined,
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [group, user, isAdmin]);

  if (accessRevoked) {
    return (
      <main id="main" className={styles.page}>
        <Card className={styles.card}>
          <p className={styles.notice} role="status">
            {t('group.accessRevoked')}
          </p>
          <Link to="/app">{t('common.back')}</Link>
        </Card>
      </main>
    );
  }

  if (loading || !group) {
    return (
      <main id="main" className={styles.page}>
        <p role="status">{t('common.loading')}</p>
      </main>
    );
  }

  async function onGenerateInvite() {
    if (!group || !user) return;
    setError(null);
    setBusy(true);
    try {
      const inviterName = profile?.displayName || user.displayName || user.email || '';
      const token = await createInvite(group.id, inviterName, user.uid);
      setInvite({
        token,
        groupId: group.id,
        createdBy: user.uid,
        inviterName,
        used: false,
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 86400000)),
      });
      track('invite_created');
      toast.show(t('group.inviteCreated'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onRevokeInvite() {
    if (!invite) return;
    setError(null);
    setBusy(true);
    try {
      await revokeInvite(invite.token);
      setInvite(null);
      toast.show(t('group.inviteRevoked'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onApprove(request: JoinRequest) {
    if (!group) return;
    setError(null);
    setBusy(true);
    try {
      await approveJoinRequest(group.id, request);
      setInvite(null);
      toast.show(t('group.memberApproved'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onReject(request: JoinRequest) {
    if (!group) return;
    setError(null);
    setBusy(true);
    try {
      await rejectJoinRequest(group.id, request.uid);
      toast.show(t('group.requestRejected'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onRemoveMember() {
    if (!group || !user || !confirmRemove) return;
    setError(null);
    setBusy(true);
    try {
      await removeMember(group.id, user.uid, confirmRemove);
      track('member_removed');
      setConfirmRemove(null);
      toast.show(t('group.memberRemoved'), 'success');
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onLeaveGroup() {
    if (!group || !user) return;
    setError(null);
    setBusy(true);
    try {
      await leaveGroup(group.id, user.uid);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteGroup() {
    if (!group || !user) return;
    setError(null);
    setBusy(true);
    try {
      await deleteGroup(group.id, user.uid);
      setConfirmDelete(false);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function onSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const memberUids = group.memberUids;

  return (
    <main id="main" className={styles.page}>
      <div className={styles.memberRow}>
        <h1 className={styles.title}>{group.name || t('group.defaultName')}</h1>
        <div className={styles.actions}>
          <LanguageSwitcher />
          <Link to="/app">{t('tasks.title')}</Link>
          <Link to="/leaderboard">{t('leaderboard.title')}</Link>
          <Link to="/profile">{t('auth.profileTitle')}</Link>
        </div>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Card className={styles.card}>
        <h2 className={styles.title}>{t('group.membersTitle')}</h2>
        <ul className={styles.members}>
          {memberUids.map((uid) => {
            const member = group.members[uid];
            const isMemberAdmin = uid === group.adminUid;
            return (
              <li key={uid} className={styles.memberRow}>
                <div className={styles.memberInfo}>
                  <Avatar name={member?.name || uid} tone={isMemberAdmin ? 'brand' : 'partner'} />
                  <span>{member?.name || uid}</span>
                  {isMemberAdmin && <span className={styles.badge}>{t('group.adminBadge')}</span>}
                </div>
                {isAdmin && uid !== user?.uid && (
                  <Button variant="danger" onClick={() => setConfirmRemove(uid)}>
                    {t('group.removeMember')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {!isAdmin && (
          <div className={styles.actions}>
            <Button variant="secondary" loading={busy} onClick={() => void onLeaveGroup()}>
              {t('group.leave')}
            </Button>
          </div>
        )}
        {isAdmin && memberUids.length === 1 && (
          <div className={styles.actions}>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              {t('group.deleteGroup')}
            </Button>
          </div>
        )}
      </Card>

      {isAdmin && (
        <Card className={styles.card}>
          <h2 className={styles.title}>{t('group.inviteTitle')}</h2>
          {memberUids.length >= 2 ? (
            <p className={styles.subtitle}>{t('group.full')}</p>
          ) : invite ? (
            <>
              <p className={styles.subtitle}>{t('group.inviteHint')}</p>
              <p className={styles.inviteLink} data-testid="invite-link">
                {inviteLink(invite.token)}
              </p>
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    void navigator.clipboard?.writeText(inviteLink(invite.token));
                    toast.show(t('group.linkCopied'), 'success');
                  }}
                >
                  {t('group.copyLink')}
                </Button>
                <Button variant="ghost" loading={busy} onClick={() => void onRevokeInvite()}>
                  {t('group.revokeInvite')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className={styles.subtitle}>{t('group.inviteHint')}</p>
              <Button loading={busy} onClick={() => void onGenerateInvite()}>
                {t('group.generateInvite')}
              </Button>
            </>
          )}

          {requests.length > 0 && (
            <div>
              <h3 className={styles.title}>{t('group.requestsTitle')}</h3>
              {requests.map((request) => (
                <div key={request.uid} className={styles.requestRow}>
                  <span>{request.name}</span>
                  <div className={styles.actions}>
                    <Button loading={busy} onClick={() => void onApprove(request)}>
                      {t('group.approve')}
                    </Button>
                    <Button variant="ghost" onClick={() => void onReject(request)}>
                      {t('group.reject')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className={styles.actions}>
        <Button variant="ghost" onClick={() => void onSignOut()}>
          {t('auth.signOut')}
        </Button>
      </div>

      <Modal
        open={confirmRemove !== null}
        title={t('group.removeMember')}
        closeLabel={t('common.close')}
        onClose={() => setConfirmRemove(null)}
      >
        <p>{t('group.removeConfirm')}</p>
        <div className={styles.actions}>
          <Button variant="danger" loading={busy} onClick={() => void onRemoveMember()}>
            {t('group.removeMember')}
          </Button>
          <Button variant="secondary" onClick={() => setConfirmRemove(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Modal>

      <Modal
        open={confirmDelete}
        title={t('group.deleteGroup')}
        closeLabel={t('common.close')}
        onClose={() => setConfirmDelete(false)}
      >
        <p>{t('group.deleteConfirm')}</p>
        <div className={styles.actions}>
          <Button variant="danger" loading={busy} onClick={() => void onDeleteGroup()}>
            {t('group.deleteGroup')}
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Modal>
      <LegalLinks />
    </main>
  );
}
