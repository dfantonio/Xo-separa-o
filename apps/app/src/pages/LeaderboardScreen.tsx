import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLocale, useTranslation } from '@duotidy/i18n';
import { determineWinners, getMonthKey } from '@duotidy/domain';
import { Avatar, Card } from '../components/ui';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../lib/AuthContext';
import { track } from '../lib/analytics';
import { useGroup } from '../lib/GroupContext';
import { closeMonthIfNeeded, subscribeMonthlyResults } from '../lib/tasks';
import type { MonthlyResult } from '../lib/tasks';
import styles from './Leaderboard.module.css';

function formatMonth(monthKey: string, locale: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function LeaderboardScreen() {
  const t = useTranslation();
  const locale = getLocale();
  const { user } = useAuth();
  const { group, loading, accessRevoked } = useGroup();
  const [results, setResults] = useState<MonthlyResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  const groupId = group?.id ?? null;
  useEffect(() => {
    if (!groupId) return;
    track('leaderboard_viewed');
    void closeMonthIfNeeded(groupId).catch(() => undefined);
  }, [groupId]);

  useEffect(() => {
    if (!group) return;
    setHistoryLoading(true);
    setHistoryError(false);
    const unsubscribe = subscribeMonthlyResults(
      group.id,
      (items) => {
        setResults(items);
        setHistoryLoading(false);
      },
      () => {
        setHistoryError(true);
        setHistoryLoading(false);
      },
    );
    return unsubscribe;
  }, [group]);

  const now = useMemo(() => new Date(), []);
  const timezone = group?.timezone ?? 'UTC';
  const currentMonth = getMonthKey(now, timezone);

  if (accessRevoked) {
    return (
      <main id="main" className={styles.page}>
        <Card>
          <p role="status">{t('group.accessRevoked')}</p>
          <Link to="/login">{t('common.back')}</Link>
        </Card>
      </main>
    );
  }

  if (loading || !group || !user) {
    return (
      <main id="main" className={styles.page}>
        <p role="status">{t('common.loading')}</p>
      </main>
    );
  }

  const currentScores: Record<string, number> = {};
  const currentMembers = group.memberUids.map((uid) => {
    const member = group.members[uid];
    const score = member?.score ?? 0;
    currentScores[uid] = score;
    return {
      uid,
      name: member?.name ?? uid,
      score,
      isSelf: uid === user.uid,
    };
  });
  const ordered = [...currentMembers].sort((a, b) => b.score - a.score);
  const maxScore = ordered.reduce((max, member) => Math.max(max, member.score), 0);
  const { winnerUids, tie } = determineWinners(currentScores);
  const hasLeader = maxScore > 0;

  return (
    <main id="main" className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t('leaderboard.title')}</h1>
        <div className={styles.headerActions}>
          <LanguageSwitcher />
          <Link to="/app" className={styles.link}>
            {t('tasks.title')}
          </Link>
          <Link to="/group" className={styles.link}>
            {t('group.membersTitle')}
          </Link>
        </div>
      </div>

      <Card className={styles.historyCard}>
        <h2 className={styles.sectionTitle}>
          {t('leaderboard.currentMonth')} · {formatMonth(currentMonth, locale)}
        </h2>
        <p className={styles.subtitle}>{t('leaderboard.currentHint')}</p>
        <ul className={styles.list}>
          {ordered.map((member) => {
            const isLeader = hasLeader && winnerUids.includes(member.uid);
            return (
              <li
                key={member.uid}
                className={[styles.row, isLeader ? styles.rowLeader : ''].filter(Boolean).join(' ')}
              >
                <div className={styles.person}>
                  <Avatar name={member.name} tone={member.isSelf ? 'brand' : 'partner'} />
                  <span className={styles.name}>{member.name}</span>
                  {member.isSelf && <span className={styles.badge}>{t('leaderboard.you')}</span>}
                  {isLeader && (
                    <span className={`${styles.badge} ${styles.badgeSelf}`}>
                      {tie ? t('leaderboard.tie') : t('leaderboard.leader')}
                    </span>
                  )}
                </div>
                <span className={styles.score}>{t('leaderboard.points', { points: member.score })}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className={styles.historyCard}>
        <h2 className={styles.sectionTitle}>{t('leaderboard.historyTitle')}</h2>
        {historyLoading ? (
          <p role="status">{t('leaderboard.loading')}</p>
        ) : historyError ? (
          <p className={styles.error} role="alert">
            {t('leaderboard.loadError')}
          </p>
        ) : results.length === 0 ? (
          <div className={styles.empty}>
            <p>{t('leaderboard.emptyHistory')}</p>
            <p className={styles.hint}>{t('leaderboard.emptyHistoryHint')}</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {results.map((result) => {
              const winners = result.winnerUids.map((uid) => ({
                uid,
                name: result.members[uid]?.name ?? uid,
                score: result.members[uid]?.score ?? 0,
              }));
              return (
                <li key={result.id} className={styles.historyItem}>
                  <p className={styles.month}>{formatMonth(result.month, locale)}</p>
                  <p className={styles.winners}>
                    {winners.length > 1
                      ? t('leaderboard.winnersLabel', {
                          names: winners.map((winner) => winner.name).join(', '),
                        })
                      : t('leaderboard.winnerLabel', {
                          name: winners[0]?.name ?? '',
                        })}
                  </p>
                  <p className={styles.winnerScores}>
                    {winners
                      .map((winner) =>
                        t('leaderboard.winnerPoints', {
                          name: winner.name,
                          points: winner.score,
                        }),
                      )
                      .join(' · ')}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <LegalLinks />
    </main>
  );
}
