import { useTranslation } from '@duotidy/i18n';
import { Button } from './Button';
import { isAnalyticsConfigured, setAnalyticsConsent, useAnalyticsConsent } from '../../lib/analytics';
import styles from './ConsentBanner.module.css';

export function ConsentBanner() {
  const t = useTranslation();
  const consent = useAnalyticsConsent();

  if (!isAnalyticsConfigured() || consent !== null) return null;

  return (
    <section className={styles.banner} role="region" aria-label={t('analytics.bannerTitle')}>
      <p className={styles.title}>{t('analytics.bannerTitle')}</p>
      <p className={styles.body}>{t('analytics.bannerBody')}</p>
      <div className={styles.actions}>
        <Button onClick={() => setAnalyticsConsent('granted')}>{t('analytics.accept')}</Button>
        <Button variant="secondary" onClick={() => setAnalyticsConsent('denied')}>
          {t('analytics.decline')}
        </Button>
      </div>
    </section>
  );
}
