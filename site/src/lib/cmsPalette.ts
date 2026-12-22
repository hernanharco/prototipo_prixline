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
   hoja lo pone injectPaletteHtml, no el CSS. */
:root { color-scheme: light; }

body {
  background-color: #f7f8fa !important;
  color: #1b2733 !important;
}

/* Sidebar: navy profundo con texto claro, acentos en oro. */
nav {
  background-color: #0c2339 !important;
  border-right-color: #12314f !important;
}
nav a,
nav button,
nav [role="link"] {
  color: #c7d2dc !important;
}
nav a:hover,
nav button:hover {
  color: #ffffff !important;
}
/* Item activo (aria-current) en oro — el gancho estable del bundle. */
nav a[aria-current],
nav [aria-current] {
  color: #c8a24a !important;
  box-shadow: inset 3px 0 0 0 #c8a24a;
}

/* Barra superior si el DOM la expone como <header>. */
header {
  background-color: #ffffff !important;
  border-bottom-color: #dde3ea !important;
  color: #12314f !important;
}

/* Acentos: enlaces y foco visible en oro. */
main a {
  color: #12314f !important;
}
main a:hover {
  color: #8a6b1f !important;
}
:focus-visible {
  outline-color: #c8a24a !important;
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
  color: #12314f;
}
.prx-editor__hint {
  margin: 0;
  font-size: 12px;
  color: #5b6773;
  line-height: 1.4;
}
.prx-editor__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
  border: 1px solid #cfd6df;
  border-bottom: 0;
  border-radius: 8px 8px 0 0;
  background: #f4f6f9;
}
.prx-editor__toolbar button {
  padding: 4px 8px;
  border: 1px solid #cfd6df;
  border-radius: 6px;
  background: #ffffff;
  color: #12314f;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
}
.prx-editor__toolbar button:hover {
  border-color: #c8a24a;
  color: #0c2339;
}
.prx-editor__toolbar button.is-active {
  border-color: #c8a24a;
  background: #fff8e8;
  color: #0c2339;
}
.prx-editor__icons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex-basis: 100%;
  padding-top: 6px;
  margin-top: 2px;
  border-top: 1px solid #dde3ea;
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
  border: 1px solid #cfd6df;
  border-radius: 0 0 8px 8px;
  background: #ffffff;
  color: #1b2733;
  font-size: 15px;
  line-height: 1.6;
  outline: none;
  overflow-wrap: anywhere;
}
.prx-editor__surface:focus {
  border-color: #c8a24a;
  box-shadow: 0 0 0 2px rgba(200, 162, 74, 0.22);
}
.prx-editor__surface p { margin: 0 0 12px; }
.prx-editor__surface h1,
.prx-editor__surface h2,
.prx-editor__surface h3,
.prx-editor__surface h4 {
  margin: 18px 0 8px;
  color: #12314f;
  line-height: 1.2;
}
.prx-editor__surface h2 { font-size: 22px; }
.prx-editor__surface h3 { font-size: 18px; }
.prx-editor__surface ul,
.prx-editor__surface ol { margin: 0 0 12px; padding-left: 22px; }
.prx-editor__surface li { margin-bottom: 6px; }
.prx-editor__surface a { color: #12314f; text-decoration: underline; }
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
  border-left: 3px solid #c8a24a;
  background: #f7f8fa;
  color: #5b6773;
}
.prx-editor__source {
  width: 100%;
  min-height: 320px;
  padding: 12px;
  border: 1px solid #cfd6df;
  border-radius: 0 0 8px 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.45;
  color: #1b2733;
  background: #ffffff;
  resize: vertical;
  box-sizing: border-box;
}
.prx-editor__source:focus {
  border-color: #c8a24a;
  outline: none;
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
