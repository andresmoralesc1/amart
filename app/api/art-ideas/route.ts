import { NextRequest, NextResponse } from 'next/server';
import {
  getAllArtIdeas,
  getPublicArtIdeas,
  createArtIdea,
  updateArtIdea,
  voteArtIdea,
  deleteArtIdea,
  sanitizePublicIdea,
  isValidSeries,
  MAX_TEXT,
  MAX_IMAGE_BYTES,
  type ArtIdeaIntent,
  type ArtIdeaSeries,
} from '@/lib/art-ideas';
import { getAmArtSession, requireAmArtAdmin } from '@/lib/amart-auth';
import { checkRateLimit, bumpRateLimit, clientIp } from '@/lib/rate-limit';

const RATE_LIMIT_ROUTE = 'art-ideas';
const RATE_LIMIT_MAX = 30; // per hour per IP
const VOTE_RATE_LIMIT_ROUTE = 'art-ideas-vote';
const VOTE_RATE_LIMIT_MAX = 120; // per hour per IP

export async function GET(req: NextRequest) {
  const ideas = getAmArtSession(req) ? getAllArtIdeas() : getPublicArtIdeas();
  return NextResponse.json({ success: true, ideas });
}

/**
 * Public: vote { action: 'vote', id, delta: 1 | -1 }
 * Admin: update { id, hidden?, isPrivate?, artworkId? }
 */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.id) {
    return NextResponse.json({ success: false, error: 'ID requerido' }, { status: 400 });
  }

  if (body.action === 'vote') {
    const ip = clientIp(req);
    const limit = checkRateLimit(VOTE_RATE_LIMIT_ROUTE, ip, VOTE_RATE_LIMIT_MAX);
    if (!limit.allowed) {
      return NextResponse.json({ success: false, error: 'Demasiados votos seguidos.' }, { status: 429 });
    }
    const delta: 1 | -1 = body.delta === -1 ? -1 : 1;
    const idea = voteArtIdea(String(body.id), delta);
    if (!idea) return NextResponse.json({ success: false, error: 'No encontrada' }, { status: 404 });
    bumpRateLimit(VOTE_RATE_LIMIT_ROUTE, ip);
    return NextResponse.json({ success: true, idea });
  }

  const authErr = requireAmArtAdmin(req);
  if (authErr) return authErr;

  const patch: { hidden?: boolean; isPrivate?: boolean; artworkId?: string | null } = {};
  if (typeof body.hidden === 'boolean') patch.hidden = body.hidden;
  if (typeof body.isPrivate === 'boolean') patch.isPrivate = body.isPrivate;
  if (body.artworkId !== undefined) {
    patch.artworkId = body.artworkId === null ? null : String(body.artworkId);
  }

  const idea = updateArtIdea(String(body.id), patch);
  if (!idea) return NextResponse.json({ success: false, error: 'No encontrada' }, { status: 404 });
  return NextResponse.json({ success: true, idea });
}

/** Admin: delete. Query: ?id= */
export async function DELETE(req: NextRequest) {
  const authErr = requireAmArtAdmin(req);
  if (authErr) return authErr;
  const id = req.nextUrl.searchParams.get('id') || '';
  if (!deleteArtIdea(id)) {
    return NextResponse.json({ success: false, error: 'No encontrada' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}

export async function POST(req: NextRequest) {
  const isAdmin = Boolean(getAmArtSession(req));
  const ip = clientIp(req);
  if (!isAdmin) {
    const limit = checkRateLimit(RATE_LIMIT_ROUTE, ip, RATE_LIMIT_MAX);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: `Muchas ideas seguidas. Intenta en ${limit.retryInSec || 60}s.` },
        { status: 429 }
      );
    }
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ success: false, error: 'Datos no válidos.' }, { status: 400 });
  }

  // Honeypot: bots fill hidden fields.
  if (String(form.get('website') || '')) {
    return NextResponse.json({ success: true });
  }

  const name = String(form.get('name') || '');
  const text = String(form.get('text') || '').trim();
  const contact = String(form.get('contact') || '').trim();
  const isPrivateRaw = String(form.get('isPrivate') || '').toLowerCase();
  const isPrivate = isPrivateRaw === 'true' || isPrivateRaw === '1' || isPrivateRaw === 'on';
  const intentRaw = String(form.get('intent') || '');
  const intent: ArtIdeaIntent = intentRaw === 'collaborate' ? 'collaborate' : 'idea';
  const seriesRaw = String(form.get('series') || '').trim();
  const series: ArtIdeaSeries | undefined = isValidSeries(seriesRaw) ? seriesRaw : undefined;
  const file = form.get('image');

  const hasImage = file instanceof File && file.size > 0;

  if (text.length > MAX_TEXT) {
    return NextResponse.json(
      { success: false, error: `La idea puede tener máximo ${MAX_TEXT} caracteres.` },
      { status: 400 }
    );
  }
  if (!hasImage && text.length < 3) {
    return NextResponse.json(
      { success: false, error: 'Escribe al menos 3 caracteres o sube una imagen.' },
      { status: 400 }
    );
  }

  let image: Buffer | undefined;
  if (hasImage) {
    if (file.size > MAX_IMAGE_BYTES || !file.type.startsWith('image/')) {
      return NextResponse.json(
        { success: false, error: 'La imagen debe ser JPG/PNG/WebP de máximo 8 MB.' },
        { status: 400 }
      );
    }
    image = Buffer.from(await file.arrayBuffer());
  }

  try {
    const idea = await createArtIdea({
      name,
      text,
      image,
      isPrivate,
      intent,
      series,
      contact,
    });
    bumpRateLimit(RATE_LIMIT_ROUTE, ip);

    if (isPrivate && !isAdmin) {
      return NextResponse.json({ success: true, private: true });
    }
    return NextResponse.json({
      success: true,
      private: isPrivate,
      idea: isAdmin ? idea : sanitizePublicIdea(idea),
    });
  } catch (err) {
    console.error('[api/art-ideas POST]', err);
    return NextResponse.json(
      { success: false, error: 'No se pudo guardar la idea (¿imagen válida?).' },
      { status: 500 }
    );
  }
}
