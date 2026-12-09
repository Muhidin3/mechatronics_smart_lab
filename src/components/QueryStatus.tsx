import { format, isSameDay } from 'date-fns';

import { errorMessage } from '@/api';
import { Banner, Text } from '@/components/ui';
import { useIsOffline } from '@/lib/network';

type QueryLike = { data: unknown; error: unknown; dataUpdatedAt: number };

export function lastUpdatedLabel(updatedAt: number, now = new Date()): string {
  const d = new Date(updatedAt);
  return isSameDay(d, now) ? format(d, 'HH:mm') : format(d, 'd MMM, HH:mm');
}

/**
 * Status line for read screens (catalog, loans). When a refresh fails or the phone is offline,
 * the last data stays on screen with the time it was loaded, instead of disappearing.
 */
export function QueryStatus({ query }: { query: QueryLike }) {
  const offline = useIsOffline();
  const hasData = query.data !== undefined && query.dataUpdatedAt > 0;

  if (query.error && !hasData) return <Banner tone="danger" title={errorMessage(query.error)} />;
  if (!hasData) return null;
  if (query.error) {
    return (
      <Banner tone="warning" title="Could not refresh">
        <Text variant="small">
          {errorMessage(query.error)} Showing data from {lastUpdatedLabel(query.dataUpdatedAt)}.
        </Text>
      </Banner>
    );
  }
  if (offline) return <Text variant="small">Offline · last updated {lastUpdatedLabel(query.dataUpdatedAt)}</Text>;
  return null;
}
