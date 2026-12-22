/**
 * site/src/lib/keystaticTaxonomyServer.ts — API server-side de taxonomías
 * editables (Categorías y Familias).
 *
 * GET  /api/keystatic/categories | /api/keystatic/families
 *      → lista global + conteo de entradas que usa cada valor.
 * POST → guarda la lista (commit a main). Si quita un valor que alguna
 *      entrada usa, responde 409 y no guarda.
 *
 * El conteo se calcula desde el tarball de GitHub (una sola descarga): se
 * leen `categories` (lista) o `family` (escalar) del frontmatter de
 * content/posts, content/courses y content/pages.
 */
import { Buffer } from 'node:buffer';
import { gunzipSync } from 'node:zlib';

import {
  CATEGORIES_KEY,
  CATEGORIES_PATH,
  DEFAULT_CATEGORIES,
} from './categories.ts';
import {
  DEFAULT_FAMILIES,
  FAMILIES_KEY,
  FAMILIES_PATH,
} from './families.ts';
import {
  GitHubApiError,
  commitChanges,
  fetchBlob,
  fetchTreeEntries,
  type GitHubStoreOptions,
} from './keystaticGithubStore.ts';
import {
  countFieldUsage,
  normalizeTaxonomyOptions,
  parseTaxonomyJson,
  serializeTaxonomyJson,
  type TaxonomyOption,
} from './taxonomies.ts';

export interface TaxonomyServerConfig {
  path: string;
  rootKey: string;
  field: string;
  multiple: boolean;
  defaults: readonly TaxonomyOption[];
}

export const CATEGORY_TAXONOMY: TaxonomyServerConfig = {
  path: CATEGORIES_PATH,
  rootKey: CATEGORIES_KEY,
  field: CATEGORIES_KEY,
  multiple: true,
  defaults: DEFAULT_CATEGORIES,
};

export const FAMILY_TAXONOMY: TaxonomyServerConfig = {
  path: FAMILIES_PATH,
  rootKey: FAMILIES_KEY,
  field: 'family',
  multiple: false,
  defaults: DEFAULT_FAMILIES,
};

const DEFAULT_API_BASE = 'https://api.github.com';
const CONTENT_MARKDOWN = /(?:^|\/)content\/(?:posts|courses|pages)\/[^/]+\.md$/;

function cString(bytes: Buffer, offset: number, length: number): string {
  const slice = bytes.subarray(offset, offset + length);
  const zero = slice.indexOf(0);
  return (zero === -1 ? slice : slice.subarray(0, zero)).toString('utf8');
}

function octal(bytes: Buffer, offset: number, length: number): number {
  const text = cString(bytes, offset, length).trim();
  if (!text) return 0;
  const parsed = Number.parseInt(text, 8);
  return Number.isFinite(parsed) ? parsed : 0;
}

function paxPath(data: Buffer): string | null {
  let pos = 0;
  let path: string | null = null;
  while (pos < data.length) {
    const space = data.indexOf(0x20, pos);
    if (space === -1) break;
    const length = Number.parseInt(data.subarray(pos, space).toString('ascii'), 10);
    if (!Number.isFinite(length) || length <= 0) break;
    const record = data.subarray(space + 1, pos + length).toString('utf8');
    const line = record.endsWith('\n') ? record.slice(0, -1) : record;
    const eq = line.indexOf('=');
    if (eq > 0 && line.slice(0, eq) === 'path') path = line.slice(eq + 1);
    pos += length;
  }
  return path;
}

