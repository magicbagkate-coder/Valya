import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AD_HEADERS } from './adColumns';
import { adCells } from './adCells';
import { readAdRow } from './readAdRow';

describe('ads', () => {
  it('has the headers that the dashboard reads', () => {
    assert.equal(AD_HEADERS.length, 18);
    assert.equal(AD_HEADERS[0], 'Дата');
    assert.equal(AD_HEADERS[9], 'Бюджет реклама $');
    assert.equal(AD_HEADERS[17], 'Примечание');
  });

  it('reads numbers with a comma and a unit', () => {
    const row = readAdRow({ date: '2026-12-14', account: 2, leadPrice: '0,45$', targetConversion: '14,81%', sales: 40, note: ' ok ' });
    assert.ok(row);
    assert.equal(row.numbers.get('leadPrice'), 0.45);
    assert.equal(row.numbers.get('targetConversion'), 14.81);
    assert.equal(row.numbers.get('sales'), 40);
    assert.equal(row.note, 'ok');
  });

  it('refuses a wrong date or account', () => {
    assert.equal(readAdRow({ date: '14.12.2026', account: 1 }), undefined);
    assert.equal(readAdRow({ date: '2026-12-14', account: 3 }), undefined);
    assert.equal(readAdRow({ date: '2026-13-45', account: 1 }), undefined);
    assert.equal(readAdRow('x'), undefined);
  });

  it('puts the cells in the order of the headers and leaves missing numbers empty', () => {
    const row = readAdRow({ date: '2026-12-14', account: 1, leadsAll: 603, adBudget: 269 });
    assert.ok(row);
    const cells = adCells(row);
    assert.equal(cells.length, AD_HEADERS.length);
    assert.deepEqual(cells.slice(0, 3), ['2026-12-14', 1, 603]);
    assert.equal(cells[9], 269);
    assert.equal(cells[10], '');
  });
});
