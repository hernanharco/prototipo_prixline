/**
 * site/src/lib/keystaticCategoriesServer.ts — API server-side de categorías.
 *
 * GET  /api/keystatic/categories → lista global + conteo de uso por sección
 * POST /api/keystatic/categories → guarda la lista (commit a main). Si quita
 *      una categoría usada por alguna entrada, responde 409 y no guarda.
 *
 * El conteo se calcula desde el tarball de GitHub (una sola descarga) para no
 * hacer cientos de llamadas de blobs: se leen los `categories` del frontmatter
 * de content/posts, content/courses y content/pages.
 */
import { Buffer } from 'node:buffer';
import { gunzipSync } from 'node:zlib';

import {
  CATEGORIES_PATH,
  DEFAULT_CATEGORIES,
  countCategoryUsage,
  normalizeCategories,
  parseCategoriesJson,
  serializeCategoriesJson,
  type CategoryOption,
} from './categories.ts';
import {
  GitHubApiError,
  commitChanges,
  fetchBlob,
  fetchTreeEntries,
  type GitHubStoreOptions,
} from './keystaticGithubStore.ts';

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
    const newline = record.endsWith('\n') ? record.slice(0, -1) : record;
    const eq = newline.indexOf('=');
    if (eq > 0 && newline.slice(0, eq) === 'path') path = newline.slice(eq + 1);
    pos += length;
  }
  return path;
}

/** Extrae el contenido de los .md de posts/courses/pages de un tar (sin gzip). */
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

async function fetchRepoUsage(store: GitHubStoreOptions): Promise<Record<string, number>> {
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
  return countCategoryUsage(extractContentMarkdownFromTar(tar));
}

async function readCategories(store: GitHubStoreOptions): Promise<CategoryOption[]> {
  const entries = await fetchTreeEntries(store);
  const entry = entries.find((item) => item.path === CATEGORIES_PATH && item.type === 'blob');
  if (!entry) return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
  const bytes = await fetchBlob(store, entry.sha);
  if (!bytes) return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
  return parseCategoriesJson(new TextDecoder().decode(bytes));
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

export async function handleCategoriesRequest(
  request: Request,
  store: GitHubStoreOptions,
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (request.headers.get('no-cors') !== '1') return errorResponse(400, 'Bad Request');

  if (method === 'GET') {
    try {
      const [categories, usage] = await Promise.all([readCategories(store), fetchRepoUsage(store)]);
      return jsonResponse({ categories, usage });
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
    const categories = normalizeCategories((parsed as { categories?: unknown })?.categories);
    if (!categories) return errorResponse(400, 'Bad data');
    try {
      const current = await readCategories(store);
      const nextValues = new Set(categories.map((category) => category.value));
      const removed = current.filter((category) => !nextValues.has(category.value));
      if (removed.length > 0) {
        const usage = await fetchRepoUsage(store);
        const inUse = removed
          .filter((category) => (usage[category.value] ?? 0) > 0)
          .map((category) => ({ ...category, count: usage[category.value] ?? 0 }));
        if (inUse.length > 0) {
          return jsonResponse({ error: 'category-in-use', inUse }, 409);
        }
      }
      await commitChanges(store, {
        additions: [
          {
            path: CATEGORIES_PATH,
            bytes: new TextEncoder().encode(serializeCategoriesJson(categories)),
          },
        ],
        deletions: [],
      });
      return jsonResponse({ categories });
    } catch (err) {
      if (err instanceof GitHubApiError && err.status === 422) {
        return errorResponse(409, 'Conflict: repository changed while saving; reload and retry.');
      }
      return badGateway(err);
    }
  }

  return errorResponse(404, 'Not Found');
}
