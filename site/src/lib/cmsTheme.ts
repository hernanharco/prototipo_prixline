/**
 * site/src/lib/cmsTheme.ts — botón de tema del CMS (claro/oscuro directo).
 *
 * Keystatic 0.6.9 usa un MenuTrigger (Light / Dark / System): un clic abre el
 * menú en vez de cambiar el tema. Este script inyectado por el middleware
 * intercepta el clic del botón `[aria-label="theme"]` en fase de captura y
 * alterna directo entre claro y oscuro, sin abrir el menú:
 *   - guarda la elección en `keystatic-color-scheme` (la clave que lee
 *     Keystatic al montar) y en `keystatic-root-color-scheme`;
 *   - cambia las clases `kui-scheme--light|dark` del <html> (las variables
 *     de color de Keystar se recalculan al instante, sin recargar);
 *   - marca `data-prx-theme` en <html> para que la paleta Prixline y el
 *     ícono del botón sigan el mismo esquema.
 * `stopPropagation` (sin stopImmediate) evita que React abra el menú pero
 * deja que el rastreador de clics de react-aria registre el clic real y no
 * dispare un clic sintético diferido.
 */

export const THEME_SCRIPT_ID = 'prixline-cms-theme';
export const THEME_STORAGE_KEY = 'keystatic-color-scheme';

export const THEME_SCRIPT = `(function () {
  if (window.__prxThemeInstalled) return;
  window.__prxThemeInstalled = true;
  var KEY = ${JSON.stringify(THEME_STORAGE_KEY)};
  var ROOT_KEY = 'keystatic-root-color-scheme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var storedTheme = function () {
    try {
      var value = localStorage.getItem(KEY);
      return value === 'light' || value === 'dark' ? value : 'auto';
    } catch (e) { return 'auto'; }
  };
  var effectiveTheme = function () {
    var stored = storedTheme();
    if (stored === 'light' || stored === 'dark') return stored;
    return media && media.matches ? 'dark' : 'light';
  };
  var syncAttr = function () {
    if (root) root.setAttribute('data-prx-theme', effectiveTheme());
  };
  var applyTheme = function (theme) {
    try {
      localStorage.setItem(KEY, theme);
      localStorage.setItem(ROOT_KEY, theme);
    } catch (e) {}
    if (!root) return;
    root.classList.remove('kui-scheme--auto', 'kui-scheme--light', 'kui-scheme--dark');
    root.classList.add('kui-scheme--' + theme);
    root.setAttribute('data-prx-theme', theme);
  };
  syncAttr();
  if (media) {
    if (media.addEventListener) media.addEventListener('change', syncAttr);
    else if (media.addListener) media.addListener(syncAttr);
  }
  document.addEventListener('click', function (event) {
    var target = event && event.target;
    if (!target || typeof target.closest !== 'function') return;
    var button = target.closest('[aria-label="theme"]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    applyTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
  }, true);
})();`;

/** Inserción idempotente del script antes de `</head>` (o prepend). */
export function injectThemeHtml(html: string): string {
  if (html.includes(THEME_SCRIPT_ID)) return html;
  const snippet = `<script id="${THEME_SCRIPT_ID}">${THEME_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
