import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';
import type { ReactNode } from 'react';
import type { Group, Invite, JoinRequest } from '../lib/groups';

const createGroupMock = vi.fn();
const createInviteMock = vi.fn();
const listInvitesMock = vi.fn();
const approveMock = vi.fn();
const rejectMock = vi.fn();
const removeMock = vi.fn();
const leaveMock = vi.fn();
const deleteGroupMock = vi.fn();
const revokeMock = vi.fn();
const getInviteMock = vi.fn();
const requestJoinMock = vi.fn();
const setOwnGroupIdMock = vi.fn();
const subscribeRequestsMock = vi.fn();
const subscribeOwnRequestMock = vi.fn();
const signOutMock = vi.fn();
const updatePrefsMock = vi.fn();

vi.mock('../lib/groups', () => ({
  createGroup: (...args: unknown[]) => createGroupMock(...args),
  createInvite: (...args: unknown[]) => createInviteMock(...args),
  listActiveInvites: (...args: unknown[]) => listInvitesMock(...args),
  approveJoinRequest: (...args: unknown[]) => approveMock(...args),
  rejectJoinRequest: (...args: unknown[]) => rejectMock(...args),
  removeMember: (...args: unknown[]) => removeMock(...args),
  leaveGroup: (...args: unknown[]) => leaveMock(...args),
  deleteGroup: (...args: unknown[]) => deleteGroupMock(...args),
  revokeInvite: (...args: unknown[]) => revokeMock(...args),
  getInvite: (...args: unknown[]) => getInviteMock(...args),
  requestJoin: (...args: unknown[]) => requestJoinMock(...args),
  setOwnGroupId: (...args: unknown[]) => setOwnGroupIdMock(...args),
  subscribeJoinRequests: (...args: unknown[]) => subscribeRequestsMock(...args),
  subscribeOwnJoinRequest: (...args: unknown[]) => subscribeOwnRequestMock(...args),
}));

vi.mock('../lib/auth', () => ({
  signOut: (...args: unknown[]) => signOutMock(...args),
  updateProfilePreferences: (...args: unknown[]) => updatePrefsMock(...args),
}));

const authState = {
  user: {
    uid: 'alice',
    email: 'alice@example.com',
    emailVerified: true,
    displayName: 'Alice',
  } as const,
  loading: false,
  profile: {
    displayName: 'Alice',
    email: 'alice@example.com',
    locale: 'pt-BR' as const,
    timezone: 'America/Sao_Paulo',
    groupId: 'g1' as string | null,
  },
  refreshUser: vi.fn(async () => null),
};

vi.mock('../lib/AuthContext', () => ({
  useAuth: () => authState,
}));

let groupState: { group: Group | null; loading: boolean; accessRevoked: boolean } = {
  group: null,
  loading: false,
  accessRevoked: false,
};

vi.mock('../lib/GroupContext', () => ({
  useGroup: () => groupState,
}));

import { ToastProvider } from '../components/ui';
import { OnboardingScreen } from './OnboardingScreen';
import { HomeScreen } from './HomeScreen';
import { JoinScreen } from './JoinScreen';

function renderWithRouter(element: ReactNode, entry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <ToastProvider>{element}</ToastProvider>
    </MemoryRouter>,
  );
}

const group: Group = {
  id: 'g1',
  name: 'Our home',
  adminUid: 'alice',
  memberUids: ['alice'],
  members: {
    alice: { name: 'Alice', score: 0 },
  },
  timezone: 'America/Sao_Paulo',
  plan: 'free',
};

const pending: JoinRequest = {
  uid: 'bob',
  name: 'Bob',
  token: 'token-1',
  status: 'pending',
};

const invite = {
  token: 'token-xyz',
  groupId: 'g1',
  createdBy: 'alice',
  inviterName: 'Alice',
  used: false,
  expiresAt: { toMillis: () => Date.now() + 86400000 } as Invite['expiresAt'],
};

