/**
 * site/src/lib/keystaticServerApi.ts — fase prixline-cms-server-api (S2)
 *
 * Handler del contrato HTTP que el cliente de Keystatic usa en modo local:
 *   GET  /api/keystatic/tree                       → entries del repo (GitHub)
 *   GET  /api/keystatic/blob/{sha}/{path…}         → bytes del blob
 *   POST /api/keystatic/update                     → commit de altas/bajas
 *
 * Réplica fiel de `localModeApiHandler` de @keystatic/core (status, headers
 * `no-cors: 1`, mensajes 'Bad Request' / 'Bad data' / 'Not Found') pero
 * respaldada por GitHub server-side. Corre siempre detrás del middleware de
 * authCore (`/api/keystatic` exige JWT válido → 401 sin sesión).
 */
import { Buffer } from 'node:buffer';

import { CATEGORY_TAXONOMY, FAMILY_TAXONOMY, handleTaxonomyRequest } from './keystaticTaxonomyServer.ts';
import { isAllowedFilePath, type TreeEntry } from './keystaticContentPaths.ts';
import {
  GitHubApiError,
  commitChanges,
  fetchBlob,
  fetchLatestCommit,
  fetchTreeEntries,
  type CommitChanges,
  type GitHubStoreOptions,
} from './keystaticGithubStore.ts';

export interface KeystaticApiOptions {
  repo: string;
  branch: string;
  token: string | undefined;
  fetchFn?: typeof fetch;
  apiBase?: string;
}

const SHA_PATTERN = /^[0-9a-f]{40,64}$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_.-]+$/;

function textResponse(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

const badRequest = () => textResponse(400, 'Bad Request');
const badData = () => textResponse(400, 'Bad data');
const notFound = () => textResponse(404, 'Not Found');

function badGateway(err: unknown): Response {
  const detail = err instanceof Error ? err.message : 'unknown error';
  return textResponse(502, `GitHub error: ${detail}`);
}

/** Separa el rest param de Astro (`tree`, `blob/<sha>/<path…>`) y decodifica. */
export function parseRestParams(rest: string | undefined): string[] {
  if (!rest) return [];
  return rest
    .split('/')
    .filter((segment) => segment.length > 0)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

export interface ContentCounts {
  posts: number;
  courses: number;
  pages: number;
  settings: number;
  media: number;
}

/** Conteos reales del árbol de GitHub para el panel del dashboard. */
export function countEntries(entries: TreeEntry[]): ContentCounts {
  const blobs = entries.filter((entry) => entry.type === 'blob');
  const count = (pattern: RegExp) => blobs.filter((entry) => pattern.test(entry.path)).length;
  return {
    posts: count(/^content\/posts\/.+\.md$/),
    courses: count(/^content\/courses\/.+\.md$/),
    pages: count(/^content\/pages\/.+\.md$/),
    settings: count(/^content\/settings\/[^/]+\.json$/),
    media: blobs.filter((entry) => entry.path.startsWith('site/public/media/uploads/')).length,
  };
}

function decodeBase64(value: unknown): Uint8Array | null {
  if (typeof value !== 'string' || value.length === 0 || !BASE64_PATTERN.test(value)) {
    return null;
  }
  try {
    return new Uint8Array(Buffer.from(value, 'base64'));
  } catch {
    return null;
  }
}

function parseUpdate(value: unknown): CommitChanges | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.additions) || !Array.isArray(record.deletions)) return null;

  const additions: CommitChanges['additions'] = [];
  for (const item of record.additions) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const { path, contents } = item as { path?: unknown; contents?: unknown };
    if (typeof path !== 'string' || !isAllowedFilePath(path)) return null;
    const bytes = decodeBase64(contents);
    if (!bytes) return null;
    additions.push({ path, bytes });
  }

  const deletions: CommitChanges['deletions'] = [];
  for (const item of record.deletions) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const { path } = item as { path?: unknown };
    if (typeof path !== 'string' || !isAllowedFilePath(path)) return null;
    deletions.push({ path });
  }

  return { additions, deletions };
}

export async function handleKeystaticRequest(
  request: Request,
  params: string[],
  options: KeystaticApiOptions,
): Promise<Response> {
  const token = typeof options.token === 'string' ? options.token.trim() : '';
  if (!TOKEN_PATTERN.test(token)) {
    return textResponse(
      503,
      'Keystatic service token not configured: falta KEYSTATIC_GITHUB_SERVICE_TOKEN.',
    );
  }

  const store: GitHubStoreOptions = {
    repo: options.repo,
    branch: options.branch,
    token,
    fetchFn: options.fetchFn,
    apiBase: options.apiBase,
  };

  const method = request.method.toUpperCase();
  const joined = params.join('/');

  // Listas globales editables (modales de Categorías y Familia) + uso.
  if (params[0] === 'categories') {
    return handleTaxonomyRequest(request, store, CATEGORY_TAXONOMY);
  }
  if (params[0] === 'families') {
    return handleTaxonomyRequest(request, store, FAMILY_TAXONOMY);
  }

  // Resumen para el panel informativo del dashboard (datos reales del repo).
  if (method === 'GET' && joined === 'summary') {
    try {
      const [entries, lastCommit] = await Promise.all([
        fetchTreeEntries(store),
        fetchLatestCommit(store),
      ]);
      return new Response(
        JSON.stringify({
          repo: options.repo,
          branch: options.branch,
          counts: countEntries(entries),
          lastCommit,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        },
      );
    } catch (err) {
      return badGateway(err);
    }
  }

  if (method === 'GET' && joined === 'tree') {
    if (request.headers.get('no-cors') !== '1') return badRequest();
    try {
      const entries = await fetchTreeEntries(store);
      return new Response(JSON.stringify(entries), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } catch (err) {
      return badGateway(err);
    }
  }

  if (method === 'GET' && params[0] === 'blob') {
    if (request.headers.get('no-cors') !== '1') return badRequest();
    const expectedSha = params[1] ?? '';
    const filepath = params.slice(2).join('/');
    if (!SHA_PATTERN.test(expectedSha) || !isAllowedFilePath(filepath)) return badRequest();
    try {
      const bytes = await fetchBlob(store, expectedSha);
      if (!bytes) return notFound();
      return new Response(bytes, {
        status: 200,
        // El sha es content-addressed: el navegador puede cachear para siempre.
        headers: { 'cache-control': 'private, max-age=31536000, immutable' },
      });
    } catch (err) {
      return badGateway(err);
    }
  }

  if (method === 'POST' && joined === 'update') {
    if (
      request.headers.get('no-cors') !== '1' ||
      request.headers.get('content-type') !== 'application/json'
    ) {
      return badRequest();
    }
    let parsed: unknown;
    try {
      parsed = await request.json();
    } catch {
      return badData();
    }
    const update = parseUpdate(parsed);
    if (!update) return badData();
    try {
      const entries = await commitChanges(store, update);
      return new Response(JSON.stringify(entries), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } catch (err) {
      if (err instanceof GitHubApiError && err.status === 422) {
        return textResponse(409, 'Conflict: repository changed while saving; reload and retry.');
      }
      return badGateway(err);
    }
  }

  return notFound();
}
