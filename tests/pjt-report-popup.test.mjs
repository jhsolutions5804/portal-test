/* 공사일보 폰 폭 팝업 시험 — 대표님 2026-10-19: ①폰에서는 달력만 보이고, 날짜를 누르면 그날 공사일보가 팝업으로 뜨고, 닫기를 누르면 다시 달력만 ②다크 모드에서 종이를 살짝 어둡게.
 * 순수 함수(report-popup.js)·화면 마크업(report-view.js)·스타일(pjt.css)·컨트롤러 연결(index.js)을 확인한다. 실제 브라우저 배치는 tests/report-popup.test.py. */
import fs from 'node:fs';
import { fromStored } from '../app/modules/pjt/report.js';
import { reportHtml } from '../app/modules/pjt/report-view.js';
import { formShown, isDirty, openPopup, closePopup, createPopupHistory } from '../app/modules/pjt/report-popup.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('OK   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const css = fs.readFileSync(new URL('../app/theme/pjt.css', import.meta.url), 'utf8');
const idx = fs.readFileSync(new URL('../app/modules/pjt/index.js', import.meta.url), 'utf8');
const stored = { author: '관리자', content: '4층 FCU 설치', tomorrow: '5층', headcount: 3, manday: 3, equip: '', note: '' };
const rst = (o) => Object.assign({ proj: 'p4ph2', label: 'P4 Ph2 (FAB)', ready: true, date: '2026-10-14', today: '2026-10-14', month: { y: 2026, m: 9 }, dates: new Set(['2026-10-14']), exists: true, editing: false, preview: false, manage: true, readonly: false, popup: false, ctx: { site: 'P4 Ph2 (FAB)', client: '귀뚜라미 범양냉방', dateKey: '2026-10-14' }, form: fromStored(stored) }, o || {});

// ── 1) 순수 함수
{ const st = {}; openPopup(st); ok(st.popup === true, '날짜를 누르면 팝업이 열린 상태가 된다(openPopup)'); closePopup(st); ok(st.popup === false, '닫기를 누르면 팝업이 닫힌 상태가 된다(closePopup)'); }
ok(formShown(rst({ exists: false })) === true && formShown(rst({ editing: true })) === true, '폼이 보이는 경우: 작성 전인 날·수정 중');
ok(formShown(rst()) === false && formShown(rst({ preview: true, editing: true })) === false && formShown(rst({ form: Object.assign(fromStored({}), { legacy: true }), exists: true, editing: true })) === false && formShown(null) === false, '폼이 안 보이는 경우: 작성된 일보를 보는 중·미리보기·옛 양식·상태 없음');
{ const f = fromStored(stored); const a = rst({ editing: true, form: f, snap: JSON.stringify(f) }); ok(isDirty(a) === false, '★ 폼을 열기만 했으면(기준과 같음) 입력 중이 아니다 — 닫을 때 확인창을 띄우지 않는다');
  const g = Object.assign({}, f, { content: '고친 내용' }); ok(isDirty(Object.assign({}, a, { form: g })) === true, '★ 내용을 고쳤으면 입력 중이다 — 닫을 때 확인창');
  ok(isDirty(rst({ snap: JSON.stringify(f) })) === false, '작성된 일보를 보는 중(폼 없음)에는 입력 중이 아니다');
  // 실제 앱에서 폼을 열기만 했는데 확인창이 떴다(2026-10-19): readForm() 이 시·분 칸을 f['_ciH'] 같은 임시 키로 폼 상태에 덧붙이는데, 기준(snap)에는 그 키가 없어 "달라졌다"로 판정됐다
  { const base = Object.assign({}, f); const withRead = Object.assign({}, f, { _ciH: '07', _ciM: '00', _coH: '17', _coM: '00' });
    ok(isDirty(rst({ editing: true, form: withRead, snap: JSON.stringify(base) })) === false, '★ readForm 이 덧붙이는 임시 키(_ciH·_ciM·_coH·_coM)는 입력한 값이 아니라 읽기 부산물 — 폼을 열기만 하고 닫을 때 확인창을 띄우지 않는다');
    ok(isDirty(rst({ editing: true, form: Object.assign({}, withRead, { content: '고친 내용' }), snap: JSON.stringify(base) })) === true, '★ 임시 키가 붙어 있어도 실제로 내용을 고쳤으면 입력 중이다');
    ok(isDirty(rst({ editing: true, form: Object.assign({}, base, { note: '새 특이사항' }), snap: JSON.stringify(base) })) === true, '특이사항만 고쳐도 입력 중이다');
    ok(isDirty(rst({ editing: true, form: Object.assign({}, withRead, { headcount: 9 }), snap: JSON.stringify(base) })) === true, '인원을 바꿔도 입력 중이다'); }
  ok(isDirty(rst({ editing: true, snap: undefined })) === false, '기준이 없으면(읽기 전) 입력 중으로 보지 않는다(오류 없음)'); }

