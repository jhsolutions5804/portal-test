/* 전자결재 홈(대표님 2026-12-24 개편): 위 요약 카드 4장, 아래 [목록 | 달력 | 고른 문서] 나란히. 문서를 골라도 달력은 그대로 있고 오른쪽 칸만 바뀐다.
 * HTML 만 만든다 — 불러오기·이벤트는 index.js 의 mountHome, 날짜별 계산은 home-cal.js. 틀·카드·달력 모양은 영업기획·PJT 홈(.ph-home, plan.css)과 같다. */
import { esc } from '../../core/ui.js?v=20261228e';
import { tabsOf, kindLabel, docTitle, isDriveLog, docDay } from './logic.js?v=20261228e';
import { docRowHtml, todoRowHtml, bulkBarHtml, detailHtml } from './views.js?v=20261228e';
import { isPostWait } from './home-stats.js?v=20261228e';
import { dayLines, dayDocs, logsOn, leavesOn, writesLogs } from './home-cal.js?v=20261228e';
import { dailyToday, dayOfWeek } from './home-daily.js?v=20261228e';
import { deskCal, DOW } from '../../shared/desk-cal.js?v=20261228e';
import { holidayName } from '../../shared/holidays.js?v=20261228e';

export const keyOf = (d) => d.dtype + '/' + d.id;
const LISTS = [['todo', '결재'], ['post', '게시'], ['cc', '참조'], ['mine', '내 문서']];
const EMPTY = { todo: '결재할 문서가 없습니다.', post: '게시할 문서가 없습니다.', cc: '참조받은 문서가 없습니다.', mine: '올린 문서가 없습니다.', day: '이 날짜의 문서가 없습니다.' };
const MORE = { cc: '#/edoc/box?tab=cc', mine: '#/edoc/box?tab=mine' };
export const LIST_MAX = 40;   // 홈 목록에 한 번에 보이는 줄 수(나머지는 내 문서에서)

