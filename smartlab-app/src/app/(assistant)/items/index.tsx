import { CatalogList } from '@/components/CatalogList';

export default function ItemsScreen() {
  return <CatalogList detailPath="/items/[id]" />;
}
