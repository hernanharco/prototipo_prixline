/**
 * site/src/lib/youtubeFeed.ts — lógica pura del feed RSS de YouTube,
 * compartida por el CLI (scripts/import-youtube.ts) y el endpoint de
 * sincronización manual del admin (site/src/pages/api/youtube-sync.ts).
 *
 * Sin dependencias: parser regex del Atom feed, builders de URLs/miniaturas,
 * extracción del channelId y `mergeFeedVideos`, que fusiona el feed con lo ya
 * guardado preservando la selección de destacados (`featuredPosition`).
 */

export interface YoutubeVideo {
  videoId: string;
  title: string;
  publishedAt: string; // ISO 8601 UTC (…Z)
  thumbnail: string;
  url: string;
  /** Selección manual de portada: 'none' (o ausente) | '1' | '2' | '3'. */
  featuredPosition?: string;
}

export interface VideosData {
  channelId: string;
  sourceUrl: string;
  fetchedAt: string;
  videos: YoutubeVideo[];
}

/** Cuántos vídeos recientes conserva el importador. */
export const VIDEOS_LIMIT = 12;
/** Handle del canal (origen: content/settings/site.json → live.youtubeHandle). */
export const YOUTUBE_HANDLE = "@prixline";
export const CHANNEL_PAGE_URL = `https://www.youtube.com/${YOUTUBE_HANDLE}`;
/** Host de miniaturas canónico (gate: i.ytimg.com en el HTML construido). */
export const THUMBNAIL_BASE = "https://i.ytimg.com/vi";
export const WATCH_URL_BASE = "https://www.youtube.com/watch?v=";
export const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&nbsp;": " ",
};

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (m, name: string) => NAMED_ENTITIES[`&${name};`] ?? m);
}

/** RSS público del canal (sin API key ni cuota). */
export function feedUrl(channelId: string): string {
  return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
}

/** Miniatura canónica derivada del videoId (fallback del parser). */
export function thumbnailFor(videoId: string): string {
  return `${THUMBNAIL_BASE}/${videoId}/hqdefault.jpg`;
}

/** URL de reproducción canónica de un vídeo. */
export function watchUrl(videoId: string): string {
  return `${WATCH_URL_BASE}${videoId}`;
}

/**
 * Extrae el channelId (UC…) de la fuente HTML de una página de canal.
 * Preferencia: la forma clave `"channelId":"UC…"` (también externalId /
 * browseId) y, en empate o ausencia, el id UC válido MÁS FRECUENTE de la
 * página — el id del propio canal domina su página de forma abrumadora.
 * Lanza si no hay ningún id UC válido (nunca devuelve vacío).
 */
export function extractChannelId(html: string): string {
  const counts = new Map<string, number>();
  const order: string[] = [];
  for (const m of html.matchAll(/UC[A-Za-z0-9_-]{22}/g)) {
    const id = m[0];
    if (!counts.has(id)) order.push(id);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  if (order.length === 0) {
    throw new Error(`No YouTube channel id (UC…) found in channel page source: ${CHANNEL_PAGE_URL}`);
  }
  let best = order[0] as string;
  for (const id of order) {
    if ((counts.get(id) ?? 0) > (counts.get(best) ?? 0)) best = id;
  }
  if (!CHANNEL_ID_RE.test(best)) {
    throw new Error(`Extracted channel id fails validation: ${best}`);
  }
  return best;
}

/** channelId del propio feed (link alternate del canal; fallback yt:channelId). */
function extractFeedChannelId(xml: string): string {
  const fromLink = /<link rel="alternate" href="https?:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/.exec(
    xml,
  )?.[1];
  if (fromLink !== undefined) return fromLink;
  const raw = /<yt:channelId>([^<]*)<\/yt:channelId>/.exec(xml)?.[1]?.trim() ?? "";
  const candidate = CHANNEL_ID_RE.test(raw) ? raw : `UC${raw}`;
  if (!CHANNEL_ID_RE.test(candidate)) {
    throw new Error("YouTube feed does not carry a valid channel id");
  }
  return candidate;
}

export interface ParsedFeed {
  channelId: string;
  videos: YoutubeVideo[];
}

/**
 * Parser regex/estado del Atom feed de YouTube (sin dependencias). Ordena de
 * más reciente a más antiguo, deduplica por videoId y limita a VIDEOS_LIMIT.
 * Lanza si el feed está vacío o no produce NINGÚN vídeo válido.
 */
