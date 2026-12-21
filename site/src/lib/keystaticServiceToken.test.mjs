// site/src/lib/keystaticServiceToken.test.mjs — token de servicio para el
// admin (fase prixline-admin-sso, S1-S3): sin login de GitHub tras authCore.
// Run: node --test site/src/lib/keystaticServiceToken.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  GH_ACCESS_COOKIE,
  GH_TOKEN_COOKIE_PATH,
  SERVICE_TOKEN_MAX_AGE_SECONDS,
  buildClearServiceTokenCookie,
  buildServiceTokenCookie,
  isValidServiceToken,
  resolveServiceToken,
  serviceTokenShim,
} from './keystaticServiceToken.ts';

const PAT = 'github_pat_11ABCdef_xyz-123';

describe('constantes del contrato Keystatic', () => {
  it('usa el nombre de cookie y path que lee el cliente de Keystatic', () => {
    assert.equal(GH_ACCESS_COOKIE, 'keystatic-gh-access-token');
    assert.equal(GH_TOKEN_COOKIE_PATH, '/keystatic');
    assert.equal(SERVICE_TOKEN_MAX_AGE_SECONDS, 8 * 60 * 60);
  });
});

describe('isValidServiceToken', () => {
  it('acepta PAT fine-grained y clásico con forma segura de cookie', () => {
    assert.equal(isValidServiceToken(PAT), true);
    assert.equal(isValidServiceToken('ghp_abc123'), true);
  });

  it('rechaza vacíos, espacios, punto y coma o saltos de línea', () => {
    assert.equal(isValidServiceToken(''), false);
    assert.equal(isValidServiceToken(undefined), false);
    assert.equal(isValidServiceToken('abc def'), false);
    assert.equal(isValidServiceToken('abc; Path=/'), false);
    assert.equal(isValidServiceToken('abc\ndef'), false);
  });
});

describe('buildServiceTokenCookie', () => {
  it('emite cookie JS-legible acotada a /keystatic, Secure por defecto', () => {
    assert.equal(
      buildServiceTokenCookie(PAT),
      `keystatic-gh-access-token=${PAT}; Path=/keystatic; Max-Age=${SERVICE_TOKEN_MAX_AGE_SECONDS}; SameSite=Lax; Secure`,
    );
    assert.ok(!/httponly/i.test(buildServiceTokenCookie(PAT)), 'el cliente debe poder leerla');
  });

  it('omite Secure cuando se pide explícitamente (dev http)', () => {
    const cookie = buildServiceTokenCookie(PAT, { secure: false });
    assert.ok(cookie.includes('Path=/keystatic'));
    assert.ok(!cookie.includes('Secure'));
  });

  it('rechaza tokens con caracteres inválidos (header injection)', () => {
    assert.throws(() => buildServiceTokenCookie('bad; Path=/'));
    assert.throws(() => buildServiceTokenCookie(''));
  });
});

describe('buildClearServiceTokenCookie', () => {
  it('expira la cookie en el mismo path', () => {
    const cookie = buildClearServiceTokenCookie();
    assert.match(cookie, /^keystatic-gh-access-token=;/);
    assert.ok(cookie.includes('Path=/keystatic'));
    assert.ok(cookie.includes('Max-Age=0'));
  });
});

describe('serviceTokenShim — sólo rutas github/* del flujo OAuth', () => {
  it('mapea refresh-token, login, repo-not-found y logout', () => {
    assert.equal(serviceTokenShim('/api/keystatic/github/refresh-token'), 'refresh');
    assert.equal(serviceTokenShim('/api/keystatic/github/login'), 'login');
    assert.equal(serviceTokenShim('/api/keystatic/github/repo-not-found'), 'login');
    assert.equal(serviceTokenShim('/api/keystatic/github/logout'), 'logout');
  });

  it('no toca oauth/callback, rutas parecidas ni el resto del sitio', () => {
    assert.equal(serviceTokenShim('/api/keystatic/github/oauth/callback'), null);
    assert.equal(serviceTokenShim('/api/keystatic/github/login-extra'), null);
    assert.equal(serviceTokenShim('/api/keystatic/tree'), null);
    assert.equal(serviceTokenShim('/keystatic'), null);
    assert.equal(serviceTokenShim('/practicas/'), null);
  });
});

describe('resolveServiceToken', () => {
  it('sólo devuelve el token en storage github y con forma válida', () => {
    assert.equal(resolveServiceToken({ KEYSTATIC_GITHUB_SERVICE_TOKEN: PAT }, 'github'), PAT);
    assert.equal(resolveServiceToken({ KEYSTATIC_GITHUB_SERVICE_TOKEN: PAT }, 'local'), undefined);
    assert.equal(resolveServiceToken({}, 'github'), undefined);
    assert.equal(resolveServiceToken(undefined, 'github'), undefined);
    assert.equal(resolveServiceToken({ KEYSTATIC_GITHUB_SERVICE_TOKEN: 'bad token' }, 'github'), undefined);
  });
});
