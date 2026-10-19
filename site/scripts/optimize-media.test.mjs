/**
 * optimize-media.test.mjs — RED suite for the public/media optimizer
 * (Prixline bandwidth step 1: 154K visits/month must fit Vercel Hobby's
 * 100 GB Fast Data Transfer).
 *
 * Contract under test:
 *   - planDimensions shrinks only (never enlarges) and preserves aspect
 *   - shouldSkip refuses formats the optimizer must not touch
 *   - optimizeFile caps width at MAX_WIDTH, produces a decodable file of
 *     the same format, always shrinks or leaves the file untouched, and
 *     never writes anything without `apply: true`
 *
 * Run: node --test site/scripts/optimize-media.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";
import { MAX_WIDTH, optimizeFile, planDimensions, shouldSkip } from "./optimize-media.mjs";

/** Deterministic pseudo-noise buffer (seedable, no crypto needed). */
function noiseRaw(width, height) {
  const buf = Buffer.allocUnsafe(width * height * 3);
  let seed = 0x5f3759df;
  for (let i = 0; i < buf.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    buf[i] = seed & 0xff;
  }
  return buf;
}

async function makeNoiseJpeg(dir, name, width, height, quality) {
  const path = join(dir, name);
  await sharp(noiseRaw(width, height), { raw: { width, height, channels: 3 } })
    .jpeg({ quality })
    .toFile(path);
  return path;
}

test("planDimensions shrinks wide images to MAX_WIDTH keeping aspect", () => {
  const plan = planDimensions(5642, 3767);
  assert.ok(plan, "a 5642px-wide image must be planned for resize");
  assert.equal(plan.width, MAX_WIDTH);
  assert.equal(plan.height, Math.round((MAX_WIDTH * 3767) / 5642));
});

test("planDimensions never enlarges and passes small images through", () => {
  assert.equal(planDimensions(1200, 800), null, "≤MAX must not be resized");
  assert.equal(planDimensions(300, 900), null, "portrait ≤MAX must not be resized");
  assert.equal(planDimensions(1600, 900), null, "exact boundary must not be resized");
});

test("planDimensions handles portrait orientation by height after orientation", () => {
  // Reported dims already oriented (rotate() applied): height is the long side.
  const plan = planDimensions(900, 3000);
  assert.ok(plan, "tall images over the cap must be resized by fit=inside");
  assert.ok(plan.width <= MAX_WIDTH && plan.height <= MAX_WIDTH, "long side capped");
});

test("shouldSkip refuses formats the optimizer must not touch", () => {
  assert.equal(shouldSkip("a.gif"), true, "animated GIFs stay untouched");
  assert.equal(shouldSkip("a.pdf"), true, "non-images stay untouched");
  assert.equal(shouldSkip("a.html"), true, "html stays untouched");
  assert.equal(shouldSkip("a.jpg"), false);
  assert.equal(shouldSkip("a.jpeg"), false);
  assert.equal(shouldSkip("a.JPG"), false, "extension check is case-insensitive");
  assert.equal(shouldSkip("a.png"), false);
});

test("optimizeFile caps width, keeps format, shrinks and stays decodable", async () => {
  const dir = await mkdtemp(join(tmpdir(), "prixline-opt-"));
  try {
    const path = await makeNoiseJpeg(dir, "hero.jpg", 3000, 2000, 92);
    const before = await readFile(path);

    const report = await optimizeFile(path, { apply: true });

    assert.equal(report.changed, true, "a 3000px noise JPEG must improve");
    assert.ok(report.after < report.before, "output must be smaller than input");

    const after = await readFile(path);
    assert.ok(after.length < before.length, "file on disk must be smaller");
    const md = await sharp(after).metadata();
    assert.equal(md.format, "jpeg", "format (extension contract) is preserved");
    assert.equal(md.width, MAX_WIDTH, "width is capped at MAX_WIDTH");
    const expectedRatio = 2000 / 3000;
    assert.ok(
      Math.abs(md.height / md.width - expectedRatio) < 0.001,
      `aspect ratio preserved (got ${md.height}/${md.width}, want ≈${expectedRatio})`,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("optimizeFile without apply never touches the file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "prixline-dry-"));
  try {
    const path = await makeNoiseJpeg(dir, "hero.jpg", 3000, 2000, 92);
    const before = await readFile(path);

    const report = await optimizeFile(path, { apply: false });

    assert.equal(report.applied, false, "dry-run reports but does not apply");
    assert.deepEqual(await readFile(path), before, "bytes unchanged in dry-run");
    assert.equal(report.changed, true, "dry-run still forecasts the gain");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("optimizeFile never makes a file bigger (no-gain => no write)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "prixline-nogain-"));
  try {
    // Already tiny and heavily quantized: a re-encode cannot beat it by 5%.
    const path = join(dir, "tiny.jpg");
    await sharp(noiseRaw(64, 64), { raw: { width: 64, height: 64, channels: 3 } })
      .jpeg({ quality: 10, mozjpeg: true })
      .toFile(path);
    const before = await readFile(path);

    const report = await optimizeFile(path, { apply: true });

    assert.equal(report.changed, false, "no material gain must be a no-op");
    assert.deepEqual(await readFile(path), before, "file left byte-identical");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("optimizeFile skips non-image files untouched", async () => {
  const dir = await mkdtemp(join(tmpdir(), "prixline-skip-"));
  try {
    const path = join(dir, "doc.pdf");
    await writeFile(path, "%PDF-1.4 not really a pdf");
    const report = await optimizeFile(path, { apply: true });
    assert.equal(report.skipped, "format");
    assert.equal(report.changed, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