export function parseFeed(xml: string): ParsedFeed {
  const blocks = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1] ?? "");
  if (blocks.length === 0) {
    throw new Error("YouTube feed has no <entry> elements — refusing to write an empty videos.json");
  }
  const videos: YoutubeVideo[] = [];
  const seen = new Set<string>();
  for (const block of blocks) {
    const videoId = /<yt:videoId>([^<]*)<\/yt:videoId>/.exec(block)?.[1]?.trim() ?? "";
    if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
    const rawTitle = /<title>([^<]*)<\/title>/.exec(block)?.[1] ?? "";
    const title = decodeEntities(rawTitle.replace(/<[^>]*>/g, ""))
      .replace(/[\s\u00a0]+/g, " ")
      .trim();
    const publishedMs = Date.parse(/<published>([^<]*)<\/published>/.exec(block)?.[1]?.trim() ?? "");
    if (title.length === 0 || Number.isNaN(publishedMs)) continue;
    seen.add(videoId);
    // media:thumbnail solo si está en el host canónico i.ytimg.com; si no, se
    // deriva del videoId (el feed real suele traer i1/i2/i3.ytimg.com).
    const mediaThumb = /<media:thumbnail[^>]*\burl="([^"]*)"/.exec(block)?.[1]?.trim() ?? "";
    const thumbnail = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/[A-Za-z0-9_.-]+$/.test(
      mediaThumb,
    )
      ? mediaThumb
      : thumbnailFor(videoId);
    videos.push({
      videoId,
      title,
      publishedAt: new Date(publishedMs).toISOString(),
      thumbnail,
      url: watchUrl(videoId),
    });
  }
  if (videos.length === 0) {
    throw new Error(
      "YouTube feed parsed to zero valid entries — refusing to write an empty videos.json",
    );
  }
  videos.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0));
  return { channelId: extractFeedChannelId(xml), videos: videos.slice(0, VIDEOS_LIMIT) };
}

/** Posición de destacado normalizada: '1'..'3' o 'none'. */
export function featuredPositionOf(value: unknown): "none" | "1" | "2" | "3" {
  return value === "1" || value === "2" || value === "3" ? value : "none";
}

/** Defensa ante ediciones CMS manuales: vídeo con campos mínimos válidos. */
export function isValidVideo(candidate: unknown): candidate is YoutubeVideo {
  if (typeof candidate !== "object" || candidate === null) return false;
  const video = candidate as Partial<YoutubeVideo>;
  return (
    typeof video.videoId === "string" &&
    VIDEO_ID_RE.test(video.videoId) &&
    typeof video.title === "string" &&
    video.title.length > 0 &&
    typeof video.thumbnail === "string" &&
    video.thumbnail.length > 0 &&
    typeof video.publishedAt === "string" &&
    !Number.isNaN(Date.parse(video.publishedAt)) &&
    typeof video.url === "string" &&
    video.url.length > 0
  );
}

/**
 * Fusiona los vídeos del feed (recientes) con lo ya guardado:
 *   - cada vídeo del feed conserva su `featuredPosition` previo por videoId
 *     (nuevo → 'none');
 *   - los vídeos destacados que ya no están en la ventana del feed se
 *     conservan íntegros para que la selección del usuario no se pierda.
 * Devuelve la lista ordenada por fecha descendente.
 */
export function mergeFeedVideos(
  feedVideos: YoutubeVideo[],
  existingVideos: unknown,
  limit = VIDEOS_LIMIT,
): YoutubeVideo[] {
  const byId = new Map<string, YoutubeVideo>();
  if (Array.isArray(existingVideos)) {
    for (const raw of existingVideos) {
      if (isValidVideo(raw)) byId.set(raw.videoId, raw);
    }
  }
  const merged: YoutubeVideo[] = [];
  const seen = new Set<string>();
  for (const video of feedVideos.slice(0, limit)) {
    if (!isValidVideo(video)) continue;
    const previous = byId.get(video.videoId);
    merged.push({
      videoId: video.videoId,
      title: video.title,
      publishedAt: video.publishedAt,
      thumbnail: video.thumbnail,
      url: video.url,
      featuredPosition: featuredPositionOf(previous?.featuredPosition),
    });
    seen.add(video.videoId);
  }
  for (const previous of byId.values()) {
    if (seen.has(previous.videoId)) continue;
    if (featuredPositionOf(previous.featuredPosition) === "none") continue;
    merged.push({
      videoId: previous.videoId,
      title: previous.title,
      publishedAt: previous.publishedAt,
      thumbnail: previous.thumbnail,
      url: previous.url,
      featuredPosition: featuredPositionOf(previous.featuredPosition),
    });
  }
  merged.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0));
  return merged;
}

/** Pure builder de la forma JSON de content/settings/videos.json (CMS). */
export function buildVideosData(
  channelId: string,
  sourceUrl: string,
  fetchedAt: string,
  videos: YoutubeVideo[],
): VideosData {
  return { channelId, sourceUrl, fetchedAt, videos };
}