/** Extrae el contenido de los .md de posts/courses/pages de un tar sin gzip. */
export function extractContentMarkdownFromTar(tarBytes: Uint8Array): string[] {
  const bytes = Buffer.from(tarBytes);
  const files: string[] = [];
  let offset = 0;
  let nextPath: string | null = null;
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const name = cString(header, 0, 100);
    const prefix = cString(header, 345, 155);
    const size = octal(header, 124, 12);
    const typeByte = header[156];
    const type = typeByte === 0 ? '0' : String.fromCharCode(typeByte);
    const dataStart = offset + 512;
    const data = bytes.subarray(dataStart, dataStart + size);
    let path = prefix ? `${prefix}/${name}` : name;
    if (nextPath !== null) {
      path = nextPath;
      nextPath = null;
    }
    if (type === 'L') {
      nextPath = data.toString('utf8').replace(/\0+$/, '');
    } else if (type === 'x' || type === 'X') {
      const pathFromPax = paxPath(data);
      if (pathFromPax) nextPath = pathFromPax;
    } else if (type === '0' && CONTENT_MARKDOWN.test(path)) {
      files.push(data.toString('utf8'));
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return files;
}

async function fetchRepoUsage(
  store: GitHubStoreOptions,
  config: TaxonomyServerConfig,
): Promise<Record<string, number>> {
  const fetchFn = store.fetchFn ?? globalThis.fetch;
  const base = store.apiBase ?? DEFAULT_API_BASE;
  const response = await fetchFn(
    `${base}/repos/${store.repo}/tarball/${encodeURIComponent(store.branch)}`,
    {
      headers: {
        Authorization: `Bearer ${store.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'prixline-admin',
      },
    },
  );
  if (!response.ok) {
    throw new GitHubApiError(response.status, response.statusText || 'GitHub tarball error');
  }
  const compressed = new Uint8Array(await response.arrayBuffer());
  let tar: Buffer;
  try {
    tar = gunzipSync(Buffer.from(compressed));
  } catch {
    throw new GitHubApiError(502, 'GitHub tarball inválido');
  }
  const files = extractContentMarkdownFromTar(tar);
  return countFieldUsage(files, config.field, config.multiple);
}

async function readTaxonomy(
  store: GitHubStoreOptions,
  config: TaxonomyServerConfig,
): Promise<TaxonomyOption[]> {
  const entries = await fetchTreeEntries(store);
  const entry = entries.find((item) => item.path === config.path && item.type === 'blob');
  if (!entry) return config.defaults.map((item) => ({ ...item }));
  const bytes = await fetchBlob(store, entry.sha);
  if (!bytes) return config.defaults.map((item) => ({ ...item }));
  return parseTaxonomyJson(new TextDecoder().decode(bytes), config.rootKey, config.defaults);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function errorResponse(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

function badGateway(err: unknown): Response {
  const detail = err instanceof Error ? err.message : 'unknown error';
  return errorResponse(502, `GitHub error: ${detail}`);
}

export async function handleTaxonomyRequest(
  request: Request,
  store: GitHubStoreOptions,
  config: TaxonomyServerConfig,
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (request.headers.get('no-cors') !== '1') return errorResponse(400, 'Bad Request');

  if (method === 'GET') {
    try {
      const [items, usage] = await Promise.all([
        readTaxonomy(store, config),
        fetchRepoUsage(store, config),
      ]);
      return jsonResponse({ [config.rootKey]: items, usage });
    } catch (err) {
      return badGateway(err);
    }
  }

  if (method === 'POST') {
    if (request.headers.get('content-type') !== 'application/json') {
      return errorResponse(400, 'Bad data');
    }
    let parsed: unknown;
    try {
      parsed = await request.json();
    } catch {
      return errorResponse(400, 'Bad data');
    }
    const raw =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)[config.rootKey]
        : undefined;
    const items = normalizeTaxonomyOptions(raw, config.rootKey);
    if (!items) return errorResponse(400, 'Bad data');
    try {
      const current = await readTaxonomy(store, config);
      const nextValues = new Set(items.map((item) => item.value));
      const removed = current.filter((item) => !nextValues.has(item.value));
      if (removed.length > 0) {
        const usage = await fetchRepoUsage(store, config);
        const inUse = removed
          .filter((item) => (usage[item.value] ?? 0) > 0)
          .map((item) => ({ ...item, count: usage[item.value] ?? 0 }));
        if (inUse.length > 0) {
          return jsonResponse({ error: 'item-in-use', inUse }, 409);
        }
      }
      await commitChanges(store, {
        additions: [
          {
            path: config.path,
            bytes: new TextEncoder().encode(serializeTaxonomyJson(config.rootKey, items)),
          },
        ],
        deletions: [],
      });
      return jsonResponse({ [config.rootKey]: items });
    } catch (err) {
      if (err instanceof GitHubApiError && err.status === 422) {
        return errorResponse(409, 'Conflict: repository changed while saving; reload and retry.');
      }
      return badGateway(err);
    }
  }

  return errorResponse(404, 'Not Found');
}
