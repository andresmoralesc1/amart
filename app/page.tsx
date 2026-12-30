import PolaroidArtGallery from '@/components/ui/polaroid-art-gallery';
import { getGalleryData } from '@/lib/gallery-store';

export const revalidate = 60;

export default function HomePage() {
  const data = getGalleryData();

  return (
    <PolaroidArtGallery
      initialCards={data.artworks}
      initialSettings={data.settings}
      lang="es"
    />
  );
}
