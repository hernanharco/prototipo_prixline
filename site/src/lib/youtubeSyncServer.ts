/**
 * site/src/lib/youtubeSyncServer.ts — T4 (spec S1 de odd/tasks/prixline-videos-sync.md)
 *
 * Handler del disparo manual de la sincronización de YouTube desde el CMS
 * (`POST /api/youtube-sync`, ruta site/src/pages/api/youtube-sync.ts). Corre
 * SIEMPRE detrás del middleware de authCore (adminGate clasifica esa ruta como
 * 'api' → 401 sin sesión) y con `KEYSTATIC_GITHUB_SERVICE_TOKEN` server-side.
 *
 * Contrato (todo JSON con `cache-control: no-store`):
 *   405 { error: 'method_not_allowed' }                 — sólo POST.
 *   503 { error: 'sync_not_configured', message }       — token ausente/inválido.
 *   422 { error: 'channel_id_unavailable' }             — sin channelId en site.json ni videos.json.
 *   502 { error: 'feed_failed' }                        — feed inaccesible (sin commit).
 *   502 { error: 'feed_invalid', message }              — parseo fallido (sin commit).
 *   502 { error: 'github_failed', message }             — fallo leyendo o commiteando.
 *   200 { ok: true, count, fetchedAt }                  — un único commit en main.
 *
 * Ante cualquier fallo NO se commitea: el contenido queda exactamente como
 * estaba (S1c). El commit es único y toca sólo `content/settings/videos.json`,
 * preservando `featuredPosition` vía `mergeFeedVideos` (S4/S6).
 */
import {
  CHANNEL_ID_RE,
  buildVideosData,
  feedUrl,
  mergeFeedVideos,
  parseFeed,
  USER_AGENT,
  VIDEOS_LIMIT,
  type ParsedFeed,
  type VideosData,
} from './youtubeFeed.ts';
import {
  commitChanges,
  fetchBlob,
  fetchTreeEntries,
  type GitHubStoreOptions,
} from './keystaticGithubStore.ts';
import type { TreeEntry } from './keystaticContentPaths.ts';

export interface YoutubeSyncOptions {
  repo: string;
  branch: string;
  token: string | undefined;
  fetchFn?: typeof fetch;
  apiBase?: string;
  /** Fecha de referencia para `fetchedAt` (inyectable en tests). */
  now?: Date;
}

const VIDEOS_PATH = 'content/settings/videos.json';
const SITE_PATH = 'content/settings/site.json';
/** Mismo criterio que keystaticServerApi: sin espacios ni símbolos raros. */
const TOKEN_PATTERN = /^[A-Za-z0-9_.-]+$/;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Bytes de un settings del repo; null si no existe (blob 404). */
async function readSetting(
  store: GitHubStoreOptions,
  entries: TreeEntry[],
  path: string,
): Promise<string | null> {
  const entry = entries.find((candidate) => candidate.type === 'blob' && candidate.path === path);
  if (!entry) return null;
  const bytes = await fetchBlob(store, entry.sha);
  if (!bytes) return null;
  return new TextDecoder().decode(bytes);
}

/** JSON de un settings; contenido corrupto → error (no se pisa el archivo). */
function parseSetting<T>(text: string, path: string): T {
  try {
    return JSON.parse(text) as T;
  } catch (err) {
    throw new Error(`${path} is not valid JSON: ${messageOf(err)}`);
  }
}

function isValidChannelId(value: unknown): value is string {
  return typeof value === 'string' && CHANNEL_ID_RE.test(value);
}

/**
 * channelId válido desde site.json → live.channelId (fuente única editable en
 * el CMS: Ajustes del sitio → Datos del sitio); si falta, cae al channelId
 * ya guardado en videos.json como compatibilidad.
 */
async function resolveChannelId(
  store: GitHubStoreOptions,
  entries: TreeEntry[],
  existing: VideosData | null,
): Promise<string> {
  const siteText = await readSetting(store, entries, SITE_PATH);
  if (siteText !== null) {
    const site = parseSetting<{ live?: { channelId?: unknown } }>(siteText, SITE_PATH);
    const live = site?.live?.channelId;
    if (isValidChannelId(live)) return live;
  }
  const saved = existing?.channelId;
  return isValidChannelId(saved) ? saved : '';
}

export async function handleYoutubeSync(
  request: Request,
  options: YoutubeSyncOptions,
): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return json(405, { error: 'method_not_allowed' });
  }

  const token = typeof options.token === 'string' ? options.token.trim() : '';
  if (!TOKEN_PATTERN.test(token)) {
    return json(503, {
      error: 'sync_not_configured',
      message: 'Falta KEYSTATIC_GITHUB_SERVICE_TOKEN.',
    });
  }

  const store: GitHubStoreOptions = {
    repo: options.repo,
    branch: options.branch,
    token,
    fetchFn: options.fetchFn,
    apiBase: options.apiBase,
  };

  // 1. Ajustes actuales desde GitHub (sólo lectura hasta el commit final).
  let existing: VideosData | null = null;
  let channelId = '';
  try {
    const entries = await fetchTreeEntries(store);
    const videosText = await readSetting(store, entries, VIDEOS_PATH);
    if (videosText !== null) existing = parseSetting<VideosData>(videosText, VIDEOS_PATH);
    channelId = await resolveChannelId(store, entries, existing);
  } catch (err) {
    return json(502, { error: 'github_failed', message: messageOf(err) });
  }
  if (!channelId) return json(422, { error: 'channel_id_unavailable' });

  // 2. Feed RSS del canal (sin tocar el repo si falla).
  const url = feedUrl(channelId);
  let xml: string;
  try {
    const fetchFn = options.fetchFn ?? globalThis.fetch;
    const res = await fetchFn(url, { headers: { 'user-agent': USER_AGENT } });
    if (!res.ok) return json(502, { error: 'feed_failed' });
    xml = await res.text();
  } catch {
    return json(502, { error: 'feed_failed' });
  }

  // 3. Parseo (tampoco commitea si el feed no es un feed válido).
  let parsed: ParsedFeed;
  try {
    parsed = parseFeed(xml);
  } catch (err) {
    return json(502, { error: 'feed_invalid', message: messageOf(err) });
  }

  // 4. Fusión + commit único de videos.json.
  const merged = mergeFeedVideos(parsed.videos, existing?.videos ?? null, VIDEOS_LIMIT);
  const fetchedAt = (options.now ?? new Date()).toISOString();
  const data = buildVideosData(channelId, url, fetchedAt, merged);
  const bytes = new TextEncoder().encode(`${JSON.stringify(data, null, 2)}\n`);

  try {
    await commitChanges(store, {
      additions: [{ path: VIDEOS_PATH, bytes }],
      deletions: [],
      message: `content: sync YouTube videos (${merged.length})`,
    });
  } catch (err) {
    return json(502, { error: 'github_failed', message: messageOf(err) });
  }

  return json(200, { ok: true, count: merged.length, fetchedAt });
}
