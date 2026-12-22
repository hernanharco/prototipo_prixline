/**
 * site/src/lib/keystaticGithubStore.ts — fase prixline-cms-server-api (S2)
 *
 * Persistencia server-side del contenido contra la API Git de GitHub (ramas,
 * blobs, trees, commits). La usa el handler `/api/keystatic/*`; el navegador
 * NUNCA habla con api.github.com ni ve el token (KEYSTATIC_GITHUB_SERVICE_TOKEN,
 * PAT fine-grained con Contents read/write del repo).
 */
import { Buffer } from 'node:buffer';

import { selectTreeEntries, type TreeEntry } from './keystaticContentPaths.ts';

export interface GitHubStoreOptions {
  repo: string;
  branch: string;
  token: string;
  fetchFn?: typeof fetch;
  apiBase?: string;
}

/** Bytes de un blob respaldados por ArrayBuffer (válidos como BodyInit). */
export type BlobBytes = Uint8Array<ArrayBuffer>;

export class GitHubApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

const DEFAULT_API_BASE = 'https://api.github.com';
const MAX_COMMIT_ATTEMPTS = 2;

async function requestJson<T>(
  options: GitHubStoreOptions,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const base = options.apiBase ?? DEFAULT_API_BASE;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${options.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'prixline-admin',
  };
  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetchFn(`${base}/repos/${options.repo}${path}`, init);
  if (!response.ok) {
    let message = response.statusText || 'GitHub API error';
    try {
      const data = (await response.json()) as { message?: string };
      if (data?.message) message = data.message;
    } catch {
      // cuerpo no JSON: queda el statusText
    }
    throw new GitHubApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function fetchTreeEntriesBySha(
  options: GitHubStoreOptions,
  treeSha: string,
): Promise<TreeEntry[]> {
  const data = await requestJson<{ tree?: unknown }>(
    options,
    'GET',
    `/git/trees/${encodeURIComponent(treeSha)}?recursive=1`,
  );
  return selectTreeEntries(data?.tree);
}

/** Árbol completo del repo (rama configurada) filtrado al contrato Keystatic. */
export async function fetchTreeEntries(options: GitHubStoreOptions): Promise<TreeEntry[]> {
  const data = await requestJson<{ tree?: unknown }>(
    options,
    'GET',
    `/git/trees/${encodeURIComponent(options.branch)}?recursive=1`,
  );
  return selectTreeEntries(data?.tree);
}

/** Bytes de un blob por sha (content-addressed); `null` si no existe. */
export async function fetchBlob(
  options: GitHubStoreOptions,
  sha: string,
): Promise<BlobBytes | null> {
  try {
    const data = await requestJson<{ content?: string; encoding?: string }>(
      options,
      'GET',
      `/git/blobs/${encodeURIComponent(sha)}`,
    );
    if (typeof data?.content !== 'string') return null;
    const decoded = Buffer.from(data.content.replace(/\s+/g, ''), 'base64');
    const bytes = new Uint8Array(decoded.byteLength);
    bytes.set(decoded);
    return bytes;
  } catch (err) {
    if (err instanceof GitHubApiError && err.status === 404) return null;
    throw err;
  }
}

export interface CommitSummary {
  sha: string;
  message: string;
  date: string | null;
}

/** Último commit de la rama (para el panel de resumen del admin). */
export async function fetchLatestCommit(
  options: GitHubStoreOptions,
): Promise<CommitSummary | null> {
  const data = await requestJson<
    Array<{ sha?: string; commit?: { message?: string; author?: { date?: string } } }>
  >(options, 'GET', `/commits?sha=${encodeURIComponent(options.branch)}&per_page=1`);
  const first = Array.isArray(data) ? data[0] : undefined;
  if (!first || typeof first.sha !== 'string') return null;
  return {
    sha: first.sha,
    message: typeof first.commit?.message === 'string' ? first.commit.message : '',
    date: typeof first.commit?.author?.date === 'string' ? first.commit.author.date : null,
  };
}

export interface CommitChanges {
  additions: { path: string; bytes: Uint8Array }[];
  deletions: { path: string }[];
  /** Mensaje del commit; si falta se usa el mensaje por defecto del admin. */
  message?: string;
}

interface RefResponse {
  object?: { sha?: string };
}
interface CommitResponse {
  tree?: { sha?: string };
}
interface ShaResponse {
  sha?: string;
}

/**
 * Crea un commit con las altas/bajas sobre la rama (blobs → tree con
 * base_tree → commit → PATCH ref). Si la rama se movió entre medio (GitHub
 * responde 422 al PATCH), reintenta una vez reconstruyendo sobre el nuevo
 * head. Devuelve las entries completas del árbol nuevo.
 */
export async function commitChanges(
  options: GitHubStoreOptions,
  changes: CommitChanges,
): Promise<TreeEntry[]> {
  const deletionPaths = new Set(changes.deletions.map((deletion) => deletion.path));
  const additions = changes.additions.filter((addition) => !deletionPaths.has(addition.path));

  if (additions.length === 0 && deletionPaths.size === 0) {
    return fetchTreeEntries(options);
  }

  for (let attempt = 1; attempt <= MAX_COMMIT_ATTEMPTS; attempt += 1) {
    const ref = await requestJson<RefResponse>(
      options,
      'GET',
      `/git/ref/heads/${encodeURIComponent(options.branch)}`,
    );
    const headSha = ref?.object?.sha;
    if (typeof headSha !== 'string') {
      throw new GitHubApiError(502, 'GitHub ref has no object.sha');
    }

    const headCommit = await requestJson<CommitResponse>(
      options,
      'GET',
      `/git/commits/${encodeURIComponent(headSha)}`,
    );
    const baseTree = headCommit?.tree?.sha;
    if (typeof baseTree !== 'string') {
      throw new GitHubApiError(502, 'GitHub commit has no tree.sha');
    }

    const treeEntries: Array<Record<string, unknown>> = [];
    for (const addition of additions) {
      const blob = await requestJson<ShaResponse>(options, 'POST', '/git/blobs', {
        content: Buffer.from(addition.bytes).toString('base64'),
        encoding: 'base64',
      });
      if (typeof blob?.sha !== 'string') {
        throw new GitHubApiError(502, 'GitHub blob has no sha');
      }
      treeEntries.push({
        path: addition.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      });
    }
    for (const path of deletionPaths) {
      treeEntries.push({ path, mode: '100644', type: 'blob', sha: null });
    }

    const newTree = await requestJson<ShaResponse>(options, 'POST', '/git/trees', {
      base_tree: baseTree,
      tree: treeEntries,
    });
    if (typeof newTree?.sha !== 'string') {
      throw new GitHubApiError(502, 'GitHub tree has no sha');
    }

    const message =
      changes.message ??
      `content: update via /admin (${additions.length} added, ${deletionPaths.size} deleted)`;
    const newCommit = await requestJson<ShaResponse>(options, 'POST', '/git/commits', {
      message,
      tree: newTree.sha,
      parents: [headSha],
    });
    if (typeof newCommit?.sha !== 'string') {
      throw new GitHubApiError(502, 'GitHub commit has no sha');
    }

    try {
      await requestJson<unknown>(
        options,
        'PATCH',
        `/git/refs/heads/${encodeURIComponent(options.branch)}`,
        { sha: newCommit.sha, force: false },
      );
      return await fetchTreeEntriesBySha(options, newTree.sha);
    } catch (err) {
      if (err instanceof GitHubApiError && err.status === 422 && attempt < MAX_COMMIT_ATTEMPTS) {
        continue;
      }
      throw err;
    }
  }

  throw new GitHubApiError(422, 'Update is not a fast forward');
}
