/**
 * site/src/lib/keystaticServiceToken.ts — fase prixline-admin-sso (S1-S3)
 *
 * Token de servicio para evitar el segundo login ("Log in with GitHub") en el
 * admin. En modo `github`, Keystatic habla DIRECTO con api.github.com desde el
 * navegador usando la cookie JS-legible `keystatic-gh-access-token`; el
 * cliente sólo muestra la pantalla de login si esa cookie no existe y el
 * `POST /api/keystatic/github/refresh-token` no la deja legible.
 *
 * Con `KEYSTATIC_GITHUB_SERVICE_TOKEN` (PAT fine-grained de un solo repo con
 * Contents read/write), el middleware — únicamente tras verificar el JWT de
 * authCore — entrega esa cookie y responde los endpoints github/* del flujo,
 * de modo que el admin entra directo después del login de Google.
 *
 * Seguridad: el token viaja en una cookie no-HttpOnly (Keystatic la lee por
 * document.cookie) acotada con Path=/keystatic y Max-Age de 8 h; sin JWT de
 * authCore válido el middleware mantiene el gate fail-closed y nunca entrega
 * el token. Si la variable falta o es inválida, todo queda en el flujo OAuth
 * actual.
 */

/** Cookie que lee/escribe el cliente de Keystatic (getSyncAuth). */
export const GH_ACCESS_COOKIE = 'keystatic-gh-access-token';

/** Path acotado: la cookie no se envía ni se lee fuera de /keystatic. */
export const GH_TOKEN_COOKIE_PATH = '/keystatic';

/** Validez de la cookie de servicio: 8 h (se re-emite al recargar el admin). */
export const SERVICE_TOKEN_MAX_AGE_SECONDS = 8 * 60 * 60;

/** Forma segura para un valor de cookie (sin `;`, espacios ni controles). */
const TOKEN_SHAPE = /^[A-Za-z0-9_.-]+$/;

export type ServiceTokenShimAction = 'refresh' | 'login' | 'logout';

export function isValidServiceToken(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && TOKEN_SHAPE.test(value);
}

export function buildServiceTokenCookie(
  token: string,
  options: { secure?: boolean } = {},
): string {
  if (!isValidServiceToken(token)) {
    throw new Error('invalid Keystatic service token');
  }
  const parts = [
    `${GH_ACCESS_COOKIE}=${token}`,
    `Path=${GH_TOKEN_COOKIE_PATH}`,
    `Max-Age=${SERVICE_TOKEN_MAX_AGE_SECONDS}`,
    'SameSite=Lax',
  ];
  if (options.secure ?? true) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearServiceTokenCookie(): string {
  return `${GH_ACCESS_COOKIE}=; Path=${GH_TOKEN_COOKIE_PATH}; Max-Age=0; SameSite=Lax; Secure`;
}

/**
 * Endpoints del flujo GitHub que el middleware intercepta con token de
 * servicio. `oauth/callback` y cualquier otra ruta quedan intactas.
 */
export function serviceTokenShim(pathname: string): ServiceTokenShimAction | null {
  switch (pathname) {
    case '/api/keystatic/github/refresh-token':
      return 'refresh';
    case '/api/keystatic/github/login':
    case '/api/keystatic/github/repo-not-found':
      return 'login';
    case '/api/keystatic/github/logout':
      return 'logout';
    default:
      return null;
  }
}

/** Token válido sólo con storage `github` y forma segura; si no, undefined. */
export function resolveServiceToken(
  env: Record<string, string | undefined> | undefined,
  storageKind: 'github' | 'local',
): string | undefined {
  if (storageKind !== 'github') return undefined;
  const token = env?.KEYSTATIC_GITHUB_SERVICE_TOKEN;
  return isValidServiceToken(token) ? token : undefined;
}