// ── 1-2) 실제 컨트롤러의 readForm 을 소스에서 그대로 꺼내 실행 — 순수 함수만 시험하다 실제 앱에서 놓친 문제(폼을 열기만 해도 확인창)를 막는다
{ // 소스에서 readForm 화살표 함수 전체를 중괄호 짝으로 정확히 잘라 낸다(첫 줄 정규식으로 끊으면 forEach 안에서 잘려 문법이 깨진다)
  const start = idx.indexOf('const readForm = () => {', idx.indexOf('export async function mountReport')); let m = null;
  if (start >= 0) { let d = 0, k = idx.indexOf('{', start); for (; k < idx.length; k++) { if (idx[k] === '{') d++; else if (idx[k] === '}') { d--; if (d === 0) break; } } m = [idx.slice(start, k + 1) + ';']; }
  ok(!!m && m[0].includes("data-rp-f") && m[0].includes("f['_' + k] = el.value"), '컨트롤러의 readForm 전체를 소스에서 그대로 꺼냄(임시 키를 덧붙이는 줄 포함)');
  if (m) {
    const mkEl = (k, v) => ({ getAttribute: () => k, value: v });
    const els = [mkEl('author', '관리자'), mkEl('ciH', '07'), mkEl('ciM', '00'), mkEl('coH', '17'), mkEl('coM', '00'), mkEl('content', '4층 FCU 설치'), mkEl('tomorrow', '5층'), mkEl('manday', '3'), mkEl('note', '')];
    const body = { querySelectorAll: (sel) => (String(sel).indexOf('data-rp-f') !== -1 ? els : []) }; // 선택자별로 해당 칸만 돌려준다 — 장비 차량번호·사용 시간 칸은 이 일보에 없음(실제 폼과 같게)
    const makeRead = (st) => new Function('st', 'body', m[0] + '\nreturn readForm;')(st, body);
    const f0 = fromStored(Object.assign({}, stored, { checkIn: '07:00', checkOut: '17:00' })); const st = { form: f0, preview: false, exists: true, editing: true, snap: JSON.stringify(f0) }; // 저장된 출·퇴근 시각 = 폼의 시·분 칸 값(실제 폼은 저장된 값에서 칸을 채운다)
    makeRead(st)();
    ok(Object.keys(st.form).some((k) => k.charAt(0) === '_'), '실제 readForm 이 임시 키(_로 시작)를 폼 상태에 덧붙이는 것을 재현한다 — 이 시험이 문제 상황을 정확히 만든다');
    ok(isDirty(st) === false, '★ 실제 readForm 을 거친 뒤에도, 사용자가 아무것도 안 바꿨으면 입력 중이 아니다 — 폼을 열기만 하고 닫을 때 확인창이 뜨지 않는다(실제 앱에서 확인된 문제)');
    els[5].value = '4층 FCU 설치 + 추가'; makeRead(st)();
    ok(isDirty(st) === true, '★ 실제 readForm 을 거친 뒤, 금일 작업을 고쳤으면 입력 중이다 — 닫을 때 확인창');
  } }

