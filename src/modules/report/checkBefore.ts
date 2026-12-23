import type { PlanResult } from './planResult';
import type { StockTotals } from './stockTotals';

// The instruction of the team: stop if less than half of the sold articles are in the table.
const MIN_FOUND = 0.5;

type BeforeInput = { plan: PlanResult; sales: Map<string, number>; stock: Map<string, number>; totals: StockTotals };

const sumOf = (numbers: Iterable<number>): number => [...numbers].reduce((sum, one) => sum + one, 0);

function fileError({ totals }: BeforeInput): string {
  if (totals.declared === undefined || totals.declared === totals.counted) return '';
  const blank = totals.blank.length > 0 ? ` Без количества: ${totals.blank.join(', ')}.` : '';
  return `Файл остатков не сходится: прочитал ${totals.counted} шт., а в «Итого» ${totals.declared}.${blank} Выгрузи файл из 1С ещё раз.`;
}

function matchError({ plan, sales, stock }: BeforeInput): string {
  if (plan.stockMissing === stock.size) return 'Ни один артикул из файла остатков не нашёлся в таблице. Возможно, загружен не тот файл.';
  const found = sales.size - plan.lostSales.length;
  if (found >= sales.size * MIN_FOUND) return '';
  return `Меньше половины проданных артикулов нашлось в таблице (${found} из ${sales.size}). Похоже, это не тот файл продаж.`;
}

// Each sold piece must go to a row or to the list "no row in the table". A lost piece is an error of the code.
function salesError({ plan, sales }: BeforeInput): string {
  const inFile = sumOf(sales.values());
  const planned = sumOf(plan.salesWrites.values()) + sumOf(plan.lostSales.map((one) => one.quantity));
  return inFile === planned ? '' : `Продажи не сходятся: в файле ${inFile} шт., а разложил ${planned} шт.`;
}

/** The first check, before the write: the files and the plan must add up. It gives the errors; with an error nothing may be written. */
export function checkBefore(input: BeforeInput): string[] {
  return [fileError(input), matchError(input), salesError(input)].filter((line) => line !== '');
}
