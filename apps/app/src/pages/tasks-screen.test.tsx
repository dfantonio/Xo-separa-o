import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@duotidy/i18n';
import type { Group } from '../lib/groups';
import type { Task } from '../lib/tasks';

const subscribeTasksMock = vi.fn();
const subscribeCompletionsMock = vi.fn();
const createTaskMock = vi.fn();
const updateTaskMock = vi.fn();
const deleteTaskMock = vi.fn();
const toggleMock = vi.fn();
const closeMonthMock = vi.fn();

vi.mock('../lib/tasks', async () => {
  const actual = await vi.importActual<typeof import('../lib/tasks')>('../lib/tasks');
  return {
    ...actual,
    subscribeTasks: (...args: unknown[]) => subscribeTasksMock(...args),
    subscribeCompletionsForWeek: (...args: unknown[]) => subscribeCompletionsMock(...args),
    createTask: (...args: unknown[]) => createTaskMock(...args),
    updateTask: (...args: unknown[]) => updateTaskMock(...args),
    deleteTask: (...args: unknown[]) => deleteTaskMock(...args),
    toggleTaskComplete: (...args: unknown[]) => toggleMock(...args),
    closeMonthIfNeeded: (...args: unknown[]) => closeMonthMock(...args),
  };
});

const authState = {
  user: {
    uid: 'alice',
    email: 'alice@example.com',
    emailVerified: true,
    displayName: 'Alice',
  },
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
import { TasksScreen } from './TasksScreen';

const group: Group = {
  id: 'g1',
  name: 'Our home',
  adminUid: 'alice',
  memberUids: ['alice', 'bob'],
  members: {
    alice: { name: 'Alice', score: 0 },
    bob: { name: 'Bob', score: 0 },
  },
  timezone: 'UTC',
  plan: 'free',
};

const task: Task = {
  id: 't1',
  name: 'Wash dishes',
  days: [0, 1, 2, 3, 4, 5, 6],
  recurring: true,
  assignedTo: 'both',
  scoringMode: 'split',
  difficulty: 'easy',
  points: 6,
  completedBy: null,
  completedAt: null,
  archived: false,
  createdAt: { toMillis: () => 0 } as Task['createdAt'],
};

function renderScreen() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <TasksScreen />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('TasksScreen', () => {
  beforeEach(() => {
    initI18n('en');
    groupState = { group, loading: false, accessRevoked: false };
    subscribeTasksMock.mockReset();
    subscribeCompletionsMock.mockReset();
    createTaskMock.mockReset();
    updateTaskMock.mockReset();
    deleteTaskMock.mockReset();
    toggleMock.mockReset();
    closeMonthMock.mockReset();
    closeMonthMock.mockResolvedValue(undefined);
    subscribeTasksMock.mockImplementation((_groupId: string, onData: (items: Task[]) => void) => {
      onData([task]);
      return () => undefined;
    });
    subscribeCompletionsMock.mockImplementation((_groupId: string, _week: string, onData: (ids: Set<string>) => void) => {
      onData(new Set<string>());
      return () => undefined;
    });
  });

  it('renders tasks, toggles and opens the create form with tooltips', async () => {
    toggleMock.mockResolvedValue({ action: 'completed', points: 6 });
    createTaskMock.mockResolvedValue('t2');
    renderScreen();
    expect(await screen.findByText('Wash dishes')).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: /Wash dishes/ }));
    await waitFor(() => {
      expect(toggleMock).toHaveBeenCalledWith(expect.objectContaining({ taskId: 't1', uid: 'alice' }));
    });

    fireEvent.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.getByRole('dialog', { name: 'New task' })).toBeTruthy();
    const tip = screen.getAllByRole('button', { name: /Difficulty/ })[0] as HTMLElement;
    fireEvent.click(tip);
    expect(screen.getByRole('tooltip').textContent).toContain('6, 10, 20 or 40');
  });

  it('creates a task after validation', async () => {
    createTaskMock.mockResolvedValue('t2');
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a task name.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Task name'), { target: { value: 'Vacuum' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Mon' }).at(-1) as HTMLElement);
    const difficulty = screen.getByRole('button', { name: /Hard/ });
    fireEvent.click(difficulty);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(createTaskMock).toHaveBeenCalledWith(
        'g1',
        expect.objectContaining({ name: 'Vacuum', difficulty: 'hard', days: [1] }),
      );
    });
  });

  it('edits and deletes after confirmation', async () => {
    updateTaskMock.mockResolvedValue(undefined);
    deleteTaskMock.mockResolvedValue(undefined);
    renderScreen();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Edit' }))[0] as HTMLElement);
    fireEvent.change(screen.getByLabelText('Task name'), { target: { value: 'Wash pots' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(updateTaskMock).toHaveBeenCalledWith(
        'g1',
        't1',
        expect.objectContaining({ name: 'Wash pots' }),
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0] as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Delete' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(deleteTaskMock).toHaveBeenCalledWith(expect.objectContaining({ taskId: 't1' }));
    });
  });

  it('shows empty state when no tasks', async () => {
    subscribeTasksMock.mockImplementation((_groupId: string, onData: (items: Task[]) => void) => {
      onData([]);
      return () => undefined;
    });
    renderScreen();
    expect(await screen.findByText('No tasks for this day.')).toBeTruthy();
  });

  it('shows revoked access notice', async () => {
    groupState = { group: null, loading: false, accessRevoked: true };
    renderScreen();
    expect(await screen.findByText('You no longer have access to this group.')).toBeTruthy();
  });
});
