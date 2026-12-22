import styles from './Avatar.module.css';

interface AvatarProps {
  name: string;
  tone?: 'brand' | 'partner' | 'shared';
  size?: 'sm' | 'md' | 'lg';
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({ name, tone = 'brand', size = 'md' }: AvatarProps) {
  return (
    <span
      className={[styles.avatar, styles[tone], styles[size]].join(' ')}
      aria-label={name}
      role="img"
    >
      {initials(name)}
    </span>
  );
}
