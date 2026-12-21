import { addDays, dateKey } from './logic.js?v=20261221t10';

// Keep the displayed Sunday independent of the selected day in week two.
export function fortnight(key) {
  const day = new Date(key + 'T12:00:00');
  const from = addDays(key, -day.getDay());
  return { from, to: addDays(from, 13) };
}

export function fortnightCells(from) {
  const start = new Date(from + 'T12:00:00');
  return [0, 7].map(offset => Array.from({ length: 7 }, (_, dow) => {
    const d = new Date(start);
    d.setDate(start.getDate() + offset + dow);
    return { key: dateKey(d), day: d.getDate(), inMonth: true, dow };
  }));
}