describe('group screens', () => {
  beforeEach(() => {
    initI18n('en');
    authState.profile.groupId = 'g1';
    groupState = { group: null, loading: false, accessRevoked: false };
    for (const mock of [
      createGroupMock,
      createInviteMock,
      listInvitesMock,
      approveMock,
      rejectMock,
      removeMock,
      leaveMock,
      deleteGroupMock,
      revokeMock,
      getInviteMock,
      requestJoinMock,
      setOwnGroupIdMock,
      subscribeRequestsMock,
      subscribeOwnRequestMock,
      signOutMock,
      updatePrefsMock,
    ]) {
      mock.mockReset();
    }
    listInvitesMock.mockResolvedValue([]);
    subscribeRequestsMock.mockReturnValue(() => undefined);
    subscribeOwnRequestMock.mockReturnValue(() => undefined);
  });

  it('onboarding creates a group with the admin name', async () => {
    authState.profile.groupId = null;
    createGroupMock.mockResolvedValue('g2');
    renderWithRouter(<OnboardingScreen />);
    fireEvent.change(screen.getByLabelText('Group name'), { target: { value: 'Casa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create group' }));
    await waitFor(() => {
      expect(createGroupMock).toHaveBeenCalledWith(
        'Casa',
        'America/Sao_Paulo',
        'alice',
        'Alice',
      );
    });
  });

  it('admin generates and sees an invite link', async () => {
    groupState = { group, loading: false, accessRevoked: false };
    createInviteMock.mockResolvedValue('token-xyz');
    renderWithRouter(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Generate invite link' }));
    await waitFor(() => {
      expect(screen.getByTestId('invite-link').textContent).toContain('/join?token=token-xyz');
    });
  });

  it('admin approves a pending join request', async () => {
    groupState = { group, loading: false, accessRevoked: false };
    listInvitesMock.mockResolvedValue([invite]);
    subscribeRequestsMock.mockImplementation((_groupId, onData: (items: JoinRequest[]) => void) => {
      onData([pending]);
      return () => undefined;
    });
    approveMock.mockResolvedValue(undefined);
    renderWithRouter(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(approveMock).toHaveBeenCalledWith('g1', pending);
    });
  });

  it('member cannot see admin invite nor delete controls, can leave', async () => {
    groupState = {
      group: { ...group, adminUid: 'bob', memberUids: ['bob', 'alice'] },
      loading: false,
      accessRevoked: false,
    };
    leaveMock.mockResolvedValue(undefined);
    renderWithRouter(<HomeScreen />);
    expect(screen.queryByRole('button', { name: 'Generate invite link' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Leave group' }));
    await waitFor(() => {
      expect(leaveMock).toHaveBeenCalledWith('g1', 'alice');
    });
  });

  it('admin removes the second member after confirmation', async () => {
    groupState = {
      group: { ...group, memberUids: ['alice', 'bob'], members: { ...group.members, bob: { name: 'Bob', score: 0 } } },
      loading: false,
      accessRevoked: false,
    };
    removeMock.mockResolvedValue(undefined);
    renderWithRouter(<HomeScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1] as HTMLElement);
    await waitFor(() => {
      expect(removeMock).toHaveBeenCalledWith('g1', 'alice', 'bob');
    });
  });

  it('join screen rejects invalid invite and submits a valid one', async () => {
    getInviteMock.mockResolvedValue(null);
    const view = renderWithRouter(<JoinScreen />, '/join?token=bad');
    await waitFor(() => {
      expect(screen.getByText('Invite unavailable')).toBeTruthy();
    });
    view.unmount();

    getInviteMock.mockResolvedValue(invite);
    requestJoinMock.mockResolvedValue(undefined);
    renderWithRouter(<JoinScreen />, '/join?token=token-xyz');
    fireEvent.click(await screen.findByRole('button', { name: 'Request to join' }));
    await waitFor(() => {
      expect(requestJoinMock).toHaveBeenCalledWith('g1', 'token-xyz', 'alice', 'Alice');
    });
    await waitFor(() => {
      expect(updatePrefsMock).toHaveBeenCalledWith({ pendingJoinGroupId: 'g1' });
    });
  });
});
