/**
 * site/src/lib/cmsPalette.ts — T9 (S5 de odd/tasks/prixline-cms-ux)
 *
 * Hoja de paleta del CMS y su inyección en el HTML de /keystatic.
 *
 * Por qué existe: Keystatic 0.6.9 NO expone theming — 0 variables CSS en
 * todo @keystatic/core/dist y estilos Emotion con clases hasheadas (Log
 * L4 de la feature doc). La única superficie oficial es ui.brand; el resto
 * se recolorea con una hoja propia inyectada por el middleware sobre
 * selectores ESTRUCTURALES estables (<nav>, aria-current, body, header,
 * button, a) — nunca clases hasheadas como ancla única (se romperían en
 * cada upgrade; T10 declara ese re-check como deuda).
 *
 * Paleta: idéntica a site/src/styles/global.css (navy #12314f, navy-deep
 * #0c2339, oro #c8a24a, fondo #f7f8fa, texto #1b2733, muted #5b6773).
 */

export const PALETTE_STYLE_ID = 'prixline-cms-palette';

/**
 * Selectores estructurales (inmunes al hash de Emotion):
 *  - nav            → sidebar real de Keystatic (keystar-ui-nav-list
 *                     renderiza un <nav>); su item activo lleva
 *                     aria-current (16 usos en el bundle).
 *  - body/main      → fondo de la app.
 *  - header         → barra superior si existe (si no, la regla no hace
 *                     daño).
 *  - a/button       → acentos (enlaces y foco) en oro.
 * Si el selector no existe en una versión futura, la regla se ignora: el
 * fallo es silencioso y degradado, nunca roto.
 */
