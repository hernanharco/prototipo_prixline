/**
 * site/src/lib/cmsCollectionFilter.ts — filtro persistente en los listados
 * de colecciones del CMS (Keystatic).
 *
 * Por qué existe: Keystatic 0.6.9 guarda el término de búsqueda en
 * `?search=` de la URL y lo lee al montar el listado (CollectionPage). Al
 * entrar a editar/crear un ítem y volver al listado por el sidebar, el
 * breadcrumb o una recarga sin query, el parámetro se pierde y el filtro
 * queda vacío. Este script inyectado por el middleware (mismo patrón que
 * cmsPalette/cmsDashboard) guarda el término por colección en
 * localStorage y lo repone al volver al listado:
 *   1. antes de que monte la app: completa `?search=` en la URL;
 *   2. en navegación SPA (p. ej. tras borrar un ítem): escribe el valor en
 *      el input controlado y dispara `input` para que Keystatic actualice
 *      su estado y la URL;
 *   3. al vaciar el campo, tocar la X o pulsar Escape, borra lo guardado.
 */

export const COLLECTION_FILTER_SCRIPT_ID = 'prixline-cms-collection-filter';
export const COLLECTION_FILTER_STORAGE_PREFIX = 'prx.cms.collectionSearch.';

/**
 * Devuelve el nombre de la colección si la ruta es su LISTADO
 * (`/keystatic/collection/<nombre>` o con prefijo de rama), o null en
 * cualquier otra pantalla (ítem, creación, dashboard, API…).
 */
export function collectionListFromPath(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  let i = 0;
  if (parts[i] !== 'keystatic') return null;
  i += 1;
  if (parts[i] === 'branch') {
    if (!parts[i + 1]) return null;
    i += 2;
  }
  if (parts[i] !== 'collection') return null;
  const raw = parts[i + 1];
  if (!raw || parts.length !== i + 2) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** Clave de localStorage del filtro de una colección. */
export function collectionSearchStorageKey(collection: string): string {
  return `${COLLECTION_FILTER_STORAGE_PREFIX}${collection}`;
}

export const COLLECTION_FILTER_SCRIPT = `(function () {
  if (window.__prxCollectionFilterInstalled) return;
  window.__prxCollectionFilterInstalled = true;
  var PREFIX = ${JSON.stringify(COLLECTION_FILTER_STORAGE_PREFIX)};
  var readCollection = function () {
    var parts = location.pathname.split('/').filter(Boolean);
    var i = 0;
    if (parts[i] !== 'keystatic') return null;
    i += 1;
    if (parts[i] === 'branch') {
      if (!parts[i + 1]) return null;
      i += 2;
    }
    if (parts[i] !== 'collection') return null;
    var name = parts[i + 1];
    if (!name || parts.length !== i + 2) return null;
    try { return decodeURIComponent(name); } catch (e) { return null; }
  };
  var getSaved = function (name) {
    try { return localStorage.getItem(PREFIX + name) || ''; } catch (e) { return ''; }
  };
  var setSaved = function (name, value) {
    try {
      if (value) localStorage.setItem(PREFIX + name, value);
      else localStorage.removeItem(PREFIX + name);
    } catch (e) {}
  };
  var findInput = function () {
    return document.querySelector('[role="search"] input') || document.querySelector('input[type="search"]');
  };

  // 1) Antes de que monte Keystatic: si el listado no trae ?search=, se
  //    agrega el término guardado para que el estado inicial lo lea.
  var initialCollection = readCollection();
  if (initialCollection) {
    try {
      var initialUrl = new URL(location.href);
      var current = initialUrl.searchParams.get('search') || '';
      if (current) {
        setSaved(initialCollection, current);
      } else {
        var initialSaved = getSaved(initialCollection);
        if (initialSaved) {
          initialUrl.searchParams.set('search', initialSaved);
          history.replaceState(
            history.state,
            '',
            initialUrl.pathname + initialUrl.search + initialUrl.hash,
          );
        }
      }
    } catch (e) {}
  }

  // 2) Guardar lo que el usuario escribe (y olvidar al vaciar el campo).
  document.addEventListener('input', function (event) {
    var target = event && event.target;
    if (!target || target.tagName !== 'INPUT') return;
    var inSearch =
      target.type === 'search' ||
      (typeof target.closest === 'function' && target.closest('[role="search"]'));
    if (!inSearch) return;
    var collection = readCollection();
    if (!collection) return;
    setSaved(collection, target.value || '');
  }, true);

  // La X del buscador es un <div role="button"> (ClearButton con
  // preventFocus), no un <button>; limpia el estado sin input nativo.
  document.addEventListener('click', function (event) {
    var target = event && event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (!target.closest('[role="search"] button, [role="search"] [role="button"]')) return;
    var collection = readCollection();
    if (!collection) return;
    setSaved(collection, '');
  }, true);

  // Escape también limpia el campo de búsqueda en react-aria.
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var target = event.target;
    if (!target || typeof target.closest !== 'function' || !target.closest('[role="search"]')) return;
    var collection = readCollection();
    if (!collection) return;
    setSaved(collection, '');
  }, true);

  // 3) Navegación SPA al listado sin query (p. ej. tras borrar un ítem):
  //    reponer el valor en el input controlado y avisar a React.
  var restoring = false;
  var ensure = function () {
    if (restoring) return;
    var collection = readCollection();
    if (!collection) return;
    var saved = getSaved(collection);
    if (!saved) return;
    var input = findInput();
    if (!input || input.value === saved) return;
    var url;
    try { url = new URL(location.href); } catch (e) { return; }
    if (url.searchParams.get('search')) return;
    restoring = true;
    try {
      var proto = window.HTMLInputElement && window.HTMLInputElement.prototype;
      var desc = proto && Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(input, saved);
      else input.value = saved;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) {}
    setTimeout(function () { restoring = false; }, 50);
  };
  window.addEventListener('popstate', ensure);
  document.addEventListener('click', function () { setTimeout(ensure, 60); }, true);
  setInterval(ensure, 400);
  ensure();
})();`;

/** Inserción idempotente del script antes de `</head>` (o prepend). */
export function injectCollectionFilterHtml(html: string): string {
  if (html.includes(COLLECTION_FILTER_SCRIPT_ID)) return html;
  const snippet = `<script id="${COLLECTION_FILTER_SCRIPT_ID}">${COLLECTION_FILTER_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
