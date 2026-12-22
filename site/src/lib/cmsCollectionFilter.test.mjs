// site/src/lib/cmsCollectionFilter.test.mjs
// Filtro de las listas de colecciones del CMS: conservar ?search= al salir
// y volver (sidebar/breadcrumb/recarga/navegación SPA).
// Run: node --test site/src/lib/cmsCollectionFilter.test.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { describe, it } from 'node:test';

import {
  COLLECTION_FILTER_SCRIPT,
  COLLECTION_FILTER_SCRIPT_ID,
  collectionListFromPath,
  collectionSearchStorageKey,
  injectCollectionFilterHtml,
} from './cmsCollectionFilter.ts';

const BASE_URL = 'https://prixline.rincom.es';

function bootFilter({ href, store = {}, input = null }) {
  const parsed = new URL(href);
  const replaced = [];
  const listeners = {};
  const intervals = [];
  const saved = { ...store };
  let searchInput = input;
  const context = {
    URL,
    Event: class FakeEvent {
      constructor(type, init) {
        this.type = type;
        this.bubbles = Boolean(init && init.bubbles);
      }
    },
    location: { href: parsed.href, pathname: parsed.pathname },
    history: {
      state: null,
      replaceState(_state, _title, url) {
        replaced.push(String(url));
      },
    },
    localStorage: {
      getItem(key) {
        return Object.prototype.hasOwnProperty.call(saved, key) ? saved[key] : null;
      },
      setItem(key, value) {
        saved[key] = String(value);
      },
      removeItem(key) {
        delete saved[key];
      },
    },
    document: {
      querySelector(selector) {
        return selector.includes('search') && selector.includes('input') ? searchInput : null;
      },
      addEventListener(type, fn) {
        (listeners[type] = listeners[type] || []).push(fn);
      },
    },
    window: {
      addEventListener() {},
      HTMLInputElement: undefined,
    },
    setTimeout() {
      return 0;
    },
    setInterval(fn) {
      intervals.push(fn);
      return intervals.length;
    },
  };
  vm.runInNewContext(COLLECTION_FILTER_SCRIPT, context);
  const emit = (type, event) => {
    for (const fn of listeners[type] || []) fn(event);
  };
  return {
    replaced,
    saved,
    listeners,
    emit,
    intervals,
    context,
    setInput(next) {
      searchInput = next;
    },
  };
}

describe('collectionListFromPath', () => {
  it('reconoce el listado de una colección (con barra final o rama)', () => {
    assert.equal(collectionListFromPath('/keystatic/collection/posts'), 'posts');
    assert.equal(collectionListFromPath('/keystatic/collection/posts/'), 'posts');
    assert.equal(collectionListFromPath('/keystatic/branch/main/collection/courses'), 'courses');
  });

  it('ignora ítems, creación y otras pantallas del CMS', () => {
    assert.equal(collectionListFromPath('/keystatic/collection/posts/item/mi-post'), null);
    assert.equal(collectionListFromPath('/keystatic/collection/posts/create'), null);
    assert.equal(collectionListFromPath('/keystatic/collection'), null);
    assert.equal(collectionListFromPath('/keystatic'), null);
    assert.equal(collectionListFromPath('/'), null);
  });
});

describe('collectionSearchStorageKey', () => {
  it('aísla el filtro por colección', () => {
    assert.notEqual(collectionSearchStorageKey('posts'), collectionSearchStorageKey('courses'));
    assert.ok(collectionSearchStorageKey('posts').endsWith('.posts'));
  });
});

describe('injectCollectionFilterHtml', () => {
  const PAGE = '<!doctype html><html><head><title>x</title></head><body></body></html>';

  it('inyecta el script una sola vez dentro de <head>', () => {
    const once = injectCollectionFilterHtml(PAGE);
    assert.ok(once.includes(`id="${COLLECTION_FILTER_SCRIPT_ID}"`));
    assert.ok(once.indexOf(COLLECTION_FILTER_SCRIPT_ID) < once.indexOf('</head>'));
    assert.equal(injectCollectionFilterHtml(once), once);
  });

  it('sin </head> lo prepende sin romper el HTML', () => {
    const partial = '<div id="root"></div>';
    const out = injectCollectionFilterHtml(partial);
    assert.ok(out.startsWith('<script'));
    assert.ok(out.endsWith(partial));
  });
});

