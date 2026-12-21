// site/src/lib/cmsDashboard.test.mjs — fase prixline-cms-dashboard
// Inyección idempotente del panel informativo del dashboard de Keystatic.
// Run: node --test site/src/lib/cmsDashboard.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CMS_DASHBOARD_CSS,
  CMS_DASHBOARD_SCRIPT,
  DASHBOARD_SCRIPT_ID,
  DASHBOARD_STYLE_ID,
  injectDashboardHtml,
  withUtf8HtmlHeaders,
} from './cmsDashboard.ts';

const PAGE = '<!doctype html><html><head><title>x</title></head><body><div id="root"></div></body></html>';

describe('injectDashboardHtml', () => {
  it('inyecta estilo y script una sola vez en el head', () => {
    const once = injectDashboardHtml(PAGE);
    assert.ok(once.includes(`id="${DASHBOARD_STYLE_ID}"`));
    assert.ok(once.includes(`id="${DASHBOARD_SCRIPT_ID}"`));
    assert.ok(once.indexOf(DASHBOARD_STYLE_ID) < once.indexOf('</head>'));
    assert.equal(injectDashboardHtml(once), once);
  });

  it('tolera HTML sin </head> (prepend) e idempotencia', () => {
    const partial = '<div id="root"></div>';
    const out = injectDashboardHtml(partial);
    assert.ok(out.includes(`<meta charset="utf-8">`));
    assert.ok(out.includes(`<style id="${DASHBOARD_STYLE_ID}">`));
    assert.ok(out.indexOf('charset="utf-8"') < out.indexOf(DASHBOARD_STYLE_ID));
    assert.equal(injectDashboardHtml(out), out);
  });

  it('no duplica meta charset si el HTML ya lo declara', () => {
    const withMeta = '<html><head><meta charset="utf-8"></head><body></body></html>';
    const out = injectDashboardHtml(withMeta);
    assert.equal((out.match(/charset=/gi) || []).length, 1);
  });
});

describe('withUtf8HtmlHeaders', () => {
  it('agrega charset=utf-8 si falta (caso real: shell de Keystatic)', () => {
    const out = withUtf8HtmlHeaders(new Headers({ 'content-type': 'text/html' }));
    assert.equal(out.get('content-type'), 'text/html; charset=utf-8');
    const empty = withUtf8HtmlHeaders(new Headers());
    assert.equal(empty.get('content-type'), 'text/html; charset=utf-8');
  });

  it('no toca un content-type que ya trae charset', () => {
    const out = withUtf8HtmlHeaders(new Headers({ 'content-type': 'text/html; charset=utf-8' }));
    assert.equal(out.get('content-type'), 'text/html; charset=utf-8');
  });
});

describe('CMS_DASHBOARD_SCRIPT / CSS', () => {
  it('el script no rompe el <script> anfitrión y consulta el resumen propio', () => {
    assert.ok(!CMS_DASHBOARD_SCRIPT.includes('</script'));
    assert.ok(CMS_DASHBOARD_SCRIPT.includes('/api/keystatic/summary'));
    assert.ok(CMS_DASHBOARD_SCRIPT.includes("'/keystatic'"));
    assert.ok(CMS_DASHBOARD_SCRIPT.includes('prx-dashboard-info'));
  });

  it('el CSS estiliza el panel inyectado con la paleta Prixline', () => {
    assert.ok(CMS_DASHBOARD_CSS.includes('.prx-dash'));
    assert.ok(CMS_DASHBOARD_CSS.includes('#12314f'));
    assert.ok(CMS_DASHBOARD_CSS.includes('#c8a24a'));
  });

  it('el mensaje de token ausente es explícito', () => {
    assert.ok(CMS_DASHBOARD_SCRIPT.includes('KEYSTATIC_GITHUB_SERVICE_TOKEN'));
  });

  it('incluye el botón flotante Volver a la web', () => {
    assert.ok(CMS_DASHBOARD_SCRIPT.includes('prx-back-to-site'));
    assert.ok(CMS_DASHBOARD_SCRIPT.includes('Volver a la web'));
    assert.ok(CMS_DASHBOARD_CSS.includes('.prx-back'));
  });

  it('tiene reglas de UI para móviles', () => {
    assert.ok(CMS_DASHBOARD_CSS.includes('@media (max-width: 720px)'));
    assert.ok(CMS_DASHBOARD_CSS.includes('grid-template-columns: repeat(2'));
  });
});
