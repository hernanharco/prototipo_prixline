// site/src/lib/cmsYoutubeSync.test.mjs — T5 (spec S1 de odd/tasks/prixline-videos-sync.md)
// Inyección idempotente del botón «Sincronizar vídeos ahora» en la ruta del
// singleton de vídeos del CMS.
// Run: node --test site/src/lib/cmsYoutubeSync.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CMS_YOUTUBE_SYNC_CSS,
  CMS_YOUTUBE_SYNC_SCRIPT,
  YOUTUBE_SYNC_LABEL,
  YOUTUBE_SYNC_SCRIPT_ID,
  YOUTUBE_SYNC_STYLE_ID,
  YOUTUBE_SYNC_TARGET_PATH,
  injectYoutubeSyncHtml,
} from './cmsYoutubeSync.ts';

const PAGE = '<!doctype html><html><head><title>x</title></head><body><div id="root"></div></body></html>';

describe('injectYoutubeSyncHtml — rutas', () => {
  it('inyecta en /keystatic/singleton/videos', () => {
    const out = injectYoutubeSyncHtml(PAGE, YOUTUBE_SYNC_TARGET_PATH);
    assert.ok(out.includes(`id="${YOUTUBE_SYNC_STYLE_ID}"`));
    assert.ok(out.includes(`id="${YOUTUBE_SYNC_SCRIPT_ID}"`));
    assert.ok(out.indexOf(YOUTUBE_SYNC_STYLE_ID) < out.indexOf('</head>'));
  });

  it('tolera barra final y query en el pathname', () => {
    assert.ok(injectYoutubeSyncHtml(PAGE, '/keystatic/singleton/videos/').includes(YOUTUBE_SYNC_SCRIPT_ID));
    assert.ok(injectYoutubeSyncHtml(PAGE, '/keystatic/singleton/videos?x=1').includes(YOUTUBE_SYNC_SCRIPT_ID));
    assert.ok(injectYoutubeSyncHtml(PAGE, '/keystatic/singleton/videos/#anchor').includes(YOUTUBE_SYNC_SCRIPT_ID));
  });

  it('NO inyecta en otros singletons ni en otras rutas', () => {
    for (const path of [
      '/keystatic/singleton/site',
      '/keystatic/singleton/home',
      '/keystatic/singleton/videosx',
      '/keystatic/collection/posts',
      '/keystatic',
      '/api/youtube-sync',
      '/',
      '',
    ]) {
      assert.equal(injectYoutubeSyncHtml(PAGE, path), PAGE, path);
    }
  });

  it('es idempotente (segunda llamada no duplica)', () => {
    const once = injectYoutubeSyncHtml(PAGE, '/keystatic/singleton/videos');
    assert.equal(injectYoutubeSyncHtml(once, '/keystatic/singleton/videos'), once);
  });

  it('tolera HTML sin </head> (prepend) sin romper', () => {
    const partial = '<div id="root"></div>';
    const out = injectYoutubeSyncHtml(partial, '/keystatic/singleton/videos');
    assert.ok(out.includes(`id="${YOUTUBE_SYNC_SCRIPT_ID}"`));
    assert.equal(injectYoutubeSyncHtml(out, '/keystatic/singleton/videos'), out);
  });
});

describe('botón y comportamiento (S1)', () => {
  const injected = injectYoutubeSyncHtml(PAGE, '/keystatic/singleton/videos');

  it('contiene el label del botón y el endpoint', () => {
    assert.ok(injected.includes(YOUTUBE_SYNC_LABEL), 'label del botón');
    assert.ok(injected.includes('/api/youtube-sync'), 'endpoint');
  });

  it('el script hace POST, muestra progreso, recarga y evita doble click', () => {
    assert.ok(!CMS_YOUTUBE_SYNC_SCRIPT.includes('</script'), 'no rompe el <script> anfitrión');
    assert.ok(CMS_YOUTUBE_SYNC_SCRIPT.includes("method: 'POST'"));
    assert.ok(CMS_YOUTUBE_SYNC_SCRIPT.includes('Sincronizando…'));
    assert.ok(CMS_YOUTUBE_SYNC_SCRIPT.includes('Sincronizados '));
    assert.ok(CMS_YOUTUBE_SYNC_SCRIPT.includes('location.reload()'));
    assert.ok(CMS_YOUTUBE_SYNC_SCRIPT.includes('No se pudo sincronizar.'));
    assert.ok(/disabled/.test(CMS_YOUTUBE_SYNC_SCRIPT), 'deshabilita durante el sync');
  });

  it('las clases usan el prefijo prx-yt-sync y el CSS lo posiciona abajo-derecha', () => {
    assert.ok(CMS_YOUTUBE_SYNC_CSS.includes('.prx-yt-sync-button'));
    assert.ok(CMS_YOUTUBE_SYNC_CSS.includes('position: fixed'));
    assert.ok(CMS_YOUTUBE_SYNC_CSS.includes('right:'));
    assert.ok(CMS_YOUTUBE_SYNC_CSS.includes('bottom:'));
  });
});
