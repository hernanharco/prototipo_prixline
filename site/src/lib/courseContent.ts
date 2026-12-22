/**
 * site/src/lib/courseContent.ts — render puro de los campos estructurados de
 * un curso (presentación, temario, destinatarios, objetivos, modalidades) y
 * meta para las tarjetas del catálogo.
 */

export type CourseContentData = {
  keywords?: string;
  description?: string;
  syllabus?: string;
  audience?: string;
  objectives?: string;
  modality?: string;
  modalities?: string;
};

export type CourseParagraph = { type: 'paragraph'; text: string };

export type CourseBlock =
  | CourseParagraph
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] };

const BULLET_RE = /^[–•-]\s*/;
const TOPIC_RE = /^(tema|m[oó]dulo|unidad)\b/i;
const UPPER_LABEL_RE = /^[A-ZÁÉÍÓÚÑ0-9][A-ZÁÉÍÓÚÑ0-9\s.,:;()/'-]{2,70}$/;

function cleanLines(raw: string | undefined): string[] {
  return (raw ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Palabras clave separadas por coma, sin duplicados (case-insensitive). */
export function keywordList(raw: string | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of (raw ?? '').split(',')) {
    const value = part.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/** Prosa en párrafos: bloques separados por línea en blanco; líneas unidas. */
export function parseProse(raw: string | undefined): CourseParagraph[] {
  const text = (raw ?? '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];
  return text
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.split('\n').map((line) => line.trim()).filter(Boolean).join(' '))
    .filter(Boolean)
    .map((paragraph) => ({ type: 'paragraph', text: paragraph }));
}

function isHeadingLine(line: string): boolean {
  if (TOPIC_RE.test(line)) return true;
  if (line.length > 70 || !UPPER_LABEL_RE.test(line)) return false;
  const words = line.split(/\s+/).filter(Boolean);
  return words.length <= 8 && /[A-ZÁÉÍÓÚÑ]{3}/.test(line);
}

/** Temario: títulos (Tema/Módulo o etiquetas cortas en mayúscula), listas y prosa. */
export function parseSyllabus(raw: string | undefined): CourseBlock[] {
  const text = (raw ?? '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];
  const blocks: CourseBlock[] = [];
  for (const chunk of text.split(/\n\s*\n+/)) {
    let prose: string[] = [];
    let list: string[] = [];
    const flushProse = () => {
      if (prose.length > 0) {
        blocks.push({ type: 'paragraph', text: prose.join(' ') });
        prose = [];
      }
    };
    const flushList = () => {
      if (list.length > 0) {
        blocks.push({ type: 'list', items: list });
        list = [];
      }
    };
    for (const rawLine of chunk.split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;
      if (BULLET_RE.test(line)) {
        flushProse();
        const item = line.replace(BULLET_RE, '').trim();
        if (item) list.push(item);
      } else if (isHeadingLine(line)) {
        flushProse();
        flushList();
        blocks.push({ type: 'heading', text: line.replace(/[:.]\s*$/, '').trim() });
      } else if (list.length > 0) {
        list[list.length - 1] = `${list[list.length - 1]} ${line}`;
      } else {
        prose.push(line);
      }
    }
    flushProse();
    flushList();
  }
  return blocks;
}

/** Líneas de objetivos/modalidades: une continuaciones en minúscula o tras coma. */
export function parseListItems(raw: string | undefined): string[] {
  const items: string[] = [];
  for (const rawLine of cleanLines(raw)) {
    const isBullet = BULLET_RE.test(rawLine);
    const line = rawLine.replace(BULLET_RE, '').trim();
    if (!line) continue;
    if (isBullet || items.length === 0) {
      items.push(line);
      continue;
    }
    const previous = items[items.length - 1];
    if (/^[a-záéíóúñü]/.test(line) || /[,;–-]$/.test(previous)) {
      items[items.length - 1] = `${previous} ${line}`;
    } else {
      items.push(line);
    }
  }
  return items;
}

export type CourseSyllabusGroup = {
  heading: string | null;
  blocks: Exclude<CourseBlock, { type: 'heading' }>[];
};

/** Agrupa el temario en bloques por título (LIDERAZGO, MOTIVACION, Tema 1…). */
export function groupSyllabus(blocks: CourseBlock[]): CourseSyllabusGroup[] {
  const groups: CourseSyllabusGroup[] = [];
  let current: CourseSyllabusGroup = { heading: null, blocks: [] };
  for (const block of blocks) {
    if (block.type === 'heading') {
      if (current.heading !== null || current.blocks.length > 0) groups.push(current);
      current = { heading: block.text, blocks: [] };
    } else {
      current.blocks.push(block);
    }
  }
  if (current.heading !== null || current.blocks.length > 0) groups.push(current);
  return groups;
}

/** Meta de tarjeta: hasta 3 chips de palabras clave + conteo de temario. */
export function courseCardMeta(data: CourseContentData): { chips: string[]; itemCount: number } {
  const chips = keywordList(data.keywords).slice(0, 3);
  const structural = `${data.syllabus ?? ''}\n${data.objectives ?? ''}`
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => BULLET_RE.test(line) || TOPIC_RE.test(line)).length;
  return { chips, itemCount: structural };
}

/** Texto plano del curso para meta description. */
export function coursePlainText(data: CourseContentData): string {
  return [data.description, data.modality, data.syllabus, data.audience, data.objectives, data.modalities]
    .filter(Boolean)
    .join(' ')
    .replace(/[–•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
