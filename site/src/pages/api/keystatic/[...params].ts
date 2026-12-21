// site/src/pages/api/keystatic/[...params].ts — fase prixline-cms-server-api
//
// Ruta propia que implementa el contrato HTTP del modo local de Keystatic
// (`/api/keystatic/tree`, `/blob/{sha}/{path}`, `/update`) persistido en
// GitHub server-side. En Astro 5.18 las rutas de archivo se ordenan antes que
// las inyectadas por `@keystatic/astro` (sort estable: fileBased → injected),
// así que esta ruta reemplaza a la del paquete (que quedaría en modo fs local).
//
// El middleware (`site/src/middleware.ts`) ya exige JWT de authCore para todo
// `/api/keystatic` (401 sin sesión) antes de llegar acá.
import type { APIRoute } from 'astro';

import { handleKeystaticRequest, parseRestParams } from '../../../lib/keystaticServerApi.ts';
import { KEYSTATIC_REPO } from '../../../lib/keystaticStorage.ts';

export const prerender = false;

const BRANCH = 'main';

function serviceToken(): string | undefined {
  const meta = import.meta.env as Record<string, string | undefined>;
  return meta.KEYSTATIC_GITHUB_SERVICE_TOKEN || process.env.KEYSTATIC_GITHUB_SERVICE_TOKEN;
}

const handle: APIRoute = (context) =>
  handleKeystaticRequest(context.request, parseRestParams(context.params.params), {
    repo: KEYSTATIC_REPO,
    branch: BRANCH,
    token: serviceToken(),
    fetchFn: globalThis.fetch,
  });

export const GET = handle;
export const POST = handle;
