// site/src/pages/api/youtube-sync.ts — T4 (spec S1 de odd/tasks/prixline-videos-sync.md)
//
// Disparo manual de la sincronización de vídeos desde el CMS (botón
// «Sincronizar vídeos ahora», T5). El middleware (adminGateDecision → 'api')
// exige JWT de authCore antes de llegar acá: 401 sin sesión.
//
// Persiste en GitHub con el mismo patrón que /api/keystatic/*: repo y rama
// fijos, token de servicio server-side (nunca en el navegador).
import type { APIRoute } from 'astro';

import { handleYoutubeSync } from '../../lib/youtubeSyncServer.ts';
import { KEYSTATIC_REPO } from '../../lib/keystaticStorage.ts';

export const prerender = false;

const BRANCH = 'main';

function serviceToken(): string | undefined {
  const meta = import.meta.env as Record<string, string | undefined>;
  return meta.KEYSTATIC_GITHUB_SERVICE_TOKEN || process.env.KEYSTATIC_GITHUB_SERVICE_TOKEN;
}

export const POST: APIRoute = (context) =>
  handleYoutubeSync(context.request, {
    repo: KEYSTATIC_REPO,
    branch: BRANCH,
    token: serviceToken(),
    fetchFn: globalThis.fetch,
  });
