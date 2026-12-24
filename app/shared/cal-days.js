/* 달력 날짜 계산(화면·네트워크 없음) — PC 일정 달력(shared/desk-cal.js)을 쓰는 화면들이 같이 쓴다. PJT 일정(modules/pjt/schedule.js)에서 옮겨 왔고, 그쪽에서도 다시 내보낸다. */
export const pad = (n) => String(n).padStart(2, '0');
export const isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k || ''));
const ms = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fmt = (t) => { const d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
export const addDays = (k, n) => fmt(ms(k) + n * 86400000);
export const dowOf = (k) => new Date(ms(k)).getUTCDay();
/** 하루에 해당하는 일정(여러 날에 걸친 것 포함). 시작일 다음 날 새벽에 끝나는 야간 일정(19:00~05:00)은 시작일에만 보인다(원본 종료일·시간은 그대로 보존).
 *  표시 시간: 하루짜리는 시작 시간, 여러 날이면 첫날 시작 시간·마지막 날 종료 시간·중간 날 "00~24". 할 일(isTodo)은 하루 종일 = "00~24" */
export function itemsForKey(items, key) {
  const out = [];
  (items || []).forEach((u) => {
    const sd = u.sdate || key; const rawEd = u.edate || sd; let ed = rawEd;
    if (!u.isTodo && rawEd !== sd && u.stime && u.etime) { const diff = Math.round((ms(rawEd) - ms(sd)) / 86400000); if (diff === 1 && u.etime <= u.stime) ed = sd; }
    if (key < sd || key > ed) return;
    const multi = sd !== ed; let time = null, pos = 'single';
    if (u.isTodo) { time = '00~24'; } else if (!multi) time = u.stime || null; else if (key === sd) { time = u.stime || null; pos = 'start'; } else if (key === ed) { time = u.etime || null; pos = 'end'; } else { time = '00~24'; pos = 'mid'; }
    out.push(Object.assign({}, u, { time, _pos: pos, _sd: sd, _ed: rawEd }));
  });
  const rank = (x) => (x.time === '00~24' ? 0 : x.time ? 1 : 2);   // 하루 종일(00~24 — 할 일·여러 날 중간 날) → 시간 있는 것 → 시간 미정
  return out.sort((a, b) => rank(a) - rank(b) || (a.isTodo ? 1 : 0) - (b.isTodo ? 1 : 0) || String(a.time || '').localeCompare(String(b.time || '')) || String(a.text || '').localeCompare(String(b.text || ''), 'ko'));
}
/** 달력: y, m(0~11) → 6주 × 7일 날짜 키(그 달이 아닌 칸은 null) — 일요일 시작 */
export function monthGrid(y, m) { const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); const cells = []; for (let i = 0; i < first; i++) cells.push(null); for (let d = 1; d <= days; d++) cells.push(y + '-' + pad(m + 1) + '-' + pad(d)); while (cells.length % 7) cells.push(null); const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7)); return weeks; }
/** 2주 달력: 고른 날이 속한 주(일요일 시작 — 달력과 같은 요일 순서)와 다음 주, 14일 */
export function twoWeeks(dateKey) { const sun = addDays(dateKey, -dowOf(dateKey)); return Array.from({ length: 14 }, (_, i) => addDays(sun, i)); }
