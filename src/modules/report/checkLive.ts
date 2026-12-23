import type { PlanResult } from './planResult';
import type { TableRow } from './tableRow';

// If the stock of the table falls below this part in one update, the answer of 1C is not complete.
const MIN_KEPT = 0.5;

type LiveInput = { plan: PlanResult; table: TableRow[]; places: Map<string, number>; mayBeEmpty: string[] };

/** The check of the 1C answer before the write. It gives the errors; with an error nothing may be written. */
export function checkLive({ plan, table, places, mayBeEmpty }: LiveInput): string[] {
  const empty = [...places].filter(([place, count]) => count <= 0 && !mayBeEmpty.includes(place)).map(([place]) => `В 1С нет остатков по складу «${place}». Возможно, склад переименовали.`);
  const old = table.reduce((sum, row) => sum + (Number(row.oldStock.replace(',', '.')) || 0), 0);
  const fell = plan.stockTotal < old * MIN_KEPT ? [`Остаток по таблице упал бы с ${old} до ${plan.stockTotal} шт. Похоже, 1С отдала не все данные.`] : [];
  return [...empty, ...fell];
}