/** 홈의 네 목록 — 결재할 문서 / 게시할 문서 / 참조받은 문서 / 내 문서(운행일지 제외) */
export function homeLists(docs, me) {
  return { todo: docs.filter((d) => tabsOf(d, me).todo), post: docs.filter((d) => isPostWait(d, me)), cc: docs.filter((d) => tabsOf(d, me).cc && d.status !== 'draft' && d.status !== 'rejected'), mine: docs.filter((d) => d.authorUid === me.uid && !isDriveLog(d)) };
}
/** 처음 보일 목록: 할 일이 있는 것부터 */
export const firstList = (lists) => (lists.todo.length ? 'todo' : lists.post.length ? 'post' : 'mine');
/** 지금 보이는 목록의 문서. 종류를 골랐으면 그 종류만 */
export function rowsOf(st) {
  const all = st.list === 'day' ? dayDocs(st.ix, st.day) : st.lists[st.list] || [];
  const query = st.desktop && st.search ? st.search.toLowerCase() : '';
  return all.filter(d => (!st.kind || kindLabel(d) === st.kind) &&
    (!query || [docTitle(d), d.authorName, d.pjtName, d.pjtCode].some(v => v && String(v).toLowerCase().includes(query))));
}
const kindsOf = (rows) => { const m = new Map(); rows.forEach((d) => m.set(kindLabel(d), (m.get(kindLabel(d)) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const dayTitle = (k) => Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일 (' + DOW[dayOfWeek(k)] + ')';

/* ── 요약 카드 4장 ── */
const h1 = (n) => String(Math.round((Number(n) || 0) * 10) / 10);
const kpi = (key, label, value, unit, info, go, on, tone) => '<button type="button" class="jh-plan__kpi" data-eh-kpi="' + key + '" aria-pressed="' + !!on + '"><span class="jh-field__hint">' + label + '</span><strong' + (tone ? ' data-tone="' + tone + '"' : '') + '>' + value + (unit ? '<span class="jh-field__hint"> ' + esc(unit) + '</span>' : '') + '</strong><small>' + esc(info) + '</small><span class="jh-field__hint">' + go + ' ›</span></button>';
function workCard(w) {
  const label = '이번 달 근로시간'; const add = (v, u, i) => kpi('work', label, v, u, i, '출퇴근');
  if (w.state === 'loading') return add('…', '', '불러오는 중'); if (w.state === 'unlinked') return add('–', '', '근무자 명부와 연동되지 않은 계정입니다'); if (w.state === 'error') return add('–', '', '불러오지 못했습니다');
  const s = w.summary; return add(h1(s.total) + 'h', '/ ' + h1(s.standard) + 'h', (s.overtime > 0 ? '초과 ' + h1(s.overtime) + 'h · 초과근로 가능 ' + h1(s.otRemain) + 'h' : '정규 잔여 ' + h1(s.remain) + 'h') + (s.leaveHours > 0 ? ' · 유급휴가 ' + h1(s.leaveHours) + 'h 포함' : ''));
}
function leaveCard(l) {
  const add = (v, u, i) => kpi('leave', '내 연차', v, u, i, '연차 신청');
  if (l.state === 'loading') return add('…', '', '불러오는 중'); if (l.state === 'nohire') return add('–', '', '명부에 입사일이 없습니다'); if (l.state === 'error') return add('–', '', '불러오지 못했습니다');
  const b = l.balance; return add(h1(b.remain) + '일', '남음', '부여 ' + h1(b.granted) + '일 · 사용 ' + h1(b.used) + '일' + (b.planned ? ' (예정 ' + h1(b.planned) + '일 포함)' : ''));
}
export function kpisHtml(st) {
  const { todo, post, mine } = st.lists; const n = (s) => mine.filter((d) => s.indexOf(d.status) !== -1).length; const rej = n(['rejected']), dr = n(['draft']), run = n(['pending', 'reviewing']);
  return '<div class="jh-plan__kpis">' + kpi('todo', '결재할 문서', todo.length, '건', todo.length ? kindsOf(todo).slice(0, 3).map((x) => x[0] + ' ' + x[1]).join(' · ') : post.length ? '게시할 문서 ' + post.length + '건' : '모두 처리했습니다', '보기', st.list === 'todo')
    + kpi('mine', '내 문서', rej || dr ? [rej ? '반려 ' + rej : '', dr ? '임시저장 ' + dr : ''].filter(Boolean).join(' · ') : '진행 ' + run, rej || dr ? '' : '건', rej ? '반려된 문서를 고쳐 다시 올려 주세요' : dr ? '결재 진행 ' + run + '건' : '반려·임시저장 없음', '보기', st.list === 'mine', rej ? 'neg' : '')
    + workCard(st.work) + leaveCard(st.leave) + '</div>';
}

/* ── 왼쪽 목록 ── */
function dayNote(st) {   // 고른 날짜의 업무일지·연차 한 줄 요약
  const l = logsOn(st.ix, st.day); const lv = leavesOn(st.ix, st.day); const now = st.day === st.today; const row = (k, v, tone) => '<p' + (tone ? ' data-tone="' + tone + '"' : '') + '><b>' + k + '</b><span>' + esc(v) + '</span></p>';
  const out = (l.expect ? (l.self ? row('업무일지', l.missing.length ? (now ? '작성 전' : '미작성') : '작성함', l.missing.length ? 'bad' : '') : row('업무일지', l.done + '/' + l.expect + '명 작성') + (l.missing.length ? row(now ? '작성 전' : '미작성', l.missing.join(', '), 'bad') : '')) : '') + (lv.length ? row('휴가', lv.map((x) => x.name + '(' + x.kind + ')').join(', ')) : '');
  return out ? '<div class="eh-note">' + out + '</div>' : '';
}
export function listInner(st) {
  const day = st.list === 'day'; const base = day ? dayDocs(st.ix, st.day) : st.lists[st.list] || []; const rows = rowsOf(st); const kinds = kindsOf(base); const max = st.more || (st.desktop && st.search) ? Infinity : st.desktop ? LIST_MAX : 5;
  const head = day ? '<div class="eh-dayhead"><h3>' + dayTitle(st.day) + (holidayName(st.day) ? ' <small>' + esc(holidayName(st.day)) + '</small>' : '') + ' <small>' + base.length + '건</small></h3><button type="button" class="jh-btn" data-variant="ghost" data-eh-list="' + st.back + '">✕ 닫기</button></div>' + dayNote(st)
    : '<div class="jh-edoc-tabs" role="tablist" aria-label="문서 목록">' + LISTS.map(([k, l]) => '<button type="button" role="tab" class="jh-tab' + (st.list === k ? ' is-active' : '') + '" aria-selected="' + (st.list === k) + '" data-eh-list="' + k + '">' + l + '<span class="jh-tab__count">' + st.lists[k].length + '</span></button>').join('') + '</div>';
  const chips = kinds.length > 1 && (day || st.list === 'todo') ? '<div class="eh-kinds" role="group" aria-label="문서 종류">' + [['', base.length, '전체']].concat(kinds.map((x) => [x[0], x[1], x[0]])).map(([k, n, l]) => '<button type="button" data-eh-kind="' + esc(k) + '" aria-pressed="' + ((st.kind || '') === k) + '">' + esc(l) + ' <b>' + n + '</b></button>').join('') + '</div>' : '';
  const shown = rows.slice(0, max); const rest = rows.length - shown.length;
  const more = rest <= 0 ? '' : MORE[st.list] && st.desktop ? '<a class="jh-link eh-more" href="' + MORE[st.list] + '">' + rest + '건 더 보기 ›</a>' : '<button type="button" class="jh-btn eh-more" data-variant="ghost" data-eh-more>' + rest + '건 더 보기</button>';
  const search = st.desktop ? '<form class="eh-find" data-eh-find><input class="jh-input" aria-label="현재 목록 검색" placeholder="제목 · 작성자 · 현장" value="'+esc(st.search||'')+'"><button class="jh-btn" type="submit">검색</button>' +
    (st.search ? '<button type="button" class="jh-btn" data-eh-clear aria-label="검색 해제">×</button>' : '') + '</form>' : '';
  return head + chips + search + '<div class="jh-doclist" data-rows>' + (shown.length ? shown.map((d) => (tabsOf(d, st.me).todo ? todoRowHtml(d, st.me, st.sel, st.bulk) : docRowHtml(d, st.me, st.sel))).join('') : '<div class="jh-empty">' + (st.desktop && st.search ? '검색 결과가 없습니다.' : EMPTY[st.list]) + '</div>') + more + '</div>' + bulkBarHtml(rows, st.me, st.bulk);
}

/* ── 가운데 달력 ── */
const COLOR = { ok: 'var(--c-success)', bad: 'var(--c-danger)', warn: 'var(--c-warn)', wait: 'var(--c-primary)', rest: 'var(--c-ink-3)' };
export const calInner = (st) => deskCal({ two: st.two, month: st.month, date: st.list === 'day' ? st.day : '', anchor: st.anchor, today: st.today, name: '전자결재 달력', dayItems: (k, two) => dayLines(st.ix, k, two && st.desktop, st.desktop ? st.tight : 4) }, 'eh', (x) => COLOR[x.tone]);

/* ── 오른쪽 문서 ── */
export function docInner(st) {
  const rows = rowsOf(st); const i = rows.findIndex((d) => keyOf(d) === st.sel); const nav = (d, label, aria) => '<button type="button" class="jh-btn" data-variant="ghost" data-eh-step="' + d + '" aria-label="' + aria + '"' + (rows[i + d] ? '' : ' disabled') + '>' + label + '</button>';
  const bar = i >= 0 && rows.length > 1 ? '<div class="eh-step"><span>' + (st.list === 'day' ? dayTitle(st.day) : LISTS.find((x) => x[0] === st.list)[1]) + ' <b>' + (i + 1) + '</b> / ' + rows.length + '</span>' + nav(-1, '‹ 이전', '이전 문서') + nav(1, '다음 ›', '다음 문서') + '</div>' : '';
  return bar + detailHtml({ me: st.me, doc: st.cur, loading: st.sel && !st.cur && !st.gone, empty: st.gone ? '문서를 찾을 수 없거나 열람 권한이 없습니다.' : st.desktop && st.search ? '검색 결과가 없습니다.' : EMPTY[st.list], next: !!nextTodo(st, st.cur) });
}
/** 지금 문서를 처리한 뒤 이어서 볼 결재 문서: 보이는 목록에서 아래쪽 먼저, 없으면 위쪽 */
export function nextTodo(st, cur) {
  if (!cur || !tabsOf(cur, st.me).todo) return null; const vis = rowsOf(st); const src = vis.some((d) => keyOf(d) === keyOf(cur)) ? vis : st.lists.todo; const at = src.findIndex((d) => keyOf(d) === keyOf(cur)); const ok = (d) => keyOf(d) !== keyOf(cur) && tabsOf(d, st.me).todo;
  return src.slice(at + 1).find(ok) || src.slice(0, Math.max(0, at)).reverse().find(ok) || null;
}

/** 머리의 오늘 업무일지 안내 — 업무일지를 쓰는 사람에게만, 쉬는 날에는 안 쓴 것을 재촉하지 않는다 */
function logButton(st) {
  if (!writesLogs(st.ix, st.me.uid)) return ''; const d = dailyToday(st.docs, st.me, st.today); const go = (label, tone, open) => '<button type="button" class="jh-btn eh-log" data-tone="' + tone + '" ' + (open ? 'data-eh-open="' + esc(keyOf(d)) + '"' : 'data-eh-daily') + '>' + label + '</button>';
  if (!d) return st.ix.isOff(st.today) || leavesOn(st.ix, st.today).some((l) => l.uid === st.me.uid && l.kind !== '반차') ? '' : go('오늘 업무일지 작성 전 · <b>작성하기</b>', 'warn');
  if (d.status === 'draft') return go('오늘 업무일지 임시저장 · <b>이어서 쓰기</b>', 'warn', true); if (d.status === 'rejected') return go('오늘 업무일지 반려 · <b>수정하기</b>', 'warn', true); return go('✓ 오늘 업무일지 작성함', 'ok', true);
}
export function homeHtml(st) {
  const list = '<section class="jh-panel jh-card eh-list" id="eh-list" aria-label="문서 목록">' + listInner(st) + '</section>', cal = '<div class="eh-cal" id="eh-cal">' + calInner(st) + '</div>', doc = st.desktop ? '<section class="jh-panel jh-card eh-doc" id="eh-doc" aria-label="고른 문서">' + docInner(st) + '</section>' : '';
  return '<div class="jh-plan jh-plan--wide ph-home eh-home"' + (st.tri ? ' data-tri' : '') + '><header class="ph-head"><h2>전자결재 홈</h2><span>' + st.today.replaceAll('-', '.') + ' 기준</span>' + logButton(st) + '<button type="button" class="jh-btn eh-new" data-variant="primary" data-new>＋ 새 문서 작성</button></header>'
    + '<div id="eh-kpis">' + kpisHtml(st) + '</div><div class="ph-work"><div class="ph-calendar"><div class="jh-cal-embed"><div class="jh-cal-embed__grid eh-grid">' + list + cal + doc + '</div></div></div></div></div>';
}
/** 폰: 달력에서 누른 날짜의 문서(팝업 안 목록). 문서를 누르면 창이 닫히고 그 문서가 열린다 */
export const dayDialogHtml = (st) => dayNote(st) + '<div class="jh-doclist eh-daylist">' + (dayDocs(st.ix, st.day).map((d) => docRowHtml(d, st.me, '').replace('data-open="', 'data-act-key="')).join('') || '<div class="jh-empty">' + EMPTY.day + '</div>') + '</div>';
export const dayDialogTitle = (st) => dayTitle(st.day);

/** 메인 홈 전자결재 카드의 할 일 4칸 */
export function todoHtml(t) {
  const card = (go, icon, label, n, hint, tone) => '<button type="button" class="jh-todo" data-go="' + go + '"' + (n > 0 && tone ? ' data-tone="' + tone + '"' : '') + (n === 0 ? ' data-zero="true"' : '') + '>' +
    '<span class="jh-todo__top"><span class="jh-todo__icon" aria-hidden="true">' + icon + '</span><span class="jh-todo__value">' + n + '</span></span>' +
    '<span class="jh-todo__label">' + esc(label) + '</span><span class="jh-todo__hint">' + esc(n > 0 ? hint : '없음') + ' ›</span></button>';
  return '<div class="jh-todo-grid">' +
    card('todo', '✍️', '결재 요청', t.approve, '확인하고 결재하기', 'accent') +
    card('rejected', '↩️', '반려된 내 문서', t.rejected, '수정해서 다시 상신', 'warn') +
    card('approved', '📤', '게시 대기', t.postWait, '승인 완료 · 게시하기', 'accent') +
    card('cc', '📨', '수신함', t.inbox, '참조·회람 보기', 'accent') + '</div>';
}
/** 메인 홈 카드가 가는 주소 */
export const homeTarget = (go) => ({ todo: '#/edoc/home?list=todo', approved: '#/edoc/home?list=post', cc: '#/edoc/home?list=cc', rejected: '#/edoc/box?tab=mine&status=rejected' })[go];
