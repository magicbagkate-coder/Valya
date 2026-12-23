import { normalizeArticle } from '@/modules/report';

/** One page of an answer of the 1C service. */
export type OnecPage = { pages: number; total: number; items: unknown[] };

const fieldOf = (value: unknown, name: string): unknown => (typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined);

function listOf(value: unknown, name: string): unknown[] {
  const list: unknown = fieldOf(value, name);
  return Array.isArray(list) ? list : [];
}

function addPieces(target: Map<string, number>, article: unknown, quantity: unknown): void {
  const key = typeof article === 'string' ? normalizeArticle(article) : '';
  if (key === '' || typeof quantity !== 'number') return;
  target.set(key, (target.get(key) ?? 0) + quantity);
}

/** Reads a page. An answer without the list "items" is an error, so a changed service never looks like an empty stock. */
export function readPage(answer: unknown): OnecPage {
  const pages = fieldOf(answer, 'pages');
  const total = fieldOf(answer, 'total');
  if (typeof pages !== 'number' || typeof total !== 'number' || !Array.isArray(fieldOf(answer, 'items'))) throw new Error('1C gave an answer without items.');
  return { pages, total, items: listOf(answer, 'items') };
}

/** Adds up the stock of each article over the given warehouses. */
export function sumStock(items: unknown[], warehouses: string[]): Map<string, number> {
  const stock = new Map<string, number>();
  for (const item of items) {
    const places = listOf(item, 'stock_by_warehouse').filter((place) => warehouses.includes(String(fieldOf(place, 'warehouse'))));
    for (const place of places) addPieces(stock, fieldOf(item, 'article'), fieldOf(place, 'qty'));
  }
  return stock;
}

/** Adds up the sold pieces of each article and subtracts the returns. The sales file of the team has all warehouses. */
export function sumSales(sales: unknown[], returns: unknown[]): Map<string, number> {
  const sold = new Map<string, number>();
  for (const line of sales.flatMap((one) => listOf(one, 'lines'))) addPieces(sold, fieldOf(line, 'article'), fieldOf(line, 'qty'));
  for (const line of returns.flatMap((one) => listOf(one, 'lines'))) {
    const quantity = fieldOf(line, 'qty');
    addPieces(sold, fieldOf(line, 'article'), typeof quantity === 'number' ? -quantity : undefined);
  }
  return sold;
}

/** The pieces of each warehouse of the list. A warehouse that is not in the answer has 0. Items without an article count too. */
export function placeTotals(items: unknown[], warehouses: string[]): Map<string, number> {
  const totals = new Map(warehouses.map((name) => [name, 0]));
  for (const place of items.flatMap((item) => listOf(item, 'stock_by_warehouse'))) {
    const name = String(fieldOf(place, 'warehouse'));
    const quantity = fieldOf(place, 'qty');
    if (totals.has(name) && typeof quantity === 'number') totals.set(name, (totals.get(name) ?? 0) + quantity);
  }
  return totals;
}

/** The name of each article. The first word is the brand. */
export function articleNames(items: unknown[]): Map<string, string> {
  return new Map(items.map((item) => [normalizeArticle(String(fieldOf(item, 'article') ?? '')), String(fieldOf(item, 'name') ?? '')] as const).filter(([article]) => article !== ''));
}
