/**
 * site/src/lib/cmsCollectionSort.ts — orden persistente en los listados de
 * colecciones del CMS (Keystatic).
 *
 * Keystatic 0.6.9 ordena por defecto por Slug ascendente y guarda el
 * sortDescriptor sólo en estado local de React: al recargar o volver al
 * listado se pierde. Este script inyectado por el middleware (mismo patrón
 * que cmsPalette/cmsFilter/cmsDashboard):
 *   - en Entradas del blog (posts) aplica por defecto Fecha descendente
 *     (más recientes primero) si no hay un orden guardado;
 *   - guarda en localStorage el encabezado y sentido elegidos por el
 *     usuario en cualquier colección y los vuelve a aplicar al entrar.
 * Trabaja sobre los encabezados reales (`[role="columnheader"]` con
 * `aria-sort`) haciendo clic como lo haría el usuario.
 */

export const COLLECTION_SORT_SCRIPT_ID = 'prixline-cms-collection-sort';
export const COLLECTION_SORT_STORAGE_PREFIX = 'prx.cms.collectionSort.';

export type CollectionSort = {
  column: string;
  direction: 'ascending' | 'descending';
};

export const DEFAULT_POSTS_SORT: CollectionSort = {
  column: 'Fecha',
  direction: 'descending',
};

/** Orden por defecto de una colección si el usuario no eligió uno. */
export function defaultCollectionSort(collection: string): CollectionSort | null {
  return collection === 'posts' ? { ...DEFAULT_POSTS_SORT } : null;
}

export function collectionSortStorageKey(collection: string): string {
  return `${COLLECTION_SORT_STORAGE_PREFIX}${collection}`;
}

export const COLLECTION_SORT_SCRIPT = `(function () {
  if (window.__prxCollectionSortInstalled) return;
  window.__prxCollectionSortInstalled = true;
  var PREFIX = ${JSON.stringify(COLLECTION_SORT_STORAGE_PREFIX)};
  var DEFAULT_POSTS = ${JSON.stringify(DEFAULT_POSTS_SORT)};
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
    try {
      var raw = localStorage.getItem(PREFIX + name);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.column === 'string' &&
        parsed.column &&
        (parsed.direction === 'ascending' || parsed.direction === 'descending')
      ) {
        return parsed;
      }
      return null;
    } catch (e) { return null; }
  };
  var setSaved = function (name, sort) {
    try {
      localStorage.setItem(
        PREFIX + name,
        JSON.stringify({ column: sort.column, direction: sort.direction }),
      );
    } catch (e) {}
  };
  var headers = function () {
    return Array.prototype.slice.call(document.querySelectorAll('[role="columnheader"]'));
  };
  var labelOf = function (el) {
    return (el.textContent || '').replace(/\\s+/g, ' ').trim();
  };
  var sortOf = function (el) {
    var value = el.getAttribute('aria-sort');
    return value === 'ascending' || value === 'descending' ? value : null;
  };
  var findHeader = function (label) {
    var list = headers();
    for (var i = 0; i < list.length; i++) {
      if (labelOf(list[i]) === label) return list[i];
    }
    return null;
  };
  var desiredSort = function (collection) {
    var saved = getSaved(collection);
    if (saved) return saved;
    if (collection === 'posts') return DEFAULT_POSTS;
    return null;
  };

  var applying = false;
  // Clic real en un encabezado: guardar de inmediato el orden que aplicará
  // react-aria (misma columna alterna; otra columna arranca ascendente).
  document.addEventListener('click', function (event) {
    if (applying) return;
    var target = event && event.target;
    if (!target || typeof target.closest !== 'function') return;
    var header = target.closest('[role="columnheader"]');
    if (!header || header.getAttribute('aria-sort') === null) return;
    var label = labelOf(header);
    if (!label) return;
    var collection = readCollection();
    if (!collection) return;
    var direction = sortOf(header) === 'ascending' ? 'descending' : 'ascending';
    setSaved(collection, { column: label, direction: direction });
  }, true);

  var lastAttemptKey = '';
  var attempts = 0;
  var ensure = function () {
    var collection = readCollection();
    if (!collection) return;
    var desired = desiredSort(collection);
    if (!desired) return;
    var header = findHeader(desired.column);
    if (!header) return;
    if (header.getAttribute('aria-sort') === null) return;
    var current = sortOf(header);
    if (current === desired.direction) return;
    var key = collection + '|' + desired.column + '|' + desired.direction + '|' + current;
    if (key === lastAttemptKey) {
      attempts += 1;
      if (attempts > 2) return;
    } else {
      lastAttemptKey = key;
      attempts = 0;
    }
    applying = true;
    try { header.click(); } catch (e) {}
    applying = false;
    setTimeout(ensure, 60);
  };
  window.addEventListener('popstate', ensure);
  document.addEventListener('click', function () { setTimeout(ensure, 80); }, true);
  setInterval(ensure, 350);
  ensure();
})();`;

/** Inserción idempotente del script antes de `</head>` (o prepend). */
export function injectCollectionSortHtml(html: string): string {
  if (html.includes(COLLECTION_SORT_SCRIPT_ID)) return html;
  const snippet = `<script id="${COLLECTION_SORT_SCRIPT_ID}">${COLLECTION_SORT_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
