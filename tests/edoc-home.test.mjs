/* 전자결재 홈(2026-12-24 개편) — 달력 계산(home-cal.js)·목록·화면 HTML 시험. 가짜 값만 쓴다. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dayIndex, logsOn, leavesOn, dayLines, dayDocs, writesLogs } from '../app/modules/edoc/home-cal.js';
import { homeLists, firstList, homeHtml, listInner, nextTodo, keyOf } from '../app/modules/edoc/home-view.js';
import { filterDocs, docDay, excerptOf, kindLabel } from '../app/modules/edoc/logic.js';
import { chooserHtml, newDocLayoutHtml } from '../app/modules/edoc/compose-view.js';
let pass = 0, fail = 0;
const ok = (n, f) => { try { f(); pass++; console.log('OK  ', n); } catch (e) { fail++; console.log('FAIL', n, '—', e.message); } };
const AD = { uid: 'ceo', name: '가대표', admin: true }, ST = { uid: 'a', name: '나직원', admin: false };
const TODAY = '2026-12-24';   // 목요일
const line = (uid, at) => [{ role: '작성', uid, status: 'done' }, { role: '결재', uid: 'ceo', status: at }];
const D = (id, uid, name, date, o) => Object.assign({ dtype: 'daily', id, authorUid: uid, authorName: name, date, status: 'approved', approvalLine: line(uid, 'approved'), todayWork: '배관 점검', _ms: Date.parse(date) }, o || {});
const wait = { status: 'pending', approvalLine: line('a', 'pending') };
const docs = [
  D('1', 'a', '나직원', '2026-12-21'), D('2', 'b', '다직원', '2026-12-21'), D('3', 'a', '나직원', '2026-12-22'), D('4', 'a', '나직원', '2026-12-24', wait),
  D('5', 'c', '라퇴사', '2026-12-18'), D('6', 'old', '마옛날', '2026-11-02'), D('7', 'ceo', '가대표', '2026-12-10'),
  D('8', 'site', '바현장', '2026-12-22', { source: 'pjt_report' }), D('9', 'b', '다직원', '2026-12-23', { status: 'draft' }),
  { dtype: 'leave', id: 'L', authorUid: 'b', authorName: '다직원', leaveType: '연차', startDate: '2026-12-23', endDate: '2026-12-24', status: 'posted', approvalLine: line('b', 'approved'), _ms: Date.parse('2026-12-15') },
  { dtype: 'drive', id: 'V', authorUid: 'a', authorName: '나직원', date: '2026-12-22', status: 'approved', recorded: true, approvalLine: [], _ms: Date.parse('2026-12-22') }
];
const users = ['ceo', 'a', 'b', 'old', 'site'].map((uid) => ({ uid })); const isOff = (k) => { const w = new Date(k + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6 || k === '2026-12-25'; };
const ix = dayIndex(docs, AD, { users, required: ['ceo'], today: TODAY, isOff }); const mine = dayIndex(docs.filter((d) => d.authorUid === 'a' || d.status === 'posted'), ST, { users, required: ['ceo'], today: TODAY, isOff });

ok('★ 작성 수: 최근 한 달 안에 쓴 사람만 센다(대표·퇴사자·오래 안 쓴 사람 제외, 공사일보에서 올라온 일지 제외)', () => {
  assert.deepEqual(logsOn(ix, '2026-12-21'), { done: 2, expect: 2, missing: [], self: false });
  assert.deepEqual(logsOn(ix, '2026-12-22'), { done: 1, expect: 2, missing: ['다직원'], self: false });
});
ok('★ 종일 휴가인 사람은 미작성으로 세지 않는다', () => { assert.deepEqual(logsOn(ix, '2026-12-23').missing, ['나직원']); assert.deepEqual(logsOn(ix, '2026-12-24').missing, []); assert.equal(leavesOn(ix, '2026-12-23')[0].name, '다직원'); });
ok('주말·공휴일·앞날은 미작성이 없다', () => ['2026-12-20', '2026-12-25', '2026-12-28'].forEach((k) => assert.equal(logsOn(ix, k).expect, 0, k)));
ok('★ 직원 달력은 본인 업무일지만 센다', () => { assert.deepEqual(logsOn(mine, '2026-12-23'), { done: 0, expect: 1, missing: ['나직원'], self: true }); assert.ok(!JSON.stringify(dayLines(mine, '2026-12-21', false, 0)).includes('/')); });
ok('칸이 좁아져도 미작성은 색과 글자로 남는다', () => {
  const t = (n) => dayLines(ix, '2026-12-22', false, n)[0]; assert.deepEqual([0, 1, 2].map((n) => t(n).text), ['일지 1/2 · 미작성 1', '미작성 1 (1/2)', '미작성 1']); assert.equal(t(3).tone, 'bad');
  assert.ok(dayLines(ix, '2026-12-22', true, 0)[0].text.includes('미작성 다직원')); assert.ok(dayLines(ix, '2026-12-24', false, 0).some((x) => x.tag === 'wait' && x.text === '결재 대기 1'));
});
ok('남의 임시저장은 달력·날짜 목록에 나오지 않는다', () => assert.ok(!dayDocs(ix, '2026-12-23').some((d) => d.id === '9')));
ok('날짜 목록: 결재할 것이 먼저, 그날 쉬는 사람의 휴가 신청도 함께, 운행일지는 맨 뒤', () => { assert.deepEqual(dayDocs(ix, '2026-12-24').map((d) => d.id), ['4', 'L']); assert.equal(dayDocs(ix, '2026-12-22').slice(-1)[0].dtype, 'drive'); });
ok('오늘 업무일지 안내는 업무일지를 쓰는 사람에게만', () => { assert.ok(writesLogs(ix, 'a')); assert.ok(!writesLogs(ix, 'old')); });

const p = (id) => D(id, 'a', '나직원', '2026-12-2' + id, wait); const many = [p('1'), p('2'), p('3')]; const lists = homeLists(many.concat(docs[10]), AD);
const st = (o) => Object.assign({ me: AD, docs: many, lists, ix, list: 'todo', back: 'todo', kind: '', day: TODAY, today: TODAY, two: false, month: { y: 2026, m: 11 }, anchor: TODAY, sel: '', cur: null, gone: false, more: false, bulk: new Set(), work: { state: 'loading' }, leave: { state: 'loading' }, desktop: true, tri: true, tight: 1 }, o || {});
ok('★ 승인한 뒤 이어질 문서: 아래쪽 먼저, 없으면 위쪽, 마지막이면 없음', () => {
  assert.equal(nextTodo(st(), many[0]).id, '2'); assert.equal(nextTodo(st(), many[2]).id, '2'); assert.equal(nextTodo(st({ lists: Object.assign({}, lists, { todo: [many[0]] }) }), many[0]), null);
});
ok('★ 홈 한 화면에 요약 카드 4장·목록·달력·문서 칸이 함께 있다. 폰은 문서 칸이 없고 목록이 달력보다 먼저', () => {
  const h = homeHtml(st({ sel: keyOf(many[0]), cur: many[0] })); assert.equal((h.match(/data-eh-kpi="/g) || []).length, 4); ['eh-list', 'eh-cal', 'eh-doc'].forEach((k) => assert.ok(h.includes('id="' + k + '"'), k)); assert.ok(h.includes('data-new') && h.includes('승인하고 다음') && h.includes('data-eh-period="two"'));
  const m = homeHtml(st({ desktop: false, tri: false })); assert.ok(!m.includes('id="eh-doc"') && m.indexOf('id="eh-list"') < m.indexOf('id="eh-cal"'));
});
ok('할 일이 있는 목록부터 보인다, 운행일지는 내 문서 칸에 섞이지 않는다', () => { assert.equal(firstList(lists), 'todo'); assert.equal(firstList({ todo: [], post: [], mine: [] }), 'mine'); assert.equal(homeLists(docs, ST).mine.filter((d) => d.dtype === 'drive').length, 0); });
ok('긴 목록은 40건까지 보이고 「더 보기」로 모두 보인다', () => {
  const L = Object.assign({}, lists, { todo: Array.from({ length: 55 }, (_, i) => D('t' + i, 'a', '나직원', '2026-12-22', wait)) }); const n = (o) => (listInner(st(Object.assign({ lists: L }, o))).match(/data-open="/g) || []).length;
  assert.equal(n(), 40); assert.equal(n({ more: true }), 55); assert.equal(n({ desktop: false }), 5);
});
ok('이름·내용은 이스케이프된다', () => { const x = D('x', 'a', '<b>가짜', '2026-12-22', Object.assign({ todayWork: '<img src=x>' }, wait)); assert.ok(!/<img|<b>가짜/.test(listInner(st({ lists: Object.assign({}, lists, { todo: [x] }) })))); });

ok('전체 문서 찾기: 달·사람·운행일지 구분', () => {
  const f = (q) => filterDocs(docs, AD, Object.assign({ tab: 'all' }, q)).map((d) => d.id); assert.deepEqual(f({ ym: '2026-11' }), ['6']); assert.deepEqual(f({ view: 'drive' }), ['V']); assert.ok(!f({ view: 'doc' }).includes('V')); assert.ok(f({ by: 'b' }).every((id) => docs.find((d) => d.id === id).authorUid === 'b'));
  assert.equal(docDay(docs[0]), '2026-12-21'); assert.ok(excerptOf(docs[0]).includes('배관 점검')); assert.equal(kindLabel(docs[0]), '업무일지');
});

const none = newDocLayoutHtml('', ''), picked = newDocLayoutHtml('leave', '<div class="jh-card" id="FORM">작성 화면</div>'); const rows = (h) => (h.match(/data-new-type="[a-z]+"/g) || []);
ok('새 문서: 고르기 전에는 종류만 펼치고, 고르면 왼쪽 종류 목록 | 오른쪽 작성 화면', () => {
  assert.ok(none.includes('jh-newdoc--pick') && !none.includes('is-selected')); assert.equal(rows(none).length, rows(chooserHtml()).length); assert.ok(picked.indexOf('jh-newdoc__side') < picked.indexOf('id="FORM"')); assert.equal((picked.match(/is-selected/g) || []).length, 1);
});
ok('문서 종류는 많이 쓰는 순서(업무일지 → 운행일지 → 연차)', () => assert.deepEqual(rows(none).slice(0, 3).map((x) => x.split('"')[1]), ['daily', 'drive', 'leave']));
const css = fs.readFileSync(new URL('../app/theme/edoc.css', import.meta.url), 'utf8');
ok('스타일 보호: PC 는 본문 칸 높이를 화면에 맞춘다', () => { assert.ok(/\.jh-main\[data-sided\]:not\(\[hidden\]\) \{ display: grid;[^}]*overflow: hidden/.test(css)); });
console.log(fail ? '\n실패 ' + fail + '건 / 통과 ' + pass : '\n전부 통과 (' + pass + '건)'); process.exit(fail ? 1 : 0);
