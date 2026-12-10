import { AddToRequestToggle, RequestBar } from '@/components/BorrowRequestCard';
import { CatalogList } from '@/components/CatalogList';
import { Text } from '@/components/ui';

export default function AvailabilityScreen() {
  return (
    <CatalogList
      detailPath="/availability/[id]"
      header={<Text variant="small">Tap + Add on what you need, then review your request.</Text>}
      accessory={(t) => <AddToRequestToggle type={t} />}
      footer={<RequestBar />}
    />
  );
}
