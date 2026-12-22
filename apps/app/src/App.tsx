import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { AuthProvider } from './lib/AuthContext';
import { GroupProvider } from './lib/GroupContext';
import { ConsentBanner, ToastProvider } from './components/ui';
import { PwaManager } from './components/PwaManager';
import { RequireAuth } from './routes/RequireAuth';
import { LoginScreen } from './pages/LoginScreen';
import { SignUpScreen } from './pages/SignUpScreen';
import { ForgotPasswordScreen } from './pages/ForgotPasswordScreen';
import { ResetPasswordScreen } from './pages/ResetPasswordScreen';
import { VerifyEmailScreen } from './pages/VerifyEmailScreen';
import { HomeScreen } from './pages/HomeScreen';
import { TasksScreen } from './pages/TasksScreen';
import { LeaderboardScreen } from './pages/LeaderboardScreen';
import { ProfileScreen } from './pages/ProfileScreen';
import { JoinScreen } from './pages/JoinScreen';
import { OnboardingScreen } from './pages/OnboardingScreen';

export default function App() {
  const t = useTranslation();
  return (
    <BrowserRouter>
      <AuthProvider>
        <GroupProvider>
          <ToastProvider>
            <a className="skip-link" href="#main">
              {t('common.skipToContent')}
            </a>
            <Routes>
              <Route path="/" element={<Navigate to="/app" replace />} />
              <Route path="/login" element={<LoginScreen />} />
              <Route path="/signup" element={<SignUpScreen />} />
              <Route path="/forgot-password" element={<ForgotPasswordScreen />} />
              <Route path="/reset-password" element={<ResetPasswordScreen />} />
              <Route path="/verify-email" element={<VerifyEmailScreen />} />
              <Route element={<RequireAuth />}>
                <Route path="/join" element={<JoinScreen />} />
                <Route path="/onboarding" element={<OnboardingScreen />} />
                <Route path="/app" element={<TasksScreen />} />
                <Route path="/leaderboard" element={<LeaderboardScreen />} />
                <Route path="/group" element={<HomeScreen />} />
                <Route path="/profile" element={<ProfileScreen />} />
              </Route>
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Routes>
            <PwaManager />
            <ConsentBanner />
          </ToastProvider>
        </GroupProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
