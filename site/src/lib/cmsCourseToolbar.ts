/**
 * site/src/lib/cmsCourseToolbar.ts — barra de escritura contextual del CMS.
 *
 * Una sola barra flotante (no una por textarea) que aparece al enfocar los
 * campos multilínea de Cursos y actúa sobre el campo activo:
 *   - `Presentación` / `Destinatarios`: Nuevo párrafo.
 *   - `Temarios`: Nuevo párrafo, Viñeta (–), Tema, Módulo.
 *   - `Objetivos` / `Modalidades y condiciones`: Nuevo párrafo, Viñeta.
 * Respeta el formato de texto plano que renderiza la ficha pública (líneas
 * con – se muestran como viñetas; Tema/Módulo/Unidad como títulos).
 */

import { EDITOR_ICON_CHOICES } from './editorIcons.ts';

export const COURSE_TOOLBAR_STYLE_ID = 'prixline-cms-course-toolbar-style';
export const COURSE_TOOLBAR_SCRIPT_ID = 'prixline-cms-course-toolbar';

export const COURSE_TOOLBAR_CSS = `
.prx-course-toolbar {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 900;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  max-width: calc(100vw - 32px);
  padding: 8px 10px;
  border: 1px solid var(--prx-border-strong, #cfd6df);
  border-radius: 10px;
  background: var(--prx-surface, #ffffff);
  color: var(--prx-text, #1b2733);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
  font-size: 12px;
}
.prx-course-toolbar[hidden] {
  display: none !important;
}
.prx-course-toolbar__label {
  margin-right: 2px;
  color: var(--prx-heading, #12314f);
  font-weight: 700;
  white-space: nowrap;
}
.prx-course-toolbar button {
  padding: 4px 8px;
  border: 1px solid var(--prx-border-strong, #cfd6df);
  border-radius: 6px;
  background: var(--prx-surface, #ffffff);
  color: var(--prx-heading, #12314f);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
}
.prx-course-toolbar button:hover {
  border-color: var(--prx-accent, #c8a24a);
}
.prx-course-toolbar__icons {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--prx-border-strong, #cfd6df);
  border-radius: 10px;
  background: var(--prx-surface, #ffffff);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
}
.prx-course-toolbar__icons[hidden] {
  display: none !important;
}
.prx-course-toolbar__icons button {
  padding: 4px 6px;
  font-size: 17px;
  font-weight: 400;
  line-height: 1.2;
}
@media (max-width: 720px) {
  .prx-course-toolbar {
    right: 10px;
    bottom: 64px;
  }
}
`.trim();

