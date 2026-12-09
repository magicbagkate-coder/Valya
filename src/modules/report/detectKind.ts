import { cellNumber, cellText } from './cellValue';

// How many rows are looked at. A header or empty rows above the data are fine.
const SAMPLE_ROWS = 60;
// A stock file has two header rows, then the data.
const STOCK_HEADER_ROWS = 2;

// A sales row: "name, article" in column A and a number in column B.
function isSalesRow(row: unknown[]): boolean {
  return cellText(row[0]).includes(', ') && cellNumber(row[1]) !== undefined;
}

// A stock row: the article (a text, not a number) in column B and a number in column C.
function isStockRow(row: unknown[]): boolean {
  return cellText(row[1]) !== '' && cellNumber(row[1]) === undefined && cellNumber(row[2]) !== undefined;
}

function hasStockHeader(rows: unknown[][]): boolean {
  const header = rows
    .slice(0, STOCK_HEADER_ROWS)
    .flat()
    .map((cell) => cellText(cell).toLowerCase())
    .join(' ');
  return header.includes('итого') || header.includes('характеристик');
}

/**
 * Tells which 1C file this is by its data rows, because a header can have the same words in both files (a sales file can have "Итого" too).
 * A sales row has "name, article" in column A and a number in column B. A stock row has the article in column B and a number in column C.
 * The kind with more rows wins. If both have the same number, the header words decide: "итого" or "характеристика" means stock.
 */
export function detectKind(rows: unknown[][]): 'sales' | 'stock' | 'unknown' {
  const sample = rows.slice(0, SAMPLE_ROWS);
  const sales = sample.filter(isSalesRow).length;
  const stock = sample.slice(STOCK_HEADER_ROWS).filter(isStockRow).length;
  const stockHeader = hasStockHeader(rows);
  if (sales === stock) return stockHeader ? 'stock' : sales > 0 ? 'sales' : 'unknown';
  return sales > stock ? 'sales' : 'stock';
}
