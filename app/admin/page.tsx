import type { Metadata } from 'next';
import { requireServerAmArtAdmin } from '@/lib/amart-auth-server';
import { getGalleryData } from '@/lib/gallery-store';
import ArtAdminClient from './art-admin-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panel Curador | Bocetos de Piel — AmArt',
  robots: { index: false, follow: false },
};

export default async function AmArtAdminPage() {
  const session = await requireServerAmArtAdmin('/admin');
  const data = getGalleryData();

  return (
    <ArtAdminClient
      initialSettings={data.settings}
      initialCollections={data.collections}
      initialArtworks={data.artworks}
      username={session.username}
      locale="es"
      isAmArtStandalone={true}
    />
  );
}