// ── 1-3) 뒤로 가기: 폰에서 팝업이 열린 채 뒤로 가기를 누르면 이전 화면(프로젝트 홈)이 아니라 팝업만 닫는다(대표님 2026-10-19 폰 확인)
// 가짜 window — 기록 스택과 popstate 를 흉내 낸다(실제 브라우저 시험은 report-popup.test.py)
const mkWin = () => { const w = { entries: [{ url: '#/pjt/p4ph2/report', state: null }], idx: 0, ls: [], location: { get href() { return w.entries[w.idx].url; } }, history: { pushState: (st, _t, url) => { w.entries.splice(w.idx + 1); w.entries.push({ url: url || w.entries[w.idx].url, state: st }); w.idx++; w.pushes = (w.pushes || 0) + 1; }, back: () => { if (w.idx > 0) { w.idx--; w.fire(); } } }, addEventListener: (t, f) => { if (t === 'popstate') w.ls.push(f); }, removeEventListener: (t, f) => { w.ls = w.ls.filter((x) => x !== f); }, fire: () => w.ls.slice().forEach((f) => f()), back: () => w.history.back() }; return w; };
{ // 기본: 폰 폭에서 열면 기록이 한 단계 쌓이고, 뒤로 가기가 오면 팝업만 닫는다
  const w = mkWin(); const log = []; const h = createPopupHistory(w, { narrow: () => true, close: () => log.push('close'), requestClose: (cancel) => { log.push('request'); h._cancel = cancel; } }); h.attach();
  h.open(); ok(w.entries.length === 2 && h.isActive() === true, '★ 폰 폭에서 팝업을 열면 브라우저 기록이 한 단계 쌓인다');
  h.open(); ok(w.entries.length === 2, '이미 열려 있으면 또 쌓지 않는다');
  w.back(); ok(log.join() === 'request' && h.isActive() === false, '★ 뒤로 가기가 오면 팝업 닫기를 요청한다(이전 화면으로 가지 않고 같은 화면 유지)  (실제 기록 위치: ' + w.idx + ')');
  ok(w.idx === 0 && w.entries.length === 2, '뒤로 간 기록 위치는 팝업을 열기 전 항목이다(같은 주소) — 그 앞(프로젝트 홈)으로 한 번 더 가지 않았다'); }
{ // 입력 중이라 확인창에서 취소하면 기록을 다시 쌓아 팝업을 유지한다
  const w = mkWin(); const log = []; let cancel = null; const h = createPopupHistory(w, { narrow: () => true, close: () => log.push('close'), requestClose: (c) => { log.push('request'); cancel = c; } }); h.attach(); h.open(); w.back();
  cancel(); ok(h.isActive() === true && w.idx === 1 && w.entries.length === 2, '★ 확인창에서 취소하면 기록을 다시 쌓아 팝업이 열린 채 유지된다 — 다음 뒤로 가기도 다시 팝업 닫기가 된다'); w.back(); ok(log.join() === 'request,request', '취소 뒤 다시 뒤로 가기를 눌러도 팝업 닫기를 다시 요청한다'); }
{ // 닫기 버튼: 쌓아 둔 기록을 되돌려 기록이 남지 않고, 확인창은 다시 묻지 않는다
  const w = mkWin(); const log = []; const h = createPopupHistory(w, { narrow: () => true, close: () => log.push('close'), requestClose: () => log.push('request') }); h.attach(); h.open();
  ok(h.closeByButton() === true && log.join() === 'close' && w.idx === 0 && h.isActive() === false, '★ 닫기 버튼은 쌓아 둔 기록 한 단계를 되돌리며 팝업을 닫고, 확인창을 다시 묻지 않는다(버튼에서 이미 확인함)');
  ok(h.closeByButton() === false, '열려 있지 않을 때의 닫기 버튼은 직접 닫도록 false 를 돌려준다(기록을 건드리지 않음)'); }
{ // 넓은 화면은 기록을 쌓지 않는다(데스크톱 동작 그대로)
  const w = mkWin(); const h = createPopupHistory(w, { narrow: () => false, close() {}, requestClose() {} }); h.attach(); h.open(); ok(w.entries.length === 1 && h.isActive() === false && h.closeByButton() === false, '★ 넓은 화면에서는 기록을 쌓지 않는다 — 데스크톱에서 날짜를 누를 때마다 뒤로 가기 단계가 늘지 않는다'); }
{ // 열려 있지 않을 때 오는 popstate 는 무시, 떼면 반응하지 않음
  const w = mkWin(); const log = []; const h = createPopupHistory(w, { narrow: () => true, close: () => log.push('close'), requestClose: () => log.push('request') }); h.attach(); w.fire(); ok(log.length === 0, '열려 있지 않을 때의 뒤로 가기·앞으로 가기는 무시한다');
  h.open(); h.detach(); w.back(); ok(log.length === 0 && w.ls.length === 0, '★ detach 하면 더 이상 반응하지 않는다(다시 열 때 옛 리스너가 겹쳐 중복 처리되지 않게)'); }
{ // 여러 번 반복해도 기록이 쌓이지 않고 균형
  const w = mkWin(); const h = createPopupHistory(w, { narrow: () => true, close() {}, requestClose() {} }); h.attach(); for (let i = 0; i < 5; i++) { h.open(); h.closeByButton(); } ok(w.idx === 0, '열고 닫기를 5번 반복해도 기록 위치는 처음 그대로(기록이 쌓여 남지 않음)'); }

