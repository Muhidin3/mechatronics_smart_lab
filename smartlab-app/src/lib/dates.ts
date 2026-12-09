import { addDays, format, formatDistanceStrict, isSameDay, set } from 'date-fns';

/** Lab closing time used for default due times. Change to match the lab's hours. */
export const LAB_CLOSE_HOUR = 17;

export type DuePreset = { id: string; label: string; date: Date };

function atClose(d: Date) {
  return set(d, { hours: LAB_CLOSE_HOUR, minutes: 0, seconds: 0, milliseconds: 0 });
}

/** Due time choices on the confirm screen. The first one is the default. */
export function duePresets(now = new Date()): DuePreset[] {
  const todayClose = atClose(now);
  const presets: DuePreset[] = [];
  // "End of today" only makes sense if there is at least an hour left.
  if (todayClose.getTime() - now.getTime() >= 3_600_000) {
    presets.push({ id: 'today', label: 'End of today', date: todayClose });
  }
  presets.push(
    { id: 'tomorrow', label: 'Tomorrow', date: atClose(addDays(now, 1)) },
    { id: '3d', label: '3 days', date: atClose(addDays(now, 3)) },
    { id: '7d', label: '1 week', date: atClose(addDays(now, 7)) },
  );
  return presets;
}

export function formatDue(iso: string | Date, now = new Date()): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (isSameDay(d, now)) return `Today ${format(d, 'HH:mm')}`;
  if (isSameDay(d, addDays(now, 1))) return `Tomorrow ${format(d, 'HH:mm')}`;
  return format(d, 'EEE d MMM, HH:mm');
}

export function formatDateTime(iso: string): string {
  return format(new Date(iso), 'd MMM yyyy, HH:mm');
}

/** "due in 3 hours" / "overdue by 2 days" */
export function dueRelative(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const dist = formatDistanceStrict(d, now);
  return d.getTime() >= now.getTime() ? `due in ${dist}` : `overdue by ${dist}`;
}
