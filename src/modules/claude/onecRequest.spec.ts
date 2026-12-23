import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readOnecRequest } from './readOnecRequest';

describe('readOnecRequest', () => {
  it('takes the last full week when no days are given', () => {
    assert.deepEqual(readOnecRequest({}), { unclear: false });
  });

  it('reads the days, and never guesses unclear days', () => {
    const { range, unclear } = readOnecRequest({ from: '2026-12-16', to: '2026-12-22' });
    assert.equal(unclear, false);
    assert.equal((range?.to ?? 0) - (range?.from ?? 0), 6);
    assert.equal(readOnecRequest({ from: '2026-12-16' }).unclear, true);
    assert.equal(readOnecRequest({ from: '2026-12-22', to: '2026-12-16' }).unclear, true);
  });
});
