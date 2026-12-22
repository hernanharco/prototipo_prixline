// site/src/lib/cmsTheme.test.mjs
// Tema del CMS: el botón cambia directo entre claro/oscuro (sin menú) y
// sincroniza clases/atributo para que la paleta Prixline y Keystatic
// compartan el mismo esquema.
// Run: node --test site/src/lib/cmsTheme.test.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { describe, it } from 'node:test';

import {
  THEME_SCRIPT,
  THEME_SCRIPT_ID,
  THEME_STORAGE_KEY,
  injectThemeHtml,
} from './cmsTheme.ts';

function bootTheme({ stored = null, prefersDark = false } = {}) {
  const storage = {};
  if (stored !== null) storage[THEME_STORAGE_KEY] = stored;
  const classes = new Set();
  const attrs = {};
  const listeners = {};
  const docListeners = {};
  const root = {
    classList: {
      add(...names) {
        for (const name of names) classes.add(name);
      },
      remove(...names) {
        for (const name of names) classes.delete(name);
      },
      contains(name) {
        return classes.has(name);
      },
    },
    setAttribute(name, value) {
      attrs[name] = String(value);
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
    },
  };
  const document = {
    documentElement: root,
    addEventListener(type, fn) {
      (docListeners[type] = docListeners[type] || []).push(fn);
    },
  };
  const localStorage = {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null;
    },
    setItem(key, value) {
      storage[key] = String(value);
    },
    removeItem(key) {
      delete storage[key];
    },
  };
  const media = {
    matches: prefersDark,
    addEventListener() {},
    addListener() {},
  };
  const context = {
    window: {
      matchMedia() {
        return media;
      },
      addEventListener(type, fn) {
        (listeners[type] = listeners[type] || []).push(fn);
      },
    },
    document,
    localStorage,
  };
  vm.runInNewContext(THEME_SCRIPT, context);
  const click = (target) => {
    const event = {
      target,
      prevented: false,
      stopped: false,
      preventDefault() {
        this.prevented = true;
      },
      stopPropagation() {
        this.stopped = true;
      },
    };
    for (const fn of docListeners.click || []) fn(event);
    return event;
  };
  const themeButton = {
    closest(selector) {
      return selector === '[aria-label="theme"]' ? this : null;
    },
  };
  return { storage, classes, attrs, click, themeButton };
}

describe('injectThemeHtml', () => {
  const PAGE = '<!doctype html><html><head><title>x</title></head><body></body></html>';

  it('inyecta el script una sola vez dentro de <head>', () => {
    const once = injectThemeHtml(PAGE);
    assert.ok(once.includes(`id="${THEME_SCRIPT_ID}"`));
    assert.ok(once.indexOf(THEME_SCRIPT_ID) < once.indexOf('</head>'));
    assert.equal(injectThemeHtml(once), once);
  });

  it('sin </head> lo prepende sin romper el HTML', () => {
    const partial = '<div id="root"></div>';
    const out = injectThemeHtml(partial);
    assert.ok(out.startsWith('<script'));
    assert.ok(out.endsWith(partial));
  });
});

describe('THEME_SCRIPT', () => {
  it('marca el tema efectivo inicial (guardado o sistema)', () => {
    assert.equal(bootTheme({ stored: 'dark' }).attrs['data-prx-theme'], 'dark');
    assert.equal(bootTheme({ stored: 'light', prefersDark: true }).attrs['data-prx-theme'], 'light');
    assert.equal(bootTheme({ stored: 'auto', prefersDark: true }).attrs['data-prx-theme'], 'dark');
    assert.equal(bootTheme({ prefersDark: false }).attrs['data-prx-theme'], 'light');
  });

  it('un clic en el botón de tema alterna claro/oscuro sin abrir menú', () => {
    const run = bootTheme({ stored: 'light' });
    const event = run.click(run.themeButton);
    assert.equal(event.prevented, true);
    assert.equal(event.stopped, true);
    assert.equal(run.storage[THEME_STORAGE_KEY], 'dark');
    assert.equal(run.storage['keystatic-root-color-scheme'], 'dark');
    assert.equal(run.attrs['data-prx-theme'], 'dark');
    assert.equal(run.classes.has('kui-scheme--dark'), true);
    assert.equal(run.classes.has('kui-scheme--light'), false);

    const again = run.click(run.themeButton);
    assert.equal(again.prevented, true);
    assert.equal(run.storage[THEME_STORAGE_KEY], 'light');
    assert.equal(run.attrs['data-prx-theme'], 'light');
    assert.equal(run.classes.has('kui-scheme--light'), true);
    assert.equal(run.classes.has('kui-scheme--dark'), false);
  });

  it('desde auto toma el tema del sistema y pasa al opuesto', () => {
    const run = bootTheme({ stored: 'auto', prefersDark: true });
    run.click(run.themeButton);
    assert.equal(run.storage[THEME_STORAGE_KEY], 'light');
    assert.equal(run.attrs['data-prx-theme'], 'light');
  });

  it('ignora clics de otros controles', () => {
    const run = bootTheme({ stored: 'light' });
    const event = run.click({
      closest() {
        return null;
      },
    });
    assert.equal(event.prevented, false);
    assert.equal(run.storage[THEME_STORAGE_KEY], 'light');
  });
});
