import { useLocalSearchParams } from 'expo-router';

import { ItemTypeDetailView } from '@/components/ItemTypeDetailView';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ItemTypeDetailView id={id} showHolders />;
}
