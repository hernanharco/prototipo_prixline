/**
 * scripts/import-youtube.ts (T12)
 *
 * Importer for the Prixline content pipeline: pulls the latest videos of the
 * YouTube channel (handle from content/settings/site.json → live.youtubeHandle)
 * via the public Atom RSS feed — NO API key, NO quota, NO new dependencies.
 *
 * Pure parts live in site/src/lib/youtubeFeed.ts (shared with the manual
 * sync endpoint used by the CMS button):
 *   - extractChannelId(html)  → UC… id from a channel-page source
 *   - parseFeed(xml)          → { channelId, videos } sorted newest-first,
 *     capped at VIDEOS_LIMIT (12). Throws LOUDLY on empty/malformed feeds.
 *   - mergeFeedVideos(feed, existing) → preserves each video's
 *     `featuredPosition` by videoId and keeps pinned featured videos even
 *     after they leave the latest-12 feed window.
 *
 * CLI (guarded by import.meta.url):
 *   --fixture   reads scripts/fixtures/youtube-feed.xml (NO network), parses
 *               and prints what would be written — dry run, writes nothing.
 *   default     resolves channelId (cached in site.json → live.channelId;
 *               fetched once from the channel page otherwise), fetches the
 *               Atom feed, captures scripts/fixtures/youtube-feed.xml on the
 *               first live run and writes content/settings/videos.json +
 *               the live.channelId cache in content/settings/site.json
 *               (this script is the ONLY writer of that field — no hand edit).
 *
 * Run: node scripts/import-youtube.ts [--fixture]
 * Tests: node --test scripts/import-youtube.test.ts (offline)
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import {
  buildVideosData,
  CHANNEL_ID_RE,
  CHANNEL_PAGE_URL,
  extractChannelId,
  feedUrl,
  mergeFeedVideos,
  parseFeed,
  thumbnailFor,
  USER_AGENT,
  VIDEOS_LIMIT,
  watchUrl,
  type ParsedFeed,
  type VideosData,
  type YoutubeVideo,
} from "../site/src/lib/youtubeFeed.ts";

export {
  buildVideosData,
  CHANNEL_ID_RE,
  CHANNEL_PAGE_URL,
  extractChannelId,
  feedUrl,
  mergeFeedVideos,
  parseFeed,
  thumbnailFor,
  USER_AGENT,
  VIDEOS_LIMIT,
  watchUrl,
};
export type { ParsedFeed, VideosData, YoutubeVideo };

const FIXTURE_FEED_URL = new URL("./fixtures/youtube-feed.xml", import.meta.url);
const VIDEOS_JSON_URL = new URL("../content/settings/videos.json", import.meta.url);
const SITE_JSON_URL = new URL("../content/settings/site.json", import.meta.url);
const SETTINGS_DIR = new URL("../content/settings/", import.meta.url);

/** Subconjunto de site.json que necesita el importador (read-modify-write). */
interface SiteJson {
  live?: { youtubeHandle?: string; checkIntervalSeconds?: number; channelId?: string };
  [key: string]: unknown;
}

/** Pure: site.json con el channelId cacheado bajo live (otros campos intactos). */
export function withChannelId(site: SiteJson, channelId: string): SiteJson {
  return { ...site, live: { ...(site.live ?? {}), channelId } };
}

async function readSiteJson(): Promise<SiteJson> {
  return JSON.parse(await readFile(SITE_JSON_URL, "utf8")) as SiteJson;
}

/** channelId cacheado en site.json; si falta, se resuelve UNA vez del HTML. */
async function resolveChannelId(site: SiteJson): Promise<string> {
  const cached = site.live?.channelId;
  if (typeof cached === "string" && CHANNEL_ID_RE.test(cached)) return cached;
  const res = await fetch(CHANNEL_PAGE_URL, { headers: { "user-agent": USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Channel page request failed (${res.status} ${res.statusText}): ${CHANNEL_PAGE_URL}`);
  }
  return extractChannelId(await res.text());
}

/** Feed Atom del canal. Lanza ante cualquier fallo HTTP. */
async function fetchFeed(channelId: string): Promise<string> {
  const url = feedUrl(channelId);
  const res = await fetch(url, { headers: { "user-agent": USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Feed request failed (${res.status} ${res.statusText}): ${url}`);
  }
  return res.text();
}

/** videos.json actual (si existe y parsea); si no, null → sin selección previa. */
async function readExistingVideos(): Promise<VideosData | null> {
  try {
    return JSON.parse(await readFile(VIDEOS_JSON_URL, "utf8")) as VideosData;
  } catch {
    return null;
  }
}

/** CLI entry: devuelve el nº de vídeos parseados (fixture) / escritos (live). */
export async function run(argv: string[]): Promise<number> {
  const useFixture = argv.includes("--fixture");
  const fetchedAt = new Date().toISOString();

  if (useFixture) {
    const xml = await readFile(FIXTURE_FEED_URL, "utf8"); // falla alto si falta
    const { channelId, videos } = parseFeed(xml);
    console.log(
      `[fixture] ${videos.length} video(s) from fixture (channel ${channelId}) — dry run, no files written.`,
    );
    for (const v of videos) console.log(`[fixture]   ${v.publishedAt} ${v.videoId} ${v.title}`);
    return videos.length;
  }

  const site = await readSiteJson();
  const channelId = await resolveChannelId(site);
  const xml = await fetchFeed(channelId);
  let fixtureSaved = false;
  try {
    await readFile(FIXTURE_FEED_URL, "utf8");
  } catch {
    await writeFile(FIXTURE_FEED_URL, xml, "utf8"); // primera ejecución live
    fixtureSaved = true;
  }
  const { videos } = parseFeed(xml);
  const existing = await readExistingVideos();
  const merged = mergeFeedVideos(videos, existing?.videos, VIDEOS_LIMIT);
  const data = buildVideosData(channelId, feedUrl(channelId), fetchedAt, merged);
  await mkdir(SETTINGS_DIR, { recursive: true });
  await writeFile(VIDEOS_JSON_URL, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  const cacheMiss = site.live?.channelId !== channelId;
  if (cacheMiss) {
    await writeFile(SITE_JSON_URL, `${JSON.stringify(withChannelId(site, channelId), null, 2)}\n`, "utf8");
  }
  console.log(
    `Wrote content/settings/videos.json (${merged.length} videos, channel ${channelId}${fixtureSaved ? "; fixture captured" : ""}).`,
  );
  if (cacheMiss) console.log(`Cached live.channelId=${channelId} in content/settings/site.json.`);
  return merged.length;
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  run(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
