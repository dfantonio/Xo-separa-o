import { getLocale, useTranslation } from '@duotidy/i18n';
import { legalUrl, SUPPORT_URL } from '../lib/links';
import styles from './LegalLinks.module.css';

export function LegalLinks() {
  const t = useTranslation();
  const locale = getLocale();

  return (
    <nav className={styles.links} aria-label={t('common.legal')}>
      <a href={legalUrl('privacy', locale)}>{t('common.privacy')}</a>
      <a href={legalUrl('terms', locale)}>{t('common.terms')}</a>
      <a href={SUPPORT_URL} rel="noopener noreferrer" target="_blank">
        {t('common.support')}
      </a>
    </nav>
  );
}
