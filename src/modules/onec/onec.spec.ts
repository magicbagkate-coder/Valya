import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readPage, sumSales, sumStock } from './readOnec';

describe('readOnec', () => {
  it('refuses an answer without items', () => {
    assert.throws(() => readPage({ error: 'x' }));
    assert.deepEqual(readPage({ pages: 1, items: [] }), { pages: 1, items: [] });
  });

  it('adds the stock of the warehouses of the team only', () => {
    const items = [{ article: 'ZLX-1286  KHAKI', stock_by_warehouse: [{ warehouse: 'Сайт', qty: 1 }, { warehouse: 'INSTAGRAM', qty: 2 }, { warehouse: 'WB', qty: 9 }] }, { article: '', stock_by_warehouse: [{ warehouse: 'Сайт', qty: 5 }] }];
    assert.deepEqual([...sumStock(items, ['Сайт', 'INSTAGRAM'])], [['ZLX-1286 KHAKI', 3]]);
  });

  it('subtracts the returns from the sales', () => {
    const sold = sumSales([{ lines: [{ article: 'A1 RED', qty: 3 }] }], [{ lines: [{ article: 'A1 RED', qty: 1 }, { article: 'B2 RED', qty: 1 }] }]);
    assert.deepEqual([...sold], [['A1 RED', 2], ['B2 RED', -1]]);
  });
});
