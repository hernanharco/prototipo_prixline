/**
 * optimize-media.mjs — one-shot optimizer for `site/public/media`
 * (Prixline bandwidth step 1).
 *
 * Why: the site is static Astro served by Vercel Hobby (100 GB Fast Data
 * Transfer/month). 154K visits/month × the current image weight (~56 MB of
 * media, heroes up to 6.6 MB at 5642px) overshoots that ceiling. Shrinking
 * the source files cuts bytes for every visitor without touching a single
 * URL: the extension and path stay identical, so CMS frontmatter, built
 * HTML and the content collections keep working unchanged.
 *
 * Contract (see optimize-media.test.mjs):
 *   - formats: only .jpg/.jpeg/.png are rewritten; GIF/PDF/HTML stay put
 *   - long side capped at MAX_WIDTH, aspect preserved, never enlarged
 *   - EXIF orientation applied before resize (autoOrient), EXIF stripped,
 *     ICC profile kept so colors do not shift
 *   - a file is rewritten only when the result is ≥5% smaller — the
 *     optimizer can never make a file bigger
 *   - default run is a dry-run report; writing requires `--apply`
 *
 * Usage:
 *   node site/scripts/optimize-media.mjs            # dry-run report
 *   node site/scripts/optimize-media.mjs --apply    # rewrite in place
 *   node site/scripts/optimize-media.mjs --apply --all   # every file listed
 *   node site/scripts/optimize-media.mjs --dir <path>    # custom target dir
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import sharp from "sharp";

/** Long-side cap. Covers 2× retina on ~800px content columns. */
export const MAX_WIDTH = 1600;

/** Extensions this optimizer is allowed to rewrite. */
const TARGET_FORMATS = new Set([".jpg", ".jpeg", ".png"]);

/** Rewrite only when the candidate is at least this much smaller (5%). */
const MIN_SAVINGS = 0.05;

/** Below this size there is nothing meaningful to win. */
const MIN_BYTES = 8 * 1024;

/** Parallel encode workers (PNG quantization is CPU-bound). */
const CONCURRENCY = 4;

const DEFAULT_DIR = fileURLToPath(new URL("../public/media", import.meta.url));

/**
 * Plan for the visible dimensions: returns the target box when the long
 * side exceeds `maxWidth`, otherwise null (no resize at all).
 */
export function planDimensions(width, height) {
  const longSide = Math.max(width, height);
  if (longSide <= MAX_WIDTH) return null;
  const scale = MAX_WIDTH / longSide;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** True when the path must not be touched (extension gate). */
export function shouldSkip(path) {
  return !TARGET_FORMATS.has(extname(path).toLowerCase());
}

/**
 * Optimize one file in place (or report the gain in dry-run).
 *
 * @param {string} absPath
 * @param {{ apply?: boolean }} [options] apply:false (default) only reports
 * @returns {Promise<object>} report: { path, changed, applied, before, after,
 *   width, height, format, resized?, skipped? }
 */
export async function optimizeFile(absPath, { apply = false } = {}) {
  const base = { path: absPath, changed: false, applied: false };
  if (shouldSkip(absPath)) return { ...base, skipped: "format" };

  const input = await readFile(absPath);
  if (input.length < MIN_BYTES) return { ...base, skipped: "tiny" };

  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    return { ...base, skipped: "unreadable" };
  }
  if (!meta.width || !meta.height) return { ...base, skipped: "unreadable" };

  // EXIF orientation ≥5 swaps the stored axes: plan on what the visitor sees.
  const axisSwapped = (meta.orientation ?? 1) >= 5;
  const width = axisSwapped ? meta.height : meta.width;
  const height = axisSwapped ? meta.width : meta.height;

  const pipe = sharp(input, { autoOrient: true });
  const plan = planDimensions(width, height);
  if (plan) {
    pipe.resize({ width: MAX_WIDTH, height: MAX_WIDTH, fit: "inside", withoutEnlargement: true });
  }

  let candidates;
  try {
    if (meta.format === "png") {
      candidates = await Promise.all([
        // Palette quantization wins big on infographics/screenshots…
        pipe.clone().png({ palette: true, quality: 90, compressionLevel: 9, effort: 7 }).keepIccProfile().toBuffer(),
        // …but a lossless re-encode can beat it on already-clean PNGs.
        pipe.clone().png({ compressionLevel: 9, effort: 7 }).keepIccProfile().toBuffer(),
      ]);
    } else if (meta.format === "jpeg") {
      candidates = [
        await pipe.clone().jpeg({ quality: 80, mozjpeg: true }).keepIccProfile().toBuffer(),
      ];
    } else {
      // Defensive: shouldSkip() already gated the extension, but a renamed
      // file could still land here — never re-encode an unknown format.
      return { ...base, skipped: "format" };
    }
  } catch {
    return { ...base, skipped: "encode-failed" };
  }

  const best = candidates.reduce((a, b) => (b.length < a.length ? b : a));
  const before = input.length;
  const after = best.length;

  // Contract: never grow, never churn for a token gain.
  if (after > before * (1 - MIN_SAVINGS)) {
    return { ...base, before, after, reason: "no-gain" };
  }

  if (apply) await writeFile(absPath, best);

  const outMeta = await sharp(best).metadata();
  return {
    ...base,
    changed: true,
    applied: apply,
    before,
    after,
    width: outMeta.width,
    height: outMeta.height,
    format: outMeta.format,
    resized: Boolean(plan),
  };
}

