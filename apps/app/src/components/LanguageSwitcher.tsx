import { changeLocale, getLocale, useTranslation } from '@duotidy/i18n';
import { track } from '../lib/analytics';
import styles from './LanguageSwitcher.module.css';

export function LanguageSwitcher() {
  const t = useTranslation();
  const current = getLocale();

  return (
    <label className={styles.wrapper}>
      <span className="visually-hidden">{t('common.language')}</span>
      <select
        name="locale"
        className={styles.select}
        aria-label={t('common.language')}
        value={current}
        onChange={(event) => {
          const next = event.target.value === 'pt-BR' ? 'pt-BR' : 'en';
          void changeLocale(next).then(() => track('locale_changed', { locale: next }));
        }}
      >
        <option value="en">{t('common.english')}</option>
        <option value="pt-BR">{t('common.portuguese')}</option>
      </select>
    </label>
  );
}
