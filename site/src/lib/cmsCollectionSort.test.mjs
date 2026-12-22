// site/src/lib/cmsCollectionSort.test.mjs
// Orden de las listas de colecciones del CMS: por defecto Fecha ↓ en posts
// y persistencia del orden elegido por colección.
// Run: node --test site/src/lib/cmsCollectionSort.test.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { describe, it } from 'node:test';

import {
  COLLECTION_SORT_SCRIPT,
  COLLECTION_SORT_SCRIPT_ID,
  collectionSortStorageKey,
  defaultCollectionSort,
  injectCollectionSortHtml,
} from './cmsCollectionSort.ts';

const BASE_URL = 'https://prixline.rincom.es';

function bootSort({ href, store = {}, headers = [] }) {
  const parsed = new URL(href);
  const listeners = {};
  const intervals = [];
  const timers = [];
  const saved = { ...store };

  const elements = headers.map((spec) => {
    const label = spec.label;
    const element = {
      _sort: spec.sort || 'none',
      textContent: label,
      getAttribute(name) {
        return name === 'aria-sort' ? this._sort : null;
      },
      closest(selector) {
        return selector === '[role="columnheader"]' ? this : null;
      },
      click() {
        emit('click', { target: element });
        reactSort(element);
      },
    };
    return element;
  });

  const document = {
    querySelectorAll(selector) {
      return selector.includes('columnheader') ? elements : [];
    },
    addEventListener(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
    },
  };

  function emit(type, event) {
    for (const fn of listeners[type] || []) fn(event);
  }

  function reactSort(target) {
    const active = elements.find((el) => el._sort === 'ascending' || el._sort === 'descending');
    if (active === target) {
      target._sort = target._sort === 'ascending' ? 'descending' : 'ascending';
    } else {
      if (active) active._sort = 'none';
      target._sort = 'ascending';
    }
  }

  const context = {
    URL,
    Event: class FakeEvent {},
    location: { href: parsed.href, pathname: parsed.pathname },
    history: { state: null, replaceState() {} },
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
    document,
    window: { addEventListener() {} },
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
    setInterval(fn) {
      intervals.push(fn);
      return intervals.length;
    },
  };

  vm.runInNewContext(COLLECTION_SORT_SCRIPT, context);

  return {
    elements,
    saved,
    intervals,
    timers,
    context,
    labelSort(label) {
      const el = elements.find((e) => e.textContent === label);
      return el ? el._sort : undefined;
    },
    userClick(label) {
      const el = elements.find((e) => e.textContent === label);
      emit('click', { target: el });
      reactSort(el);
    },
    tick() {
      for (const fn of intervals) fn();
    },
  };
}

describe('defaultCollectionSort', () => {
  it('para posts ordena por Fecha descendente; el resto no fuerza orden', () => {
    assert.deepEqual(defaultCollectionSort('posts'), {
      column: 'Fecha',
      direction: 'descending',
    });
    assert.equal(defaultCollectionSort('courses'), null);
    assert.equal(defaultCollectionSort('pages'), null);
  });
});

describe('collectionSortStorageKey', () => {
  it('separa el orden guardado por colección', () => {
    assert.notEqual(collectionSortStorageKey('posts'), collectionSortStorageKey('courses'));
  });
});

describe('injectCollectionSortHtml', () => {
  const PAGE = '<!doctype html><html><head><title>x</title></head><body></body></html>';

  it('inyecta el script una sola vez dentro de <head>', () => {
    const once = injectCollectionSortHtml(PAGE);
    assert.ok(once.includes(`id="${COLLECTION_SORT_SCRIPT_ID}"`));
    assert.ok(once.indexOf(COLLECTION_SORT_SCRIPT_ID) < once.indexOf('</head>'));
    assert.equal(injectCollectionSortHtml(once), once);
  });

  it('sin </head> lo prepende sin romper el HTML', () => {
    const partial = '<div id="root"></div>';
    const out = injectCollectionSortHtml(partial);
    assert.ok(out.startsWith('<script'));
    assert.ok(out.endsWith(partial));
  });
});

describe('COLLECTION_SORT_SCRIPT', () => {
  const POSTS_HEADERS = [
    { label: 'Slug', sort: 'ascending' },
    { label: 'Título', sort: 'none' },
    { label: 'Fecha', sort: 'none' },
    { label: 'Slug (URL)', sort: 'none' },
  ];

  it('usa localStorage, aria-sort y los encabezados de la tabla', () => {
    assert.ok(!COLLECTION_SORT_SCRIPT.includes('</script'));
    assert.ok(COLLECTION_SORT_SCRIPT.includes('localStorage'));
    assert.ok(COLLECTION_SORT_SCRIPT.includes('aria-sort'));
    assert.ok(COLLECTION_SORT_SCRIPT.includes('[role="columnheader"]'));
  });

  it('en posts aplica por defecto Fecha descendente (dos clics sobre el encabezado)', () => {
    const run = bootSort({
      href: `${BASE_URL}/keystatic/collection/posts`,
      headers: POSTS_HEADERS,
    });
    assert.equal(run.labelSort('Fecha'), 'ascending');
    run.tick();
    assert.equal(run.labelSort('Fecha'), 'descending');
    run.tick();
    assert.equal(run.labelSort('Fecha'), 'descending');
    assert.equal(run.labelSort('Slug'), 'none');
    assert.deepEqual(run.saved, {});
  });

  it('respeta un orden guardado explícito para la colección', () => {
    const key = collectionSortStorageKey('posts');
    const run = bootSort({
      href: `${BASE_URL}/keystatic/collection/posts`,
      store: { [key]: JSON.stringify({ column: 'Título', direction: 'ascending' }) },
      headers: POSTS_HEADERS,
    });
    assert.equal(run.labelSort('Título'), 'ascending');
    run.tick();
    assert.equal(run.labelSort('Fecha'), 'none');
    assert.equal(run.labelSort('Título'), 'ascending');
  });

  it('en otras colecciones no fuerza orden si no hay uno guardado', () => {
    const run = bootSort({
      href: `${BASE_URL}/keystatic/collection/courses`,
      headers: [
        { label: 'Slug', sort: 'ascending' },
        { label: 'Título', sort: 'none' },
        { label: 'Familia', sort: 'none' },
        { label: 'Slug (URL)', sort: 'none' },
      ],
    });
    assert.equal(run.labelSort('Slug'), 'ascending');
    assert.equal(run.labelSort('Título'), 'none');
  });

  it('guarda el orden elegido a mano y lo alterna al repetir el clic', () => {
    const key = collectionSortStorageKey('courses');
    const run = bootSort({
      href: `${BASE_URL}/keystatic/collection/courses`,
      headers: [
        { label: 'Slug', sort: 'ascending' },
        { label: 'Título', sort: 'none' },
        { label: 'Familia', sort: 'none' },
        { label: 'Slug (URL)', sort: 'none' },
      ],
    });
    run.userClick('Familia');
    assert.deepEqual(JSON.parse(run.saved[key]), {
      column: 'Familia',
      direction: 'ascending',
    });
    run.userClick('Familia');
    assert.deepEqual(JSON.parse(run.saved[key]), {
      column: 'Familia',
      direction: 'descending',
    });
  });
});
