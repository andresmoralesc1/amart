import type { Metadata } from 'next';
import { getAllArtIdeas, getPublicArtIdeas } from '@/lib/art-ideas';
import { getAmArtServerSession } from '@/lib/amart-auth-server';
import ArtIdeasBoard from '@/components/ui/art-ideas-board';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Art Ideas — Muro abierto | Andrés Morales',
  description:
    'No es un buzón de pedidos, es una invitación a crear. Pega tu polaroid o envíala en privado y hagamos arte juntos.',
};

export default async function ArtIdeasPage() {
  const isAdmin = Boolean(await getAmArtServerSession());
  const ideas = isAdmin ? getAllArtIdeas() : getPublicArtIdeas();
  return <ArtIdeasBoard initialIdeas={ideas} isAdmin={isAdmin} />;
}
