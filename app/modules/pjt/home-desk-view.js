import { esc } from '../../core/ui.js?v=20261228e';
import { itemsForKey, TAG_COLOR, dowOf } from './schedule.js?v=20261228e';
import { DOW, deskCal } from '../../shared/desk-cal.js?v=20261228e';
import { dday, infoRows, statusLabel, missingReports } from './home.js?v=20261228e';
/* 프로젝트 홈(PC) — 영업기획 홈과 같은 구성(대표님 2026-12-24): 제목·보기 전환 → 요약 카드 4칸(누르면 목록) → 일정 달력 + 그날 목록 → 맨 아래 기본정보 한 줄.
 * 모양도 영업기획 홈·공용 달력의 스타일(plan.css .ph-home, calendar.css .jh-cal)을 그대로 쓴다. 폰은 home-view.js 의 세로 배치. 모든 프로젝트 같은 형식이고, 화면 안에서 프로젝트를 고르지 않는다. */
const f1 = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1);
const md = (k) => k.slice(5).replace('-', '.'); const dayText = (k) => Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일 (' + DOW[dowOf(k)] + ')';
const url = (st, sub) => '#/pjt/' + encodeURIComponent(st.proj) + '/' + sub;
const color = (t) => TAG_COLOR[t] || TAG_COLOR.admin;
const chip = (t, tone) => '<span class="jh-pjt__chip" data-tone="' + tone + '">' + esc(t) + '</span>';
const line = (t) => String(t || '').trim().split('\n')[0];
const kpi = (st, key, label, value, unit, info) => '<button type="button" class="jh-plan__kpi" data-hm-kpi="' + key + '" aria-pressed="' + (st.open === key) + '"><span class="jh-field__hint">' + label + '</span><strong>' + esc(value) + (unit ? '<span class="jh-field__hint"> ' + esc(unit) + '</span>' : '') + '</strong><small>' + esc(info) + '</small><span class="jh-field__hint">보기 ›</span></button>';
/** 요약 카드 4칸. 아직 읽는 중이면 "…", 읽지 못했으면 "–"(0 으로 보이면 실적이 없는 것으로 오해한다) */
export function cards(st) {
  const P = st.progress, M = st.work, D = st.doc || {}; const wait = (x) => (x === undefined ? ['…', '', '불러오는 중'] : ['–', '', '불러오지 못했습니다']);
  const p = !P ? wait(P) : P.items ? [f1(P.pct), '%', '완료 ' + P.doneItems + ' / ' + P.items + (st.unit || '대')] : ['–', '', '공정 품목이 아직 없습니다'];
  const m = !M ? wait(M) : [f1(M.total), '공수', Number(st.today.slice(5, 7)) + '월 · ' + M.days.length + '일 투입'];
  const t = !M ? wait(M) : [String(M.today.length), '명', '공수 ' + f1(M.todayMd)];
  const n = dday(D.startDate, st.today); const s = n === null ? ['–', '', '시작일 미설정'] : [n >= 0 ? 'D+' + n : 'D−' + (-n), '', D.startDate + (n >= 0 ? ' 시작' : ' 시작 예정')];
  return '<div class="jh-plan__kpis">' + kpi(st, 'progress', '전체 공정율', ...p) + kpi(st, 'manday', '이달 공수', ...m) + kpi(st, 'today', '오늘 출역', ...t) + kpi(st, 'term', '공사 기간', ...s) + '</div>';
}
const row = (href, title, meta, right) => { const tag = href ? 'a' : 'div'; return '<' + tag + ' class="jh-plan__row"' + (href ? ' href="' + href + '"' : '') + '><span class="jh-plan__main"><strong>' + esc(title) + '</strong>' + (meta ? '<span class="jh-field__hint">' + esc(meta) + '</span>' : '') + '</span><strong>' + esc(right) + '</strong></' + tag + '>'; };
/** 요약 카드를 눌렀을 때의 목록 */
function panel(st) {
  const P = st.progress, M = st.work; let title = '', rows = [], none = '';
  if (st.open === 'progress') { title = '섹터별 공정율'; none = '공정 품목이 아직 없습니다'; rows = ((P && P.groups) || []).filter((g) => g.group.items.length).map((g) => row(url(st, 'progress'), g.group.name || '전체', g.calc.stages.map((x) => x.name + ' ' + x.done + '/' + x.total).join(' · '), f1(g.calc.pct) + '%')); }
  if (st.open === 'manday') { title = Number(st.today.slice(5, 7)) + '월 날짜별 공수'; none = '이달 공수가 아직 없습니다'; rows = ((M && M.days) || []).map((d) => row(url(st, 'attend/' + d.date), dayText(d.date), '출역 ' + d.head + '명', f1(d.md))); }
  if (st.open === 'today') { title = '오늘 출역'; none = '오늘 출역이 아직 없습니다'; rows = ((M && M.today) || []).map((w) => row(url(st, 'attend/' + st.today), w.name, w.role, f1(w.md))); }
  if (st.open === 'term') { title = '기본정보'; rows = infoRows(st.doc, st.unit || '대').map(([k, v]) => row('', k, '', v)); }
  const unread = (st.open === 'progress' && !P) || ((st.open === 'manday' || st.open === 'today') && !M);
  if (unread) none = (st.open === 'progress' ? P : M) === undefined ? '불러오는 중...' : '불러오지 못했습니다';
  return '<section class="jh-card"><div class="jh-panel__head"><h3>' + title + (rows.length && st.open !== 'term' ? ' (' + rows.length + ')' : '') + '</h3><button type="button" class="jh-btn" data-variant="ghost" data-hm-kpi="">닫기</button></div><div class="jh-plan__pad">' + (rows.join('') || '<div class="jh-empty">' + none + '</div>') + '</div></section>';
}
/** 달력 오른쪽: 고른 날짜의 일정 + 그날 공사일보 한 줄. 「일보 작성·보기」를 누르면 칸이 넓어지고 그 자리에서 일보를 쓴다.
 *  data-hm-slot 자리에는 일정·공사일보 화면의 조각(index.js 가 만든 요소)이 들어간다 — 달력을 다시 그려도 쓰던 내용이 남게 요소를 옮겨 붙인다 */
