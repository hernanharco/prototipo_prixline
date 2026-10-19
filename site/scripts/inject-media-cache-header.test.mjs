/**
 * inject-media-cache-header.test.mjs — RED suite for the post-build
 * Cache-Control injection into Vercel's Build Output API config.
 *
 * Why: this project deploys via `.vercel/output/config.json` (Build Output
 * API, written by @astrojs/vercel). Custom `vercel.json` `headers` rely on
 * the platform transforming high-level routing syntax, which is not
 * verifiable locally; `config.json` routes are the authoritative mechanism
 * — the Astro adapter itself sets asset cache headers that way. Without a
 * `/media` route every repeat visit revalidates with If-None-Match: bytes
 * stay cheap but requests eat the Vercel Hobby 1M CDN Requests cap.
 *
 * Contract under test (pure function `injectMediaCacheHeader(config)`):
 *   - prepends a `/media` header route preserving every existing route
 *   - exact Cache-Control: public, max-age=604800, stale-while-revalidate=864000
 *     (7d fresh / 10d SWR — NOT immutable: the CMS can overwrite a
 *     slug-based media path, a year-long immutable pin would serve stale
 *     copies)
 *   - `continue: true` so the filesystem handler still serves the file
 *   - idempotent: a second injection leaves exactly one media route
 *
 * Run: node --test site/scripts/inject-media-cache-header.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";

import { MEDIA_CACHE_CONTROL, injectMediaCacheHeader } from "./inject-media-cache-header.mjs";

const FS_ROUTES = [
  { src: "^/(.*)$", headers: { "x-frame-options": "DENY" }, continue: true },
  { handle: "filesystem" },
  { src: "/(.*)", dest: "/index.html" },
];

function fixture() {
  return { version: 3, routes: [...FS_ROUTES.map((r) => ({ ...r }))] };
}

test("prepends the /media header route with the exact Cache-Control", () => {
  const config = injectMediaCacheHeader(fixture());
  const mediaRoute = config.routes[0];
  assert.equal(mediaRoute.src, "^/media/(.*)$");
  assert.deepEqual(mediaRoute.headers, { "cache-control": MEDIA_CACHE_CONTROL });
  assert.equal(mediaRoute.continue, true);
  assert.equal(
    MEDIA_CACHE_CONTROL,
    "public, max-age=604800, stale-while-revalidate=864000",
    "cache policy is pinned by this test",
  );
});

test("preserves every pre-existing route in order", () => {
  const config = injectMediaCacheHeader(fixture());
  assert.equal(config.routes.length, FS_ROUTES.length + 1);
  assert.deepEqual(config.routes.slice(1), FS_ROUTES, "original routes untouched");
  assert.equal(config.version, 3, "config version untouched");
});

test("creates the routes array when config.json has none", () => {
  const config = injectMediaCacheHeader({ version: 3 });
  assert.ok(Array.isArray(config.routes));
  assert.equal(config.routes.length, 1);
});

test("is idempotent: second injection does not duplicate the route", () => {
  const once = injectMediaCacheHeader(fixture());
  const twice = injectMediaCacheHeader(once);
  const mediaRoutes = twice.routes.filter((r) => r.src === "^/media/(.*)$");
  assert.equal(mediaRoutes.length, 1, "exactly one media route after re-run");
  assert.deepEqual(twice.routes, once.routes, "config unchanged on re-run");
});
