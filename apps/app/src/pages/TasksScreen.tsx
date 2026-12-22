import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '@duotidy/i18n';
import { ISO_ORDER, getDayOfWeek, getVisibleTasks, isCompletedForDay } from '@duotidy/domain';
import type { DayOfWeek } from '@duotidy/domain';
import { Button, Card, Modal, Tooltip, useToast } from '../components/ui';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { LegalLinks } from '../components/LegalLinks';
import { TaskForm } from '../components/tasks/TaskForm';
import { TaskItem } from '../components/tasks/TaskItem';
import { useAuth } from '../lib/AuthContext';
import { useGroup } from '../lib/GroupContext';
import {
  closeMonthIfNeeded,
  createTask,
  deleteTask,
  getWeekKey,
  subscribeCompletionsForWeek,
  subscribeTasks,
  toggleTaskComplete,
  updateTask,
} from '../lib/tasks';
import type { Task, TaskInput } from '../lib/tasks';
import { authErrorKey } from '../lib/authErrors';
import { track } from '../lib/analytics';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import styles from './Tasks.module.css';

export function TasksScreen() {
  const t = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { group, loading, accessRevoked } = useGroup();
  const online = useOnlineStatus();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    task: Task;
    scheduledDay: DayOfWeek;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const now = useMemo(() => new Date(), []);
  const timezone = group?.timezone ?? 'UTC';
  const weekKey = getWeekKey(now, timezone);
  const today = getDayOfWeek(now, timezone);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(today);

  useEffect(() => {
    setSelectedDay(today);
  }, [today]);

  useEffect(() => {
    if (!group) return;
    void closeMonthIfNeeded(group.id).catch(() => undefined);
  }, [group]);

  useEffect(() => {
    if (!group) return;
    setTasksLoading(true);
    setTasksError(false);
    const unsubscribeTasks = subscribeTasks(
      group.id,
      (items) => {
        setTasks(items);
        setTasksLoading(false);
      },
      () => {
        setTasksError(true);
        setTasksLoading(false);
      },
    );
    const unsubscribeCompletions = subscribeCompletionsForWeek(
      group.id,
      weekKey,
      (ids) => setCompletedIds(ids),
      () => undefined,
    );
    return () => {
      unsubscribeTasks();
      unsubscribeCompletions();
    };
  }, [group, weekKey]);

  if (accessRevoked) {
    return (
      <main id="main" className={styles.page}>
        <Card>
          <p role="status">{t('group.accessRevoked')}</p>
          <Link to="/login">{t('common.back')}</Link>
        </Card>
      </main>
    );
  }

  if (loading || !group || !user) {
    return (
      <main id="main" className={styles.page}>
        <p role="status">{t('common.loading')}</p>
      </main>
    );
  }

  const memberNames: Record<string, string> = {};
  for (const uid of group.memberUids) {
    memberNames[uid] = group.members[uid]?.name ?? uid;
  }

  async function onToggle(task: Task, scheduledDay: DayOfWeek) {
    if (!group || !user) return;
    setBusy(true);
    try {
      const result = await toggleTaskComplete({
        groupId: group.id,
        taskId: task.id,
        uid: user.uid,
        weekKey,
        scheduledDay,
      });
      track(result.action === 'completed' ? 'task_completed' : 'task_uncompleted');
    } catch (err) {
      toast.show(t(authErrorKey(err)) || t('tasks.actionError'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function onSave(input: TaskInput) {
    if (!group) return;
    if (editingTask) {
      await updateTask(group.id, editingTask.id, input);
      toast.show(t('tasks.saved'), 'success');
    } else {
      await createTask(group.id, input);
      track('task_created');
      toast.show(t('tasks.created'), 'success');
    }
    setFormOpen(false);
    setEditingTask(null);
  }

  async function onDelete() {
    if (!group || !deleteTarget) return;
    setBusy(true);
    try {
      await deleteTask({
        groupId: group.id,
        taskId: deleteTarget.task.id,
        uid: user?.uid ?? '',
        weekKey,
        scheduledDay: deleteTarget.scheduledDay,
      });
      track('task_deleted');
      toast.show(t('tasks.deleted'), 'success');
      setDeleteTarget(null);
    } catch (err) {
      toast.show(t(authErrorKey(err)) || t('tasks.actionError'), 'error');
    } finally {
      setBusy(false);
    }
  }

  function assigneeLabel(task: Task): string {
    if (task.assignedTo === 'both') return t('tasks.assigneeBoth');
    return memberNames[task.assignedTo] ?? task.assignedTo;
  }

  const visible = getVisibleTasks(tasks, selectedDay, today, weekKey, completedIds);
  const pending = visible.filter((item) => !isCompletedForDay(item.task, weekKey, item.scheduledDay, completedIds));
  const done = visible.filter((item) => isCompletedForDay(item.task, weekKey, item.scheduledDay, completedIds));

  return (
    <main id="main" className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t('tasks.title')}</h1>
        <div className={styles.headerActions}>
          <LanguageSwitcher />
          <Link to="/leaderboard" className={styles.link}>
            {t('leaderboard.title')}
          </Link>
          <Link to="/group" className={styles.link}>
            {t('group.membersTitle')}
          </Link>
          <Link to="/profile" className={styles.link}>
            {t('auth.profileTitle')}
          </Link>
        </div>
      </div>

      {!online && (
        <p className={styles.offline} role="status">
          {t('tasks.offline')}
        </p>
      )}

      <div className={styles.toolbar}>
        <Button
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
        >
          {t('tasks.add')}
        </Button>
        <Tooltip content={t('tasks.tips.accumulated')} label={t('tasks.tips.accumulated')}>
          ?
        </Tooltip>
      </div>

      <Card className={styles.card}>
        <div className={styles.daySwitch} role="group" aria-label={t('tasks.daysLabel')}>
          {ISO_ORDER.map((day) => (
            <button
              key={day}
              type="button"
              className={[
                styles.dayButton,
                selectedDay === day ? styles.daySelected : '',
                day === today ? styles.dayToday : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={selectedDay === day}
              onClick={() => setSelectedDay(day)}
            >
              {t(`tasks.dayNames.${day}`)}
            </button>
          ))}
        </div>

        {tasksLoading ? (
          <p role="status">{t('tasks.loading')}</p>
        ) : tasksError ? (
          <p className={styles.error} role="alert">
            {t('tasks.loadError')}
          </p>
        ) : visible.length === 0 ? (
          <div className={styles.empty}>
            <p>{t('tasks.empty')}</p>
            <p className={styles.hint}>{t('tasks.emptyHint')}</p>
          </div>
        ) : (
          <>
            <ul className={styles.list}>
              {pending.map((item) => (
                <TaskItem
                  key={`${item.task.id}-${item.scheduledDay}-${String(item.accumulated)}`}
                  item={item}
                  completed={false}
                  assigneeLabel={assigneeLabel(item.task)}
                  busy={busy}
                  onToggle={() => void onToggle(item.task, item.scheduledDay)}
                  onEdit={() => {
                    setEditingTask(item.task);
                    setFormOpen(true);
                  }}
                  onDelete={() => setDeleteTarget({ task: item.task, scheduledDay: item.scheduledDay })}
                />
              ))}
            </ul>
            {done.length > 0 && (
              <>
                <h2 className={styles.sectionTitle}>{t('tasks.doneTitle')}</h2>
                <ul className={styles.list}>
                  {done.map((item) => (
                    <TaskItem
                      key={`${item.task.id}-${item.scheduledDay}-${String(item.accumulated)}`}
                      item={item}
                      completed
                      assigneeLabel={assigneeLabel(item.task)}
                      busy={busy}
                      onToggle={() => void onToggle(item.task, item.scheduledDay)}
                      onEdit={() => {
                        setEditingTask(item.task);
                        setFormOpen(true);
                      }}
                      onDelete={() => setDeleteTarget({ task: item.task, scheduledDay: item.scheduledDay })}
                    />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Card>

      <Modal
        open={formOpen}
        title={editingTask ? t('tasks.editTitle') : t('tasks.createdTitle')}
        closeLabel={t('common.close')}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
      >
        <TaskForm
          task={editingTask ?? undefined}
          memberUids={group.memberUids}
          currentUid={user.uid}
          memberNames={memberNames}
          onSave={onSave}
          onCancel={() => {
            setFormOpen(false);
            setEditingTask(null);
          }}
        />
      </Modal>

      <Modal
        open={deleteTarget !== null}
        title={t('tasks.delete')}
        closeLabel={t('common.close')}
        onClose={() => setDeleteTarget(null)}
      >
        <p>{deleteTarget ? t('tasks.deleteConfirm', { name: deleteTarget.task.name }) : ''}</p>
        <div className={styles.modalActions}>
          <Button variant="danger" loading={busy} onClick={() => void onDelete()}>
            {t('tasks.delete')}
          </Button>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            {t('tasks.cancel')}
          </Button>
        </div>
      </Modal>
      <LegalLinks />
    </main>
  );
}
