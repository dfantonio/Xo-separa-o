import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import styles from './Tabs.module.css';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  initialId?: string;
  ariaLabel?: string;
}

export function Tabs({ items, initialId, ariaLabel }: TabsProps) {
  const baseId = useId();
  const [activeId, setActiveId] = useState(initialId ?? items[0]?.id ?? '');
  const active = items.find((item) => item.id === activeId) ?? items[0];

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label={ariaLabel} className={styles.list}>
        {items.map((item) => {
          const selected = item.id === active?.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              className={[styles.tab, selected ? styles.active : ''].filter(Boolean).join(' ')}
              onClick={() => setActiveId(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {active && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${active.id}`}
          aria-labelledby={`${baseId}-tab-${active.id}`}
          className={styles.panel}
        >
          {active.content}
        </div>
      )}
    </div>
  );
}
