/**
 * site/src/lib/homeVideos.ts — selección de la banda de vídeo de la portada
 * (S2–S5 de odd/tasks/prixline-videos-sync.md).
 *
 * Rejilla 3×2 con hasta 6 tarjetas cuando hay suficientes válidos:
 *   - fila superior (`recent`, por defecto 3): los vídeos más recientes por
 *     `publishedAt` real (Date.parse), en orden descendente;
 *   - fila inferior (`featured`, por defecto 3): los vídeos con
 *     `featuredPosition` '1'..'3' ordenados por posición (a igual posición,
 *     el más reciente), excluyendo los ya usados en la fila superior; si
 *     faltan destacados, los huecos se completan con los siguientes vídeos
 *     más recientes no usados.
 *
 * Sin selección de destacados el resultado son los `recent + featured` (6)
 * más recientes. Las entradas inválidas se descartan con `isValidVideo`.
 */
import { featuredPositionOf, isValidVideo, type YoutubeVideo } from './youtubeFeed.ts';

export interface HomeVideosOptions {
  /** Cuántos vídeos recientes en la fila superior (default 3). */
  recent?: number;
  /** Cuántos vídeos en la fila de destacados, con relleno (default 3). */
  featured?: number;
}

/** Orden por fecha de publicación descendente (más reciente primero). */
function byPublishedDesc(a: YoutubeVideo, b: YoutubeVideo): number {
  return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
}

/**
 * Selecciona los vídeos de la portada: `[...recientes, ...destacados]`.
 * `videos` es `unknown` a propósito: llega crudo del JSON editado en el CMS.
 */
export function selectHomeVideos(
  videos: unknown,
  options: HomeVideosOptions = {},
): YoutubeVideo[] {
  const recentLimit = options.recent ?? 3;
  const featuredLimit = options.featured ?? 3;

  const valid: YoutubeVideo[] = (Array.isArray(videos) ? videos : []).filter(isValidVideo);
  const newestFirst = valid.slice().sort(byPublishedDesc);

  // Fila superior: los `recent` más recientes.
  const recent = newestFirst.slice(0, recentLimit);
  const used = new Set(recent.map((video) => video.videoId));

  // Candidatos a fila inferior: destacados con posición '1'..'3' que no
  // estén ya en la fila superior; orden por posición y, a igual posición,
  // por fecha descendente.
  const chosen = valid
    .filter((video) => !used.has(video.videoId))
    .map((video) => ({ video, position: featuredPositionOf(video.featuredPosition) }))
    .filter((entry) => entry.position !== 'none')
    .sort((a, b) => {
      const byPosition = Number(a.position) - Number(b.position);
      if (byPosition !== 0) return byPosition;
      return byPublishedDesc(a.video, b.video);
    })
    .slice(0, featuredLimit);

  const featuredRow = chosen.map((entry) => entry.video);
  for (const entry of chosen) used.add(entry.video.videoId);

  // Relleno de la fila inferior con los siguientes más recientes no usados.
  for (const video of newestFirst) {
    if (featuredRow.length >= featuredLimit) break;
    if (used.has(video.videoId)) continue;
    used.add(video.videoId);
    featuredRow.push(video);
  }

  return [...recent, ...featuredRow];
}