describe('COLLECTION_FILTER_SCRIPT', () => {
  it('usa localStorage, el parámetro search y el campo de búsqueda de Keystatic', () => {
    assert.ok(!COLLECTION_FILTER_SCRIPT.includes('</script'));
    assert.ok(COLLECTION_FILTER_SCRIPT.includes('localStorage'));
    assert.ok(COLLECTION_FILTER_SCRIPT.includes("searchParams.set('search'"));
    assert.ok(COLLECTION_FILTER_SCRIPT.includes('[role="search"]'));
  });

  it('al cargar un listado sin query repone el filtro guardado antes de montar la app', () => {
    const key = collectionSearchStorageKey('posts');
    const run = bootFilter({
      href: `${BASE_URL}/keystatic/collection/posts`,
      store: { [key]: 'empleo' },
    });
    assert.deepEqual(run.replaced, ['/keystatic/collection/posts?search=empleo']);
  });

  it('cuando la URL ya trae search, respeta ese término y actualiza lo guardado', () => {
    const key = collectionSearchStorageKey('posts');
    const run = bootFilter({
      href: `${BASE_URL}/keystatic/collection/posts?search=curso`,
      store: { [key]: 'viejo' },
    });
    assert.deepEqual(run.replaced, []);
    assert.equal(run.saved[key], 'curso');
  });

  it('guarda lo que se escribe y olvida el filtro al vaciar el campo', () => {
    const key = collectionSearchStorageKey('posts');
    const run = bootFilter({ href: `${BASE_URL}/keystatic/collection/posts` });
    const target = {
      tagName: 'INPUT',
      type: 'search',
      value: 'diseño',
      closest() {
        return null;
      },
    };
    run.emit('input', { target });
    assert.equal(run.saved[key], 'diseño');
    target.value = '';
    run.emit('input', { target });
    assert.equal(Object.prototype.hasOwnProperty.call(run.saved, key), false);
  });

  it('al tocar la X del buscador (div role=button) borra el filtro guardado', () => {
    const key = collectionSearchStorageKey('posts');
    const run = bootFilter({
      href: `${BASE_URL}/keystatic/collection/posts`,
      store: { [key]: 'empleo' },
    });
    run.emit('click', {
      target: {
        closest(selector) {
          return selector.includes('[role="search"] [role="button"]') ? {} : null;
        },
      },
    });
    assert.equal(Object.prototype.hasOwnProperty.call(run.saved, key), false);
  });

  it('al tocar un botón normal del buscador también borra el filtro guardado', () => {
    const key = collectionSearchStorageKey('posts');
    const run = bootFilter({
      href: `${BASE_URL}/keystatic/collection/posts`,
      store: { [key]: 'empleo' },
    });
    run.emit('click', {
      target: {
        closest(selector) {
          return selector.includes('[role="search"] button') ? {} : null;
        },
      },
    });
    assert.equal(Object.prototype.hasOwnProperty.call(run.saved, key), false);
  });

  it('en navegación SPA al listado sin query repone el valor en el input controlado', () => {
    const key = collectionSearchStorageKey('posts');
    const events = [];
    const input = {
      value: '',
      dispatchEvent(event) {
        events.push(event.type);
      },
    };
    const run = bootFilter({
      href: `${BASE_URL}/keystatic`,
      store: { [key]: 'becas' },
      input,
    });
    run.context.location.href = `${BASE_URL}/keystatic/collection/posts`;
    run.context.location.pathname = '/keystatic/collection/posts';
    run.intervals[0]();
    assert.equal(input.value, 'becas');
    assert.deepEqual(events, ['input']);
  });
});
