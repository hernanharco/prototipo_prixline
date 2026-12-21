/**
 * site/src/middleware.ts — T3 (specs S1/S3 de odd/tasks/prixline-admin-auth.md)
 *
 * Gate de autenticación del CMS/admin sobre authCore (tu ecosistema:
 * core/auth/AUTH-FLOW.md, patrón spoke; verificación en site/src/lib/
 * authcore.ts). Aplica a `/keystatic`, `/admin` y `/api/keystatic`:
 *
 *   - Sin cookie `token` (o sin env AUTHCORE_* configuradas) → FAIL-CLOSED:
 *     redirect a /admin/login en páginas, 401 JSON en la API.
 *   - Con cookie → verifyToken (RS256 + JWKS, iss obligatorio — advisory
 *     R1-optional-iss-aud-skipped de T2b; `aud` opcional porque el payload
 *     actual de authCore no lo emite) → dentro.
 *   - Token inválido/expirado → misma respuesta que sin token.
 *
 * Variables (contrato T5, mapeadas por verifyOptionsFromEnv):
 *   AUTHCORE_JWKS_URL, AUTHCORE_JWT_ISSUER (obligatorias; sin ellas el
 *   gate queda cerrado), AUTHCORE_JWT_AUDIENCE (opcional).
 *
 * El resto del sitio es público: el middleware pasa a next() sin tocar nada.
 */
import { defineMiddleware } from 'astro:middleware';
import { getSecret } from 'astro:env/server';

import { adminGateDecision, UNAUTHENTICATED_REDIRECT } from './lib/adminGate.ts';
import { injectPaletteHtml, shouldInjectPalette } from './lib/cmsPalette.ts';
import { verifyOptionsFromEnv, verifyToken } from './lib/authcore.ts';
import { selectKeystaticStorage } from './lib/keystaticStorage.ts';
import {
  buildClearServiceTokenCookie,
  buildServiceTokenCookie,
  resolveServiceToken,
  serviceTokenShim,
} from './lib/keystaticServiceToken.ts';

const COOKIE_NAME = 'token'; // nombre del ecosistema (AUTH-FLOW.md)

// T5: doble fuente — process.env (Vercel runtime / env inline) y
// getSecret de astro:env/server (carga site/.env en dev y en build).
// Sin AMBAS claves el gate queda cerrado (fail-closed).
const readEnv = (name: string): string | undefined =>
  getSecret(name) || process.env[name];

export const onRequest = defineMiddleware(async (context, next) => {
  const decision = adminGateDecision(context.url.pathname);
  if (decision === 'public') return next();

  const token = context.cookies.get(COOKIE_NAME)?.value;
  const { jwksUrl, issuer, audience } = verifyOptionsFromEnv({
    AUTHCORE_JWKS_URL: readEnv('AUTHCORE_JWKS_URL'),
    AUTHCORE_JWT_ISSUER: readEnv('AUTHCORE_JWT_ISSUER'),
    AUTHCORE_JWT_AUDIENCE: readEnv('AUTHCORE_JWT_AUDIENCE'),
  });

  if (token && jwksUrl && issuer) {
    try {
      await verifyToken(token, { jwksUrl, issuer, audience, fetchFn: globalThis.fetch });

      // Fase prixline-admin-sso (S2/S3): con `KEYSTATIC_GITHUB_SERVICE_TOKEN`
      // válido en modo github, se responde al flujo de auth de Keystatic con
      // la cookie de servicio — SOLO aquí, con el JWT de authCore ya verificado.
      const serviceToken = resolveServiceToken(
        { KEYSTATIC_GITHUB_SERVICE_TOKEN: readEnv('KEYSTATIC_GITHUB_SERVICE_TOKEN') },
        selectKeystaticStorage(import.meta.env).kind,
      );
      if (serviceToken) {
        const shim = serviceTokenShim(context.url.pathname);
        const secure = context.url.protocol === 'https:';
        if (shim === 'refresh') {
          return new Response('', {
            status: 200,
            headers: {
              'set-cookie': buildServiceTokenCookie(serviceToken, { secure }),
              'cache-control': 'no-store',
              'content-type': 'text/plain; charset=utf-8',
            },
          });
        }
        if (shim === 'logout') {
          return new Response(null, {
            status: 302,
            headers: {
              location: '/keystatic',
              'set-cookie': buildClearServiceTokenCookie(),
              'cache-control': 'no-store',
            },
          });
        }
        if (shim === 'login') {
          return new Response(null, {
            status: 302,
            headers: {
              location: '/keystatic',
              'set-cookie': buildServiceTokenCookie(serviceToken, { secure }),
              'cache-control': 'no-store',
            },
          });
        }
      }

      const response = await next();
      // S5/T9 (fase prixline-cms-ux): el HTML de /keystatic recibe la hoja
      // de paleta Prixline (Keystatic no expone theming). Sólo respuestas
      // 200 text/html; la API y el resto del sitio quedan intactos.
      if (
        shouldInjectPalette(
          context.url.pathname,
          response.status,
          response.headers.get('content-type'),
        )
      ) {
        const html = await response.text();
        const headers = new Headers(response.headers);
        headers.delete('content-length');
        return new Response(injectPaletteHtml(html), {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      }
      return response;
    } catch (err) {
      // Token inválido/expirado o JWKS inaccesible → fail-closed abajo.
      // R4-verify-failure-no-telemetry (T13): observabilidad del rechazo
      // en Vercel logs. Solo el MENSAJE del error — nunca el token ni
      // los claims completos.
      console.warn(
        `[admin-gate] token rejected: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  } else {
    // Diagnóstico de gate cerrado por env ausente (no por token).
    console.warn(
      `[admin-gate] gate closed: token=${Boolean(token)} jwks=${Boolean(jwksUrl)} issuer=${Boolean(issuer)}`,
    );
  }

  if (decision === 'api') {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: {
        'content-type': 'application/json',
        'www-authenticate': 'Bearer realm="keystatic"',
      },
    });
  }
  return context.redirect(UNAUTHENTICATED_REDIRECT);
});
