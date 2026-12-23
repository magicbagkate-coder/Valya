import type { TableRow } from './tableRow';

import { normalizeArticle } from './normalizeArticle';

// A brand belongs to the table if at least this many rows have it. One old item of another brand is not enough.
const MIN_ROWS = 5;

type OwnInput = { table: TableRow[]; names: Map<string, string>; pieces: Map<string, number> };

const brandOf = (name: string | undefined): string => normalizeArticle(name ?? '').split(' ')[0] ?? '';

function tableBrands(table: TableRow[], names: Map<string, string>): Set<string> {
  const counts = new Map<string, number>();
  for (const { key } of table) {
    const brand = brandOf(names.get(key));
    if (brand !== '') counts.set(brand, (counts.get(brand) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count >= MIN_ROWS).map(([brand]) => brand));
}

/**
 * 1C has the whole shop (shoes, gloves, backpacks), and the table has only some brands of bags. This keeps the articles that a row
 * of the table can have, and the articles of the brands of the table, so a new bag without a row is still in the report.
 * "other" is the number of pieces that were left out.
 */
export function ownProducts({ table, names, pieces }: OwnInput): { own: Map<string, number>; other: number } {
  const brands = tableBrands(table, names);
  const isOwn = (article: string): boolean => brands.has(brandOf(names.get(article))) || table.some((row) => row.key.startsWith(article));
  const own = new Map([...pieces].filter(([article]) => isOwn(article)));
  const other = [...pieces].filter(([article]) => !own.has(article)).reduce((sum, [, quantity]) => sum + quantity, 0);
  return { own, other };
}
