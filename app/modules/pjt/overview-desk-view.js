/* 전체 일정(PC) — 왼쪽 진행 중 프로젝트 목록 | 가운데 일정 달력(월간·2주) | 오른쪽 고른 날짜의 일정(좁게). 화면 높이를 다 쓴다(대표님 2026-12-24).
 * 목록의 색 = 달력 일정의 색. 불러오기·이벤트는 overview-index.js, 폰은 overview-view.js 의 세로 배치. */
import { esc } from '../../core/ui.js?v=20261225a';
import { holidayName } from '../../shared/holidays.js?v=20261225a';
import { rangeText, dowOf, itemsForKey } from './schedule.js?v=20261225a';
import { DOW, deskCal } from '../../shared/desk-cal.js?v=20261225a';
import { colorOf, cardOf } from './overview.js?v=20261225a';
const f1 = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1);
const keysOf = (st) => st.projects.map((p) => p.key);
/** 진행 중 프로젝트 목록. 누르면 그 프로젝트의 홈. stats[key] = { pct, items, headcount } — 읽는 중이면 "…", 읽지 못했으면 "–"(0 으로 보이지 않게) */
export function projectsInner(st) {
  const rows = st.projects.map((p) => {
    const s = (st.stats || {})[p.key] || {}; const c = cardOf(p, s, st.today); const val = (v, text) => (v === undefined ? '…' : v === null ? '–' : text); const none = typeof s.pct === 'number' && !s.items;
    return '<a class="po-proj" href="#/pjt/' + encodeURIComponent(p.key) + '/home" style="--pc:' + colorOf(keysOf(st), p.key) + '"><b>' + esc(c.name) + '</b>' + (c.info.length ? '<small>' + esc(c.info.join(' · ')) + '</small>' : '')
      + '<span class="po-bar"><i style="width:' + (typeof s.pct === 'number' ? Math.max(0, Math.min(100, s.pct)) : 0) + '%"></i></span>'
      + '<span class="po-facts"><span>공정율 <strong>' + (none ? '–' : val(s.pct, f1(s.pct) + '%')) + '</strong></span><span>오늘 출역 <strong>' + val(s.headcount, s.headcount + '명') + '</strong></span>' + (c.dplus === '미설정' ? '' : '<span>' + c.dplus + '</span>') + '</span></a>';
  }).join('');
  return '<div class="jh-cal__dayhead"><h3>진행 중 프로젝트 <small>' + st.projects.length + '개</small></h3></div><div class="po-rows">' + (rows || '<div class="jh-empty">진행 중인 프로젝트가 없습니다.</div>') + '</div>';
}
/** 고른 날짜의 일정. 누르면 그 프로젝트의 일정 탭(그 날짜로) */
function dayInner(st) {
  const k = st.sel; const items = itemsForKey(st.items, k); const hol = holidayName(k);
  return '<div class="jh-cal__dayhead"><h3>' + Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일 (' + DOW[dowOf(k)] + ')' + (hol ? ' <small>' + esc(hol) + '</small>' : '') + ' <small>' + items.length + '건</small></h3></div><div class="po-rows">'
    + (items.map((u) => '<button type="button" class="po-it" style="--pc:' + colorOf(keysOf(st), u.pjtKey) + '" data-ov-sched="' + esc(u.pjtKey) + '" title="이 프로젝트의 일정 탭에서 보기·수정"><small>' + esc(u.pjtName || '') + '</small><b>' + esc(u.text || '(내용 없음)') + '</b><span>' + esc(rangeText(u)) + (u.place ? ' · ' + esc(u.place) : '') + '</span></button>').join('') || '<div class="jh-empty">이 날짜에 등록된 일정이 없습니다.</div>') + '</div>';
}
/** 달력·그날 일정 — 날짜를 고르거나 옮길 때 이 부분만 다시 그린다(프로젝트 목록의 스크롤 자리를 지킨다) */
export const deskCalInner = (st) => deskCal({ two: st.two, month: { y: st.y, m: st.m }, date: st.sel, anchor: st.anchor, today: st.today, items: st.items }, 'ov', (x) => colorOf(keysOf(st), x.pjtKey), (x) => x.pjtName)
  + '<section class="jh-panel jh-card jh-cal-list po-day" aria-label="고른 날짜의 일정">' + dayInner(st) + '</section>';
export function overviewDeskHtml(st, form) {
  return '<div class="jh-plan jh-plan--wide ph-home po-home"><header class="ph-head"><h2>전체 일정</h2><span>' + st.today.replaceAll('-', '.') + ' 기준</span>' + (st.admin ? '<button type="button" class="jh-btn po-new" data-variant="primary" data-ov-new' + (form ? ' disabled' : '') + '>＋ 신규 프로젝트</button>' : '') + '</header>'
    + '<div class="ph-work">' + (form || '<div class="ph-calendar"><div class="jh-cal-embed"><div class="jh-cal-embed__grid po-grid"><section class="jh-panel jh-card jh-cal-list po-list" id="ov-list" aria-label="진행 중 프로젝트">' + projectsInner(st) + '</section><div class="po-cal" id="ov-cal">' + deskCalInner(st) + '</div></div></div></div>') + '</div></div>';
}
