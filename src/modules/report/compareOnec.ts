import type { PlanResult } from './planResult';
import type { TableRow } from './tableRow';

import { buildPlan } from './buildPlan';

/** The numbers of 1C for each article: sold pieces without returns, and stock. */
export type OnecNumbers = { sales: Map<string, number>; stock: Map<string, number> };

type CompareInput = { table: TableRow[]; plan: PlanResult; onec: OnecNumbers };

/**
 * Compares what the bot wrote from the files with 1C, row by row. The numbers of 1C go through the same matching as the files,
 * so a note after an article in the table does not matter. It gives one line for each difference and changes nothing.
 */
export function compareOnec({ table, plan, onec }: CompareInput): string[] {
  const inStock = new Map([...onec.stock].filter(([, quantity]) => quantity !== 0));
  const other = buildPlan({ table, sales: onec.sales, stock: inStock });
  return table.flatMap(({ row, raw }) => {
    const sold = [plan.salesWrites.get(row) ?? 0, other.salesWrites.get(row) ?? 0];
    const left = [plan.stockWrites.get(row), other.stockWrites.get(row)];
    const parts = [
      sold[0] === sold[1] ? '' : `продажи: в таблице ${sold[0]}, в 1С ${sold[1]}`,
      left[0] === left[1] || left.includes(undefined) ? '' : `остаток: в таблице ${left[0]}, в 1С ${left[1]}`,
    ].filter((part) => part !== '');
    return parts.length > 0 ? [`строка ${row} — ${raw} — ${parts.join('; ')}`] : [];
  });
}
