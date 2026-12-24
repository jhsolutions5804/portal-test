import { esc } from '../../core/ui.js?v=20261224g';
import { holidayName } from '../../shared/holidays.js?v=20261224g';
import { itemsForKey, rangeText, TAG_COLOR, TAG_LABEL, dowOf, monthGrid, addDays } from './schedule.js?v=20261224g';
import { dday, infoRows, statusLabel, missingReports } from './home.js?v=20261224g';
/* 프로젝트 홈(PC) — 영업기획 홈과 같은 구성(대표님 2026-12-24): 제목·보기 전환 → 요약 카드 4칸(누르면 목록) → 일정 달력 + 그날 목록 → 맨 아래 기본정보 한 줄.
 * 모양도 영업기획 홈·공용 달력의 스타일(plan.css .ph-home, calendar.css .jh-cal)을 그대로 쓴다. 폰은 home-view.js 의 세로 배치. 모든 프로젝트 같은 형식이고, 화면 안에서 프로젝트를 고르지 않는다. */
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const f1 = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1);
const md = (k) => k.slice(5).replace('-', '.'); const dayText = (k) => Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일 (' + DOW[dowOf(k)] + ')';
const url = (st, sub) => '#/pjt/' + encodeURIComponent(st.proj) + '/' + sub;
const color = (t) => TAG_COLOR[t] || TAG_COLOR.admin;
const chip = (t, tone) => '<span class="jh-pjt__chip" data-tone="' + tone + '">' + esc(t) + '</span>';
const line = (t) => String(t || '').trim().split('\n')[0];
const kpi = (st, key, label, value, unit, info) => '<button type="button" class="jh-plan__kpi" data-hm-kpi="' + key + '" aria-pressed="' + (st.open === key) + '"><span class="jh-field__hint">' + label + '</span><strong>' + esc(value) + (unit ? '<span class="jh-field__hint"> ' + esc(unit) + '</span>' : '') + '</strong><small>' + esc(info) + '</small><span class="jh-field__hint">보기 ›</span></button>';
/** 요약 카드 4칸. 아직 읽는 중이면 "…", 읽지 못했으면 "–"(0 으로 보이면 실적이 없는 것으로 오해한다) */
function cards(st) {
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
/** 월 달력: 칸마다 일정 이름(색 = 구분), 두 건부터는 건수도 */
function calendar(st) {
  const { y, m } = st.month; const first = y + '-' + String(m + 1).padStart(2, '0') + '-01'; const from = addDays(first, -dowOf(first));
  const days = Array.from({ length: monthGrid(y, m).length * 7 }, (_, i) => addDays(from, i));
  const cells = days.map((k) => {
    const list = itemsForKey(st.schedules, k); const hol = holidayName(k); const off = hol || list.some((x) => x.tag === 'off');
    return '<button type="button" class="jh-cal__day" data-hm-day="' + k + '" data-dow="' + dowOf(k) + '"' + (k.slice(0, 7) === first.slice(0, 7) ? '' : ' data-out="true"') + (off ? ' data-hol="true"' : '') + (k === st.today ? ' data-today="true"' : '') + (k === st.date ? ' aria-current="date"' : '') + ' aria-label="' + esc(k.replace(/-/g, '.') + (hol ? ' ' + hol : '') + ' · 일정 ' + list.length + '건') + '"' + (list.length ? ' title="' + esc(list.map((x) => [x.time, x.text].filter(Boolean).join(' ')).join('\n')) + '"' : '') + '><span class="jh-cal__num">' + Number(k.slice(8)) + '</span>'
      + (list.length > 1 ? '<span class="pp-count">' + list.length + '<i>건</i></span>' : '') + (hol ? '<span class="jh-cal__hol">' + esc(hol) + '</span>' : '') + list.slice(0, 3).map((x) => '<span class="jh-cal__ev" style="border-left-color:' + color(x.tag) + '">' + esc(x.text || '(내용 없음)') + '</span>').join('') + '</button>';
  }).join('');
  return '<section class="jh-panel jh-card" aria-label="일정 달력"><div class="jh-form"><div class="jh-cal" data-in-widget="true"><div class="jh-cal__gridwrap"><div class="jh-cal__bar pp-bar"><button type="button" class="jh-btn" data-variant="ghost" data-hm-nav="-1" aria-label="이전 달">‹</button><strong class="jh-cal__title">' + y + '년 ' + (m + 1) + '월</strong><button type="button" class="jh-btn" data-variant="ghost" data-hm-nav="1" aria-label="다음 달">›</button><button type="button" class="jh-btn" data-variant="secondary" data-hm-nav="today">오늘</button></div>'
    + '<div class="jh-cal__grid">' + DOW.map((d, i) => '<div class="jh-cal__wd" data-dow="' + i + '">' + d + '</div>').join('') + cells + '</div></div></div></div></section>';
}
/** 달력 오른쪽: 고른 날짜의 일정, 그 아래 그날 공사일보 */
function day(st) {
  const items = itemsForKey(st.schedules, st.date); const hol = holidayName(st.date); const rep = st.reports.find((r) => r.date === st.date);
  const list = items.map((u) => '<div class="jh-pjt__srow"><span class="jh-pjt__tag" style="background:' + color(u.tag) + '22;color:' + color(u.tag) + '">' + esc(TAG_LABEL[u.tag] || '기타') + '</span><div class="jh-pjt__sbody"><div class="jh-pjt__stitle">' + (u.time ? '<span class="jh-pjt__stime">' + esc(u.time) + '</span> ' : '') + esc(u.text || '(내용 없음)') + '</div><div class="jh-field__hint">' + esc(rangeText(u)) + (u.place ? ' · 📍 ' + esc(u.place) : '') + (u.att ? ' · 👥 ' + esc(u.att) : '') + '</div></div></div>').join('');
  return '<section class="jh-panel jh-card jh-cal-list pp-day" aria-label="고른 날짜의 일정과 공사일보"><div class="jh-cal__dayhead"><h3>' + dayText(st.date) + (hol ? ' <small>' + esc(hol) + '</small>' : '') + ' <small>' + items.length + '건</small></h3><a class="jh-btn" data-variant="primary" href="' + url(st, 'schedule/' + st.date) + '">일정 등록·수정</a></div>'
    + '<div class="pp-daylist" tabindex="0" aria-label="일정 목록">' + (list || '<div class="jh-empty">이 날짜에 등록된 일정이 없습니다.</div>') + '</div>'
    + '<div class="pp-rep"><div><b>공사일보</b> ' + chip(rep ? '작성됨' : '작성 전', rep ? 'blue' : 'amber') + '<a class="jh-btn" data-variant="secondary" href="' + url(st, 'report/' + st.date) + '">' + (rep ? '일보 보기' : '일보 작성') + '</a></div>' + (rep ? '<p>' + esc(rep.author) + (line(rep.content) ? ' · ' + esc(line(rep.content)) : '') + '</p>' : '') + '</div></section>';
}
/** 공사일보 보기: 최근 일보 | 출역은 있는데 일보가 없는 날(이달) */
function reports(st) {
  const recent = st.reports.slice(0, 30); const miss = st.work ? missingReports(st.work.days, st.reportDates, st.today) : [];
  const box = (title, count, note, rows, none) => '<section class="ph-box"><header><div><h3>' + title + ' <em>' + count + '</em></h3><small>' + note + '</small></div></header><div class="ph-list">' + (rows || '<p class="jh-empty">' + none + '</p>') + '</div></section>';
  return '<div class="ph-queues">' + box('최근 공사일보', recent.length, '전체 ' + st.reports.length + '건 중 최근 순', recent.map((r) => '<a class="ph-entry" href="' + url(st, 'report/' + r.date) + '"><span class="ph-date">' + md(r.date) + '</span><span class="ph-party"><b>' + esc(line(r.content) || '(내용 없음)') + '</b><small>' + esc(r.author) + '</small></span><span class="ph-money">' + (r.head ? r.head + '명' : '') + '</span><span class="ph-term">보기</span></a>').join(''), '작성된 공사일보가 없습니다.')
    + box('작성할 일보', miss.length, Number(st.today.slice(5, 7)) + '월 · 출역은 있는데 일보가 없는 날', miss.map((d) => '<a class="ph-entry" href="' + url(st, 'report/' + d.date) + '"><span class="ph-date">' + md(d.date) + '</span><span class="ph-party"><b>출역 ' + d.head + '명 · 공수 ' + f1(d.md) + '</b><small>' + dayText(d.date) + '</small></span><span></span><span class="ph-term" data-late="' + (d.date < st.today) + '">' + (d.date < st.today ? '작성 전' : '오늘') + '</span></a>').join(''), st.work ? '이달에 빠진 일보가 없습니다.' : st.work === undefined ? '불러오는 중...' : '출역 기록을 불러오지 못했습니다.') + '</div>';
}
export function deskHtml(st) {
  const ended = !!(st.doc && st.doc.status === 'ended'); const view = st.open ? '' : st.view === 'reports' ? 'reports' : 'calendar';
  const tab = (k, l) => '<button type="button" data-hm-view="' + k + '" aria-pressed="' + (view === k) + '">' + l + '</button>';
  const work = st.open ? panel(st) : view === 'reports' ? reports(st) : '<div class="ph-calendar"><div class="jh-cal-embed"><div class="jh-cal-embed__grid">' + calendar(st) + day(st) + '</div></div></div>';
  const facts = infoRows(st.doc, st.unit || '대').filter(([k]) => k !== '프로젝트명' && k !== '공사 시작일');   // 이름은 제목에, 시작일은 공사 기간 카드에 있다
  return '<div class="jh-plan jh-plan--wide ph-home pp-home"><header class="ph-head"><h2>' + esc(st.label) + '</h2>' + chip(statusLabel(st.doc), ended ? 'gray' : 'blue') + '<span>' + st.today.replaceAll('-', '.') + ' 기준</span><div>' + tab('calendar', '일정') + tab('reports', '공사일보') + '</div></header>'
    + cards(st) + '<div class="ph-work">' + work + '</div><footer><strong>기본정보</strong>' + facts.map(([k, v]) => '<div class="pp-fact"><small>' + esc(k) + '</small> <b>' + esc(v) + '</b></div>').join('') + '</footer></div>';
}
