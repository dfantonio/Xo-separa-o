import { useEffect, useState } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui';
import styles from './PwaManager.module.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALL_DISMISSED_KEY = 'duotidy.install-dismissed';

function installDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function PwaManager() {
  const t = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHidden, setInstallHidden] = useState(installDismissed);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 4000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);

  const showInstall = installEvent !== null && !installHidden;
  if (!needRefresh && !offlineReady && !showInstall) return null;

  return (
    <div className={styles.stack}>
      {needRefresh && (
        <section className={styles.card} role="region" aria-label={t('pwa.updateTitle')}>
          <p className={styles.title}>{t('pwa.updateTitle')}</p>
          <p className={styles.body}>{t('pwa.updateBody')}</p>
          <div className={styles.actions}>
            <Button onClick={() => void updateServiceWorker(true)}>{t('pwa.reload')}</Button>
            <Button variant="secondary" onClick={() => setNeedRefresh(false)}>
              {t('pwa.later')}
            </Button>
          </div>
        </section>
      )}

      {!needRefresh && offlineReady && (
        <p className={styles.notice} role="status">
          {t('pwa.offlineReady')}
        </p>
      )}

      {!needRefresh && showInstall && (
        <section className={styles.card} role="region" aria-label={t('pwa.installTitle')}>
          <p className={styles.title}>{t('pwa.installTitle')}</p>
          <p className={styles.body}>{t('pwa.installBody')}</p>
          <div className={styles.actions}>
            <Button
              onClick={() => {
                const promptEvent = installEvent;
                setInstallEvent(null);
                void promptEvent?.prompt().catch(() => undefined);
              }}
            >
              {t('pwa.install')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setInstallHidden(true);
                try {
                  window.localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
                } catch {
                  // Storage unavailable; hide for this session only.
                }
              }}
            >
              {t('pwa.notNow')}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
