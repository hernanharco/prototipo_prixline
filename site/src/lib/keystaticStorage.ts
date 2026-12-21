/**
 * site/src/lib/keystaticStorage.ts — fase prixline-cms-server-api (S1)
 *
 * El cliente de Keystatic usa SIEMPRE el modo `local`: sus llamadas van a
 * `/api/keystatic/*` en nuestro propio dominio, servidas por el handler
 * server-side (`site/src/pages/api/keystatic/[...params].ts`) que persiste en
 * GitHub con `KEYSTATIC_GITHUB_SERVICE_TOKEN` (server-only).
 *
 * El navegador nunca habla con api.github.com ni ve un token de GitHub.
 * `PUBLIC_KEYSTATIC_STORAGE` ya no se lee: si sigue seteada en Vercel se
 * ignora (el antiguo modo `github` del cliente quedó eliminado).
 */

/** Remoto real del proyecto (git remote origin). */
export const KEYSTATIC_REPO = 'hernanharco/prototipo_prixline';

export type KeystaticStorageSelection = { kind: 'local' };

export function selectKeystaticStorage(
  _env?: Record<string, string | undefined>,
): KeystaticStorageSelection {
  return { kind: 'local' };
}
