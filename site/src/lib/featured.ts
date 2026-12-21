/**
 * site/src/lib/featured.ts — selección de artículos de «Últimos artículos»
 * (fase prixline-cms-post-body).
 *
 * Dos modos:
 *  - Si hay artículos marcados `featured: true` en su frontmatter, se muestran
 *    SÓLO esos (hasta `limit`), ordenados por `featuredOrder` positivo
 *    (1 = primero; 0/ausente al final) y, a igual orden, por fecha reciente.
 *  - Si no hay ninguno marcado, se mantiene el comportamiento automático:
 *    los `limit` artículos con fecha más reciente.
 */
export interface FeaturedCandidate {
  data: {
    date: Date;
    featured?: boolean;
    featuredOrder?: number;
  };
}

export function selectLatestPosts<T extends FeaturedCandidate>(
  posts: T[],
  limit = 6,
): T[] {
  const featured = posts.filter((post) => post.data.featured === true);
  if (featured.length === 0) {
    return posts
      .slice()
      .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
      .slice(0, limit);
  }
  const orderKey = (value: number | undefined): number =>
    typeof value === 'number' && value > 0 ? value : Number.MAX_SAFE_INTEGER;
  return featured
    .slice()
    .sort((a, b) => {
      const orderDiff = orderKey(a.data.featuredOrder) - orderKey(b.data.featuredOrder);
      if (orderDiff !== 0) return orderDiff;
      return b.data.date.getTime() - a.data.date.getTime();
    })
    .slice(0, limit);
}
