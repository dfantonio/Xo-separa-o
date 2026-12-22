import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { clearOwnGroupId, subscribeGroup } from './groups';
import type { Group } from './groups';

export interface GroupContextValue {
  group: Group | null;
  loading: boolean;
  accessRevoked: boolean;
}

const GroupContext = createContext<GroupContextValue | null>(null);
const MAX_LISTEN_ATTEMPTS = 5;

export function GroupProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(false);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const groupId = profile?.groupId ?? null;
  const uid = user?.uid ?? null;

  useEffect(() => {
    setAccessRevoked(false);
    if (!uid || !groupId) {
      setGroup(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    let active = true;
    let attempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;

    function listen() {
      unsubscribe = subscribeGroup(
        groupId as string,
        (data) => {
          if (!active) return;
          if (!data) {
            setGroup(null);
            setLoading(false);
            setAccessRevoked(true);
            void clearOwnGroupId(uid as string).catch(() => undefined);
            return;
          }
          setGroup(data);
          setLoading(false);
        },
        () => {
          if (!active) return;
          // Optimistic local profile can point to a group document the server
          // has not committed yet; retry before treating access as revoked.
          if (attempts < MAX_LISTEN_ATTEMPTS) {
            attempts += 1;
            retryTimer = setTimeout(listen, 500 * attempts);
            return;
          }
          setGroup(null);
          setLoading(false);
          setAccessRevoked(true);
          void clearOwnGroupId(uid as string).catch(() => undefined);
        },
      );
    }

    listen();
    return () => {
      active = false;
      clearTimeout(retryTimer);
      unsubscribe?.();
    };
  }, [uid, groupId]);

  return (
    <GroupContext.Provider value={{ group, loading, accessRevoked }}>
      {children}
    </GroupContext.Provider>
  );
}

export function useGroup() {
  const context = useContext(GroupContext);
  if (!context) throw new Error('useGroup must be used within GroupProvider');
  return context;
}