/** Recursive list of files under `dir`, sorted for stable reports. */
async function collectFiles(dir) {
  const out = [];
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = `${current}/${entry.name}`;
      if (entry.isDirectory()) await walk(full);
      else out.push(full);
    }
  };
  await walk(dir);
  return out.sort();
}

/** Run `worker` over `items` with a bounded pool, preserving input order. */
async function pooledMap(items, worker, concurrency) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

const fmtMB = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

async function main(argv) {
  const apply = argv.includes("--apply");
  const showAll = argv.includes("--all");
  const dirIndex = argv.indexOf("--dir");
  const dir = dirIndex >= 0 ? argv[dirIndex + 1] : DEFAULT_DIR;

  const files = await collectFiles(dir);
  const reports = await pooledMap(files, (f) => optimizeFile(f, { apply }), CONCURRENCY);

  const optimized = reports.filter((r) => r.changed);
  const skipped = reports.filter((r) => r.skipped);
  const noGain = reports.filter((r) => !r.changed && !r.skipped);

  const bytes = (list, pick) => list.reduce((sum, r) => sum + pick(r), 0);
  const beforeTotal = bytes(reports, (r) => r.before ?? 0);
  const afterTotal =
    bytes(optimized, (r) => r.after) +
    bytes(noGain, (r) => r.before ?? 0) +
    bytes(skipped, () => 0);
  const saved = beforeTotal - afterTotal;

  console.log(apply ? "APPLY (files rewritten in place)" : "DRY-RUN (nothing written — pass --apply to write)");
  console.log(`dir: ${dir}`);
  console.log(`files scanned: ${files.length}`);
  const bySkip = {};
  for (const r of skipped) bySkip[r.skipped] = (bySkip[r.skipped] ?? 0) + 1;
  const skipNote = Object.entries(bySkip).map(([k, v]) => `${k}=${v}`).join(", ") || "none";
  console.log(`optimized: ${optimized.length} · no-gain: ${noGain.length} · skipped: ${skipNote}`);
  console.log(`total: ${fmtMB(beforeTotal)} -> ${fmtMB(afterTotal)} (saved ${fmtMB(saved)}, ${beforeTotal ? ((saved / beforeTotal) * 100).toFixed(1) : "0"}%)`);

  const ranked = [...optimized].sort((a, b) => b.before - b.after - (a.before - a.after));
  const shown = showAll ? ranked : ranked.slice(0, 20);
  for (const r of shown) {
    const pct = ((1 - r.after / r.before) * 100).toFixed(0);
    const dims = r.resized ? ` ${r.width}x${r.height}` : "";
    console.log(`  ${fmtMB(r.before)} -> ${fmtMB(r.after)} (-${pct}%)${dims}  ${r.path.replace(dir, "")}`);
  }
  if (!showAll && ranked.length > shown.length) {
    console.log(`  … y ${ranked.length - shown.length} archivos más (--all para la lista completa)`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
