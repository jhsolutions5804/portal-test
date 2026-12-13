// node --test tests/home-calendar.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fortnight, fortnightCells } from '../app/modules/calendar/home-grid.js';
import { gridRange, monthGrid, shiftAnchor } from '../app/modules/calendar/logic.js';

test('two-week window starts on Sunday and crosses a year boundary', () => {
  const r = fortnight('2026-12-31');
  assert.deepEqual(r, { from: '2026-12-27', to: '2027-01-09' });
  const days = fortnightCells(r.from).flat();
  assert.equal(days.length, 14);
  assert.equal(days[7].dow, 0);
  assert.equal(days.at(-1).key, r.to);
  assert.equal(fortnight(shiftAnchor('agenda', '2026-12-31', 1)).from, days[7].key);
});

test('only weeks touching the month appear, with complete edge weeks', () => {
  assert.deepEqual(gridRange(2026, 12, 0), { from: '2026-11-29', to: '2027-01-02' });
  for (let y = 2026; y <= 2032; y++) for (let m = 1; m <= 12; m++) {
    const rows = monthGrid(y, m, 0);
    assert.ok(rows.every(row => row.length === 7 && row.some(d => d.inMonth)));
    assert.equal(rows.flat().filter(d => d.inMonth).length, new Date(y, m, 0).getDate());
    assert.equal(monthGrid(y, m, 6).length, 6);
  }
});
