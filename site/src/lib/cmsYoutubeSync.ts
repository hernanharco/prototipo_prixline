/**
 * site/src/lib/cmsYoutubeSync.ts — T5 (spec S1 de odd/tasks/prixline-videos-sync.md)
 *
 * Botón «Sincronizar vídeos ahora» dentro del CMS, inyectado por el middleware
 * en el HTML de la ruta del singleton de vídeos (`/keystatic/singleton/videos`),
 * igual que el panel del dashboard (`cmsDashboard.ts`): Keystatic no permite
 * añadir UI por config, así que van estilo + script IIFE autocontenido.
 *
 * El script sólo aparece en esa ruta (idempotente) y:
 *   - crea un botón flotante abajo-derecha (clase prefijo `prx-yt-sync`),
 *   - POST /api/youtube-sync (sesión de cookie; el gate authCore responde 401),
 *   - durante el sync deshabilita y muestra «Sincronizando…» (sin doble click),
 *   - éxito → «Sincronizados N vídeos» + reload a los ~600ms,
 *   - error → mensaje del servidor (message/error) o «No se pudo sincronizar.»
 *     y vuelve a habilitar el botón para reintentar.
 */
export const YOUTUBE_SYNC_STYLE_ID = 'prx-yt-sync-style';
export const YOUTUBE_SYNC_SCRIPT_ID = 'prx-yt-sync-script';
export const YOUTUBE_SYNC_TARGET_PATH = '/keystatic/singleton/videos';
export const YOUTUBE_SYNC_LABEL = 'Sincronizar vídeos ahora';

export const CMS_YOUTUBE_SYNC_CSS = `
.prx-yt-sync-button {
  position: fixed;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border-radius: 999px;
  background: #12314f;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  border: 1px solid #c8a24a;
  box-shadow: 0 6px 18px rgba(12, 35, 57, 0.28);
}
.prx-yt-sync-button:hover:not(:disabled) { background: #0c2339; }
.prx-yt-sync-button:disabled { cursor: progress; opacity: 0.9; }
.prx-yt-sync-button--ok { background: #14663a; border-color: #2f9e63; }
.prx-yt-sync-button--err { background: #7a1f1f; border-color: #c05757; cursor: pointer; }
@media (max-width: 720px) {
  .prx-yt-sync-button {
    right: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    padding: 8px 12px;
    font-size: 12px;
  }
}
`.trim();

export const CMS_YOUTUBE_SYNC_SCRIPT = `(function () {
  if (window.__prxYtSyncInstalled) return;
  window.__prxYtSyncInstalled = true;
  var BUTTON_ID = 'prx-yt-sync-button';
  var TARGET = '${YOUTUBE_SYNC_TARGET_PATH}';
  var LABEL = '${YOUTUBE_SYNC_LABEL}';
  var busy = false;
  var normalize = function (pathname) {
    var path = String(pathname || '').split(/[?#]/, 1)[0] || '';
    while (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
    return path;
  };
  var isTarget = function () {
    return normalize(location.pathname) === TARGET;
  };
  var node = function () {
    return document.getElementById(BUTTON_ID);
  };
  var paint = function (text, state, disabled) {
    var current = node();
    if (!current) return null;
    current.textContent = text;
    current.className = 'prx-yt-sync-button' + (state ? ' prx-yt-sync-button--' + state : '');
    current.disabled = Boolean(disabled);
    return current;
  };
  var failWith = function (message) {
    busy = false;
    var current = paint(message || 'No se pudo sincronizar.', 'err', false);
    if (current) current.title = 'Reintentar la sincronización';
  };
  var run = function () {
    if (busy) return;
    if (!node()) return;
    busy = true;
    paint('Sincronizando…', null, true);
    fetch('/api/youtube-sync', { method: 'POST', headers: { 'accept': 'application/json' } })
      .then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try {
            data = text ? JSON.parse(text) : null;
          } catch (e) {
            data = null;
          }
          if (res.ok) {
            var count = data && typeof data.count === 'number' ? data.count : null;
            var done = paint(
              count === null ? 'Sincronizados' : 'Sincronizados ' + count + ' vídeos',
              'ok',
              true,
            );
            if (done) done.title = 'Vídeos sincronizados';
            setTimeout(function () {
              location.reload();
            }, 600);
            return;
          }
          failWith((data && (data.message || data.error)) || 'No se pudo sincronizar.');
        });
      })
      .catch(function () {
        failWith('No se pudo sincronizar.');
      });
  };
  var ensure = function () {
    var current = node();
    if (!isTarget()) {
      if (current) current.remove();
      return;
    }
    if (!document.body) return;
    if (current && document.body.contains(current)) return;
    var button = document.createElement('button');
    button.id = BUTTON_ID;
    button.type = 'button';
    button.className = 'prx-yt-sync-button';
    button.textContent = LABEL;
    button.setAttribute('aria-label', LABEL);
    button.addEventListener('click', run);
    document.body.appendChild(button);
  };
  setInterval(ensure, 400);
  window.addEventListener('popstate', ensure);
  document.addEventListener('click', function () {
    setTimeout(ensure, 60);
  }, true);
  ensure();
})();`;

/** pathname normalizado (sin query/fragmento ni barra final) === ruta destino. */
export function isYoutubeSyncPath(pathname: string): boolean {
  const path = (pathname.split(/[?#]/, 1)[0] ?? '').replace(/\/+$/, '');
  return path === YOUTUBE_SYNC_TARGET_PATH;
}

/** Inserción idempotente de estilo + script; sólo en la ruta del singleton. */
export function injectYoutubeSyncHtml(html: string, pathname: string): string {
  if (!isYoutubeSyncPath(pathname)) return html;
  if (html.includes(YOUTUBE_SYNC_SCRIPT_ID)) return html;
  const charsetMeta = /charset\s*=/i.test(html) ? '' : '<meta charset="utf-8">\n';
  const snippet =
    charsetMeta +
    `<style id="${YOUTUBE_SYNC_STYLE_ID}">${CMS_YOUTUBE_SYNC_CSS}</style>\n` +
    `<script id="${YOUTUBE_SYNC_SCRIPT_ID}">${CMS_YOUTUBE_SYNC_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
