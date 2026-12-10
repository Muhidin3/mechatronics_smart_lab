import { useLocalSearchParams } from 'expo-router';

import { BorrowRequestCard } from '@/components/BorrowRequestCard';
import { ItemTypeDetailView } from '@/components/ItemTypeDetailView';

export default function AvailabilityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ItemTypeDetailView id={id} showHolders={false} actions={(t) => <BorrowRequestCard type={t} />} />;
}
