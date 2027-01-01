import test from 'node:test';
import assert from 'node:assert/strict';
import { frontage, setTrades } from '../src/buildings/shopRecords.js';

test('a shop is found at its own bay, on either side of the origin, and only once', () => {
  setTrades([[-1000, -2000, 3, 'Forno'], [40, 0, 5, 'Bar'], [-1040, -2000, 4, 'Tabacchi']]);
  const used = new Set(), names = (x, z) => [...frontage(x, z, 1, 0, 4, 2, used).values()].map(r => r.name).sort();
  assert.deepEqual(names(-98, -200), ['Forno', 'Tabacchi']);
  assert.deepEqual(names(-98, -200), [], 'each is used once');
  assert.deepEqual(names(6, 0), ['Bar']);
  assert.deepEqual(names(500, 500), []);
});
