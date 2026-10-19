/**
 * inject-media-cache-header.mjs — post-build step that stamps the Cache-
 * Control route for `/media` into Vercel's Build Output API config.
 *
 * Why here: this project deploys the output of @astrojs/vercel
 * (`.vercel/output/config.json`, routes in low-level syntax). The adapter
 * already sets `public, max-age=31536000, immutable` for `/_astro/*` but
 * nothing for `/media/*`, and Vercel's default for static files is
 * `public, max-age=0, must-revalidate`: every repeat visit revalidates each
 * image (cheap bytes, but a request against the Hobby 1M CDN Requests cap).
 *
 * Policy (pinned by inject-media-cache-header.test.mjs):
 *   `public, max-age=604800, stale-while-revalidate=864000`
 *   — 7d fresh + 10d SWR. Deliberately NOT `immutable`: CMS media paths are
 *   slug-based (`/media/uploads/<slug>/thumbnail.jpg`) and can be
 *   overwritten; a 1-year immutable pin would serve stale copies until the
 *   CDN/browser evicts them.
 *
 * Wire-up (root vercel.json buildCommand, runs after the output copy):
 *   cd site && pnpm build && rm -rf ../.vercel/output && mkdir -p ../.vercel \
 *     && cp -r .vercel/output ../.vercel/ \
 *     && node scripts/inject-media-cache-header.mjs
 *
 * Idempotent: an existing `/media` route is left untouched, so re-running
 * the build step never duplicates it.
 *
 * Run: node site/scripts/inject-media-cache-header.mjs   (after a build)
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Exact policy asserted by the test suite — change both sides together. */
export const MEDIA_CACHE_CONTROL = "public, max-age=604800, stale-while-revalidate=864000";

/** Low-level Build Output API route shape (same pattern Astro uses for /_astro). */
const MEDIA_ROUTE = {
  src: "^/media/(.*)$",
  headers: { "cache-control": MEDIA_CACHE_CONTROL },
  continue: true,
};

const CONFIG_PATH = fileURLToPath(new URL("../../.vercel/output/config.json", import.meta.url));

/**
 * Prepend the `/media` header route to a parsed config.json object.
 * Preserves every existing route and version; no-op when already present.
 * Returns the same object for chaining.
 */
export function injectMediaCacheHeader(config) {
  if (!Array.isArray(config.routes)) config.routes = [];
  const present = config.routes.some((route) => route?.src === MEDIA_ROUTE.src);
  if (!present) config.routes.unshift(structuredClone(MEDIA_ROUTE));
  return config;
}

async function main() {
  let raw;
  try {
    raw = await readFile(CONFIG_PATH, "utf8");
  } catch {
    console.error(
      `inject-media-cache-header: ${CONFIG_PATH} not found — run the build (which copies site/.vercel/output) first.`,
    );
    process.exitCode = 1;
    return;
  }

  const config = injectMediaCacheHeader(JSON.parse(raw));
  await writeFile(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`inject-media-cache-header: ${MEDIA_ROUTE.src} -> Cache-Control: ${MEDIA_CACHE_CONTROL}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
