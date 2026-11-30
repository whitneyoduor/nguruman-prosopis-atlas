import layersData from '@/data/layers.json';
import AtlasApp from '@/components/AtlasApp';
import type { LayerMetadata } from '@/types/atlas';

export default function HomePage() {
  return <AtlasApp layers={layersData as unknown as LayerMetadata[]} />;
}
