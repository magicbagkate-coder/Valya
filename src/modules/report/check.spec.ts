import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TableRow } from './tableRow';

import { buildPlan } from './buildPlan';
import { checkBefore } from './checkBefore';
import { checkLive } from './checkLive';
import { checkWrite } from './checkWrite';
import { compareOnec } from './compareOnec';
import { formatReport } from './formatReport';
import { ownProducts } from './ownProducts';
import { readStock } from './readStock';
import { stockTotals } from './stockTotals';

const STOCK_ROWS = [['Номенклатура', 'Характеристика', 'Итого'], ['Номенклатура', 'Характеристика', 'Количество'], ['сумка', 'A100 BLACK', 1200], ['клатч без артикула', null, 4], ['Итого', 'Итого', '1 204,000']];
const TABLE_ROWS: TableRow[] = [
  { row: 2, raw: 'A100 BLACK', key: 'A100 BLACK', oldStock: '3' },
  { row: 3, raw: 'B200 RED', key: 'B200 RED', oldStock: '5' },
];
const COLUMN_NAMES = { salesHeader: '16-22,12', salesColumn: 'H', stockHeader: 'остаток23,12', stockColumn: 'I', inserted: true };

const testPlan = buildPlan({ table: TABLE_ROWS, sales: new Map([['A100 BLACK', 2], ['Z9 PINK', 1]]), stock: readStock(STOCK_ROWS) });
const goodRows = [
  { row: 2, raw: 'A100 BLACK', sales: '2', stock: '1200' },
  { row: 3, raw: 'B200 RED', sales: '', stock: '0' },
];

describe('stockTotals', () => {
  it('compares the counted sum with the row of 1C, and the total is not an article', () => {
    assert.deepEqual(stockTotals(STOCK_ROWS), { counted: 1204, declared: 1204, blank: [] });
    assert.deepEqual([...readStock(STOCK_ROWS)], [['A100 BLACK', 1200]]);
  });

  it('knows a file without a total', () => {
    assert.equal(stockTotals(STOCK_ROWS.slice(0, 4)).declared, undefined);
  });
});

describe('checkWrite', () => {
  it('finds nothing when the sheet has the numbers of the files', () => {
    assert.deepEqual(checkWrite({ plan: testPlan, before: TABLE_ROWS, after: goodRows }), []);
  });

  it('finds a wrong stock and an extra sale', () => {
    const errors = checkWrite({ plan: testPlan, before: TABLE_ROWS, after: goodRows.map((one) => (one.row === 3 ? { ...one, sales: '7', stock: '5' } : one)) });
    assert.equal(errors.length, 2);
    assert.match(errors[0] ?? '', /строка 3: остаток в таблице «5», по 1С 0/);
  });

  it('finds an empty cell where 0 must be', () => {
    assert.equal(checkWrite({ plan: testPlan, before: TABLE_ROWS, after: goodRows.map((one) => (one.row === 3 ? { ...one, stock: '' } : one)) }).length, 1);
  });

  it('finds rows that moved during the write', () => {
    const errors = checkWrite({ plan: testPlan, before: TABLE_ROWS, after: goodRows.slice(1).map((one) => ({ ...one, row: 2 })) });
    assert.match(errors[0] ?? '', /сдвинулись/);
  });
});

describe('formatReport', () => {
  it('shows both checks, the lost sales, and the stock that the sales do not explain', () => {
    const text = formatReport({ plan: testPlan, columns: COLUMN_NAMES, checks: { totals: { counted: 1204, declared: 1204, blank: [] }, errors: [], onecLines: [] } });
    assert.match(text, /^Готово, сверено с 1С\./);
    assert.match(text, /все 3 ячеек совпадают/);
    assert.match(text, /Z9 PINK — 1 шт/);
    assert.match(text, /⚠️ строка 3 — B200 RED — было 5, продано 0/);
  });

  it('does not say that it is ready when a check failed', () => {
    const text = formatReport({ plan: testPlan, columns: COLUMN_NAMES, checks: { totals: { counted: 1204, declared: 1204, blank: [] }, errors: undefined, onecLines: [] } });
    assert.match(text, /^Записал, но нужна проверка/);
    assert.match(text, /не смог перечитать/);
  });
});

