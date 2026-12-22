import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { useAuth } from '../lib/AuthContext';

export function RequireAuth() {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const t = useTranslation();

  if (loading) {
    return (
      <main id="main">
        <p role="status">{t('common.loading')}</p>
      </main>
    );
  }
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!user.emailVerified) {
    return <Navigate to="/verify-email" replace />;
  }
  if (!profile) {
    return (
      <main id="main">
        <p role="status">{t('common.loading')}</p>
      </main>
    );
  }
  if (!profile.groupId && location.pathname !== '/join' && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}
