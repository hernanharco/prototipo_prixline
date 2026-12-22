/**
 * site/src/lib/taxonomies.ts — helpers genéricos de taxonomías editables
 * (Categorías y Familias): slugs, lista global en JSON, parsing del
 * frontmatter y conteo de uso por entrada.
 */

export type TaxonomyOption = {
  value: string;
  label: string;
};

export const TAXONOMY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatLabel(value: string): string {
  const text = value.replace(/-/g, ' ').trim();
  if (!text) return value;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function parseTaxonomyValues(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const item = raw.trim();
    if (item && !out.includes(item)) out.push(item);
  }
  return out;
}

export function normalizeTaxonomyOptions(
  input: unknown,
  rootKey: string,
): TaxonomyOption[] | null {
  const raw = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as Record<string, unknown>)[rootKey])
      ? ((input as Record<string, unknown>)[rootKey] as unknown[])
      : null;
  if (!raw || raw.length === 0) return null;
  const out: TaxonomyOption[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const value = (item as { value?: unknown }).value;
    const label = (item as { label?: unknown }).label;
    if (typeof value !== 'string' || typeof label !== 'string') return null;
    const cleanValue = value.trim();
    const cleanLabel = label.trim();
    if (!TAXONOMY_SLUG_PATTERN.test(cleanValue) || !cleanLabel || seen.has(cleanValue)) return null;
    seen.add(cleanValue);
    out.push({ value: cleanValue, label: cleanLabel });
  }
  return out;
}

export function parseTaxonomyJson(
  text: string | null | undefined,
  rootKey: string,
  defaults: readonly TaxonomyOption[],
): TaxonomyOption[] {
  const fallback = defaults.map((item) => ({ ...item }));
  if (!text) return fallback;
  try {
    return normalizeTaxonomyOptions(JSON.parse(text), rootKey) ?? fallback;
  } catch {
    return fallback;
  }
}

export function serializeTaxonomyJson(rootKey: string, options: readonly TaxonomyOption[]): string {
  return JSON.stringify({ [rootKey]: options }, null, 2) + '\n';
}

function frontmatterLines(markdown: string): string[] | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!match) return null;
  return match[1].split(/\r?\n/);
}

function stripQuotes(raw: string): string {
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value.trim();
}

export function parseMultivalueFieldFromMarkdown(markdown: string, field: string): string[] {
  const lines = frontmatterLines(markdown);
  if (!lines) return [];
  const header = new RegExp(`^${field}\\s*:`);
  const index = lines.findIndex((line) => header.test(line));
  if (index === -1) return [];
  const rest = lines[index].replace(header, '').trim();
  const values: string[] = [];
  if (rest.startsWith('[') && rest.endsWith(']')) {
    const inner = rest.slice(1, -1).trim();
    if (inner) {
      for (const part of inner.split(',')) {
        const value = stripQuotes(part);
        if (value) values.push(value);
      }
    }
  } else if (rest) {
    const value = stripQuotes(rest);
    if (value) values.push(value);
  } else {
    for (let i = index + 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line.trim()) continue;
      const item = /^\s*-\s+(.*)$/.exec(line) || /^-\s+(.*)$/.exec(line);
      if (!item) break;
      const value = stripQuotes(item[1]);
      if (value) values.push(value);
    }
  }
  return parseTaxonomyValues(values);
}

export function parseScalarFieldFromMarkdown(markdown: string, field: string): string[] {
  const lines = frontmatterLines(markdown);
  if (!lines) return [];
  const header = new RegExp(`^${field}\\s*:`);
  const line = lines.find((candidate) => header.test(candidate));
  if (!line) return [];
  const value = stripQuotes(line.replace(header, ''));
  return value ? [value] : [];
}

export function countFieldUsage(
  markdownFiles: Iterable<string>,
  field: string,
  multiple: boolean,
): Record<string, number> {
  const usage: Record<string, number> = {};
  for (const markdown of markdownFiles) {
    const values = multiple
      ? parseMultivalueFieldFromMarkdown(markdown, field)
      : parseScalarFieldFromMarkdown(markdown, field);
    for (const value of values) {
      usage[value] = (usage[value] ?? 0) + 1;
    }
  }
  return usage;
}
