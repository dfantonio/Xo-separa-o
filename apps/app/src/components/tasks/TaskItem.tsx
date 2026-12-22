import { useTranslation } from '@duotidy/i18n';
import { Button, Tooltip } from '../ui';
import type { VisibleTask } from '@duotidy/domain';
import type { Task } from '../../lib/tasks';
import styles from './TaskItem.module.css';

interface TaskItemProps {
  item: VisibleTask<Task>;
  completed: boolean;
  assigneeLabel: string;
  busy: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function TaskItem({
  item,
  completed,
  assigneeLabel,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const t = useTranslation();
  const { task, scheduledDay, accumulated } = item;

  return (
    <li className={[styles.item, completed ? styles.done : ''].filter(Boolean).join(' ')}>
      <button
        type="button"
        role="checkbox"
        aria-checked={completed}
        aria-label={
          completed
            ? t('tasks.toggleUndo', { name: task.name })
            : t('tasks.toggleDone', { name: task.name })
        }
        className={styles.check}
        disabled={busy}
        onClick={onToggle}
      >
        {completed ? '✓' : ''}
      </button>

      <div className={styles.body}>
        <div className={styles.headerRow}>
          <span className={styles.name}>{task.name}</span>
          <span className={styles.badge}>{assigneeLabel}</span>
        </div>
        <div className={styles.metaRow}>
          <span>
            {t(`tasks.${task.difficulty}`)} · {t('tasks.points', { points: task.points })}
          </span>
          <Tooltip content={t('tasks.tips.points')} label={t('tasks.tips.points')}>
            ?
          </Tooltip>
          {accumulated && (
            <span className={styles.accumulated}>
              <span>{t('tasks.accumulated', { day: t(`tasks.dayNames.${scheduledDay}`) })}</span>
              <Tooltip content={t('tasks.tips.accumulated')} label={t('tasks.tips.accumulated')}>
                ?
              </Tooltip>
            </span>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onEdit}>
          {t('tasks.edit')}
        </Button>
        <Button variant="ghost" onClick={onDelete}>
          {t('tasks.delete')}
        </Button>
      </div>
    </li>
  );
}
