import { LEVELS, type Level } from '@/lib/text';

/** Χρώμα + εικονίδιο διαφορετικού σχήματος + κείμενο. Ποτέ μόνο χρώμα. */
export function StatusBadge({ level, large = false }: { level: Level; large?: boolean }) {
  const l = LEVELS[level];
  return (
    <span className={`status status-${level}${large ? ' status-lg' : ''}`}>
      <span className="status-icon" aria-hidden="true">{l.icon}</span>
      <span>{l.label}</span>
    </span>
  );
}
