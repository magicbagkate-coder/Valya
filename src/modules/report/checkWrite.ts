import type { PlanResult } from './planResult';
import type { TableRow } from './tableRow';

/** One row of the sheet, read again after the write. */
export type WrittenRow = { row: number; raw: string; sales: string; stock: string };

type CheckInput = { plan: PlanResult; before: TableRow[]; after: WrittenRow[] };

const sameNumber = (cell: string, wanted: number): boolean => cell.trim() !== '' && Number(cell.replace(/\s/g, '').replace(',', '.')) === wanted;

function columnErrors(name: 'продажи' | 'остаток', writes: Map<number, number>, cells: Map<number, string>): string[] {
  return [...writes].flatMap(([row, wanted]) => {
    const cell = cells.get(row) ?? '';
    return sameNumber(cell, wanted) ? [] : [`строка ${row}: ${name} в таблице «${cell}», по файлу ${wanted}`];
  });
}

/**
 * The second check: compares the sheet, read again after the write, with the plan from the 1C files.
 * It finds a wrong number, a row that moved during the write, and an extra number in the sales column. No errors gives an empty list.
 */
export function checkWrite(input: CheckInput): string[] {
  const { plan, before, after } = input;
  const texts = new Map(after.map((one) => [one.row, one.raw]));
  const moved = before.filter((one) => (texts.get(one.row) ?? '') !== one.raw);
  if (moved.length > 0) return [`строки таблицы сдвинулись во время записи (первая — ${moved[0]?.row}). Пришли оба файла ещё раз`];
  const extra = after.filter((one) => one.sales.trim() !== '' && !plan.salesWrites.has(one.row));
  return [
    ...columnErrors('продажи', plan.salesWrites, new Map(after.map((one) => [one.row, one.sales]))),
    ...columnErrors('остаток', plan.stockWrites, new Map(after.map((one) => [one.row, one.stock]))),
    ...extra.map((one) => `строка ${one.row}: в продажах стоит «${one.sales}», в файле продаж этого нет`),
  ];
}