describe('checkBefore', () => {
  const goodInput = { plan: testPlan, sales: new Map([['A100 BLACK', 2], ['Z9 PINK', 1]]), stock: readStock(STOCK_ROWS), totals: stockTotals(STOCK_ROWS) };

  it('lets files that add up go on', () => {
    assert.deepEqual(checkBefore(goodInput), []);
  });

  it('stops a stock file with a missing quantity and names the article', () => {
    const errors = checkBefore({ ...goodInput, totals: { counted: 1200, declared: 1204, blank: ['G07 BROWN'] } });
    assert.match(errors[0] ?? '', /прочитал 1200.*Без количества: G07 BROWN/);
  });

  it('stops a wrong sales file and a sale that got lost in the code', () => {
    const sales = new Map([['A100 BLACK', 2], ['Z9 PINK', 1], ['Q1 RED', 5]]);
    assert.match(checkBefore({ ...goodInput, sales }).join(' '), /в файле 8 шт., а разложил 3/);
    const wrongPlan = buildPlan({ table: TABLE_ROWS, sales: new Map([['X1 RED', 1], ['X2 RED', 1], ['A100 BLACK', 1]]), stock: goodInput.stock });
    assert.match(checkBefore({ ...goodInput, plan: wrongPlan, sales: new Map([['X1 RED', 1], ['X2 RED', 1], ['A100 BLACK', 1]]) }).join(' '), /не тот файл продаж/);
  });
});

describe('compareOnec', () => {
  it('finds nothing when 1C has the same numbers, also with other products and a zero stock', () => {
    const onec = { sales: new Map([['A100 BLACK', 2], ['UMBRELLA 1', 4]]), stock: new Map([['A100 BLACK', 1200], ['B200 RED', 0]]) };
    assert.deepEqual(compareOnec({ table: TABLE_ROWS, plan: testPlan, onec }), []);
  });

  it('shows both numbers of a difference', () => {
    const onec = { sales: new Map([['A100 BLACK', 1]]), stock: new Map([['A100 BLACK', 1200], ['B200 RED', 3]]) };
    assert.deepEqual(compareOnec({ table: TABLE_ROWS, plan: testPlan, onec }), ['строка 2 — A100 BLACK — продажи: в таблице 2, в 1С 1', 'строка 3 — B200 RED — остаток: в таблице 0, в 1С 3']);
  });

  it('tells in the first line that 1C did not answer or does not agree', () => {
    const totals = { counted: 1204, declared: 1204, blank: [] };
    assert.match(formatReport({ plan: testPlan, columns: COLUMN_NAMES, checks: { totals, errors: [], onecLines: undefined } }), /^Готово, но с 1С не сверено/);
    const text = formatReport({ plan: testPlan, columns: COLUMN_NAMES, checks: { totals, errors: [], onecLines: ['строка 3'] } });
    assert.match(text, /^Записал и сверил с 1С, посмотри расхождения[\s\S]*Расхождения с 1С \(1\)/);
  });
});

describe('the run without files', () => {
  const places = new Map([['INSTAGRAM', 1200], ['Сайт', 0]]);

  it('keeps the products of the table and of its brands, and counts the rest', () => {
    const table = Array.from({ length: 5 }, (_empty, index) => ({ row: index + 2, raw: `B${index} RED`, key: `B${index} RED`, oldStock: '1' }));
    const names = new Map([...table.map((row): [string, string] => [row.key, 'BALINA bag']), ['N1 RED', 'BALINA new'], ['124-01', 'HIMAWARI pack']]);
    const { own, other } = ownProducts({ table, names, pieces: new Map([['B0 RED', 2], ['N1 RED', 3], ['124-01', 7]]) });
    assert.deepEqual([[...own], other], [[['B0 RED', 2], ['N1 RED', 3]], 7]);
  });

  it('stops when a warehouse has nothing or most of the stock is gone', () => {
    assert.deepEqual(checkLive({ plan: testPlan, table: TABLE_ROWS, places, mayBeEmpty: ['Сайт'] }), []);
    assert.match(checkLive({ plan: testPlan, table: TABLE_ROWS, places, mayBeEmpty: [] })[0] ?? '', /Сайт/);
    const full = TABLE_ROWS.map((row) => ({ ...row, oldStock: '5000' }));
    assert.match(checkLive({ plan: testPlan, table: full, places, mayBeEmpty: ['Сайт'] })[0] ?? '', /упал бы с 10000 до 1200/);
  });

  it('does not speak about files or a second check with 1C', () => {
    const text = formatReport({ plan: testPlan, columns: COLUMN_NAMES, checks: { totals: { counted: 1200, declared: undefined, blank: [] }, errors: [], onecLines: [], live: { places, otherSold: 9 } } });
    assert.match(text, /^Готово, данные взял прямо из 1С\./);
    assert.match(text, /INSTAGRAM 1200, Сайт 0[\s\S]*Ещё 9 шт\./);
    assert.doesNotMatch(text, /файл|всё совпадает/i);
  });
});
