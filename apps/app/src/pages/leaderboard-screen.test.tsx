import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';
import type { Group } from '../lib/groups';
import type { MonthlyResult } from '../lib/tasks';

const subscribeMonthlyMock = vi.fn();
const closeMonthMock = vi.fn();

vi.mock('../lib/tasks', async () => {
  const actual = await vi.importActual<typeof import('../lib/tasks')>('../lib/tasks');
  return {
    ...actual,
    subscribeMonthlyResults: (...args: unknown[]) => subscribeMonthlyMock(...args),
    closeMonthIfNeeded: (...args: unknown[]) => closeMonthMock(...args),
  };
});

const authState = {
  user: { uid: 'alice', email: 'alice@example.com', emailVerified: true, displayName: 'Alice' },
  loading: false,
  profile: {
    displayName: 'Alice',
    email: 'alice@example.com',
    locale: 'en' as const,
    timezone: 'America/Sao_Paulo',
    groupId: 'g1',
  },
  refreshUser: vi.fn(async () => null),
};

vi.mock('../lib/AuthContext', () => ({ useAuth: () => authState }));

let groupState: { group: Group | null; loading: boolean; accessRevoked: boolean } = {
  group: null,
  loading: false,
  accessRevoked: false,
};

vi.mock('../lib/GroupContext', () => ({ useGroup: () => groupState }));

import { ToastProvider } from '../components/ui';
import { LeaderboardScreen } from './LeaderboardScreen';

const baseGroup: Group = {
  id: 'g1',
  name: 'Our home',
  adminUid: 'alice',
  memberUids: ['alice', 'bob'],
  members: {
    alice: { name: 'Alice', score: 42 },
    bob: { name: 'Bob', score: 18 },
  },
  timezone: 'UTC',
  plan: 'free',
};

const historyItem: MonthlyResult = {
  id: '2026-02',
  month: '2026-02',
  members: {
    alice: { name: 'Alice', score: 30 },
    bob: { name: 'Bob', score: 30 },
  },
  winnerUids: ['alice', 'bob'],
  tie: true,
  closedAt: null,
};

function renderScreen() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <LeaderboardScreen />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('LeaderboardScreen', () => {
  beforeEach(() => {
    initI18n('en');
    groupState = { group: baseGroup, loading: false, accessRevoked: false };
    subscribeMonthlyMock.mockReset();
    closeMonthMock.mockReset();
    closeMonthMock.mockResolvedValue(undefined);
    subscribeMonthlyMock.mockImplementation(
      (_groupId: string, onData: (items: MonthlyResult[]) => void) => {
        onData([historyItem]);
        return () => undefined;
      },
    );
  });

  it('shows current month scores, leader and you badge', async () => {
    renderScreen();
    expect(await screen.findByText('Leaderboard')).toBeTruthy();
    expect(screen.getAllByText('42 pts').length).toBeGreaterThan(0);
    expect(screen.getByText('18 pts')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('Leader')).toBeTruthy();
    await waitFor(() => {
      expect(closeMonthMock).toHaveBeenCalledWith('g1');
    });
  });

  it('shows a tie for the current month', async () => {
    groupState = {
      ...groupState,
      group: {
        ...baseGroup,
        members: {
          alice: { name: 'Alice', score: 20 },
          bob: { name: 'Bob', score: 20 },
        },
      },
    };
    renderScreen();
    expect((await screen.findAllByText('Tied')).length).toBe(2);
  });

  it('shows past month winners with frozen points and ties', async () => {
    renderScreen();
    expect(await screen.findByText('Past months')).toBeTruthy();
    expect(await screen.findByText('Alice, Bob tied')).toBeTruthy();
    expect(screen.getByText(/Alice: 30 pts/)).toBeTruthy();
  });

  it('shows empty history state', async () => {
    subscribeMonthlyMock.mockImplementation(
      (_groupId: string, onData: (items: MonthlyResult[]) => void) => {
        onData([]);
        return () => undefined;
      },
    );
    renderScreen();
    expect(await screen.findByText('No closed months yet.')).toBeTruthy();
  });

  it('shows error state when history fails', async () => {
    subscribeMonthlyMock.mockImplementation(
      (_groupId: string, _onData: (items: MonthlyResult[]) => void, onError: (e: unknown) => void) => {
        onError(new Error('boom'));
        return () => undefined;
      },
    );
    renderScreen();
    expect(await screen.findByText('Could not load history.')).toBeTruthy();
  });
});