export const CMS_PALETTE_CSS = `
/* Paleta Prixline para el admin de Keystatic (T9, S5) — el id de la
   hoja lo pone injectPaletteHtml, no el CSS.
   Variables --prx-* con variante clara/oscura: los colores propios del CMS
   (panel, editor, etc.) se adaptan al esquema sin tapar texto. */
:root {
  --prx-bg: #f7f8fa;
  --prx-surface: #ffffff;
  --prx-surface-soft: #f4f6f9;
  --prx-text: #1b2733;
  --prx-muted: #5b6773;
  --prx-heading: #12314f;
  --prx-border: #dde3ea;
  --prx-border-strong: #cfd6df;
  --prx-accent: #c8a24a;
  --prx-accent-soft: #fff8e8;
  --prx-link: #12314f;
  --prx-link-hover: #8a6b1f;
  --prx-nav-bg: #0c2339;
  --prx-nav-border: #12314f;
  --prx-nav-text: #c7d2dc;
  --prx-nav-active: #c8a24a;
  --prx-status-bg: #e8f5ee;
  --prx-status-text: #17623c;
  --prx-danger-bg: #fdecea;
  --prx-danger-text: #9b1c1c;
  --prx-warn-bg: #fff6e5;
  --prx-warn-border: #e6c36a;
  --prx-warn-text: #7a5b14;
  --prx-code-bg: rgba(0, 0, 0, 0.06);
}
html[data-prx-theme="dark"],
html.kui-scheme--dark {
  --prx-bg: #101923;
  --prx-surface: #172330;
  --prx-surface-soft: #1c2b3b;
  --prx-text: #e8eef4;
  --prx-muted: #a8b6c4;
  --prx-heading: #f2f6fa;
  --prx-border: #2a3b4d;
  --prx-border-strong: #3a4e63;
  --prx-accent: #d5b25c;
  --prx-accent-soft: #332b18;
  --prx-link: #e4c97a;
  --prx-link-hover: #ffffff;
  --prx-nav-bg: #0a1927;
  --prx-nav-border: #1c2b3b;
  --prx-nav-text: #d3dee8;
  --prx-nav-active: #d5b25c;
  --prx-status-bg: #15351f;
  --prx-status-text: #8fe0a8;
  --prx-danger-bg: #3a1a1b;
  --prx-danger-text: #ffb3b3;
  --prx-warn-bg: #3a2e16;
  --prx-warn-border: #8a6d2f;
  --prx-warn-text: #f0d58a;
  --prx-code-bg: rgba(255, 255, 255, 0.12);
}

body {
  background-color: var(--prx-bg) !important;
  color: var(--prx-text) !important;
}

/* Sidebar: navy profundo con texto claro, acentos en oro. Se acota al
   sidebar real (contiene el enlace al Panel /keystatic) para NO pintar de
   navy los <nav> de breadcrumbs de las fichas. */
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) {
  background-color: var(--prx-nav-bg) !important;
  border-right-color: var(--prx-nav-border) !important;
}
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) a,
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) button,
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) [role="link"] {
  color: var(--prx-nav-text) !important;
}
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) a:hover,
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) button:hover {
  color: #ffffff !important;
}
/* Item activo (aria-current) en oro — el gancho estable del bundle. */
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) a[aria-current],
:is(nav:has(a[href="/keystatic"]), nav:has(a[href="/keystatic/"])) [aria-current] {
  color: var(--prx-nav-active) !important;
  box-shadow: inset 3px 0 0 0 var(--prx-accent);
}

/* Breadcrumbs (PageHeader): superficie del header, sin fondo navy. */
header nav {
  background-color: transparent !important;
  border-color: transparent !important;
}
header nav a,
header nav [role="link"],
header nav li,
header nav li span {
  color: var(--prx-heading) !important;
}
header nav [aria-current] {
  color: var(--prx-muted) !important;
  box-shadow: none !important;
}

/* Barra superior si el DOM la expone como <header>. */
header {
  background-color: var(--prx-surface) !important;
  border-bottom-color: var(--prx-border) !important;
  color: var(--prx-heading) !important;
}

/* Acentos: enlaces y foco visible en oro. */
main a {
  color: var(--prx-link) !important;
}
main a:hover {
  color: var(--prx-link-hover) !important;
}
:focus-visible {
  outline-color: var(--prx-accent) !important;
}

/* Botón de tema: un clic alterna claro/oscuro; ícono propio según el
   esquema efectivo (data-prx-theme lo mantiene el script de tema). */
html[data-prx-theme] [aria-label="theme"] svg {
  display: none !important;
}
html[data-prx-theme] [aria-label="theme"]::before {
  content: "";
  display: inline-block;
  width: 18px;
  height: 18px;
  background-color: currentColor;
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
}
html[data-prx-theme="light"] [aria-label="theme"]::before {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='4'/%3E%3Cpath d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='4'/%3E%3Cpath d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41'/%3E%3C/svg%3E");
}
html[data-prx-theme="dark"] [aria-label="theme"]::before {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'/%3E%3C/svg%3E");
}

/* S6: la fila del selector de rama + menú git del sidebar no aporta al
   flujo Prixline (se guarda directo en main). Ancla estructural: el
   Combobox lleva aria-label localizado "Rama actual" (locale es-ES
   fijado en keystatic.config.ts — si cambia el locale, actualizar).
   La guarda :not(:has(nav)) acota la regla a la FILA: cualquier
   contenedor que además incluya el <nav> del sidebar queda excluido.
   display:none (no visibility) para no dejar hueco. */
div:not(:has(nav)):has([aria-label="Rama actual"]) {
  display: none !important;
}

/* Editor visual del cuerpo (fase prixline-cms-rich-editor): replica la prosa
   de la ficha del artículo dentro del campo Cuerpo del contenido. */
.prx-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  max-width: 100%;
}
.prx-editor__label {
  font-weight: 700;
  font-size: 15px;
  color: var(--prx-heading);
}
.prx-editor__hint {
  margin: 0;
  font-size: 12px;
  color: var(--prx-muted);
  line-height: 1.4;
}
.prx-editor__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--prx-border-strong);
  border-bottom: 0;
  border-radius: 8px 8px 0 0;
  background: var(--prx-surface-soft);
}
.prx-editor__toolbar button {
  padding: 4px 8px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 6px;
  background: var(--prx-surface);
  color: var(--prx-heading);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
}
.prx-editor__toolbar button:hover {
  border-color: var(--prx-accent);
  color: var(--prx-heading);
}
.prx-editor__toolbar button.is-active {
  border-color: var(--prx-accent);
  background: var(--prx-accent-soft);
  color: var(--prx-heading);
}
.prx-editor__icons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex-basis: 100%;
  padding-top: 6px;
  margin-top: 2px;
  border-top: 1px solid var(--prx-border);
}
.prx-editor__toolbar .prx-editor__icons button {
  padding: 2px 6px;
  font-size: 17px;
  font-weight: 400;
  line-height: 1.3;
}
.prx-editor__surface {
  min-height: 320px;
  padding: 16px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 0 0 8px 8px;
  background: var(--prx-surface);
  color: var(--prx-text);
  font-size: 15px;
  line-height: 1.6;
  outline: none;
  overflow-wrap: anywhere;
}
.prx-editor__surface:focus {
  border-color: var(--prx-accent);
  box-shadow: 0 0 0 2px rgba(200, 162, 74, 0.22);
}
.prx-editor__surface p { margin: 0 0 12px; }
.prx-editor__surface h1,
.prx-editor__surface h2,
.prx-editor__surface h3,
.prx-editor__surface h4 {
  margin: 18px 0 8px;
  color: var(--prx-heading);
  line-height: 1.2;
}
.prx-editor__surface h2 { font-size: 22px; }
.prx-editor__surface h3 { font-size: 18px; }
.prx-editor__surface ul,
.prx-editor__surface ol { margin: 0 0 12px; padding-left: 22px; }
.prx-editor__surface li { margin-bottom: 6px; }
.prx-editor__surface a { color: var(--prx-link); text-decoration: underline; }
.prx-editor__surface img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 12px 0;
  border-radius: 8px;
}
.prx-editor__surface figure { margin: 12px 0; }
.prx-editor__surface iframe {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  height: auto;
  margin: 12px 0;
  border: 0;
  border-radius: 8px;
}
.prx-editor__surface blockquote {
  margin: 12px 0;
  padding: 6px 12px;
  border-left: 3px solid var(--prx-accent);
  background: var(--prx-surface-soft);
  color: var(--prx-muted);
}
.prx-editor__source {
  width: 100%;
  min-height: 320px;
  padding: 12px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 0 0 8px 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.45;
  color: var(--prx-text);
  background: var(--prx-surface);
  resize: vertical;
  box-sizing: border-box;
}
.prx-editor__source:focus {
  border-color: var(--prx-accent);
  outline: none;
}

/* Campo Categorías (modal de gestión) — misma paleta clara/oscura. */
.prx-cats {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}
.prx-cats__label {
  font-weight: 700;
  font-size: 15px;
  color: var(--prx-heading);
}
.prx-cats__hint {
  margin: 0;
  font-size: 12px;
  color: var(--prx-muted);
  line-height: 1.4;
}
.prx-cats__selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 24px;
}
.prx-cats__chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border: 1px solid var(--prx-accent);
  border-radius: 999px;
  background: var(--prx-accent-soft);
  color: var(--prx-heading);
  font-size: 12px;
  font-weight: 600;
}
.prx-cats__empty {
  font-size: 12px;
  color: var(--prx-muted);
}
.prx-cats__open,
.prx-cats__btn {
  align-self: flex-start;
  padding: 6px 12px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 6px;
  background: var(--prx-surface);
  color: var(--prx-heading);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.prx-cats__open:hover,
.prx-cats__btn:hover {
  border-color: var(--prx-accent);
}
.prx-cats__btn.is-primary {
  background: #12314f;
  border-color: #12314f;
  color: #ffffff;
}
.prx-cats__btn.is-primary:hover {
  background: #0c2339;
}
.prx-cats__btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.prx-modal {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(6, 16, 28, 0.55);
}
.prx-modal__card {
  width: min(560px, 100%);
  max-height: min(85vh, 720px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--prx-border-strong);
  border-radius: 12px;
  background: var(--prx-surface);
  color: var(--prx-text);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
}
.prx-modal__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--prx-border);
}
.prx-modal__title {
  margin: 0;
  font-size: 18px;
  color: var(--prx-heading);
}
.prx-modal__close {
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--prx-muted);
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}
.prx-modal__close:hover {
  color: var(--prx-heading);
}
.prx-modal__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 18px;
  overflow: auto;
}
.prx-modal__loading {
  margin: 0;
  padding: 18px;
  color: var(--prx-muted);
}
.prx-modal__error {
  margin: 0;
  padding: 10px 18px;
  background: var(--prx-danger-bg);
  color: var(--prx-danger-text);
  font-size: 13px;
}
.prx-cats__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.prx-cats__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border: 1px solid var(--prx-border);
  border-radius: 8px;
  background: var(--prx-surface-soft);
}
.prx-cats__check {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 14px;
  cursor: pointer;
}
.prx-cats input[type="checkbox"] {
  accent-color: var(--prx-accent);
}
.prx-cats__usage {
  color: var(--prx-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.prx-cats__usage.is-used {
  color: var(--prx-heading);
}
.prx-cats__remove {
  padding: 4px 8px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 6px;
  background: var(--prx-surface);
  color: var(--prx-danger-text);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.prx-cats__remove:disabled {
  opacity: 0.5;
  color: var(--prx-muted);
  cursor: not-allowed;
}
.prx-cats__add {
  display: flex;
  gap: 8px;
}
.prx-cats__input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--prx-border-strong);
  border-radius: 6px;
  background: var(--prx-surface);
  color: var(--prx-text);
  font: inherit;
  font-size: 13px;
}
.prx-cats__input::placeholder {
  color: var(--prx-muted);
}
.prx-modal__foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid var(--prx-border);
}
`.trim();

/**
 * ¿Esta respuesta debe recibir la hoja? Sólo el HTML renderizado de
 * /keystatic* (200 + text/html). La API (/api/keystatic/*), redirecciones
 * y el resto del sitio quedan intactos.
 */
export function shouldInjectPalette(
  pathname: string,
  status: number,
  contentType: string | null,
): boolean {
  return (
    pathname.startsWith('/keystatic') &&
    status === 200 &&
    (contentType ?? '').includes('text/html')
  );
}

/**
 * Inserción idempotente de la hoja. Sin <head>/<body> (HTML parcial) se
 * prepende; con <head> va dentro de él.
 */
export function injectPaletteHtml(html: string): string {
  if (html.includes(PALETTE_STYLE_ID)) return html;
  const style = `<style id="${PALETTE_STYLE_ID}">${CMS_PALETTE_CSS}</style>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${style}\n</head>`);
  }
  return style + html;
}
