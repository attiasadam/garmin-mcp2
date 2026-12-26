/**
 * Street map tiles from OpenStreetMap, for pages that cannot load images from other sites.
 * Follows the tile usage policy: an identifying User-Agent, a week of caching, only tiles in view.
 */
import { InputError } from './dates';

const TILE_URL = 'https://tile.openstreetmap.org';
const USER_AGENT = 'garmin-mcp2-personal/1.0 (+https://github.com/attiasadam/garmin-mcp2)';
const MAX_TILES = 12;
const MAX_ZOOM = 19;
const WEEK_S = 7 * 24 * 60 * 60;

export async function mapTiles(input: unknown): Promise<{ tiles: Record<string, string | null> }> {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_TILES) {
    throw new InputError(`tiles must list 1 to ${MAX_TILES} tiles`);
  }
  const keys = [...new Set(input.map(checked))];
  const images = await Promise.all(keys.map(tile));
  return { tiles: Object.fromEntries(keys.map((key, i) => [key, images[i]])) };
}

function checked(value: unknown): string {
  const match = /^(\d{1,2})\/(\d{1,7})\/(\d{1,7})$/.exec(String(value));
  const [z, x, y] = match ? match.slice(1).map(Number) : [];
  if (z === undefined || z > MAX_ZOOM || x >= 2 ** z || y >= 2 ** z) throw new InputError('each tile must look like 15/19570/13280');
  return `${z}/${x}/${y}`;
}

/** One tile as base64, or null when the map server has no answer for it. */
async function tile(key: string): Promise<string | null> {
  try {
    const response = await fetch(`${TILE_URL}/${key}.png`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/png' },
      signal: AbortSignal.timeout(10_000),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': WEEK_S, '400-599': 0 } },
    } as RequestInit);
    if (!response.ok || !(response.headers.get('Content-Type') ?? '').startsWith('image/')) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  } catch {
    return null;
  }
}
