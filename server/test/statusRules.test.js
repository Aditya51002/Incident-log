import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STATUSES, canChangeStatus } from '../src/statusRules.js';

const ALLOWED = ['Open>Investigating', 'Investigating>Resolved'];

for (const from of STATUSES) {
  for (const to of STATUSES) {
    const expected = ALLOWED.includes(`${from}>${to}`);
    test(`${from} -> ${to} is ${expected ? 'allowed' : 'blocked'}`, () => {
      assert.equal(canChangeStatus(from, to), expected);
    });
  }
}

test('unknown statuses are blocked', () => {
  assert.equal(canChangeStatus('Open', 'Closed'), false);
  assert.equal(canChangeStatus('Closed', 'Open'), false);
});
