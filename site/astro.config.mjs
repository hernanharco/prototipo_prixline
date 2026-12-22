import { fileURLToPath } from 'node:url';

import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

// T5: el admin pasa a publicarse en producción.
//
// - @keystatic/astro inyecta /keystatic (UI) y /api/keystatic (API) ambas
//   `prerender: false` (dist de @keystatic/astro@6). Sin adapter eso rompía
//   el build ([NoAdapterInstalled], verificado en T26) — por eso T26-T4
//   sólo inyectaban en dev (keystaticDevOnly). Con @astrojs/vercel@9 esas
//   rutas se despliegan como funciones serverless y el resto del sitio
//   sigue prerenderizado (output 'static' + adapter = SSR opt-in por ruta).
// - El middleware (src/middleware.ts, T3) corre en runtime en esas
//   funciones: gate authCore activo en producción. Las páginas públicas
//   lo ejecutan sólo en build (paso `public` → next() sin efectos).
// - El adapter escribe `.vercel/output` bajo ESTE root (site/); Vercel lo
//   espera en la raíz del repo, así que vercel.json lo copia tras el build.
//
import { patchKeystaticCollectionSearch } from './src/lib/keystaticUiPatch.ts';

// T26 follow-up (Option A): el plugin de @keystatic/astro resuelve
// `virtual:keystatic-config` con `this.resolve('./keystatic.config', './a')`,
// un importador relativo que Vite ancla al cwd del proceso. Con
// `astro dev --root site` lanzado desde la raíz del repo ese resolve falla
// (`Cannot find module 'virtual:keystatic-config'`) y la API inyectada
// devuelve 500. Este shim resuelve el id virtual al config real
// (site/keystatic.config.ts) con ruta absoluta, independiente del cwd.
function resolveKeystaticConfigVirtual() {
  return {
    name: 'prixline:resolve-keystatic-config-virtual',
    resolveId(id) {
      if (id === 'virtual:keystatic-config') {
        return fileURLToPath(new URL('./keystatic.config.ts', import.meta.url));
      }
      return null;
    },
  };
}

// Búsqueda de colecciones de Keystatic: el bundle 0.6.9 filtra sólo por el
// slug (item.name); este transform de Vite amplía el filtro al título y
// campos de texto de cada entrada (ver site/src/lib/keystaticUiPatch.ts).
function keystaticSearchPatch() {
  return {
    name: 'prixline:keystatic-search-by-title',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').includes('/@keystatic/core/dist/keystatic-core-ui.js')) {
        return null;
      }
      const patched = patchKeystaticCollectionSearch(code);
      return patched === code ? null : { code: patched, map: null };
    },
  };
}

// Production domain of the Prixline gift site.
// En dev, la UI de Keystatic queda en /keystatic (y su API en /api/keystatic);
// src/pages/admin/[...key].astro redirige /admin → /keystatic, y el middleware
// exige JWT de authCore salvo en /admin/login (T3/T4).
export default defineConfig({
  site: 'https://prixline.rincom.es',
  // Astro 5.18 sólo confía en el header Host/X-Forwarded-Host cuando el
  // dominio está declarado en security.allowedDomains; sin esto,
  // NodeApp.createRequest cae al fallback `https://localhost` y el origin
  // de las requests SSR (Keystatic arma el redirect_uri de GitHub con él)
  // queda mal en Vercel. Test: scripts/astro-origin.test.ts.
  security: {
    allowedDomains: [{ protocol: 'https', hostname: 'prixline.rincom.es' }],
  },
  integrations: [react(), keystatic()],
  adapter: vercel(),
  vite: {
    plugins: [resolveKeystaticConfigVirtual(), keystaticSearchPatch()],
    // T26 follow-up: el dep optimizer (esbuild) intenta empaquetar
    // @keystatic/astro/api (vía .astro/keystatic-imports.js) y topa con el
    // módulo virtual `astro:env/server`, que solo resuelven los plugins de
    // Astro en el pipeline SSR; desde la raíz del repo el fallo escala a
    // [UnhandledRejection] y tumba la API inyectada. Excluimos los paquetes
    // Keystatic del prebundle: se cargan on-demand, donde Astro sí resuelve
    // sus módulos virtuales.
    optimizeDeps: { exclude: ['@keystatic/astro', '@keystatic/core'] },
  },
});