// ── 2) 화면 마크업
const closed = reportHtml(rst({ popup: false })), open = reportHtml(rst({ popup: true }));
ok(closed.includes('class="jh-pjt__rpcol" data-open="false"') && open.includes('class="jh-pjt__rpcol" data-open="true"'), '★ 오른쪽 열이 팝업 껍데기(jh-pjt__rpcol)로 감싸지고 열림 상태가 data-open 으로 표시된다');
ok((open.match(/data-rp-act="closepop"/g) || []).length === 1 && (closed.match(/data-rp-act="closepop"/g) || []).length === 1, '★ 닫기 버튼(data-rp-act="closepop")이 한 개 있다');
ok(open.includes('jh-pjt__rphead') && /jh-pjt__rphead"><strong>2026\. ?10\. ?14|jh-pjt__rphead"><strong>[^<]*2026/.test(open), '팝업 머리글에 날짜가 나온다');
ok(open.includes('data-rp-day="2026-10-14"') && open.includes('jh-pjt__calcol'), '달력(날짜 칸)은 팝업 밖에 그대로 있다');
ok(open.indexOf('jh-pjt__calcol') < open.indexOf('jh-pjt__rpcol'), '달력이 먼저, 공사일보 열이 그 뒤(2열에서 왼쪽 달력·오른쪽 일보 순서 유지)');
ok(reportHtml(rst({ popup: true, editing: true })).includes('data-rp-f="content"') && reportHtml(rst({ popup: true, preview: true })).includes('data-rp-act="closeprev"'), '작성 폼·미리보기도 팝업 안에서 그대로 나온다(미리보기 닫기는 별개 버튼)');
ok(reportHtml({ proj: '' }).indexOf('jh-pjt__rpcol') === -1 && reportHtml(rst({ ready: false })).indexOf('jh-pjt__rpcol') === -1, '프로젝트가 없거나 불러오는 중에는 껍데기를 그리지 않는다(기존 안내 그대로)');
ok(!/\bdata-open\b/.test(reportHtml(rst({ popup: true })).replace(/class="jh-pjt__rpcol" data-open="true"/, '')), '껍데기 외의 곳에 열림 표시가 새어 나가지 않는다');

