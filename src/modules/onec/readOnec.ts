import { normalizeArticle } from '@/modules/report';

/** One page of an answer of the 1C service. */
export type OnecPage = { pages: number; items: unknown[] };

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
  if (typeof pages !== 'number' || !Array.isArray(fieldOf(answer, 'items'))) throw new Error('1C gave an answer without items.');
  return { pages, items: listOf(answer, 'items') };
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
