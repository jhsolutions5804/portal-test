/* PC 일정 달력 — PJT 프로젝트 홈·전체 일정과 전자결재 홈이 같이 쓴다(표시만). 월간·2주 보기는 메인 홈의 달력과 같은 이름·같은 규칙이고 모양도 공용 달력(calendar.css .jh-cal)을 쓴다. */
import { esc } from '../core/ui.js?v=20261225a';
import { holidayName } from './holidays.js?v=20261225a';
import { pad, itemsForKey, monthGrid, twoWeeks, dowOf, addDays } from './cal-days.js?v=20261225a';
export const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const monthOf = (k) => ({ y: Number(k.slice(0, 4)), m: Number(k.slice(5, 7)) - 1 });
/** 2주 보기가 보여 줄 첫 주는 anchor 가 정한다 — 둘째 주 날짜를 골라도 보이는 두 주가 움직이지 않게(메인 홈과 같다)
 *  이전·다음·오늘을 눌렀을 때의 날짜와 달. 월간은 같은 일자로 한 달씩(없는 날은 말일), 2주는 메인 홈처럼 7일씩 */
export function moveCal(cal, v, today) {
  if (v === 'today') return { date: today, anchor: today, month: monthOf(today) };
  if (cal.two) { const date = addDays(cal.anchor || cal.date || today, Number(v) * 7); return { date, anchor: date, month: monthOf(date) }; }
  const t = cal.month.y * 12 + cal.month.m + Number(v), y = Math.floor(t / 12), m = ((t % 12) + 12) % 12; const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const date = y + '-' + pad(m + 1) + '-' + pad(Math.min(Number((cal.date || today).slice(8)), last)); return { month: { y, m }, date, anchor: date };
}
/** cal = { two, month: { y, m }, date(고른 날), anchor(2주의 첫 주를 정하는 날), today, items }, attr = 누르기 이름('hm' → data-hm-day·data-hm-nav·data-hm-period), color(일정) → 색, sub(일정) → 2주 칸에 덧붙일 글(없으면 생략). cal.marks = 공사일보를 쓴 날짜들(Set, 없으면 표시 안 함).
 *  cal.dayItems(날짜, 2주인가) → 그날 칸에 적을 줄(순서 그대로) 을 주면 items 대신 쓰고, 건수 숫자는 달지 않는다(전자결재: 업무일지 작성 수·결재 대기·연차). cal.name = 달력 이름 */
export function deskCal(cal, attr, color, sub) {
  const { y, m } = cal.month; const first = y + '-' + pad(m + 1) + '-01'; const from = addDays(first, -dowOf(first)); const two = !!cal.two; const limit = two ? 5 : cal.dayItems ? 4 : 3;
  const days = two ? twoWeeks(cal.anchor || cal.date || cal.today) : Array.from({ length: monthGrid(y, m).length * 7 }, (_, i) => addDays(from, i));
  const dot = (k) => k.slice(5).replace('-', '.'); const title = two ? dot(days[0]) + ' – ' + dot(days[13]) : y + '년 ' + (m + 1) + '월';
  const btn = (v, label, aria, variant) => '<button type="button" class="jh-btn" data-variant="' + (variant || 'ghost') + '" data-' + attr + '-nav="' + v + '"' + (aria ? ' aria-label="' + aria + '"' : '') + '>' + label + '</button>';
  const per = (v, label) => '<button type="button" class="jh-segmented__item" data-' + attr + '-period="' + v + '" aria-pressed="' + ((v === 'two') === two) + '">' + label + '</button>';
  const cells = days.map((k) => {
    const own = typeof cal.dayItems === 'function'; const list = own ? cal.dayItems(k, two) : itemsForKey(cal.items, k); const hol = holidayName(k); const off = hol || list.some((x) => x.tag === 'off');
    return '<button type="button" class="jh-cal__day" data-' + attr + '-day="' + k + '" data-dow="' + dowOf(k) + '"' + (two || k.slice(0, 7) === first.slice(0, 7) ? '' : ' data-out="true"') + (off ? ' data-hol="true"' : '') + (k === cal.today ? ' data-today="true"' : '') + (k === cal.date ? ' aria-current="date"' : '') + ' aria-label="' + esc(k.replace(/-/g, '.') + (hol ? ' ' + hol : '') + (own ? list.map((x) => ' · ' + x.text).join('') : ' · 일정 ' + list.length + '건') + (cal.marks && cal.marks.has(k) ? ' · 공사일보 작성됨' : '')) + '"'
      + (list.length ? ' title="' + esc(list.map((x) => [x.time, x.text, x.pjtName].filter(Boolean).join(' ')).join('\n')) + '"' : '') + '><span class="jh-cal__num">' + (two && k.slice(8) === '01' ? Number(k.slice(5, 7)) + '/' : '') + Number(k.slice(8)) + '</span>'
      + (cal.marks && cal.marks.has(k) ? '<span class="pp-mark"><i>일보</i></span>' : '') + (list.length > 1 && !own ? '<span class="pp-count">' + list.length + '<i>건</i></span>' : '') + (hol ? '<span class="jh-cal__hol">' + esc(hol) + '</span>' : '')
      + list.slice(0, limit).map((x) => '<span class="jh-cal__ev"' + (x.tone ? ' data-tone="' + x.tone + '"' : '') + ' style="border-left-color:' + color(x) + '">' + (two && x.time && x.time !== '00~24' ? '<time>' + esc(x.time) + '</time>' : '') + esc(x.text || '(내용 없음)') + (two && sub && sub(x) ? '<small>' + esc(sub(x)) + '</small>' : '') + '</span>').join('')
      + ((two || own) && list.length > limit ? '<span class="jh-cal__more">+' + (list.length - limit) + '건</span>' : '') + '</button>';
  }).join('');
  return '<section class="jh-panel jh-card" aria-label="' + esc(cal.name || '일정 달력') + '"><div class="jh-form"><div class="jh-cal" data-in-widget="true"><div class="jh-cal__gridwrap"><div class="jh-cal__bar pp-bar">' + btn(-1, '‹', two ? '이전 주' : '이전 달') + '<strong class="jh-cal__title">' + title + '</strong>' + btn(1, '›', two ? '다음 주' : '다음 달') + btn('today', '오늘', '', 'secondary')
    + '<div class="jh-segmented" role="group" aria-label="일정 보기 기간">' + per('month', '월간') + per('two', '2주') + '</div></div>'
    + '<div class="jh-cal__grid" data-rows="' + days.length / 7 + '">' + DOW.map((d, i) => '<div class="jh-cal__wd" data-dow="' + i + '">' + d + '</div>').join('') + cells + '</div></div></div></div></section>';
}