function day(st) {
  const rep = st.reports.find((r) => r.date === st.date); const items = itemsForKey(st.schedules, st.date);
  if (st.tri && st.open) return '<div class="pp-day pp-open">' + panel(st) + '</div>';   // 넓은 화면: 요약 카드의 목록은 일정 칸 자리에 열고 달력은 그대로 둔다
  if (st.tri) return '<section class="jh-panel jh-card jh-cal-list pp-day" aria-label="고른 날짜의 일정"><div class="pp-slot" data-hm-slot="sc"></div></section>';   // 넓은 화면: 일보는 맨 오른쪽 칸에 늘 있다
  if (st.side === 'report') return '<section class="jh-panel jh-card jh-cal-list pp-day pp-day--rep" aria-label="고른 날짜의 공사일보"><div class="pp-repbar"><button type="button" class="jh-btn" data-variant="secondary" data-hm-rep="close">‹ 일정 보기</button><span title="' + esc(items.map((u) => u.text).join('\n')) + '">' + (items.length ? '<b>' + dayText(st.date) + ' 일정 ' + items.length + '건</b> ' + esc(items.map((u) => u.text || '(내용 없음)').join(' · ')) : dayText(st.date) + ' 등록된 일정 없음') + '</span></div><div class="pp-slot" data-hm-slot="rp"></div></section>';
  return '<section class="jh-panel jh-card jh-cal-list pp-day" aria-label="고른 날짜의 일정과 공사일보"><div class="pp-slot" data-hm-slot="sc"></div>'
    + '<div class="pp-rep"><div><b>공사일보</b> ' + chip(rep ? '작성됨' : '작성 전', rep ? 'blue' : 'amber') + '<button type="button" class="jh-btn" data-variant="secondary" data-hm-rep="open">' + (rep || !st.manage ? '일보 보기' : '일보 작성') + '</button></div>' + (rep ? '<p>' + esc(rep.author) + (line(rep.content) ? ' · ' + esc(line(rep.content)) : '') + '</p>' : '') + '</div></section>';
}
const cur = (st, k) => (st.tri && k === st.date ? ' aria-current="true"' : '');   // 오른쪽 칸에 열려 있는 일보
/** 공사일보 보기: 최근 일보 | 출역은 있는데 일보가 없는 날(이달) */
function reports(st) {
  const months = [...new Set(st.reports.map(r => r.date.slice(0,7)))].sort().reverse();
  const month = months.includes(st.reportMonth) ? st.reportMonth : '';
  const recent = month ? st.reports.filter(r => r.date.startsWith(month+'-')) : st.reports.slice(0,30);
  const picker = months.length ? '<select class="jh-select" data-report-month aria-label="공사일보 조회월"><option value="">최근 30건</option>' + months.map(m => '<option value="'+esc(m)+'"'+(month===m?' selected':'')+'>'+esc(m.replace('-','년 '))+'월</option>').join('')+'</select>' : ''; const miss = st.work ? missingReports(st.work.days, st.reportDates, st.today) : [];
  const box = (title, count, note, rows, none, control = '') => '<section class="ph-box"><header><div><h3>' + title + ' <em>' + count + '</em></h3><small>' + note + '</small></div>' + control + '</header><div class="ph-list">' + (rows || '<p class="jh-empty">' + none + '</p>') + '</div></section>';
  return '<div class="ph-queues">' + box(month ? '공사일보' : '최근 공사일보', recent.length, '전체 ' + st.reports.length + '건 · 최신순', recent.map((r) => '<button type="button" class="ph-entry" data-hm-open="' + r.date + '"' + cur(st, r.date) + '><span class="ph-date">' + md(r.date) + '</span><span class="ph-party"><b>' + esc(line(r.content) || '(내용 없음)') + '</b><small>' + esc(r.author) + '</small></span><span class="ph-money">' + (r.head ? r.head + '명' : '') + '</span><span class="ph-term">보기</span></button>').join(''), '작성된 공사일보가 없습니다.', picker)
    + box('작성할 일보', miss.length, Number(st.today.slice(5, 7)) + '월 · 출역은 있는데 일보가 없는 날', miss.map((d) => '<button type="button" class="ph-entry" data-hm-open="' + d.date + '"' + cur(st, d.date) + '><span class="ph-date">' + md(d.date) + '</span><span class="ph-party"><b>출역 ' + d.head + '명 · 공수 ' + f1(d.md) + '</b><small>' + dayText(d.date) + '</small></span><span></span><span class="ph-term" data-late="' + (d.date < st.today) + '">' + (d.date < st.today ? '작성 전' : '오늘') + '</span></button>').join(''), st.work ? '이달에 빠진 일보가 없습니다.' : st.work === undefined ? '불러오는 중...' : '출역 기록을 불러오지 못했습니다.') + '</div>';
}
/** 넓은 화면(본문 칸 1200px 이상)의 맨 오른쪽 칸: 고른 날짜의 공사일보, 「목록」을 누르면 이 칸만 목록으로 바뀐다(대표님 2026-12-24 "달력을 줄이고 일정은 왼쪽으로, 일보를 오른쪽 끝에") */
const side = (st) => (!st.tri ? '' : st.view === 'reports' ? '<div class="pp-side pp-replist" aria-label="공사일보 목록">' + reports(st) + '</div>' : '<section class="jh-panel jh-card pp-day pp-day--rep pp-side" aria-label="고른 날짜의 공사일보"><div class="pp-slot" data-hm-slot="rp"></div></section>');
export function deskHtml(st) {
  const ended = !!(st.doc && st.doc.status === 'ended'); const view = st.open && !st.tri ? '' : st.view === 'reports' ? 'reports' : 'calendar';
  const tab = (k, l) => '<button type="button" data-hm-view="' + k + '" aria-pressed="' + (view === k) + '">' + l + '</button>';
  const work = st.open && !st.tri ? panel(st) : view === 'reports' && !st.tri ? reports(st) : '<div class="ph-calendar"><div class="jh-cal-embed"><div class="jh-cal-embed__grid">' + deskCal({ two: st.two, month: st.month, date: st.date, anchor: st.anchor, today: st.today, items: st.schedules, marks: st.reportDates }, 'hm', (x) => color(x.tag)) + day(st) + '</div></div></div>';
  const facts = infoRows(st.doc, st.unit || '대').filter(([k]) => k !== '프로젝트명' && k !== '공사 시작일');   // 이름은 제목에, 시작일은 공사 기간 카드에 있다
  return '<div class="jh-plan jh-plan--wide ph-home pp-home"' + (st.tri ? ' data-tri' : view === 'calendar' && st.side === 'report' ? ' data-side="report"' : '') + '><header class="ph-head"><h2>' + esc(st.label) + '</h2>' + chip(statusLabel(st.doc), ended ? 'gray' : 'blue') + '<span>' + st.today.replaceAll('-', '.') + ' 기준</span><div>' + tab('calendar', st.tri ? '공사일보' : '달력') + tab('reports', st.tri ? '목록' : '일보 목록') + '</div></header>'
    + cards(st) + '<div class="ph-work">' + work + '</div><footer><strong>기본정보</strong>' + facts.map(([k, v]) => '<div class="pp-fact"><small>' + esc(k) + '</small> <b>' + esc(v) + '</b></div>').join('') + '</footer>' + side(st) + '</div>';
}
