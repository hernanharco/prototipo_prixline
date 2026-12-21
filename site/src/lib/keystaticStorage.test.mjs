// site/src/lib/keystaticStorage.test.mjs — fase prixline-cms-server-api (S1)
// El cliente de Keystatic queda SIEMPRE en modo local: el navegador sólo habla
// con /api/keystatic/* en nuestro dominio (handler server-side → GitHub).
// Run: node --test site/src/lib/keystaticStorage.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { KEYSTATIC_REPO, selectKeystaticStorage } from './keystaticStorage.ts';

describe('selectKeystaticStorage — siempre local (sin api.github.com en el navegador)', () => {
  it('ignora PUBLIC_KEYSTATIC_STORAGE=github heredado', () => {
    assert.deepEqual(selectKeystaticStorage({ PUBLIC_KEYSTATIC_STORAGE: 'github' }), {
      kind: 'local',
    });
  });

  it('local con cualquier env o sin env', () => {
    for (const env of [
      {},
      undefined,
      { PUBLIC_KEYSTATIC_STORAGE: 'local' },
      { PUBLIC_KEYSTATIC_STORAGE: '' },
      { PUBLIC_KEYSTATIC_STORAGE: 'true' },
    ]) {
      assert.deepEqual(selectKeystaticStorage(env), { kind: 'local' });
    }
  });

  it('el repo apunta al remoto real del proyecto', () => {
    assert.equal(KEYSTATIC_REPO, 'hernanharco/prototipo_prixline');
  });
});
