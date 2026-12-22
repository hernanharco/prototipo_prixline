/**
 * site/src/lib/cmsDashboard.ts — fase prixline-cms-dashboard
 *
 * Panel informativo para el dashboard de Keystatic (`/keystatic`), inyectado
 * por el middleware en el HTML igual que la paleta (`cmsPalette.ts`), porque
 * Keystatic 0.6.9 no permite personalizar el dashboard por config.
 *
 * Muestra (solo en la ruta del Panel, SPA-aware):
 *  - estado de conexión con GitHub (si falta KEYSTATIC_GITHUB_SERVICE_TOKEN
 *    lo dice explícitamente en vez de dejar colecciones vacías),
 *  - conteos reales (posts, cursos, páginas, ajustes, imágenes) vía
 *    `GET /api/keystatic/summary`,
 *  - último commit de `main`,
 *  - guía de qué edita cada sección con enlaces directos.
 */
export const DASHBOARD_STYLE_ID = 'prixline-cms-dashboard-style';
export const DASHBOARD_SCRIPT_ID = 'prixline-cms-dashboard-script';

export const CMS_DASHBOARD_CSS = `
.prx-dash {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: var(--prx-text);
  font-size: 13px;
  line-height: 1.45;
}
.prx-dash__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.prx-dash h2 {
  margin: 0;
  font-size: 20px;
  color: var(--prx-heading);
}
.prx-dash__sub {
  margin: 3px 0 0;
  color: var(--prx-muted);
  font-size: 13px;
}
.prx-dash__status {
  font-size: 12px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--prx-status-bg);
  color: var(--prx-status-text);
  white-space: nowrap;
}
.prx-dash__status--err {
  background: var(--prx-danger-bg);
  color: var(--prx-danger-text);
}
.prx-dash__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}
.prx-dash__stat {
  background: var(--prx-surface);
  border: 1px solid var(--prx-border);
  border-radius: 10px;
  padding: 12px 14px;
}
.prx-dash__stat strong {
  display: block;
  font-size: 25px;
  line-height: 1.15;
  color: var(--prx-heading);
}
.prx-dash__stat span {
  color: var(--prx-muted);
  font-size: 12px;
}
.prx-dash__card {
  background: var(--prx-surface);
  border: 1px solid var(--prx-border);
  border-radius: 10px;
  padding: 12px 14px;
}
.prx-dash__commit {
  margin: 0;
  color: var(--prx-muted);
}
.prx-dash__commit strong {
  color: var(--prx-heading);
}
.prx-dash__alert {
  background: var(--prx-warn-bg);
  border: 1px solid var(--prx-warn-border);
  color: var(--prx-warn-text);
  border-radius: 10px;
  padding: 12px 14px;
}
.prx-dash__alert code {
  background: var(--prx-code-bg);
  border-radius: 4px;
  padding: 1px 4px;
}
.prx-dash h3 {
  margin: 6px 0 0;
  font-size: 12px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--prx-heading);
}
.prx-dash__guide {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.prx-dash__guide a {
  display: block;
  text-decoration: none;
  background: var(--prx-surface);
  border: 1px solid var(--prx-border);
  border-radius: 10px;
  padding: 10px 12px;
}
.prx-dash__guide a:hover {
  border-color: var(--prx-accent);
}
.prx-dash__guide strong {
  display: block;
  color: var(--prx-heading);
  font-size: 13px;
  margin-bottom: 2px;
}
.prx-dash__guide span {
  color: var(--prx-muted);
  font-size: 12px;
}
.prx-dash, .prx-dash *, .prx-back { box-sizing: border-box; }
.prx-dash { max-width: 100%; min-width: 0; }
.prx-dash__commit, .prx-dash__alert, .prx-dash__guide span { overflow-wrap: anywhere; }

/* Botón flotante para volver a la web pública (desde cualquier pantalla del CMS). */
.prx-back {
  position: fixed;
  left: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-radius: 999px;
  background: #12314f;
  color: #ffffff !important;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  text-decoration: none;
  border: 1px solid #c8a24a;
  box-shadow: 0 6px 18px rgba(12, 35, 57, 0.28);
}
.prx-back:hover { background: #0c2339; color: #ffffff !important; }

/* UI móvil: panel en una columna, métricas en 2 columnas y botón compacto. */
@media (max-width: 720px) {
  .prx-dash { gap: 12px; }
  .prx-dash h2 { font-size: 18px; }
  .prx-dash__head { align-items: flex-start; }
  .prx-dash__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .prx-dash__stat { padding: 10px 12px; }
  .prx-dash__stat strong { font-size: 21px; }
  .prx-dash__guide { grid-template-columns: 1fr; gap: 8px; }
  .prx-back {
    left: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    padding: 8px 12px;
    font-size: 12px;
  }
}
`.trim();