// ── 3) 스타일 — 폭 분기점·겹침 순서·머리글 숨김·다크 종이·인쇄
const pop = css.slice(css.indexOf('공사일보: 폰 폭에서는 달력만'));
ok(pop.length > 200, '스타일에 폰 폭 팝업 규칙 구역이 있다');
ok(/\.jh-pjt__rphead \{ display: none; \}/.test(pop), '★ 팝업 머리글은 기본(넓은 화면)에서 숨긴다');
ok(/@media \(max-width: 599px\)/.test(pop), '★ 폰 폭(599px 이하)에서만 팝업이 된다');
ok(/\.jh-pjt__rpcol\[data-open="false"\] \{ display: none; \}/.test(pop), '★ 폰 폭에서 닫힌 상태는 공사일보를 숨기고 달력만 남긴다');
ok(/\.jh-pjt__rpcol\[data-open="true"\] \{[^}]*position: fixed;[^}]*inset: 0;[^}]*overflow-y: auto;/.test(pop), '★ 폰 폭에서 열린 상태는 화면 전체를 덮는 스크롤 가능한 팝업(position: fixed; inset: 0)');
ok(/z-index: calc\(var\(--z-dialog\) - 1\)/.test(pop), '★ 팝업은 하단 메뉴(20) 위·확인창(60) 아래(59)');
ok(/\.jh-pjt__rphead \{ display: flex; position: sticky; top: 0;/.test(pop), '팝업 머리글(닫기 버튼)은 스크롤해도 위에 붙어 있다');
ok(/env\(safe-area-inset-bottom/.test(pop) && /env\(safe-area-inset-top/.test(pop), '폰의 안전 영역(노치·하단 막대)을 피한다');
ok(/overscroll-behavior: contain/.test(pop), '팝업을 끝까지 스크롤해도 뒤 화면이 같이 움직이지 않는다');
ok(/:root\[data-theme="dark"\] \.jh-pjt__doc \{ background: #e3e7ed; \}/.test(pop) && /prefers-color-scheme: dark\) \{ :root:not\(\[data-theme="light"\]\) \.jh-pjt__doc \{ background: #e3e7ed; \}/.test(pop), '★ 다크 모드(설정·시스템 모두)에서 종이를 살짝 어둡게(#e3e7ed). 라이트 강제 설정이면 그대로 흰색');
ok(/@media print \{ \.jh-pjt__doc \{ background: #fff !important; \}/.test(pop), '★ 인쇄는 다크 모드에서도 흰 종이');
ok(/\.jh-pjt__doc \{ background: #fff; color: #111;/.test(css), '기본 종이 규칙(흰색·검정 글자)은 그대로');

// ── 4) 컨트롤러 연결(index.js mountReport)
ok(/import \{ formShown, isDirty, openPopup, closePopup \} from '\.\/report-popup\.js\?v=/.test(idx) || /import \{[^}]*openPopup[^}]*\} from '\.\/report-popup\.js\?v=/.test(idx), '컨트롤러가 팝업 함수를 불러온다(빌드 번호 붙은 주소)');
ok(/preview: false, equipHistory: \[\], ctx: \{\}, popup: false/.test(idx) || /popup: false/.test(idx.slice(idx.indexOf('export async function mountReport'))), '상태 초기값: 팝업 닫힘');
ok(/data-rp-day\]'\)\)\) \{ openPopup\(st\); await go\([^\n]*; hist\.open\(\); return; \}/.test(idx), '★ 날짜 칸을 누르면 팝업을 열고, 그 날짜를 불러온 뒤, 폰 폭이면 브라우저 기록을 한 단계 쌓는다(뒤로 가기가 팝업만 닫게)');
ok(/import \{[^}]*createPopupHistory[^}]*\} from '\.\/report-popup\.js\?v=/.test(idx) && /createPopupHistory\(window, \{ narrow: \(\) => window\.matchMedia\('\(max-width: 599px\)'\)\.matches,/.test(idx), '★ 컨트롤러가 뒤로 가기 처리를 만든다 — 폰 폭 판정은 스타일의 분기점(599px)과 같다');
ok(/rpHist = hist; hist\.attach\(\);/.test(idx) && /if \(rpHist\) rpHist\.detach\(\);/.test(idx), '★ 다시 열 때 이전 마운트의 뒤로 가기 리스너를 떼고 새로 붙인다(겹쳐 중복 처리되지 않게)');
{ const i = idx.indexOf('const askClose = async (onCancel) =>'); const seg = idx.slice(i, i + 800);
  ok(i > 0 && /readForm\(\); if \(isDirty\(st\)\) \{ const ok = await confirmDialog\(\{ title: '작성 중인 내용'/.test(seg) && /if \(!ok \|\| !ok\.ok\) \{ if \(onCancel\) onCancel\(\); return false; \}/.test(seg), '★ 입력 중이면 확인창을 띄우고(확인창 결과는 객체라 ok.ok 로 읽음), 취소하면 호출자에게 알린다(뒤로 가기는 기록을 다시 쌓음)'); }
{ const i = idx.indexOf("act === 'closepop'"); const seg = idx.slice(i, i + 400);
  ok(i > 0 && /await askClose\(\)\)/.test(seg) && /hist\.closeByButton\(\)/.test(seg) && /closePopup\(st\); paint\(\)/.test(seg), '★ 닫기 버튼: 확인을 거친 뒤, 쌓아 둔 기록이 있으면 되돌리고 없으면 직접 닫는다'); }
ok(/requestClose: async \(cancel\) => \{ if \(await askClose\(cancel\)\) \{ closePopup\(st\); paint\(\); \} \}/.test(idx), '★ 뒤로 가기: 같은 확인 흐름을 거쳐 팝업만 닫는다');
ok(/const loadDay0 = async \(\) =>/.test(idx) && /const loadDay = async \(\) => \{ await loadDay0\(\); await draftApply\(\); st\.snap = JSON.stringify\(st\.form\); \};/.test(idx), '★ 하루를 읽은 직후의 폼을 기준(snap)으로 저장한다 — 모든 호출 경로(날짜 이동·취소·처음 열기)가 같은 감싸개를 쓴다');
ok(!/act === 'closepop'[^;]*st\.editing = true/.test(idx), '닫기가 수정 상태를 켜지 않는다');
ok(/data-rp-act="draft"/.test(fs.readFileSync(new URL('../app/modules/pjt/report-view.js', import.meta.url), 'utf8')) && /act === 'draft' && st\.manage/.test(idx), '★ 임시저장: 작성 화면에 [임시저장] 버튼과 처리(관리 권한만)가 있다');
ok(/await draftClear\(\); if \(E\) E\.saved\(st\.date, doc0\); toast\('저장했습니다\.'\)/.test(idx) && /act === 'cancel-edit'\) \{ await draftClear\(\);/.test(idx), '★ 정식 저장하거나 취소하면 임시저장본을 지운다');
ok(/jh-rpt-draft:' \+ \(me\.uid \|\| ''\) \+ ':' \+ st\.proj \+ ':' \+ st\.date/.test(idx), '★ 임시저장본은 사람·프로젝트·날짜마다 따로 보관한다');

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) process.exit(1);