export const COURSE_TOOLBAR_SCRIPT = `(function () {
  if (window.__prxCourseToolbarInstalled) return;
  window.__prxCourseToolbarInstalled = true;
  var BAR_ID = 'prx-course-toolbar';
  var ICONS = ${JSON.stringify(EDITOR_ICON_CHOICES)};
  var RULES = [
    { key: 'syllabus', match: 'temarios', label: 'Temarios' },
    { key: 'objectives', match: 'objetivos', label: 'Objetivos' },
    { key: 'modalities', match: 'modalidades', label: 'Modalidades y condiciones' },
    { key: 'description', match: 'presentación', label: 'Presentación' },
    { key: 'description2', match: 'presentacion', label: 'Presentación' },
    { key: 'audience', match: 'destinatarios', label: 'Destinatarios' }
  ];
  var ACTIONS = [
    { key: 'paragraph', label: '¶ Párrafo', title: 'Insertar un párrafo nuevo (línea en blanco)' },
    { key: 'bullet', label: '– Viñeta', title: 'Poner o quitar viñeta a la línea o selección' },
    { key: 'tema', label: 'Tema', title: 'Convertir la línea actual en un título Tema 1:' },
    { key: 'modulo', label: 'Módulo', title: 'Convertir la línea actual en un título Módulo 1:' },
    { key: 'unidad', label: 'Unidad', title: 'Convertir la línea actual en un título Unidad 1:' }
  ];
  var bar = null;
  var iconsPanel = null;
  var active = null;
  var rule = null;

  function isCourseEditor() {
    return (
      location.pathname.indexOf('/collection/courses/item') !== -1 ||
      location.pathname.indexOf('/collection/courses/create') !== -1
    );
  }

  function labelOf(el) {
    var label = '';
    var labelled = el.getAttribute('aria-labelledby');
    if (labelled) {
      var ids = labelled.split(/\\s+/);
      for (var i = 0; i < ids.length; i++) {
        var node = document.getElementById(ids[i]);
        if (node) label += ' ' + (node.textContent || '');
      }
    }
    if (!label && el.labels && el.labels.length) {
      for (var j = 0; j < el.labels.length; j++) label += ' ' + (el.labels[j].textContent || '');
    }
    return label.replace(/\\s+/g, ' ').trim().toLowerCase();
  }

  function ruleFor(el) {
    if (!isCourseEditor()) return null;
    var label = labelOf(el);
    if (!label) return null;
    for (var i = 0; i < RULES.length; i++) {
      if (label.indexOf(RULES[i].match) !== -1) return RULES[i];
    }
    return null;
  }

  function ensureBar() {
    if (bar && document.body.contains(bar)) return bar;
    bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.className = 'prx-course-toolbar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Herramientas de texto del curso');
    bar.hidden = true;
    var label = document.createElement('span');
    label.className = 'prx-course-toolbar__label';
    label.setAttribute('data-prx-toolbar-label', '');
    bar.appendChild(label);
    ACTIONS.forEach(function (action) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.title = action.title;
      button.setAttribute('aria-label', action.title);
      button.setAttribute('data-prx-action', action.key);
      button.addEventListener('click', function () {
        if (!active || !document.body.contains(active)) return;
        if (action.key === 'paragraph') insertParagraph(active);
        else if (action.key === 'bullet') toggleBullet(active);
        else if (action.key === 'tema') insertHeading(active, 'Tema');
        else if (action.key === 'modulo') insertHeading(active, 'Módulo');
        else if (action.key === 'unidad') insertHeading(active, 'Unidad');
      });
      bar.appendChild(button);
    });
    var iconsButton = document.createElement('button');
    iconsButton.type = 'button';
    iconsButton.textContent = 'Icono';
    iconsButton.title = 'Insertar un icono o emoji';
    iconsButton.setAttribute('aria-label', 'Insertar un icono o emoji');
    iconsButton.addEventListener('click', toggleIcons);
    bar.appendChild(iconsButton);
    iconsPanel = document.createElement('div');
    iconsPanel.className = 'prx-course-toolbar__icons';
    iconsPanel.hidden = true;
    iconsPanel.setAttribute('role', 'group');
    iconsPanel.setAttribute('aria-label', 'Iconos para insertar');
    ICONS.forEach(function (icon) {
      var iconButton = document.createElement('button');
      iconButton.type = 'button';
      iconButton.textContent = icon;
      iconButton.title = 'Insertar ' + icon;
      iconButton.setAttribute('aria-label', 'Insertar icono ' + icon);
      iconButton.addEventListener('click', function () {
        if (!active || !document.body.contains(active)) return;
        insertText(active, icon);
        iconsPanel.hidden = true;
      });
      iconsPanel.appendChild(iconButton);
    });
    bar.appendChild(iconsPanel);
    bar.addEventListener('mousedown', function (event) { event.preventDefault(); });
    document.body.appendChild(bar);
    return bar;
  }

  function toggleIcons() {
    if (!iconsPanel) return;
    iconsPanel.hidden = !iconsPanel.hidden;
  }

  function showBar(el, currentRule) {
    active = el;
    rule = currentRule;
    var node = ensureBar();
    if (iconsPanel && active !== el) iconsPanel.hidden = true;
    node.hidden = false;
    var label = node.querySelector('[data-prx-toolbar-label]');
    if (label) label.textContent = 'Editando: ' + currentRule.label;
    var buttons = node.querySelectorAll('[data-prx-action]');
    for (var i = 0; i < buttons.length; i++) buttons[i].hidden = false;
  }

  function hideBar() {
    active = null;
    rule = null;
    if (bar) bar.hidden = true;
    if (iconsPanel) iconsPanel.hidden = true;
  }

  function setValue(el, next, start, end) {
    try {
      var proto = window.HTMLTextAreaElement && window.HTMLTextAreaElement.prototype;
      var desc = proto && Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(el, next);
      else el.value = next;
    } catch (e) {
      el.value = next;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
    var restore = function () {
      try { el.setSelectionRange(start, end); } catch (e) {}
    };
    restore();
    setTimeout(restore, 0);
  }

  function replaceRange(el, text, start, end) {
    var value = el.value || '';
    var from = typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
    var to = typeof el.selectionEnd === 'number' ? el.selectionEnd : from;
    var next = value.slice(0, from) + text + value.slice(to);
    var cursor = typeof start === 'number' ? start : from + text.length;
    var cursorEnd = typeof end === 'number' ? end : cursor;
    setValue(el, next, cursor, cursorEnd);
  }

  function insertText(el, text) {
    replaceRange(el, text);
  }

  function insertParagraph(el) {
    replaceRange(el, '\\n\\n', (el.selectionStart || 0) + 2, (el.selectionStart || 0) + 2);
  }

  function lineBounds(el) {
    var value = el.value || '';
    var start = typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
    var end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    var lineStart = start === 0 ? 0 : value.lastIndexOf('\\n', start - 1) + 1;
    var lineEnd = value.indexOf('\\n', end);
    if (lineEnd === -1) lineEnd = value.length;
    return { value: value, lineStart: lineStart, lineEnd: lineEnd };
  }

  function toggleBullet(el) {
    var bounds = lineBounds(el);
    var block = bounds.value.slice(bounds.lineStart, bounds.lineEnd);
    if (!block.trim()) {
      var at = bounds.lineStart;
      replaceRange(el, '– ', at + 2, at + 2);
      return;
    }
    var lines = block.split('\\n');
    var nonEmpty = lines.filter(function (line) { return line.trim() !== ''; });
    var allBullet = nonEmpty.every(function (line) { return /^\\s*[–•-]\\s*/.test(line); });
    var next = lines.map(function (line) {
      if (!line.trim()) return line;
      if (allBullet) return line.replace(/^(\\s*)[–•-]\\s*/, '$1');
      if (/^\\s*[–•-]\\s*/.test(line)) return line;
      return '– ' + line.replace(/^\\s+/, '');
    }).join('\\n');
    setValue(
      el,
      bounds.value.slice(0, bounds.lineStart) + next + bounds.value.slice(bounds.lineEnd),
      bounds.lineStart,
      bounds.lineStart + next.length
    );
  }

  function insertHeading(el, name) {
    var bounds = lineBounds(el);
    var line = bounds.value.slice(bounds.lineStart, bounds.lineEnd).trim();
    line = line.replace(/^[–•-]\\s*/, '');
    var existing = /^(?:tema|m[oó]dulo|unidad)\\s*(\\d*)\\s*:\\s*/i.exec(line);
    var number = existing && existing[1] ? existing[1] : '1';
    line = line.replace(/^(?:tema|m[oó]dulo|unidad)\\s*\\d*\\s*:\\s*/i, '');
    line = line.replace(/^[–•-]\\s*/, '').trim();
    var nextLine = name + ' ' + number + ':' + (line ? ' ' + line : '');
    setValue(
      el,
      bounds.value.slice(0, bounds.lineStart) + nextLine + bounds.value.slice(bounds.lineEnd),
      bounds.lineStart + nextLine.length,
      bounds.lineStart + nextLine.length
    );
  }

  document.addEventListener('focusin', function (event) {
    var target = event && event.target;
    if (!target || target.tagName !== 'TEXTAREA') return;
    var currentRule = ruleFor(target);
    if (currentRule) showBar(target, currentRule);
    else hideBar();
  }, true);

  document.addEventListener('focusout', function (event) {
    var target = event && event.target;
    if (target !== active) return;
    setTimeout(function () {
      if (document.activeElement === active) return;
      hideBar();
    }, 0);
  }, true);

  setInterval(function () {
    if (!active) return;
    if (!document.body.contains(active) || !isCourseEditor()) hideBar();
  }, 700);
})();`;

export function injectCourseToolbarHtml(html: string): string {
  if (html.includes(COURSE_TOOLBAR_SCRIPT_ID)) return html;
  const snippet =
    `<style id="${COURSE_TOOLBAR_STYLE_ID}">${COURSE_TOOLBAR_CSS}</style>\n` +
    `<script id="${COURSE_TOOLBAR_SCRIPT_ID}">${COURSE_TOOLBAR_SCRIPT}</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return snippet + html;
}