export const CMS_DASHBOARD_SCRIPT = `(function () {
  if (window.__prxDashboardInstalled) return;
  window.__prxDashboardInstalled = true;
  var PANEL_ID = 'prx-dashboard-info';
  var isDash = function () {
    return location.pathname === '/keystatic' || location.pathname === '/keystatic/';
  };
  var mk = function (tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };
  var fmtDate = function (iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
    } catch (e) {
      return iso;
    }
  };
  var GUIDE = [
    ['/keystatic/singleton/nav', 'Navegación (cabecera y pie)', 'Marca, menú superior, botón de contacto y pie.'],
    ['/keystatic/singleton/home', 'Cabecera de la portada', 'Texto superior, título, apoyo y botones principales.'],
    ['/keystatic/singleton/homeTrust', 'Banda de datos', 'Etiquetas y detalles de la banda 2012 · 813 · 11.'],
    ['/keystatic/singleton/homeLatest', 'Últimos artículos', 'Textos de la sección de últimos artículos.'],
    ['/keystatic/singleton/homeCourses', 'Cursos destacados', 'Textos de la sección de cursos de la portada.'],
    ['/keystatic/singleton/homeYoutube', 'Banda de YouTube', 'Textos de la banda de vídeos.'],
    ['/keystatic/singleton/homePractices', 'Prácticas', 'Textos de la sección de prácticas en la portada.'],
    ['/keystatic/singleton/homeCommunity', 'Comunidad', 'Textos de la sección de comunidad.'],
    ['/keystatic/singleton/site', 'Datos del sitio', 'Eslogan y datos del directo de YouTube.'],
    ['/keystatic/collection/posts', 'Entradas del blog', 'Artículos: título, fecha, categorías, extracto, miniatura y vídeo.'],
    ['/keystatic/collection/courses', 'Cursos', 'Título, familia, presentación, temarios, destinatarios, objetivos y modalidades.'],
    ['/keystatic/collection/pages', 'Páginas', 'Prácticas y contacto: copy y metadatos.'],
    ['/keystatic/singleton/seo', 'SEO', 'Títulos y meta descripciones por página.'],
    ['/keystatic/singleton/social', 'Redes y canales', 'Redes y canales que se muestran en el sitio.'],
    ['/keystatic/singleton/videos', 'Vídeos de YouTube', 'Vídeos sincronizados que muestra la portada.'],
  ];
  var build = function () {
    var panel = mk('section', 'prx-dash');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-label', 'Resumen de Prixline');
    var head = mk('div', 'prx-dash__head');
    var titles = mk('div');
    titles.appendChild(mk('h2', null, 'Resumen de Prixline'));
    titles.appendChild(mk('p', 'prx-dash__sub', 'Contenido publicado y estado de la conexión con GitHub.'));
    var status = mk('span', 'prx-dash__status', 'Comprobando conexión…');
    status.setAttribute('data-prx-status', '');
    head.appendChild(titles);
    head.appendChild(status);
    panel.appendChild(head);
    var alertBox = mk('div', 'prx-dash__alert');
    alertBox.hidden = true;
    alertBox.setAttribute('data-prx-alert', '');
    panel.appendChild(alertBox);
    var stats = mk('div', 'prx-dash__stats');
    stats.setAttribute('data-prx-stats', '');
    panel.appendChild(stats);
    var commit = mk('div', 'prx-dash__card prx-dash__commit');
    commit.setAttribute('data-prx-commit', '');
    commit.appendChild(mk('span', null, 'Cargando último cambio…'));
    panel.appendChild(commit);
    panel.appendChild(mk('h3', null, 'Qué podés editar'));
    var guide = mk('ul', 'prx-dash__guide');
    GUIDE.forEach(function (item) {
      var li = mk('li');
      var link = mk('a');
      link.href = item[0];
      link.appendChild(mk('strong', null, item[1]));
      link.appendChild(mk('span', null, item[2]));
      li.appendChild(link);
      guide.appendChild(li);
    });
    panel.appendChild(guide);
    return panel;
  };
  var STATS = [
    ['posts', 'Entradas del blog'],
    ['courses', 'Cursos'],
    ['pages', 'Páginas'],
    ['settings', 'Ajustes'],
    ['media', 'Imágenes'],
  ];
  var fill = function (panel, data) {
    var status = panel.querySelector('[data-prx-status]');
    var stats = panel.querySelector('[data-prx-stats]');
    var commit = panel.querySelector('[data-prx-commit]');
    var alertBox = panel.querySelector('[data-prx-alert]');
    if (status) {
      status.textContent = 'Conexión con GitHub OK';
      status.className = 'prx-dash__status';
    }
    if (stats && data && data.counts) {
      stats.textContent = '';
      STATS.forEach(function (item) {
        var card = mk('div', 'prx-dash__stat');
        card.appendChild(mk('strong', null, data.counts[item[0]] != null ? data.counts[item[0]] : '—'));
        card.appendChild(mk('span', null, item[1]));
        stats.appendChild(card);
      });
    }
    if (commit) {
      commit.textContent = '';
      var last = data && data.lastCommit;
      if (last) {
        commit.appendChild(mk('strong', null, 'Último cambio: '));
        commit.appendChild(document.createTextNode(last.message || '(sin mensaje)'));
        var meta = [fmtDate(last.date), last.sha ? last.sha.slice(0, 7) : '', data.branch ? 'rama ' + data.branch : '']
          .filter(Boolean)
          .join(' · ');
        commit.appendChild(mk('span', null, ' — ' + meta));
      } else {
        commit.appendChild(mk('span', null, 'Todavía no hay commits en la rama.'));
      }
    }
    if (alertBox) alertBox.hidden = true;
  };
  var fail = function (panel, message) {
    var status = panel.querySelector('[data-prx-status]');
    var alertBox = panel.querySelector('[data-prx-alert]');
    var stats = panel.querySelector('[data-prx-stats]');
    var commit = panel.querySelector('[data-prx-commit]');
    if (status) {
      status.textContent = 'Sin conexión con GitHub';
      status.className = 'prx-dash__status prx-dash__status--err';
    }
    if (stats) {
      stats.textContent = '';
      STATS.forEach(function (item) {
        var card = mk('div', 'prx-dash__stat');
        card.appendChild(mk('strong', null, '—'));
        card.appendChild(mk('span', null, item[1]));
        stats.appendChild(card);
      });
    }
    if (commit) {
      commit.textContent = 'Sin último cambio disponible hasta resolver la conexión con GitHub.';
    }
    if (alertBox) {
      alertBox.hidden = false;
      alertBox.textContent = '';
      alertBox.appendChild(mk('strong', null, 'No se pudo leer el repositorio: '));
      alertBox.appendChild(mk('span', null, message || 'error desconocido'));
      if (message && message.indexOf('KEYSTATIC_GITHUB_SERVICE_TOKEN') !== -1) {
        alertBox.appendChild(document.createElement('br'));
        alertBox.appendChild(
          mk(
            'span',
            null,
            'Configurá el PAT fine-grained (Contents: Read and write) como KEYSTATIC_GITHUB_SERVICE_TOKEN en Vercel Production y redeploy.',
          ),
        );
      }
    }
  };
  var load = function (panel) {
    fetch('/api/keystatic/summary', { cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (text) {
            fail(panel, text || 'HTTP ' + res.status);
          });
        }
        return res.json().then(function (data) {
          fill(panel, data);
        });
      })
      .catch(function () {
        fail(panel, 'no se pudo contactar al servidor');
      });
  };
  var ensureBack = function () {
    if (location.pathname.indexOf('/keystatic') !== 0) return;
    if (document.getElementById('prx-back-to-site')) return;
    if (!document.body) return;
    var link = document.createElement('a');
    link.id = 'prx-back-to-site';
    link.className = 'prx-back';
    link.href = '/';
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = '← Volver a la web';
    link.setAttribute('aria-label', 'Volver a la página web (abre en una pestaña nueva)');
    document.body.appendChild(link);
  };
  var ensure = function () {
    ensureBack();
    var existing = document.getElementById(PANEL_ID);
    if (!isDash()) {
      if (existing) existing.remove();
      return;
    }
    if (existing && document.body.contains(existing)) return;
    var title = document.getElementById('page-title');
    if (!title) return;
    var header = title.closest('header');
    if (!header) return;
    var scroller = header.nextElementSibling;
    if (!scroller) return;
    var container = scroller;
    while (container.children.length === 1) container = container.children[0];
    var panel = build();
    container.insertBefore(panel, container.firstElementChild || null);
    load(panel);
  };
  setInterval(ensure, 400);
  window.addEventListener('popstate', ensure);
  document.addEventListener('click', function () { setTimeout(ensure, 60); }, true);
  ensure();
})();`;

/** Fuerza charset=utf-8 en respuestas HTML reconstruidas por el middleware. */
export function withUtf8HtmlHeaders(headers: Headers): Headers {
  const next = new Headers(headers);
  const contentType = next.get('content-type') ?? '';
  if (!/charset=/i.test(contentType)) {
    next.set('content-type', contentType ? `${contentType}; charset=utf-8` : 'text/html; charset=utf-8');
  }
  return next;
}

/** Inserción idempotente de estilo + script en el HTML de /keystatic. */
export function injectDashboardHtml(html: string): string {
  if (html.includes(DASHBOARD_SCRIPT_ID)) return html;
  const charsetMeta = /charset\s*=/i.test(html) ? '' : '<meta charset="utf-8">\n';
  const snippet =
    charsetMeta +
    `<style id="${DASHBOARD_STYLE_ID}">${CMS_DASHBOARD_CSS}</style>\n` +
    `<script id="${DASHBOARD_SCRIPT_ID}">${CMS_DASHBOARD_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
