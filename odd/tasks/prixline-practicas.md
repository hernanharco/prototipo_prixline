# Prixline — /practicas: contenido, SEO y edición CMS

Mejora de la página `/practicas` a partir de la lista de 14 puntos flojos auditada
el 2026-12-21: jerarquía y copy, imagen/atribución, SEO desde el CMS, copy editable
y resumen de home sin parser frágil.

## Specs

- **S1** — `/practicas` toma `title` y `description` del singleton `seo`
  (`content/settings/seo.json`, clave `pages.practicas`), editable en Keystatic.
  Valores sembrados exactos: title `Prácticas y Trabajo — Prixline`; description
  `Prácticas en empresas para alumnos de Prixline: cómo se busca el centro, qué hace el coordinador y cómo aplicar lo aprendido.`
  Se añade `practicas` a `seoDefault` (`scripts/cms-coverage.ts`), al schema del
  singleton `seo` y a la página (title, meta description, OG y Twitter) con
  `og:locale` `es_ES`. La página falla ruidosamente si falta `pages.practicas`.
- **S2** — Copy de página editable desde el frontmatter de `content/pages/practicas.md`
  (colección `pages`), objeto `page`:
  `eyebrow: "Formación práctica"`, `ctaTitle: "¿Te interesa? Habla con Prixline"`,
  `ctaBody: "Cuéntanos qué necesitas y te acompañamos en el siguiente paso."`,
  `ctaLabel: "Hablar con Prixline"`. La página falla ruidosamente si falta `page`.
  Breadcrumb: `Prácticas y trabajo`.
- **S3** — Cuerpo de `content/pages/practicas.md` con jerarquía semántica real:
  `<h2>¿Cómo buscamos las prácticas en Prixline?</h2>` antes del primer párrafo y
  `<h2>El papel del coordinador</h2>` antes del segundo. Imagen limpia: sin
  `data-*`, `style` ni `srcset` redundante; `alt` real
  `Personas en prácticas: revisión de planos con casco y reunión en una mesa de oficina`;
  `src="/media/uploads/2012/03/practicas.jpeg"`, `width="282"`, `height="179"`,
  `loading="lazy"`. Atribución: `Contenido original: prixline.blog · Web actual:`
  + enlace a `https://www.rincom.es/` con texto `rincom.es`.
- **S4** — La sección Prácticas de la home ya no parsea el cuerpo HTML:
  `Practices.astro` lee `homePreview` del frontmatter de `practicas.md`
  (`lead: "¿Cómo buscamos las prácticas en Prixline?"` y `details` con los dos
  párrafos reales, en texto plano). Falla ruidosamente si falta `homePreview`.
- **S5** — `sourceUrl` y `originUrl` pasan a opcionales en la colección `pages`
  (Astro y Keystatic): una página nueva desde el admin no exige metadatos de
  WordPress. El corpus actual los conserva; el reader smoke acepta su ausencia.
- **S6** — `content/README.md` refleja que, con el CMS adoptado, los importadores
  son bootstrap y pisan ediciones; el cuerpo de páginas/posts no se edita desde la
  UI de Keystatic (sólo frontmatter).

## Tasks

- [x] T1. Documento ODD + mirror + todo (S1-S6) — sin commit
- [x] T2. RED: test de `seoDefault.pages.practicas` en `scripts/cms-coverage.test.ts` (S1)
- [x] T3. Contenido `content/pages/practicas.md`: `page`, `homePreview`, h2, imagen, atribución (S2-S4)
- [x] T4. Schemas: `site/keystatic/pages.ts`, `site/src/content.config.ts`, singleton `seo` en `site/keystatic.config.ts`, `scripts/cms-coverage.ts` (S1,S2,S4,S5)
- [x] T5. Consumidores: `site/src/pages/practicas/index.astro` y `site/src/components/Practices.astro` (S1,S2,S4)
- [x] T6. Docs `content/README.md` (S6)
- [x] T7. Verificación completa + evidencia + commit

## Log

- **L1** — "arrancar con el plan que construiste" (tras "enlistemos las part3s flojas" sobre `/practicas`).
- **L2** — Decisión de diseño: el cuerpo HTML no es editable en Keystatic (`rawHtmlContent().Input()` → null), así que el copy editable va en frontmatter (`page`) y el resumen de home en `homePreview`.

- **L3** — Evidencia (2026-12-21): root tests **139/139** (nuevo test RED→GREEN `seoDefault.pages.practicas`), site/lib+scripts **61/61**, reader smoke OK **posts=813, courses=302, pages=2** (cuerpo páginas 1.207 bytes, frontmatter cubierto), `astro check` 0 errores/0 warnings/2 hints, `tsc --noEmit` 0, `astro build` Complete (exit 0). HTML construido verificado: title/description/og:locale desde `seo.json`; 3 `<h2>` (2 de cuerpo + CTA); `<img>` limpio con alt real; atribución «Contenido original: prixline.blog · Web actual: rincom.es»; home con `homePreview` (lead + 2 detalles) y CTA a `/practicas/`.
