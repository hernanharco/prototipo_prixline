/**
 * scripts/migrate-course-sections.ts — migración one-shot de los cursos
 * importados: reparte el cuerpo del .md en los campos estructurados del CMS
 * (`keywords`, `description`, `syllabus`, `audience`, `objectives`,
 * `modalities`) y deja el cuerpo vacío.
 *
 * Idempotente: si una entrada ya tiene alguno de los campos estructurados no
 * la toca (las ediciones del CMS son la fuente de verdad).
 *
 * Run: node scripts/migrate-course-sections.ts [--dry-run]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

import YAML from '../site/node_modules/js-yaml/dist/js-yaml.mjs';
import { splitCourseBody } from './course-sections.ts';

const MIGRATED_KEYS = [
  'keywords',
  'description',
  'syllabus',
  'audience',
  'objectives',
  'modality',
  'modalities',
] as const;

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const dir = join(process.cwd(), 'content', 'courses');
const dryRun = process.argv.includes('--dry-run');

let migrated = 0;
let skipped = 0;
let emptyBodies = 0;

for (const file of readdirSync(dir).filter((name) => name.endsWith('.md')).sort()) {
  const path = join(dir, file);
  const raw = readFileSync(path, 'utf8');
  const match = FRONTMATTER_RE.exec(raw);
  if (!match) throw new Error(`${file}: sin frontmatter`);
  const frontmatter = YAML.load(match[1]) as Record<string, unknown>;
  if (!frontmatter || typeof frontmatter !== 'object' || Array.isArray(frontmatter)) {
    throw new Error(`${file}: frontmatter inválido`);
  }
  if (MIGRATED_KEYS.some((name) => Object.prototype.hasOwnProperty.call(frontmatter, name))) {
    skipped += 1;
    continue;
  }
  const sections = splitCourseBody(match[2]);
  if (!match[2].trim()) emptyBodies += 1;
  const next: Record<string, unknown> = { ...frontmatter };
  for (const name of MIGRATED_KEYS) {
    const value = sections[name];
    if (value.trim()) next[name] = value;
  }
  const yaml = YAML.dump(next, { lineWidth: -1, noRefs: true });
  const output = `---\n${yaml}---\n`;
  if (!dryRun) writeFileSync(path, output, 'utf8');
  migrated += 1;
}

console.log(
  `${dryRun ? '[dry-run] ' : ''}cursos migrados: ${migrated}, ya migrados: ${skipped}` +
    (emptyBodies ? `, cuerpos vacíos previos: ${emptyBodies}` : ''),
);
