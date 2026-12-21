/**
 * site/src/lib/richText.ts — helpers puros del editor visual del cuerpo
 * (fase prixline-cms-rich-editor): normalizar enlaces de YouTube a embed
 * permitido por el sanitizador y convertir texto pegado a párrafos HTML.
 */

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Devuelve la URL de embed de YouTube a partir de un enlace o id, o null. */
export function youtubeEmbedUrl(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (raw === '' || /^javascript:/i.test(raw)) return null;
  let id: string | null = null;
  if (YOUTUBE_ID.test(raw)) {
    id = raw;
  } else {
    let url: URL;
    try {
      url = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    } catch {
      return null;
    }
    const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./, '');
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      if (url.pathname.startsWith('/watch')) {
        id = url.searchParams.get('v');
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
          id = parts[1] ?? null;
        }
      }
    }
  }
  if (id === null || !YOUTUBE_ID.test(id)) return null;
  return `https://www.youtube.com/embed/${id}`;
}

/** HTML de figura + iframe de YouTube (mismo patrón que el corpus WP). */
export function youtubeEmbedHtml(input: string | null | undefined): string | null {
  const src = youtubeEmbedUrl(input);
  if (src === null) return null;
  return (
    '<figure class="wp-block-embed is-type-video is-provider-youtube wp-embed-aspect-16-9">' +
    '<div class="wp-block-embed__wrapper"><iframe loading="lazy" title="Vídeo de YouTube" ' +
    `width="560" height="315" src="${src}" frameborder="0" ` +
    'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
    'allowfullscreen></iframe></div></figure>'
  );
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Texto pegado → un `<p>` escapado por línea no vacía. */
export function plainTextToParagraphHtml(text: string): string {
  if (typeof text !== 'string') return '';
  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
}
