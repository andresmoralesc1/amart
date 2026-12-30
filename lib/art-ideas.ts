import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const ART_IDEA_SERIES = [
  'yoga',
  'shibari',
  'botanica',
  'figura',
  'maternidad',
  'otra',
] as const;

export type ArtIdeaSeries = (typeof ART_IDEA_SERIES)[number];
export type ArtIdeaIntent = 'idea' | 'collaborate';

export interface ArtIdea {
  id: string;
  name: string;
  text: string;
  imageUrl?: string;
  hidden?: boolean;
  isPrivate?: boolean;
  intent?: ArtIdeaIntent;
  series?: ArtIdeaSeries;
  contact?: string;
  artworkId?: string;
  votes?: number;
  createdAt: string; // ISO 8601
}

const DATA_DIR = join(process.cwd(), 'data');
const IDEAS_FILE = join(DATA_DIR, 'art-ideas.json');
const IMG_DIR = join(process.cwd(), 'public', 'uploads', 'art-ideas');

export const MAX_TEXT = 280;
export const MAX_NAME = 40;
export const MAX_CONTACT = 80;
export const MAX_ARTWORK_ID = 32;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function isValidSeries(val: string): val is ArtIdeaSeries {
  return (ART_IDEA_SERIES as readonly string[]).includes(val);
}

/** Strip private fields before sending an idea to non-admin clients. */
export function sanitizePublicIdea(idea: ArtIdea): ArtIdea {
  const { contact: _contact, ...rest } = idea;
  return rest;
}

export function getAllArtIdeas(): ArtIdea[] {
  try {
    if (!existsSync(IDEAS_FILE)) return [];
    const parsed = JSON.parse(readFileSync(IDEAS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[art-ideas] read error:', err);
    return [];
  }
}

export function getPublicArtIdeas(): ArtIdea[] {
  return getAllArtIdeas()
    .filter((i) => !i.hidden && !i.isPrivate)
    .map(sanitizePublicIdea);
}

function saveAll(all: ArtIdea[]): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(IDEAS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

export function updateArtIdea(
  id: string,
  patch: { hidden?: boolean; isPrivate?: boolean; artworkId?: string | null }
): ArtIdea | null {
  const all = getAllArtIdeas();
  const idea = all.find((i) => i.id === id);
  if (!idea) return null;
  if (typeof patch.hidden === 'boolean') idea.hidden = patch.hidden;
  if (typeof patch.isPrivate === 'boolean') idea.isPrivate = patch.isPrivate;
  if (patch.artworkId !== undefined) {
    const cleaned = (patch.artworkId || '').trim().slice(0, MAX_ARTWORK_ID);
    idea.artworkId = cleaned || undefined;
  }
  saveAll(all);
  return idea;
}

export function voteArtIdea(id: string, delta: 1 | -1): ArtIdea | null {
  const all = getAllArtIdeas();
  const idea = all.find((i) => i.id === id && !i.hidden && !i.isPrivate);
  if (!idea) return null;
  idea.votes = Math.max(0, (idea.votes || 0) + delta);
  saveAll(all);
  return sanitizePublicIdea(idea);
}

export function deleteArtIdea(id: string): boolean {
  const all = getAllArtIdeas();
  const idea = all.find((i) => i.id === id);
  if (!idea) return false;
  if (idea.imageUrl) {
    const file = join(IMG_DIR, `${idea.id}.webp`);
    if (existsSync(file)) unlinkSync(file);
  }
  saveAll(all.filter((i) => i.id !== id));
  return true;
}

export async function createArtIdea(input: {
  name: string;
  text: string;
  image?: Buffer;
  isPrivate?: boolean;
  intent?: ArtIdeaIntent;
  series?: ArtIdeaSeries;
  contact?: string;
}): Promise<ArtIdea> {
  const id = `idea-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let imageUrl: string | undefined;
  if (input.image) {
    if (!existsSync(IMG_DIR)) mkdirSync(IMG_DIR, { recursive: true });
    // Re-encode: rejects non-images, strips EXIF/GPS metadata.
    await sharp(input.image)
      .rotate()
      .resize(900, 900, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(join(IMG_DIR, `${id}.webp`));
    imageUrl = `/uploads/art-ideas/${id}.webp`;
  }

  const contact = (input.contact || '').trim().slice(0, MAX_CONTACT) || undefined;
  const idea: ArtIdea = {
    id,
    name: input.name.trim().slice(0, MAX_NAME) || 'Anónimo',
    text: input.text.trim().slice(0, MAX_TEXT),
    imageUrl,
    isPrivate: input.isPrivate ? true : undefined,
    intent: input.intent === 'collaborate' ? 'collaborate' : 'idea',
    series: input.series,
    contact,
    votes: 0,
    createdAt: new Date().toISOString(),
  };

  const all = getAllArtIdeas();
  all.unshift(idea);
  saveAll(all);

  notifyTelegram(idea).catch(() => {});
  return idea;
}

async function notifyTelegram(idea: ArtIdea): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;

  const lines = [
    idea.isPrivate ? '🔒 Nueva Art Idea PRIVADA' : '💡 Nueva Art Idea',
    '',
    `👤 ${idea.name}`,
    idea.intent === 'collaborate' ? '🤝 Quiere crearla juntos' : null,
    idea.series ? `🏷️ Serie: ${idea.series}` : null,
    idea.contact ? `📩 Contacto: ${idea.contact}` : null,
    idea.text ? `💬 "${idea.text}"` : null,
    '',
    '🔗 https://amart.andresmorales.com.co/ideas',
  ].filter((l) => l !== null);

  const caption = lines.join('\n');

  if (idea.imageUrl) {
    const imgPath = join(IMG_DIR, `${idea.id}.webp`);
    if (existsSync(imgPath)) {
      try {
        const buf = readFileSync(imgPath);
        const fd = new FormData();
        fd.append('chat_id', chatId);
        fd.append('caption', caption.slice(0, 1024));
        fd.append('photo', new Blob([buf], { type: 'image/webp' }), `${idea.id}.webp`);
        const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
          method: 'POST',
          body: fd,
        });
        if (res.ok) return;
      } catch (err) {
        console.warn('[art-ideas] Telegram sendPhoto failed, falling back to sendMessage:', err);
      }
    }
  }

  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: idea.imageUrl ? `${caption}\n🖼️ https://amart.andresmorales.com.co${idea.imageUrl}` : caption,
      disable_web_page_preview: true,
    }),
  });
}
