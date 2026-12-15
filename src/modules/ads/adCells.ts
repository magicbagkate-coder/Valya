import type { AdRow } from './adRow';

import { AD_NUMBER_COLUMNS } from './adColumns';

/** The cells of one row of the sheet "Реклама", in the order of the headers. An empty text is an empty cell. */
export function adCells(row: AdRow): (string | number)[] {
  return [row.date, row.account, ...AD_NUMBER_COLUMNS.map((column) => row.numbers.get(column.key) ?? ''), row.note];
}
