import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useAuth as useAuthState } from './auth';
import type { AuthUser, Profile } from './auth';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  profile: Profile | null;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useAuthState();
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
