/**
 * site/src/lib/featured.ts — selección de artículos de «Últimos artículos»
 * (fase prixline-cms-post-body).
 *
 * Cada artículo tiene un único campo `featuredPosition`:
 *   - 'none' (o ausente) → no destacado
 *   - '1'..'6' → posición fija en la portada
 *
 * Si hay al menos un artículo con posición válida, se muestran SÓLO esos
 * (hasta `limit`), ordenados por posición y, a igual posición, por fecha
 * reciente. Si no hay ninguno, se mantiene el automático: los `limit`
 * artículos con fecha más reciente.
 */
export interface FeaturedCandidate {
  data: {
    date: Date;
    featuredPosition?: string;
  };
}

function positionOf(value: string | undefined): number | null {
  if (typeof value !== 'string' || !/^[1-6]$/.test(value)) return null;
  return Number(value);
}

export function selectLatestPosts<T extends FeaturedCandidate>(
  posts: T[],
  limit = 6,
): T[] {
  const featured = posts
    .map((post) => ({ post, position: positionOf(post.data.featuredPosition) }))
    .filter((entry): entry is { post: T; position: number } => entry.position !== null)
    .sort((a, b) => {
      if (a.position !== b.position) return a.position - b.position;
      return b.post.data.date.getTime() - a.post.data.date.getTime();
    });
  if (featured.length === 0) {
    return posts
      .slice()
      .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
      .slice(0, limit);
  }
  return featured.slice(0, limit).map((entry) => entry.post);
}
