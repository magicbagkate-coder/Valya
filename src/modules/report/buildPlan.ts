import type { ArticleMatch } from './matchArticles';
import type { PlanResult } from './planResult';
import type { TableRow } from './tableRow';

import { findSimilar } from './findSimilar';
import { looksLikeArticle } from './looksLikeArticle';
import { matchArticles } from './matchArticles';

type PlanInput = { table: TableRow[]; sales: Map<string, number>; stock: Map<string, number> };

function emptyPlan(): PlanResult {
  return {
    salesWrites: new Map(),
    stockWrites: new Map(),
    untouched: [],
    zeroed: [],
    doubts: [],
    duplicates: [],
    lostSales: [],
    stockMissing: 0,
    salesTotal: 0,
    stockTotal: 0,
  };
}

function noteBlocked(plan: PlanResult, kind: 'sales' | 'stock', blocked: { rows: Map<number, string>; byRow: Map<number, TableRow> }): void {
  const { rows, byRow } = blocked;
  for (const [row, reason] of rows) {
    plan.untouched.push({ kind, row, text: byRow.get(row)?.raw ?? '', reason, old: byRow.get(row)?.oldStock ?? '' });
  }
}

function planSales(plan: PlanResult, sales: Map<string, number>, match: ArticleMatch): void {
  plan.lostSales = [...sales]
    .filter(([article, quantity]) => !match.rows.has(article) && quantity !== 0)
    .map(([article, quantity]) => ({ article, quantity }))
    .sort((first, second) => second.quantity - first.quantity);
  for (const [article, rows] of match.rows) {
    const first = rows[0];
    const quantity = sales.get(article) ?? 0;
    if (!first || quantity === 0) continue;
    plan.salesWrites.set(first.row, quantity);
    plan.salesTotal += quantity;
    if (rows.length > 1) plan.duplicates.push(`${article}: продажи записаны в первую строку ${first.row} из ${rows.map((one) => one.row).join(', ')}`);
  }
}

// The stock file lists only items with a stock above zero. So an article that is not in the file has 0, and an old number must not stay under the new date.
function planZero(plan: PlanResult, tableRow: TableRow, loose: Map<string, number>): void {
  const { row, raw: text, key, oldStock } = tableRow;
  if (!looksLikeArticle(key)) {
    plan.untouched.push({ kind: 'stock', row, text, reason: 'это не артикул', old: oldStock });
    return;
  }
  plan.stockWrites.set(row, 0);
  const similar = findSimilar(key, [...loose.keys()]);
  if (similar) {
    plan.doubts.push({ row, text, old: oldStock, similar, quantity: loose.get(similar) ?? 0 });
    return;
  }
  const old = Number(oldStock.replace(',', '.'));
  if (old > 0) plan.zeroed.push({ row, text, old, sold: plan.salesWrites.get(row) ?? 0 });
}

function planStock(plan: PlanResult, input: PlanInput, match: ArticleMatch): void {
  const matched = new Set<number>();
  plan.stockMissing = input.stock.size - match.rows.size;
  for (const [article, rows] of match.rows) {
    const quantity = input.stock.get(article) ?? 0;
    for (const tableRow of rows) {
      plan.stockWrites.set(tableRow.row, quantity);
      plan.stockTotal += quantity;
      matched.add(tableRow.row);
    }
    if (rows.length > 1) plan.duplicates.push(`${article}: остаток записан в строки ${rows.map((one) => one.row).join(', ')}`);
  }
  const loose = new Map([...input.stock].filter(([article]) => !match.rows.has(article)));
  const rest = input.table.filter((tableRow) => tableRow.key !== '' && !matched.has(tableRow.row) && !match.shared.has(tableRow.row));
  for (const tableRow of rest) planZero(plan, tableRow, loose);
}

/**
 * Decides what to write for each table row. It writes sales and stock as the instruction says,
 * and it leaves unclear rows alone with a reason.
 */
export function buildPlan(input: PlanInput): PlanResult {
  const byRow = new Map(input.table.map((tableRow) => [tableRow.row, tableRow]));
  const salesMatch = matchArticles([...input.sales.keys()], input.table);
  const stockMatch = matchArticles([...input.stock.keys()], input.table);
  const plan = emptyPlan();
  planSales(plan, input.sales, salesMatch);
  planStock(plan, input, stockMatch);
  noteBlocked(plan, 'sales', { rows: new Map([...salesMatch.marked, ...salesMatch.shared]), byRow });
  noteBlocked(plan, 'stock', { rows: stockMatch.shared, byRow });
  return plan;
}
