/**
 * scripts/migrate-course-modality.ts — separa la primera línea de
 * `modalities` («A distancia, OnLine.») en el campo `modality`, dejando en
 * `modalities` la duración, evaluación y condiciones. Idempotente.
 *
 * Run: node scripts/migrate-course-modality.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

import YAML from '../site/node_modules/js-yaml/dist/js-yaml.mjs';

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const dir = join(process.cwd(), 'content', 'courses');
let migrated = 0;
let skipped = 0;

for (const file of readdirSync(dir).filter((name) => name.endsWith('.md')).sort()) {
  const path = join(dir, file);
  const raw = readFileSync(path, 'utf8');
  const match = FRONTMATTER_RE.exec(raw);
  if (!match) throw new Error(`${file}: sin frontmatter`);
  const fm = YAML.load(match[1]) as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(fm, 'modality')) {
    skipped += 1;
    continue;
  }
  const current = typeof fm.modalities === 'string' ? fm.modalities : '';
  const lines = current.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) {
    skipped += 1;
    continue;
  }
  const [first, ...rest] = lines;
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fm)) {
    if (key === 'modalities') {
      next.modality = first;
      if (rest.length > 0) next.modalities = rest.join('\n');
    } else {
      next[key] = value;
    }
  }
  const yaml = YAML.dump(next, { lineWidth: -1, noRefs: true });
  writeFileSync(path, `---\n${yaml}---\n`, 'utf8');
  migrated += 1;
}
console.log(`modalidades separadas: ${migrated}, ya migradas: ${skipped}`);
