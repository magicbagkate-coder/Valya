import { cellNumber, cellText } from './cellValue';
import { normalizeArticle } from './normalizeArticle';

const HEADER_ROWS = 2;
const TOTAL_WORD = 'ИТОГО';

/** Tells if this is the last row of the 1C file, with the sum of the whole file. */
export function isTotalRow(row: unknown[]): boolean {
  return normalizeArticle(cellText(row[0])) === TOTAL_WORD || normalizeArticle(cellText(row[1])) === TOTAL_WORD;
}

/** The control sum of the stock file. counted: what the code counted. declared: the row "Итого" of 1C (nothing if the file has no such row). blank: articles without a quantity. */
export type StockTotals = { counted: number; declared: number | undefined; blank: string[] };

/** Counts the control sum, so that a damaged file is found before a person trusts the numbers. */
export function stockTotals(rows: unknown[][]): StockTotals {
  const body = rows.slice(HEADER_ROWS);
  const totalRow = body.find((row) => isTotalRow(row));
  const items = body.filter((row) => !isTotalRow(row));
  const counted = items.reduce((sum, row) => sum + (cellNumber(row[2]) ?? 0), 0);
  const blank = items.filter((row) => cellNumber(row[2]) === undefined).map((row) => cellText(row[1]).trim());
  return { counted, blank: blank.filter((article) => article !== ''), declared: totalRow ? cellNumber(totalRow[2]) : undefined };
}
