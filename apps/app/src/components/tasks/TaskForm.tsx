import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from '@duotidy/i18n';
import { DIFFICULTY_POINTS, ISO_ORDER } from '@duotidy/domain';
import type { DayOfWeek, Difficulty, ScoringMode } from '@duotidy/domain';
import { Button, Input, Tooltip } from '../ui';
import type { Task, TaskInput } from '../../lib/tasks';
import styles from './TaskForm.module.css';

interface TaskFormProps {
  task?: Task;
  memberUids: string[];
  currentUid: string;
  memberNames: Record<string, string>;
  onSave: (input: TaskInput) => Promise<void>;
  onCancel: () => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'heroic'];

type AssigneeChoice = 'me' | 'partner' | 'both';

export function TaskForm({
  task,
  memberUids,
  currentUid,
  memberNames,
  onSave,
  onCancel,
}: TaskFormProps) {
  const t = useTranslation();
  const partnerUid = memberUids.find((uid) => uid !== currentUid) ?? null;

  const [name, setName] = useState(task?.name ?? '');
  const [days, setDays] = useState<DayOfWeek[]>(task?.days ?? []);
  const [recurring, setRecurring] = useState(task?.recurring ?? true);
  const [assignee, setAssignee] = useState<AssigneeChoice | null>(() => {
    if (!task) return 'both';
    if (task.assignedTo === 'both') return 'both';
    return task.assignedTo === currentUid ? 'me' : 'partner';
  });
  const [scoringMode, setScoringMode] = useState<ScoringMode>(task?.scoringMode ?? 'split');
  const [difficulty, setDifficulty] = useState<Difficulty | null>(task?.difficulty ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function toggleDay(day: DayOfWeek) {
    setDays((prev) =>
      prev.includes(day)
        ? prev.filter((value) => value !== day)
        : [...prev, day].sort((a, b) => ISO_ORDER.indexOf(a) - ISO_ORDER.indexOf(b)),
    );
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = t('tasks.nameRequired');
    if (days.length === 0) nextErrors.days = t('tasks.daysRequired');
    if (!assignee || (assignee === 'partner' && !partnerUid)) {
      nextErrors.assignee = t('tasks.assigneeRequired');
    }
    if (!difficulty) nextErrors.difficulty = t('tasks.difficultyRequired');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const assignedTo =
      assignee === 'both' ? 'both' : assignee === 'me' ? currentUid : (partnerUid as string);
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        days,
        recurring,
        assignedTo,
        scoringMode: assignedTo === 'both' ? scoringMode : 'split',
        difficulty: difficulty as Difficulty,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <Input
        label={t('tasks.name')}
        placeholder={t('tasks.namePlaceholder')}
        value={name}
        maxLength={60}
        error={errors.name}
        onChange={(event) => setName(event.target.value)}
      />

      <fieldset className={styles.group}>
        <legend className={styles.legend}>
          {t('tasks.daysLabel')}
          <Tooltip content={t('tasks.tips.days')} label={t('tasks.tips.days')}>
            ?
          </Tooltip>
        </legend>
        <div className={styles.chips}>
          {ISO_ORDER.map((day) => {
            const selected = days.includes(day);
            return (
              <button
                key={day}
                type="button"
                className={[styles.chip, selected ? styles.chipSelected : ''].filter(Boolean).join(' ')}
                aria-pressed={selected}
                onClick={() => toggleDay(day)}
              >
                {t(`tasks.dayNames.${day}`)}
              </button>
            );
          })}
        </div>
        {errors.days && (
          <p className={styles.error} role="alert">
            {errors.days}
          </p>
        )}
      </fieldset>

      <label className={styles.toggleRow}>
        <span>
          <span className={styles.legend}>{t('tasks.recurring')}</span>
          <span className={styles.hint}>{t('tasks.recurringHint')}</span>
        </span>
        <span className={styles.toggleControls}>
          <Tooltip content={t('tasks.tips.recurring')} label={t('tasks.tips.recurring')}>
            ?
          </Tooltip>
          <input
            type="checkbox"
            checked={recurring}
            onChange={(event) => setRecurring(event.target.checked)}
          />
        </span>
      </label>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>
          {t('tasks.assignee')}
          <Tooltip content={t('tasks.tips.assignee')} label={t('tasks.tips.assignee')}>
            ?
          </Tooltip>
        </legend>
        <div className={styles.chips}>
          <button
            type="button"
            className={[styles.chip, assignee === 'me' ? styles.chipSelected : ''].filter(Boolean).join(' ')}
            aria-pressed={assignee === 'me'}
            onClick={() => setAssignee('me')}
          >
            {memberNames[currentUid] || t('tasks.me')}
          </button>
          {partnerUid && (
            <button
              type="button"
              className={[styles.chip, assignee === 'partner' ? styles.chipSelected : ''].filter(Boolean).join(' ')}
              aria-pressed={assignee === 'partner'}
              onClick={() => setAssignee('partner')}
            >
              {memberNames[partnerUid] || t('tasks.partner')}
            </button>
          )}
          <button
            type="button"
            className={[styles.chip, assignee === 'both' ? styles.chipSelected : ''].filter(Boolean).join(' ')}
            aria-pressed={assignee === 'both'}
            onClick={() => setAssignee('both')}
          >
            {t('tasks.both')}
          </button>
        </div>
        {errors.assignee && (
          <p className={styles.error} role="alert">
            {errors.assignee}
          </p>
        )}
      </fieldset>

      {assignee === 'both' && (
        <fieldset className={styles.group}>
          <legend className={styles.legend}>
            {t('tasks.scoring')}
            <Tooltip content={t('tasks.tips.scoring')} label={t('tasks.tips.scoring')}>
              ?
            </Tooltip>
          </legend>
          <div className={styles.chips}>
            <button
              type="button"
              className={[styles.chip, scoringMode === 'split' ? styles.chipSelected : ''].filter(Boolean).join(' ')}
              aria-pressed={scoringMode === 'split'}
              onClick={() => setScoringMode('split')}
            >
              {t('tasks.split')}
            </button>
            <button
              type="button"
              className={[styles.chip, scoringMode === 'completer' ? styles.chipSelected : ''].filter(Boolean).join(' ')}
              aria-pressed={scoringMode === 'completer'}
              onClick={() => setScoringMode('completer')}
            >
              {t('tasks.completer')}
            </button>
          </div>
        </fieldset>
      )}

      <fieldset className={styles.group}>
        <legend className={styles.legend}>
          {t('tasks.difficulty')}
          <Tooltip content={t('tasks.tips.difficulty')} label={t('tasks.tips.difficulty')}>
            ?
          </Tooltip>
        </legend>
        <div className={styles.chips}>
          {DIFFICULTIES.map((level) => {
            const selected = difficulty === level;
            return (
              <button
                key={level}
                type="button"
                className={[styles.chip, selected ? styles.chipSelected : ''].filter(Boolean).join(' ')}
                aria-pressed={selected}
                onClick={() => setDifficulty(level)}
              >
                <span>{t(`tasks.${level}`)}</span>
                <span className={styles.points}>
                  {t('tasks.points', { points: DIFFICULTY_POINTS[level] })}
                </span>
              </button>
            );
          })}
        </div>
        {errors.difficulty && (
          <p className={styles.error} role="alert">
            {errors.difficulty}
          </p>
        )}
      </fieldset>

      <div className={styles.actions}>
        <Button type="submit" loading={saving}>
          {saving ? t('tasks.saving') : t('tasks.save')}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('tasks.cancel')}
        </Button>
      </div>
    </form>
  );
}
