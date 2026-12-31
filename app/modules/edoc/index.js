import { fetchAll, fetchOne } from './data.js?v=20261228e';
import { listHtml, detailHtml, boxTabs, boxTabOf, boxRows } from './views.js?v=20261228e';
import { tabCounts, tabsOf, edocPrintTitle } from './logic.js?v=20261228e';
import { askAction } from './doc-actions.js?v=20261228e';
import { bulkTargets, bulkConfirmBody, bulkChunks, runBulk, bulkResultText } from './bulk-logic.js?v=20261228e';
import { buildHash, navigate } from '../../core/router.js?v=20261228e';
import { sidenavHtml } from '../../shared/sidenav.js?v=20261228e';
import { edocSideCfg, URL_DEFAULTS } from './nav.js?v=20261228e';
import { db, collection, doc, getDoc, addDoc, updateDoc, setDoc, serverTimestamp } from '../../core/firebase.js?v=20261228e';
import { toast } from '../../core/ui.js?v=20261228e';
import { confirmDialog, infoDialog } from '../../core/dialog.js?v=20261228e';
import { loadDirectory, resetDirectory } from './directory.js?v=20261228e';
import { act, partAct } from './api.js?v=20261228e';
import * as C from './compose.js?v=20261228e';
import { paperHtml, printPanelHtml, canPrint } from './print-view.js?v=20261228e';
import { loadAttendRecord } from '../../shared/attendance-load.js?v=20261228e';
import { homeHtml, kpisHtml, listInner, calInner, docInner, homeLists, firstList, rowsOf, nextTodo, keyOf, dayDialogHtml, dayDialogTitle, todoHtml, homeTarget } from './home-view.js?v=20261228e';
import { dayIndex } from './home-cal.js?v=20261228e';
import { kstKey } from './home-daily.js?v=20261228e';
import { isOffDay, holidayMap } from '../../shared/holidays.js?v=20261228e';
import { leavePrefill } from '../../shared/helper-parse.js?v=20261228e'; import { docPrefill } from '../../shared/helper-docs.js?v=20261228e';
import { moveCal } from '../../shared/desk-cal.js?v=20261228e';
import { twoWeeks } from '../../shared/cal-days.js?v=20261228e';
import { todoCounts } from './home-stats.js?v=20261228e';
import { loadWorkers, loadMonthAttendance, loadHolidays } from './home-data.js?v=20261228e';
import { findWorker, calcLeaveBalance, computeLeaveHoursForMonth, monthlyStandardHours, monthlyMaxOvertimeHours, worktimeSummary, leaveDocsOf } from './home-calc.js?v=20261228e';
import { adminHtml, policyHtml, guideHtml, companyHtml } from './settings-view.js?v=20261228e';
import * as AT from './attach-logic.js?v=20261228e';
import { uploadFile, removeFile, openFile } from './attach.js?v=20261228e';
import * as SL from './settings-logic.js?v=20261228e';
import { chooserHtml, newDocLayoutHtml, composeHtml, partsHtml, lineEditorHtml, suggestHtml, balanceHintHtml, attendHintHtml, attachHtml } from './compose-view.js?v=20261228e';
import { printWithTitle } from '../../shared/print-title.js?v=20261228e';


export const manifest = {
  id: 'edoc',
  order: 30,
  mobileTab: { order: 1, label: '전자결재', icon: '📝' },   // 폰 하단 막대의 칸
  title: '전자결재',
  icon: '✍',
  perm: (me) => me.admin || (me.perms && me.perms.edoc === true),
  defaultHash: '#/edoc/home',
  quick: { label: '새 문서 작성', icon: '✍', hash: '#/edoc/new' },   // 폰 하단 막대 버튼
  hideQuickOn: ['new', 'edit', 'print', 'admin'],                                // 이미 작성·인쇄 중인 화면에서는 숨김
  widgets: [{ id: 'todo', order: 20, mobileOrder: 2, mount: mountTodoWidget }]   // 플랫폼 홈에 놓이는 위젯
};

/** 도우미가 업무 대리인을 찾을 때 쓰는 직원 목록 — 휴가 신청 화면의 대리인 칸과 같은 사람들(본인·게스트 제외) */
const deputiesOf = (users, me) => (users || []).filter((u) => u.uid !== me.uid && !/^guest/i.test(u.empNo || ''));
export const helperPeople = async (me) => deputiesOf((await loadDirectory(false)).users, me).map((u) => ({ uid: u.uid, name: u.name, rank: u.rank, dept: u.dept }));
/** 도우미가 이름으로 여는 전자결재 메뉴 — 왼쪽 메뉴와 같은 목록 */
export const helperMenu = (me) => edocSideCfg(me, null).sections.flatMap((x) => x.items.map((i) => ({ label: i.label, hash: i.href, group: '전자결재' })));
export const helperDocProjects = async () => (await loadDirectory(false)).projects.map((p) => ({ id: p.id, name: p.name, code: p.code, reg: p.reg }));

let cache = { uid: null, docs: null };
let version = 0;   // 문서가 바뀔 때마다 1씩 — 살려 둔 다른 화면이 다시 보일 때 옛 내용인지 알아본다
const homeMemo = { two: false };   // 홈 달력의 월간·2주(다른 화면에 다녀와도 유지)
let listScroll = null;   // 폰: 문서를 열기 직전 목록 스크롤 위치(뒤로 오면 복원)
let loading = null;

async function ensureDocs(me, force) {
  if (!force && cache.uid === me.uid && cache.docs) return cache.docs;
  if (!loading) {
    const v = version; loading = fetchAll(me).then((docs) => { if (v === version) cache = { uid: me.uid, docs }; return docs; }).finally(() => { loading = null; });   // 읽는 사이에 문서가 바뀌었으면 담아 두지 않는다
  }
  return loading;
}
const dropCache = () => { cache = { uid: null, docs: null }; version++; };
/** 문서 하나만 서버의 최신 내용으로 바꾼다(전부 다시 읽지 않는다). 없어졌으면 목록에서 뺀다. → 최신 문서 | null */
async function refreshOne(dtype, id, gone) {
  let d = null; if (!gone) { try { d = await fetchOne(dtype, id); } catch (e) { d = undefined; } }
  const docs = cache.docs; const k = docs ? docs.findIndex((x) => x.dtype === dtype && x.id === id) : -1;
  if (d === undefined) return docs && k !== -1 ? docs[k] : null;   // 읽지 못하면 갖고 있던 내용
  if (docs && k !== -1) { const old = docs[k]; if (d) docs[k] = d; else docs.splice(k, 1); if (!d || old.status !== d.status || JSON.stringify(old.approvalLine) !== JSON.stringify(d.approvalLine)) version++; }
  return d;
}
/** 처리 단추를 누른 뒤의 공통 흐름: 묻기 → 서버 처리 → 그 문서만 새로 읽기. 끝나면 after({ gone, decided }) */
async function doAction(root, d, key, after) {
  const a = await askAction(d, key); if (!a) return; if (a.go) { navigate(a.go, { state: { jh: 'fromList' } }); return; }
  const lock = (on) => root.querySelectorAll('[data-do]').forEach((b) => { b.disabled = on; }); lock(true);
  try { await act(Object.assign({ dtype: d.dtype, docId: d.id }, a.payload)); } catch (e) { toast((e && e.message) || '처리하지 못했습니다.'); lock(false); return; }
  toast(a.msg); await refreshOne(d.dtype, d.id, a.gone); version++; await after(a);
}
/** 숨겨 두었던 화면이 다시 보일 때(폭이 생길 때) 알려 준다. 같은 자리에 다시 끼우면 앞의 것은 그만둔다 */
function onResize(root, fn) { if (root.__edocSize) root.__edocSize.disconnect(); const o = new ResizeObserver(() => { if (!root.isConnected) o.disconnect(); else if (root.clientWidth) fn(); }); root.__edocSize = o; o.observe(root); }
const isPhone = () => window.matchMedia('(max-width: 899px)').matches;

/** 정책(필수 결재자·대리 권한자)을 내 정보에 반영 — 화면이 보여 줄 버튼·칩을 정할 때 쓴다(허용 여부는 서버가 판단) */
async function withPolicy(me) {
  let dir = null;
  try { dir = await loadDirectory(false); } catch (e) { console.error('기준 정보 조회 오류', e); }
  me.isProxy = !!dir && dir.policy.proxy.indexOf(me.uid) !== -1;
  me.isRequired = !!dir && dir.policy.required.indexOf(me.uid) !== -1;
  return dir;
}

/** route: { segs:['box'] | ['doc', dtype, id] | ['new'] | ['new', type] | ['edit', dtype, id], query } */
export async function mount(root, route, ctx) {
  const kind = route.segs[0]; const q = route.query || {};
  // 결재할 문서는 홈에서 처리한다: 옛 결재함 주소와 알림의 문서 주소(보던 칸이 없음)를 홈으로 잇는다. 폰의 문서는 한 화면을 다 쓰므로 그대로
  if (kind !== 'new' && kind !== 'edit' && kind !== 'home' && kind !== 'admin' && kind !== 'print' && (!q.tab || q.tab === 'todo')) {
    if (kind !== 'doc') { navigate('#/edoc/home', { replace: true }); return; } if (!isPhone()) { navigate('#/edoc/home?doc=' + route.segs[1] + '/' + route.segs[2], { replace: true }); return; }
  }
  if (kind === 'home' && q.doc && isPhone()) { navigate('#/edoc/doc/' + q.doc, { replace: true }); return; }
  root.toggleAttribute('data-sided', kind !== 'print');   // 사이드 메뉴가 있는 화면은 인사총무처럼 본문 바깥 여백 없이 왼쪽 끝에 붙인다(스타일)
  if (kind === 'print') return mountPrint(root, route, ctx);   // 인쇄·PDF 화면은 메뉴 없이 종이만
  root.innerHTML = '<div class="jh-edoc--side">' + sidenavHtml(edocSideCfg(ctx.me, route)) + '<div class="jh-edoc__body"' + (kind === 'new' || kind === 'edit' ? ' data-view-title="' + (kind === 'new' ? '새 문서 작성' : '문서 수정') + '"' : '') + '></div></div>';   // 왼쪽 사이드 내비게이션(다른 메뉴와 같은 너비) + 오른쪽 본문. data-view-title: 메뉴에 없는 화면의 이름(작업 탭·최근 메뉴)
  const body = root.querySelector('.jh-edoc__body');   // 화면별 본문이 여러 개 살아 있을 수 있어 id 대신 클래스로(요소 범위 안에서만 찾는다)
  if (kind === 'new' || kind === 'edit') return mountCompose(body, route, ctx);
  if (kind === 'home') return mountHome(body, route, ctx);
  if (kind === 'admin') return mountAdmin(body, route, ctx);
  return mountBox(body, route, ctx);
}

/* ───────────────────────── 내 문서 · 전체 문서(목록 + 문서) ───────────────────────── */
async function mountBox(root, route, ctx) {
  const { me } = ctx; const q = Object.assign({}, route.query); const isDetail = route.segs[0] === 'doc'; const phone = isPhone(); const tab = q.tab === 'all' || q.tab === 'cc' ? q.tab : 'mine'; const fromHome = !q.tab || q.tab === 'todo';   // fromHome: 폰에서 홈의 문서를 연 것
  const boxHash = (patch) => buildHash('edoc', '/box', Object.assign({}, q, patch), URL_DEFAULTS); const goBox = (patch) => navigate(boxHash(patch), { replace: true });   // 칸·찾기·쪽 이동은 기록을 쌓지 않는다
  const title = tab !== 'all' ? '내 문서' : me.admin ? '전체 문서' : '게시 문서';
  root.innerHTML = '<div class="eb-wrap"><header class="ph-head eb-head"><h2>' + title + '</h2><button type="button" class="jh-btn" data-variant="ghost" data-refresh>새로고침</button><button type="button" class="jh-btn eh-new" data-variant="primary" data-new>＋ 새 문서 작성</button></header>' +
    '<div class="jh-split" data-view="' + (isDetail ? 'detail' : 'list') + '"><section class="jh-split__list" id="edoc-list"><div class="jh-empty">불러오는 중…</div></section><section class="jh-split__detail" id="edoc-detail"></section></div></div>';
  const listEl = root.querySelector('#edoc-list'), detailEl = root.querySelector('#edoc-detail'); let docs = [], cur = null, sel = isDetail ? route.segs[1] + '/' + route.segs[2] : '', seen = -1, seq = 0;
  const paintList = () => { const old = listEl.querySelector('[data-rows]'); const top = old ? old.scrollTop : root.__top || 0; listEl.innerHTML = listHtml({ docs, me, query: q, selectedKey: sel }); const el = listEl.querySelector('[data-rows]'); if (el) el.scrollTop = top; root.__top = 0; };
  const nextOf = () => (fromHome && cur ? nextTodo({ me, list: 'todo', lists: homeLists(docs, me) }, cur) : null);
  const paintDoc = (loadingNow) => { detailEl.innerHTML = loadingNow || cur || !sel ? detailHtml({ me, doc: cur, loading: loadingNow, empty: '이 목록에는 문서가 없습니다.', next: !!nextOf() }) : '<div class="jh-empty">문서를 찾을 수 없거나 열람 권한이 없습니다.</div><button type="button" class="jh-btn jh-detail__back" data-variant="ghost" data-back>← 목록</button>'; };
  /** 문서 열기: 갖고 있는 내용을 먼저 보이고, 서버의 최신 내용으로 바꾼다(다른 곳에서 승인·반려했을 수 있다) */
  const open = async (key) => {
    const n = ++seq; sel = key; const [dt, id] = key.split('/'); cur = docs.find((x) => keyOf(x) === key) || null; paintDoc(!cur);
    const v = version; const d = await refreshOne(dt, id); if (n !== seq || !root.isConnected) return; if (!d || !cur || JSON.stringify(d) !== JSON.stringify(cur)) { cur = d; paintDoc(); } if (v !== version) { paintList(); seen = version; ctx.setBadge('edoc', tabCounts(docs, me).todo); }
  };
  const load = async () => {
    const [d] = await Promise.all([ensureDocs(me, false), withPolicy(me)]); if (!root.isConnected) return; docs = d; seen = version; ctx.setBadge('edoc', tabCounts(docs, me).todo);
    if (!phone) { const rows = boxRows(docs, me, q); if (!isDetail && !rows.some((x) => keyOf(x) === sel)) sel = rows[0] ? keyOf(rows[0]) : ''; }   // PC: 문서를 고르지 않았으면 맨 위 문서를 펼쳐 둔다(오른쪽이 비지 않게)
    paintList(); if (sel && (isDetail || !phone)) await open(sel); else { cur = null; paintDoc(); }
  };
  await load();
  if (phone) { if (!isDetail && listScroll != null) { window.scrollTo(0, listScroll); listScroll = null; } if (isDetail) window.scrollTo(0, 0); }   // 폰: 목록은 보던 위치로, 문서는 맨 위부터
  onResize(root, () => { if (seen !== version && seen !== -1) { seen = version; load(); } });

  const back = () => { const st = history.state; if (st && st.jh === 'fromList') history.back(); else navigate(fromHome ? '#/edoc/home' : boxHash({}), { replace: true }); };   // 목록에서 들어왔으면 뒤로가기와 똑같이, 주소로 바로 들어왔으면 목록으로 바꿔 놓는다
  const after = async (a) => {
    docs = await ensureDocs(me, false); seen = version;
    if (fromHome && a.decided) { const n = a.next; if (n) navigate('#/edoc/doc/' + keyOf(n), { replace: true, state: history.state }); else back(); return; }   // 폰: 다음 결재 문서로, 다 끝났으면 홈으로
    if (a.gone) { if (isDetail) goBox({}); else { sel = ''; await load(); } return; }
    ctx.setBadge('edoc', tabCounts(docs, me).todo); paintList(); await open(sel);
  };
  root.onclick = (ev) => {
    const t = ev.target.closest('[data-box],[data-open],[data-back],[data-refresh],[data-page],[data-new],[data-do],[data-file]'); if (!t) return;
    if (t.hasAttribute('data-file')) { openFile(t.getAttribute('data-file')).catch((e) => toast((e && e.message) || '파일을 열지 못했습니다.')); return; }
    if (t.hasAttribute('data-do')) { if (cur) { const next = nextOf(); doAction(root, cur, t.getAttribute('data-do'), (a) => after(Object.assign({ next }, a))); } return; }
    if (t.hasAttribute('data-new')) { navigate('#/edoc/new', { state: { jh: 'fromList' } }); return; }
    if (t.hasAttribute('data-box')) { const def = boxTabs(me, tab).find((x) => x.key === t.getAttribute('data-box')); if (def) navigate(buildHash('edoc', '/box', def.patch, URL_DEFAULTS), { replace: true }); return; }
    if (t.hasAttribute('data-page')) return goBox({ page: t.getAttribute('data-page') });
    if (t.hasAttribute('data-open')) {
      const key = t.getAttribute('data-open'); const target = buildHash('edoc', '/doc/' + key, Object.assign({}, q, { tab }), URL_DEFAULTS);
      if (phone) { listScroll = window.scrollY; navigate(target, { state: { jh: 'fromList' } }); }   // 폰: 새 화면이므로 기록을 쌓는다
      else { root.__top = listEl.querySelector('[data-rows]').scrollTop; navigate(target, { replace: true }); }   // PC: 오른쪽 칸만 바뀐다(목록의 스크롤 자리는 그대로)
      return;
    }
    if (t.hasAttribute('data-back')) return back();
    if (t.hasAttribute('data-refresh')) { dropCache(); load(); }
  };
  root.onchange = (ev) => {
    if (ev.target.hasAttribute && ev.target.hasAttribute('data-pagesize')) return goBox({ size: ev.target.value, page: '1' });
    const f = ev.target.getAttribute && ev.target.getAttribute('data-filter'); if (!f) return; const v = ev.target.value; const key = boxTabOf(me, q).key;
    if (f === 'status' && key === 'mine' && (v === 'draft' || v === 'rejected')) return goBox({ status: v, page: '1', type: 'all' });
    goBox({ [f]: v, page: '1' });
  };
  root.oninput = null;
}

const helperToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);   // 한국 날짜
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('jh:helper-fill', (ev) => { document.querySelectorAll('.jh-edoc__body').forEach((b) => { if (b.__helperFill && ev.detail && !ev.detail.done) b.__helperFill(ev.detail); }); });

/* ───────────────────────── 작성·수정 ───────────────────────── */
async function mountCompose(root, route, ctx) {
  const { me } = ctx;
  const leave = () => { const st = history.state; if (st && st.jh === 'fromList') history.back(); else navigate('#/edoc/home', { replace: true }); };
  root.onclick = null; root.onchange = null; root.oninput = null;
  window.scrollTo(0, 0);

  // 종류 고르기
  if (route.segs[0] === 'new' && !route.segs[1]) {
    root.innerHTML = newDocLayoutHtml('', '');   // 종류 목록(왼쪽) + 안내(오른쪽)
    root.onclick = (ev) => {
      const t = ev.target.closest('[data-new-type],[data-act]'); if (!t) return;
      if (t.hasAttribute('data-new-type')) { navigate('#/edoc/new/' + t.getAttribute('data-new-type'), { replace: true }); return; }
      if (t.getAttribute('data-act') === 'cancel') leave();
    };
    return;
  }

  const isNewDoc = route.segs[0] === 'new', pickedType = isNewDoc ? route.segs[1] : '';   // 새 문서는 왼쪽에 종류 목록을 둔 분할 화면, 수정은 작성 화면만
  const shell = (inner) => (isNewDoc ? newDocLayoutHtml(pickedType, inner) : inner);
  root.innerHTML = shell('<div class="jh-card"><div class="jh-empty">불러오는 중…</div></div>');
  let dir;
  try { dir = await loadDirectory(false); }
  catch (e) { root.innerHTML = '<div class="jh-card"><div class="jh-empty">작성에 필요한 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div><button type="button" class="jh-btn" data-variant="ghost" data-act="cancel">돌아가기</button></div>'; root.onclick = (ev) => { if (ev.target.closest('[data-act=cancel]')) leave(); }; return; }

  const S = { files: [], uploading: [], attachError: '', type: null, values: null, errors: {}, line: null, ui: { search: '', picked: null, lineError: '' }, edit: null, rejectReason: '', formError: '', busy: false, ctx: null, docRef: null, createdMs: null, partsOn: !!(dir && dir.partsOn), partsUi: { custom: false, texts: {}, preview: null, previewError: '' }, partsSeq: 0, partsSaved: null, partsMain: '' };
  const lc = (type) => Object.assign(C.lineContext(me, dir.policy, dir.guides, dir.users, type), { projects: dir.projects, vehicles: dir.vehicles });
  const projs = () => (dir && dir.projects) || (S.ctx && S.ctx.projects) || [];   // (2026-11-26 위치 이동: 기존 문서 열기 코드가 이 줄보다 먼저 실행돼 'Cannot access projs before initialization' 으로 빠지고, 저장돼 있던 참여 칩이 대표 프로젝트 하나로 줄던 문제) 칩 항목(영업기획 id·PJT 관리 id 연결 포함)

  let filled = false;   // 도우미가 값을 채워 연 문서인가
  if (route.segs[0] === 'edit') {
    const [, dt, did] = route.segs;
    let d = null; try { d = await fetchOne(dt, did); } catch (e) { d = null; }
    if (!d || d.authorUid !== me.uid || (d.status !== 'draft' && d.status !== 'rejected')) {
      root.innerHTML = '<div class="jh-card"><div class="jh-empty">수정할 수 없는 문서입니다. (작성자 본인의 임시저장·반려 문서만 수정할 수 있습니다.)</div><button type="button" class="jh-btn" data-variant="ghost" data-act="cancel">돌아가기</button></div>';
      root.onclick = (ev) => { if (ev.target.closest('[data-act=cancel]')) leave(); }; return;
    }
    const v = C.valuesFromDoc(d); S.type = v.type; S.values = v.values; S.ctx = lc(S.type);
    S.line = (d.approvalLine && d.approvalLine.length) ? C.lineFromDoc(d, S.ctx) : C.initialLine(S.ctx);
    if (S.partsOn && S.type === 'daily') { try { const g = await partAct({ action: 'get', date: S.values.date }); S.values.parts = g && g.record && Array.isArray(g.record.projects) ? C.partsFromServer(g.record.projects, projs()).map((x) => ({ pjt: x.pjt })) : C.partsDefault(S.values.pjtId); S.partsSaved = g && g.record ? g.record : null; } catch (e) { S.values.parts = C.partsDefault(S.values.pjtId); } S.partsMain = S.values.pjtId || ''; } // 참여 기록은 문서 본문이 아니라 별도 기록이라 서버에서 불러온다
    S.files = AT.sanitizeList(d.attachments); S.edit = { dtype: d.dtype, id: d.id }; S.docRef = S.edit; S.rejectReason = d.status === 'rejected' ? (d.rejectReason || '') : ''; S.createdMs = d._ms;
  } else {
    const type = route.segs[1];
    if (!C.composeType(type)) { navigate('#/edoc/new', { replace: true }); return; }
    S.type = type; S.values = C.defaultValues(type, me); S.ctx = lc(type); S.line = C.initialLine(S.ctx);
    if (type === 'attend' && route.query) {   // 출퇴근 기록 화면에서 넘어온 값으로 미리 채운다(날짜·출근·퇴근)
      const q = route.query; if (/^\d{4}-\d{2}-\d{2}$/.test(q.date || '')) S.values.date = q.date;
      if (/^\d{2}:\d{2}$/.test(q.in || '')) S.values.checkIn = q.in; if (/^\d{2}:\d{2}$/.test(q.out || '')) S.values.checkOut = q.out;
    }
    if (type === 'leave' && leavePrefill(route.query, C.LEAVE_TYPES, {})) {   // 도우미가 넘긴 휴가 종류·시작일·종료일. 주소 값은 다시 검사해 잘못된 것은 버리고, 일수는 공휴일을 읽어 다시 센다. 대리인은 이 화면에서 고를 수 있는 사람일 때만
      try { await Promise.race([loadHolidays(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* 공휴일 없이 주말만 뺀다 */ }
      Object.assign(S.values, leavePrefill(route.query, C.LEAVE_TYPES, holidayMap())); filled = true;
      if (route.query.fill === '1' && deputiesOf(dir.users, me).some((u) => u.uid === route.query.deputy)) S.values.deputyUid = route.query.deputy;
    } else if (route.query && route.query.fill === '1') {   // 도우미가 연 다른 문서(업무일지·지출결의 …) — 값 검사는 docPrefill
      const v = docPrefill(type, route.query, { projects: dir.projects, categories: C.SPEND_CATEGORIES, today: helperToday() });
      if (v) { if (v.rec) S.values = C.setRec(S.values, v.rec); Object.assign(S.values, v); filled = true; if (type === 'daily' && v.pjtId && S.partsOn) { S.values.parts = C.partsDefault(v.pjtId); S.partsMain = v.pjtId; } }
    }
  }
  S.worker = undefined;   // 근태 기록 수정 요청: 근무자 명부와 연동된 계정만(서버도 다시 확인)
  if (S.type === 'attend') { try { const w = findWorker(await loadWorkers(false), me); S.worker = w && w.linked ? w : null; } catch (e) { S.worker = null; } }

  const paint = () => { root.innerHTML = shell('<div class="jh-card">' + composeHtml(S) + '</div>'); };
  let attendSeq = 0;
  const updateAttend = async () => {   // 근태 요청: 근무시간 계산과 그 날의 현재 기록(날짜가 바뀌면 다시 조회)
    const v = S.values; const ok = /^([01]\d|2[0-3]):[0-5]\d$/;
    const hours = ok.test(v.checkIn || '') && ok.test(v.checkOut || '') && v.checkIn !== v.checkOut ? C.attendHoursOf(v.checkIn, v.checkOut, v.breakOverride, v.outingMinutes) : null;
    S.attend = Object.assign({}, S.attend, { date: v.date, hours });
    const el = () => root.querySelector('#edoc-attend-hint'); if (el()) el().innerHTML = attendHintHtml(S.attend);
    if (S.attend.loadedDate !== v.date && /^\d{4}-\d{2}-\d{2}$/.test(v.date || '') && S.worker) {
      const seq = ++attendSeq; S.attend.loadedDate = v.date;
      try { const cur = await loadAttendRecord(S.worker.id, v.date); if (seq !== attendSeq) return; S.attend.current = cur && cur.checkIn ? cur : null; } catch (e) { S.attend.current = null; }
      if (el()) el().innerHTML = attendHintHtml(S.attend);
    }
  };
  const updateBalance = () => { const el = root.querySelector('#edoc-balance'); if (el) el.innerHTML = balanceHintHtml(S.balance, S.values.days, S.values.leaveType); };
  const applyDeputy = () => {   // 업무 대리인을 정하면 참조로 자동 포함, 바꾸면 이전 사람은 뺀다
    const r = C.setDeputy(S.line, S.values.deputyUid || null, S.autoCc || null, S.ctx);
    S.line = r.state; S.autoCc = r.auto; S.ctx.deputy = S.values.deputyUid || null; S.ui.lineError = r.error || '';
  };
  const paintLine = () => {
    const sec = root.querySelector('#edoc-line-section'); if (!sec) return;
    sec.innerHTML = '<h3 class="jh-form__h">결재선</h3>' + lineEditorHtml(S.line, S.ctx, S.ui);
  };
  const paintParts = () => { const el = root.querySelector('#edoc-parts'); if (el) el.innerHTML = partsHtml(S); };
  const refreshPreview = async () => { // 둘 이상 고르면 서버가 기본 비율(그날 일용직 공수 비율, 없으면 균등)을 계산해 준다 — 늦게 온 응답이 최신 선택을 덮지 않게 요청 번호로 거른다
    if (!S.partsOn) return; if (!C.partsNeedsPreview(S.values, S.partsUi)) { S.partsUi.preview = null; S.partsUi.previewError = ''; paintParts(); return; }
    const seq = ++S.partsSeq; S.partsUi.preview = null; S.partsUi.previewError = ''; paintParts();
    try { const r = await partAct({ action: 'preview', date: S.values.date, projects: C.partsToServer(S.values.parts.map((p) => p.pjt), projs()).map((p) => p.pjt) }); if (seq !== S.partsSeq) return; S.partsUi.preview = Object.assign({}, r, { projects: C.partsFromServer(r && r.projects, projs()) }); }
    catch (e) { if (seq !== S.partsSeq) return; S.partsUi.previewError = C.partsSaveError(e); }
    paintParts();
  };
  const sync = () => {   // 화면의 입력값을 상태로 읽어 온다
    root.querySelectorAll('[data-input]').forEach((el) => { S.values[el.getAttribute('data-input')] = el.value; });
    root.querySelectorAll('[data-item]').forEach((el) => {
      const [i, k] = el.getAttribute('data-item').split('.'); if (S.values.items && S.values.items[+i]) S.values.items[+i][k] = el.value;
    });
  };
  if (S.type === 'leave' && S.values.deputyUid) applyDeputy();   // 불러온 문서의 업무 대리인 반영
  paint();
  if (filled) { const f = root.querySelector('[data-input]'); if (f && f.getBoundingClientRect().bottom > window.innerHeight * 0.6) (f.closest('.jh-card') || f).scrollIntoView({ block: 'start' }); }   // 폰은 문서 종류 목록이 위에 있어 채운 칸이 화면 밖이다 — 작성 칸으로 내려 준다
  if (S.type === 'attend') updateAttend();
  if (S.type === 'leave') {   // 내 잔여 연차를 불러와 신청 화면에 안내(명부에 입사일이 없으면 안내 생략)
    (async () => {
      try {
        const w = findWorker(await loadWorkers(false), me); if (!w || !w.hireDate) return;
        S.balance = calcLeaveBalance(w.hireDate, leaveDocsOf(await ensureDocs(me, false), me)); updateBalance();
      } catch (e) { /* 안내만 생략 */ }
    })();
  }

  // 도우미에 이어서 말한 사유·대리인을 지금 보이는 작성 화면에 넣는다. 이미 다른 내용이 있으면 덮지 않고 had 로 알린다(다시 물어본 뒤 force)
  root.__helperFill = (d) => {
    if (S.busy || root.offsetParent === null) return; const f = (d && d.fill) || {}; const keys = C.fieldsFor(S.type, S.values).map((x) => x.key); const want = {};
    if (f.reason && keys.indexOf('reason') !== -1) want.reason = String(f.reason).slice(0, 200); if (f.deputy && keys.indexOf('deputyUid') !== -1 && deputiesOf(dir.users, me).some((u) => u.uid === f.deputy)) want.deputyUid = f.deputy; if (!Object.keys(want).length) return;
    sync(); d.done = true; d.had = Object.keys(want).some((k) => S.values[k] && S.values[k] !== want[k]); if (d.had && !d.force) return;
    Object.assign(S.values, want); if (want.deputyUid) applyDeputy(); Object.keys(want).forEach((k) => { delete S.errors[k]; }); paint(); const el = root.querySelector('[data-input="' + Object.keys(want)[0] + '"]'); if (el) el.scrollIntoView({ block: 'center' });
  };
  const firstInvalid = () => { const el = root.querySelector('[data-invalid="true"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const inp = el.querySelector('input,select,textarea'); if (inp) inp.focus({ preventScroll: true }); } };

  const paintAttach = () => { const el = root.querySelector('#edoc-attach'); if (el) el.innerHTML = attachHtml(S); };
  /** 첨부는 문서 번호가 필요하므로, 새 문서면 먼저 임시저장해 번호를 만든다 */
  async function ensureDoc() {
    if (S.docRef) return S.docRef;
    sync(); const bad = quickErrors();
    if (Object.keys(bad).length) { S.errors = bad; paint(); throw new Error('입력 형식이 올바르지 않은 항목을 먼저 고쳐 주세요.'); }
    await persist(); S.edit = S.docRef; toast('첨부를 위해 임시저장했습니다.'); return S.docRef;
  }
  const saveAttachments = () => updateDoc(doc(db, 'edoc_' + S.docRef.dtype, S.docRef.id), { attachments: S.files.slice(), updatedAt: serverTimestamp() });
  async function addFiles(fileList) {
    S.attachError = ''; const picked = Array.from(fileList || []); if (!picked.length) return;
    const accepted = []; const errors = [];
    picked.forEach((f) => { const r = AT.checkFile(f, S.files.concat(S.uploading, accepted)); if (r.ok) accepted.push(f); else errors.push(r.error); });
    if (errors.length) S.attachError = errors.join('\n');
    if (!accepted.length) { paintAttach(); return; }
    let ref; try { ref = await ensureDoc(); } catch (e) { S.attachError = (e && e.message) || '첨부할 수 없습니다.'; paintAttach(); return; }
    accepted.forEach((f) => { f.__u = { name: f.name, pct: 0 }; S.uploading.push(f.__u); }); paintAttach();
    for (const f of accepted) {
      try {
        const meta = await uploadFile({ dtype: ref.dtype, docId: ref.id, file: f, onProgress: (p) => { f.__u.pct = p; paintAttach(); } });
        S.files = S.files.concat(meta);
        S.uploading = S.uploading.filter((u) => u !== f.__u); await saveAttachments();
      } catch (e) { S.uploading = S.uploading.filter((u) => u !== f.__u); S.attachError = (S.attachError ? S.attachError + '\n' : '') + '"' + f.name + '": ' + ((e && e.message) || '올리지 못했습니다.'); }
      paintAttach();
    }
  }
  async function dropFile(id) {
    const f = S.files.find((x) => x.id === id); if (!f) return;
    S.attachError = '';
    try { await removeFile(f.path); S.files = S.files.filter((x) => x.id !== id); if (S.docRef) await saveAttachments(); }
    catch (e) { S.attachError = (e && e.message) || '지우지 못했습니다.'; }
    paintAttach();
  }

  async function persist() {
    const base = { projects: dir.projects, vehicles: dir.vehicles, users: dir.users, worker: S.worker, now: S.createdMs ? new Date(S.createdMs) : new Date() };
    const data = Object.assign(C.buildDocData(S.type, S.values, me, base), { attachments: S.files.slice() });
    if (S.docRef) {
      await updateDoc(doc(db, 'edoc_' + S.docRef.dtype, S.docRef.id), Object.assign({}, data, { updatedAt: serverTimestamp() }));
    } else {
      const ref = await addDoc(collection(db, 'edoc_' + data.dtype), Object.assign({}, data, { status: 'draft', createdAt: serverTimestamp() }));
      S.docRef = { dtype: data.dtype, id: ref.id };
    }
    dropCache();
    return S.docRef;
  }
  const quickErrors = () => C.validate(S.type, S.values, { projects: dir.projects, draft: true });   // 임시저장은 필수 항목이 비어 있어도 되지만, 형식이 틀린 값은 막는다

  root.oninput = (ev) => {
    const t = ev.target;
    if (t.hasAttribute && t.hasAttribute('data-parts-ratio-input')) { S.partsUi.texts[t.getAttribute('data-parts-ratio-input')] = t.value; return; }
    if (t.hasAttribute('data-line-search')) {   // 입력창은 그대로 두고 검색 결과만 바꾼다 — 다시 그리면 한글 조합이 끊긴다
      S.ui.search = t.value.trim(); S.ui.picked = null; S.ui.lineError = '';
      const box = root.querySelector('[data-suggest-box]'); if (box) box.innerHTML = suggestHtml(S.line, S.ctx, S.ui);
      root.querySelectorAll('[data-add]').forEach((b) => { b.disabled = true; });
      return;
    }
    if (t.hasAttribute('data-input')) { S.values[t.getAttribute('data-input')] = t.value; clear(t); if (t.getAttribute('data-input') === 'days') updateBalance(); if (S.type === 'attend') updateAttend(); }
    else if (t.hasAttribute('data-item')) { const [i, k] = t.getAttribute('data-item').split('.'); S.values.items[+i][k] = t.value; clear(t); }
    if (S.type === 'drive') root.querySelectorAll('[data-car-calc]').forEach((el) => { el.textContent = C.carCalcText(el.getAttribute('data-car-calc'), S.values); }); // 주유금액·주유량·항목 금액을 넣을 때마다 리터당 단가·합계를 다시 계산(화면을 다시 그리지 않아 입력이 끊기지 않는다)
  };
  const clear = (el) => { const f = el.closest('[data-invalid="true"]'); if (f) { f.removeAttribute('data-invalid'); } };
  root.onchange = (ev) => {
    const t = ev.target;
    if (t.hasAttribute && t.hasAttribute('data-attach-input')) { const fl = Array.from(t.files || []); t.value = ''; addFiles(fl); return; }
    if (!t.hasAttribute('data-input')) return;
    const key = t.getAttribute('data-input'); S.values[key] = t.value;
    if (key === 'pjtId' && S.partsOn && S.type === 'daily') { S.values.parts = C.partsSyncMain(S.values.parts, S.partsMain, t.value); S.partsMain = t.value; /* 이전 값은 입력 이벤트가 이미 새 값으로 덮어쓰므로(input → change 순서) 마지막으로 반영한 위쪽 프로젝트를 따로 기억한다 */ S.partsUi.custom = false; S.partsUi.texts = {}; refreshPreview(); }
    if (S.type === 'leave' && (key === 'leaveType' || key === 'startDate' || key === 'endDate')) {
      const d = C.calcLeaveDays(S.values.startDate, S.values.endDate, S.values.leaveType);
      if (d !== '') { S.values.days = d; const el = root.querySelector('#f-days'); if (el) el.value = d; }
      updateBalance();
    }
    if (key === 'leaveKind') { sync(); paint(); }   // 휴직이면 복직 예정일 항목이 나타난다
    if (key === 'deputyUid') { applyDeputy(); paintLine(); }
  };

  root.onclick = async (ev) => {
    const nt = ev.target.closest('[data-new-type]'); if (nt) { navigate('#/edoc/new/' + nt.getAttribute('data-new-type'), { replace: true }); return; }   // 왼쪽 목록에서 다른 종류를 고르면 오른쪽 작성 화면이 바뀐다
    const pc = ev.target.closest('[data-part],[data-parts-custom]');
    if (pc && S.partsOn) { if (S.busy) return; sync();
      if (pc.hasAttribute('data-part')) { S.values.parts = C.partsToggle(S.values.parts, pc.getAttribute('data-part')); S.values.pjtId = C.mainAfterToggle(S.values.parts, S.values.pjtId); S.partsMain = S.values.pjtId; const sel = root.querySelector('[data-input="pjtId"]'); if (sel) sel.value = S.values.pjtId; S.partsUi.custom = false; S.partsUi.texts = {}; S.errors = Object.assign({}, S.errors); delete S.errors.parts; refreshPreview(); return; }
      S.partsUi.custom = !S.partsUi.custom; if (S.partsUi.custom) { const pv = S.partsUi.preview; S.partsUi.texts = {}; if (pv && Array.isArray(pv.projects)) pv.projects.forEach((r) => { S.partsUi.texts[r.pjt] = String(Math.round(r.bp / 10) / 10); }); } paintParts(); return; }
    const t = ev.target.closest('[data-act],[data-kind],[data-rec],[data-car-pick],[data-car-tab],[data-car-toggle],[data-add-item],[data-remove-item],[data-move],[data-remove],[data-pick],[data-add],[data-attach-pick],[data-attach-remove],[data-attach-open]'); if (!t) return;
    if (t.hasAttribute('data-attach-pick')) { const inp = root.querySelector('#edoc-file-input'); if (inp) inp.click(); return; }
    if (t.hasAttribute('data-attach-remove')) { dropFile(t.getAttribute('data-attach-remove')); return; }
    if (t.hasAttribute('data-attach-open')) { openFile(t.getAttribute('data-attach-open')).catch((e) => { S.attachError = (e && e.message) || '파일을 열지 못했습니다.'; paintAttach(); }); return; }
    if (t.hasAttribute('data-car-tab')) { S.ui.carTab = t.getAttribute('data-car-tab'); sync(); paint(); return; } // 정비·비용 항목 선택: 정비/기타 탭, 접기·열기, 항목 단추(누르면 줄 추가 또는 그 줄로 이동)
    if (t.hasAttribute('data-car-toggle')) { S.ui.carOpen = S.ui.carOpen === false; sync(); paint(); return; }
    if (t.hasAttribute('data-car-pick')) { sync(); const r = C.pickCarItem(S.values, t.getAttribute('data-car-pick')); if (r.index < 0) return; S.values = r.values; paint(); const amt = [...root.querySelectorAll('[data-item="' + r.index + '.amount"]')].pop(); if (amt) { amt.focus(); if (amt.scrollIntoView) amt.scrollIntoView({ block: 'center' }); } return; }
    if (t.hasAttribute('data-rec')) { if (S.edit) return; sync(); S.values = C.setRec(S.values, t.getAttribute('data-rec')); S.errors = {}; paint(); return; } // 운행·주유·정비 비용 — 칸 구성이 바뀐다
    if (t.hasAttribute('data-kind')) { if (S.edit) return; sync(); S.values.kind = t.getAttribute('data-kind'); S.errors = {}; paint(); return; }
    if (t.hasAttribute('data-add-item')) { sync(); S.values.items = (S.values.items || []).concat(C.emptyItem(S.type)); paint(); const last = root.querySelectorAll('[data-item$=".name"]'); if (last.length) last[last.length - 1].focus(); return; }
    if (t.hasAttribute('data-remove-item')) { sync(); S.values.items.splice(+t.getAttribute('data-remove-item'), 1); paint(); return; }
    if (t.hasAttribute('data-move')) { const [uid, d] = t.getAttribute('data-move').split(':'); S.line = C.moveApprover(S.line, uid, +d, S.ctx); paintLine(); return; }
    if (t.hasAttribute('data-remove')) { const r = C.removeFromLine(S.line, t.getAttribute('data-remove'), S.ctx); S.line = r.state; S.ui.lineError = r.error || ''; paintLine(); return; }
    if (t.hasAttribute('data-pick')) {
      S.ui.picked = t.getAttribute('data-pick'); S.ui.lineError = '';
      const box = root.querySelector('[data-suggest-box]'); if (box) box.innerHTML = suggestHtml(S.line, S.ctx, S.ui);
      root.querySelectorAll('[data-add]').forEach((b) => { b.disabled = false; });
      return;
    }
    if (t.hasAttribute('data-add')) {
      const fn = t.getAttribute('data-add') === 'cc' ? C.addCc : C.addApprover;
      const r = fn(S.line, S.ui.picked, S.ctx); S.line = r.state; S.ui.lineError = r.error || ''; if (!r.error) { S.ui.search = ''; S.ui.picked = null; } paintLine(); return;
    }
    const act_ = t.getAttribute('data-act');
    if (act_ === 'apply-guide') { S.line = C.applyGuide(S.ctx); S.ui.lineError = ''; paintLine(); return; }
    if (act_ === 'cancel') { leave(); return; }
    if (act_ === 'types') { navigate('#/edoc/new', { replace: true }); return; }   // 폰: 종류 목록으로
    if (act_ === 'save' || act_ === 'submit') {
      if (S.busy) return;
      if (S.uploading.length) { toast('파일을 올리는 중입니다. 잠시 후 다시 눌러 주세요.'); return; }
      sync(); S.formError = ''; S.errors = {};
      const submit = act_ === 'submit';
      S.errors = submit ? C.validate(S.type, S.values, { projects: dir.projects, users: dir.users, meUid: me.uid, worker: S.worker }) : quickErrors();
      if (S.partsOn && S.type === 'daily') delete S.errors.pjtId;   // 위쪽 프로젝트 칸은 감췄다 — 대표 프로젝트는 칩에서 정해지고, 비었을 때는 아래 칩 오류가 알려 준다
      if (S.partsOn && S.type === 'daily') { const pc2 = C.partsSubmitCheck(S.values, S.partsUi, !submit); if (!pc2.ok) S.errors.parts = pc2.error; }
      const lineProblems = submit && S.type !== 'drive' ? C.lineIssues(S.line, S.ctx) : [];
      if (Object.keys(S.errors).length || lineProblems.length) {
        S.formError = Object.keys(S.errors).length ? '입력 내용을 확인해 주세요. 빨간 표시된 항목을 고치면 됩니다.' : lineProblems[0];
        paint(); firstInvalid(); return;
      }
      S.busy = true; paint();
      try {
        const ref = await persist();
        if (S.partsOn && S.type === 'daily') { // 참여 기록은 문서 본문이 아니라 별도 기록(승인 후에도 정정 가능) — 상신하려면 저장에 성공해야 하고, 임시저장은 칩이 있을 때만 시도하며 실패해도 문서 저장은 유지한다
          const fin = C.partsFinal(S.values, S.partsUi); const payload = C.partsPayload('daily', Object.assign({}, S.values, { parts: fin.ok ? fin.parts : [] }));
          if (payload) { try { const sr = await partAct(Object.assign({}, payload, { projects: C.partsToServer(payload.projects, projs()) })); S.partsSaved = sr && Array.isArray(sr.projects) ? Object.assign({}, sr, { projects: C.partsFromServer(sr.projects, projs()) }) : sr; } catch (e) { if (submit) throw new Error(C.partsSaveError(e) + ' (업무일지는 임시저장되어 있습니다. 상신하지 않았습니다.)'); toast('임시저장했습니다. 다만 ' + C.partsSaveError(e)); } }
        }
        if (!submit) { toast('임시저장했습니다.'); S.busy = false; navigate('#/edoc/edit/' + ref.dtype + '/' + ref.id, { replace: true }); return; }
        await act({ dtype: ref.dtype, docId: ref.id, action: 'submit', line: S.type === 'drive' ? [] : S.line.approvers, cc: S.type === 'drive' ? [] : S.line.cc });
        dropCache(); toast(S.type === 'drive' ? (C.recKey(S.values.rec) === 'fuel' ? '주유 기록을 저장했습니다.' : C.recKey(S.values.rec) === 'repair' ? '정비·비용 기록을 저장했습니다.' : '운행일지를 기록했습니다.') : '상신했습니다. 결재 대기 중입니다.');
        if (!S.edit) { C.resetCompose(S, me); paint(); } // 숨겨 둔 새 작성 화면을 빈 상태로(다시 열었을 때 이전 입력·「처리 중…」이 남지 않게)
  navigate('#/edoc/doc/' + ref.dtype + '/' + ref.id + '?tab=mine', { replace: true });
      } catch (e) {
        S.busy = false; S.formError = (e && e.message) || '처리하지 못했습니다.';
        if (S.docRef) S.formError += ' (작성한 내용은 임시저장되어 있습니다.)';
        paint(); const el = root.querySelector('#edoc-form-error'); if (el) el.scrollIntoView({ block: 'center' });
      }
    }
  };
}

/* ───────────────────────── 인쇄 · PDF ───────────────────────── */
async function mountPrint(root, route, ctx) {
  const { me } = ctx; const [, dtype, id] = route.segs;
  const back = () => { const st = history.state; if (st && st.jh === 'fromList') history.back(); else navigate('#/edoc/doc/' + dtype + '/' + id, { replace: true }); };
  root.onclick = null; root.onchange = null; root.oninput = null;
  root.innerHTML = '<div class="jh-empty">불러오는 중…</div>'; window.scrollTo(0, 0);
  let d = null; try { d = await fetchOne(dtype, id); } catch (e) { d = null; }
  if (!d) { root.innerHTML = '<div class="jh-empty">문서를 찾을 수 없거나 열람 권한이 없습니다.</div><button type="button" class="jh-btn" data-variant="ghost" data-back2>← 돌아가기</button>'; root.onclick = (ev) => { if (ev.target.closest('[data-back2]')) back(); }; return; }
  if (!canPrint(d)) { root.innerHTML = '<div class="jh-empty">승인된 문서만 인쇄할 수 있습니다. (현재 상태: 결재 진행 중)</div><button type="button" class="jh-btn" data-variant="ghost" data-back2>← 돌아가기</button>'; root.onclick = (ev) => { if (ev.target.closest('[data-back2]')) back(); }; return; }
  let company = {};
  try { const s = await getDoc(doc(db, 'edoc_settings', 'company')); if (s.exists()) company = s.data(); } catch (e) { company = {}; }
  const todayStr = C.ymd(new Date());
  const info = { hireDate: '', issueDate: todayStr, dept: '', rank: '', fromRoster: false };
  try {   // 작성자의 입사일·소속·직위를 인사 명부(일반 정보)에서 자동으로 채운다 — 주민번호 등 개인정보는 쓰지 않는다
    const w = findWorker(await loadWorkers(false), { uid: d.authorUid, email: d.authorEmail, name: d.authorName });
    if (w) { info.hireDate = w.hireDate || ''; info.dept = w.dept || ''; info.rank = w.rank || ''; info.fromRoster = !!w.hireDate; }
  } catch (e) { /* 못 불러오면 직접 입력 */ }
  const draw = () => {
    root.innerHTML = '<div class="jh-card jh-noprint">' + printPanelHtml(d, info, company, me.admin) + '</div>' +
      '<div class="jh-actionbar jh-noprint"><div class="jh-actionbar__primary"><button type="button" class="jh-btn" data-variant="primary" data-print>인쇄 / PDF 저장</button></div><div class="jh-actionbar__secondary"><button type="button" class="jh-btn" data-variant="ghost" data-back2>← 돌아가기</button></div></div>' +
      '<div id="edoc-paper">' + paperHtml(d, info, company) + '</div>';
  };
  const redrawPaper = () => { const el = root.querySelector('#edoc-paper'); if (el) el.innerHTML = paperHtml(d, info, company); };
  draw();
  root.oninput = (ev) => {
    const t = ev.target; const k = t.getAttribute && t.getAttribute('data-print'); if (!k) return;
    if (k === 'hireDate' || k === 'issueDate') info[k] = t.value; else company = Object.assign({}, company, { [k.replace('co-', '')]: t.value });
    redrawPaper();
  };
  root.onclick = async (ev) => {
    const t = ev.target.closest('[data-print],[data-back2],[data-save-company]'); if (!t) return;
    if (t.hasAttribute('data-back2')) { back(); return; }
    if (t.hasAttribute('data-print')) { const pr = printWithTitle(edocPrintTitle(d)); if (!pr.ok) toast('인쇄를 시작하지 못했습니다.'); return; }
    if (t.hasAttribute('data-save-company')) {
      // 설정은 서버 함수가 검증해 저장한다(직원 화면이 직접 쓰지 않음)
      try { await act({ action: 'saveSettings', kind: 'company', company: { name: (company.name || '').trim(), ceo: (company.ceo || '').trim(), bizNo: (company.bizNo || '').trim(), address: (company.address || '').trim() } }); toast('회사 정보를 저장했습니다.'); }
      catch (e) { toast(e.message || '저장하지 못했습니다. 권한을 확인해 주세요.'); }
    }
  };
}

/* ───────────────────────── 관리자 설정 ───────────────────────── */
async function mountAdmin(root, route, ctx) {
  const { me } = ctx;
  root.onclick = null; root.onchange = null; root.oninput = null; window.scrollTo(0, 0);
  if (!me.admin) { root.innerHTML = '<div class="jh-empty">관리자만 열 수 있는 화면입니다.</div><button type="button" class="jh-btn" data-variant="ghost" data-back>← 전자결재 홈</button>'; root.onclick = (ev) => { if (ev.target.closest('[data-back]')) navigate('#/edoc/home'); }; return; }
  root.innerHTML = '<div class="jh-empty">불러오는 중…</div>';
  let dir = null; let company = {};
  try { dir = await loadDirectory(true); const s = await getDoc(doc(db, 'edoc_settings', 'company')); if (s.exists()) company = s.data(); }
  catch (e) { console.error('설정 조회 오류', e); root.innerHTML = '<div class="jh-empty">설정을 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
  const S = SL.initState(dir, company, me);
  const redraw = () => { const y = window.scrollY; root.innerHTML = adminHtml(S); window.scrollTo(0, y); };
  const target = (scope) => { const [a, b] = scope.split('.'); return a === 'policy' ? { list: S.policy[b], set: (v) => { S.policy[b] = v; }, max: SL.LIMITS[b], approver: true } : { list: S.guides[a][b], set: (v) => { S.guides[a][b] = v; }, max: b === 'steps' ? SL.LIMITS.approvers : SL.LIMITS.cc, approver: b === 'steps' }; };
  redraw();
  root.onchange = (ev) => {   // 팀장 고정 결재선(2-5-103) 스위치·문서 종류
    const t = ev.target; if (!t.getAttribute) return;
    if (t.getAttribute('data-tl') === 'enabled') { SL.setTeamLead(S, { enabled: t.checked }); redraw(); return; }
    const ty = t.getAttribute('data-tl-type'); if (ty) { SL.setTeamLead(S, { dtype: ty, on: t.checked }); redraw(); }
  };
  root.oninput = (ev) => {
    const t = ev.target; if (!t.getAttribute) return;
    const note = t.getAttribute('data-note'); const co = t.getAttribute('data-co');
    if (note) { S.guides[note].note = t.value; const bar = t.closest('section').querySelector('[data-save]'); const st = t.closest('section').querySelector('.jh-admin__state'); const d = SL.isDirty(S, 'guides', note); if (bar) bar.disabled = !d; if (st) { st.dataset.dirty = d ? 'true' : 'false'; st.textContent = d ? '저장하지 않은 변경이 있습니다' : '변경 없음'; } }
    if (co) { S.company[co] = t.value; const sec = t.closest('section'); const d = SL.isDirty(S, 'company'); const bar = sec.querySelector('[data-save]'); const st = sec.querySelector('.jh-admin__state'); if (bar) bar.disabled = !d; if (st) { st.dataset.dirty = d ? 'true' : 'false'; st.textContent = d ? '저장하지 않은 변경이 있습니다' : '변경 없음'; } }
  };
  root.onclick = async (ev) => {
    const t = ev.target.closest('[data-back],[data-toggle],[data-add],[data-remove],[data-move],[data-save]'); if (!t) return;
    if (t.hasAttribute('data-back')) { navigate('#/edoc/home'); return; }
    if (t.hasAttribute('data-toggle')) { const k = t.getAttribute('data-toggle'); S.open = S.open === k ? '' : k; redraw(); return; }
    if (t.hasAttribute('data-add')) {
      const scope = t.getAttribute('data-add'); const sel = root.querySelector('[data-add-sel="' + scope + '"]'); const tg = target(scope);
      const r = SL.addTo(tg.list, sel && sel.value, tg.max); if (r.error) { toast(r.error); return; }
      tg.set(r.list); redraw(); return;
    }
    if (t.hasAttribute('data-remove')) { const [scope, uid] = t.getAttribute('data-remove').split(':'); const tg = target(scope); tg.set(SL.removeFrom(tg.list, uid)); redraw(); return; }
    if (t.hasAttribute('data-move')) { const [scope, uid, dir2] = t.getAttribute('data-move').split(':'); const tg = target(scope); tg.set(SL.moveIn(tg.list, uid, Number(dir2))); redraw(); return; }
    if (t.hasAttribute('data-save')) {
      const [section, key] = t.getAttribute('data-save').split(':'); const bad = SL.validateSection(S, section, key); if (bad) { toast(bad); return; }
      S.saving = section + ':' + (key || ''); redraw();
      try { await act(SL.payloadFor(section, S, key)); SL.markSaved(S, section, key); toast('저장했습니다.'); resetDirectory(); }
      catch (e) { toast(e.message || '저장하지 못했습니다.'); }
      S.saving = ''; redraw();
    }
  };
}

/* ───────────────────────── 전자결재 홈 ───────────────────────── */
async function mountHome(root, route, ctx) {
  const { me } = ctx; const q = route.query || {};
  root.onclick = null; root.onchange = null; root.oninput = null;
  const today = kstKey(); const [ty, tm] = today.split('-').map(Number); const ym = today.slice(0, 7); const LIST_KEYS = ['todo', 'post', 'cc', 'mine'];
  const st = { me, docs: [], lists: { todo: [], post: [], cc: [], mine: [] }, ix: null, list: '', back: 'todo', kind: '', day: today, today, two: homeMemo.two, month: { y: ty, m: tm - 1 }, anchor: today, sel: '', cur: null, gone: false, more: false, bulk: new Set(), work: { state: 'loading' }, leave: { state: 'loading' }, desktop: false, tri: false, tight: 0 };
  root.innerHTML = '<div class="jh-empty">불러오는 중…</div>'; let seen = -1, seq = 0, dir = null, busy = false;
  const size = () => { const w = root.clientWidth || 0; st.desktop = !isPhone(); if (w) { st.tri = w >= (st.tri ? 900 : 1000); st.tight = w >= 1900 ? 0 : w >= 1500 ? 1 : w >= 1200 ? 2 : st.tri ? 3 : 2; } };   // 창이 아니라 이 칸의 폭으로 배치를 정한다(왼쪽 메뉴를 펼치면 줄어든다). 경계에서 깜빡이지 않게 넓어질 때와 좁아질 때의 기준을 다르게
  const index = () => { st.lists = homeLists(st.docs, me); st.ix = dayIndex(st.docs, me, { users: dir && dir.users, required: dir && dir.policy.required, today, isOff: isOffDay }); ctx.setBadge('edoc', st.lists.todo.length); };
  const $ = (id) => root.querySelector('#eh-' + id);
  const keep = (el, html) => { if (!el) return; const at = el.querySelector('[data-rows]'); const top = at ? at.scrollTop : 0; el.innerHTML = html; const n = el.querySelector('[data-rows]'); if (n) n.scrollTop = top; };   // 목록의 스크롤 자리를 지킨다
  const paintList = (top) => { keep($('list'), listInner(st)); const el = $('list') && $('list').querySelector('[data-rows]'); if (el && top) el.scrollTop = 0; else if (el) { const on = el.querySelector('.is-selected'); if (on) { const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) on.scrollIntoView({ block: 'nearest' }); } } };
  const paintKpis = () => { const el = $('kpis'); if (el) el.innerHTML = kpisHtml(st); }, paintCal = () => { const el = $('cal'); if (el) el.innerHTML = calInner(st); }, paintDoc = () => { const el = $('doc'); if (el) el.innerHTML = docInner(st); };
  const paintAll = () => { size(); const el = $('list'), top = el && el.querySelector('[data-rows]') ? el.querySelector('[data-rows]').scrollTop : 0; root.innerHTML = homeHtml(st); const n = root.querySelector('#eh-list [data-rows]'); if (n) n.scrollTop = top; };
  /** 문서 고르기(PC): 오른쪽 칸만 바꾼다. 갖고 있는 내용을 먼저 보이고 서버의 최신 내용으로 바꾼다 */
  const choose = async (key, d0) => {
    const n = ++seq; st.sel = key || ''; st.gone = false; st.cur = d0 || st.docs.find((d) => keyOf(d) === key) || null; paintList(); paintDoc(); if (!key) return;
    const v = version; const d = await refreshOne(...key.split('/')); if (n !== seq || !root.isConnected) return;
    if (JSON.stringify(d) !== JSON.stringify(st.cur)) { st.cur = d; st.gone = !d; paintDoc(); } if (v !== version) { seen = version; index(); paintKpis(); paintCal(); paintList(); }
  };
  const first = () => { const r = rowsOf(st); return r.some((d) => keyOf(d) === st.sel) ? st.sel : r[0] ? keyOf(r[0]) : ''; };
  const showList = (k) => { if (st.list !== 'day') st.back = st.list; st.list = k; st.kind = ''; st.search = ''; st.more = false; paintKpis(); paintCal(); paintList(true); if (st.desktop) choose(first()); };
  const load = async () => {
    const [docs, d] = await Promise.all([ensureDocs(me, false), withPolicy(me), loadHolidays()]); if (!root.isConnected) return false; st.docs = docs; dir = d; seen = version; index(); return true;
  };
  if (!(await load())) return;
  st.list = LIST_KEYS.indexOf(q.list) !== -1 ? q.list : firstList(st.lists); size(); paintAll();
  if (st.desktop) { if (q.doc) { const d = st.docs.find((x) => keyOf(x) === q.doc); if (d && !tabsOf(d, me).todo && st.list === 'todo') st.list = d.authorUid === me.uid ? 'mine' : tabsOf(d, me).cc ? 'cc' : st.list; paintKpis(); paintList(); choose(q.doc); } else choose(first()); }
  onResize(root, () => {
    const was = [st.desktop, st.tri, st.tight].join(); size(); if ([st.desktop, st.tri, st.tight].join() !== was) { paintAll(); if (st.desktop && !st.sel) choose(first()); }
    if (seen !== version && !busy) { seen = version; load().then((ok) => { if (ok) { paintAll(); if (st.desktop) choose(first()); } }); }   // 다른 화면에서 문서가 바뀌었으면 새로 고친다
  });

  // 근로자 명부 → 입사일(연차)·근무자 번호(근로시간). 카드마다 따로 채워서 한쪽이 실패해도 다른 쪽은 보인다
  (async () => {
    let worker = null; try { worker = findWorker(await loadWorkers(false), me); } catch (e) { worker = null; }
    try { st.leave = !worker || !worker.hireDate ? { state: 'nohire' } : { state: 'ok', balance: calcLeaveBalance(worker.hireDate, leaveDocsOf(st.docs, me)) }; } catch (e) { console.error('연차 현황', e); st.leave = { state: 'error' }; }
    paintKpis();
    try {
      if (!worker || !worker.linked) st.work = { state: 'unlinked' };
      else {
        const [att, hol] = await Promise.all([loadMonthAttendance(worker.id, ym), loadHolidays()]); const leaveHours = computeLeaveHoursForMonth(leaveDocsOf(st.docs, me).map((d) => Object.assign({}, d, { authorName: me.name })), me.name, ty, tm);
        st.work = { state: 'ok', summary: worktimeSummary(att.hours, leaveHours, monthlyStandardHours(ty, tm, hol), monthlyMaxOvertimeHours(ty, tm)) };
      }
    } catch (e) { console.error('근로시간', e); st.work = { state: 'error' }; }
    paintKpis();
  })();

  /** 처리한 뒤: 숫자·달력·목록을 새로 세고, 결재를 마쳤으면 다음 결재 문서로 */
  const after = async (a, next) => {
    busy = true; st.docs = await ensureDocs(me, false); seen = version; index(); busy = false; paintKpis(); paintCal(); st.bulk.forEach((k) => { if (!st.lists.todo.some((d) => keyOf(d) === k)) st.bulk.delete(k); });
    if (a.decided && next) await choose(keyOf(next)); else if (a.gone || (a.decided && st.list !== 'day')) await choose(first()); else await choose(rowsOf(st).some((d) => keyOf(d) === st.sel) || st.list === 'day' ? st.sel : first());
  };
  const eligible = () => bulkTargets(rowsOf(st), me);
  root.__searchEvents?.abort();
  const searchEvents = root.__searchEvents = new AbortController();
  const findDocs = text => {
    if (busy) return;
    st.search = text.trim();
    st.bulk.clear();
    paintList(true);
    choose(first());
    $('list').querySelector('[data-eh-find] input')?.focus({preventScroll:true});
  };
  root.addEventListener('submit', function find(ev) {
    if (!ev.target.matches('[data-eh-find]')) return;
    ev.preventDefault();
    findDocs(ev.target.querySelector('input').value);
  }, {signal: searchEvents.signal});
  const runBulkAll = async () => {   // 업무일지 일괄 결재(2-5-104): 체크 → 확인 창 → 건별 승인을 순서대로
    const items = eligible().filter((d) => st.bulk.has(keyOf(d))); if (!items.length) return;
    const r = await confirmDialog({ title: '일괄 승인', body: bulkConfirmBody(items), confirmLabel: items.length + '건 승인' }); if (!r.ok) return;
    root.querySelectorAll('[data-bulk],[data-bulk-all],[data-bulk-run]').forEach((el) => { el.disabled = true; });
    const total = { ok: [], failed: [], stopped: false, remaining: [] }; let done = 0; busy = true;
    for (const chunk of bulkChunks(items)) {
      const res = await runBulk(chunk, act, { onProgress: (d) => { const h = root.querySelector('[data-bulk-hint]'); if (h) h.textContent = '승인 중… ' + (done + d) + '/' + items.length; } });
      done += chunk.length; total.ok.push(...res.ok); total.failed.push(...res.failed); total.remaining.push(...res.remaining); if (res.stopped) { total.stopped = true; break; }
    }
    toast(bulkResultText(total)); st.bulk.clear(); dropCache(); if (await load()) { paintAll(); if (st.desktop) await choose(first()); } busy = false;
  };
  root.onchange = (ev) => {
    const el = ev.target; if (!el.hasAttribute) return;
    if (el.hasAttribute('data-bulk')) { const k = el.getAttribute('data-bulk'); if (el.checked) st.bulk.add(k); else st.bulk.delete(k); paintList(); }
    else if (el.hasAttribute('data-bulk-all')) { eligible().forEach((d) => { if (el.checked) st.bulk.add(keyOf(d)); else st.bulk.delete(keyOf(d)); }); paintList(); }
  };
  const openPage = (key, tab) => navigate('#/edoc/doc/' + key + (tab ? '?tab=' + tab : ''), { state: { jh: 'fromList' } });   // 폰: 문서는 한 화면을 다 쓴다
  root.onclick = async (ev) => {
    const T = ev.target; if (!(T instanceof Element)) return; const has = (a) => { const e = T.closest('[' + a + ']'); return e ? e.getAttribute(a) || true : null; }; let v; const refocus = (sel) => { const e = st.desktop && root.querySelector(sel); if (e) e.focus({ preventScroll: true }); };   // 다시 그려도 키보드 자리를 잃지 않게
    if (has('data-eh-clear')) { findDocs(''); return; }
    if (has('data-bulk-run')) { runBulkAll().catch((e) => { busy = false; toast((e && e.message) || '일괄 승인을 마치지 못했습니다.'); }); return; }
    if ((v = has('data-file'))) { openFile(v).catch((e) => toast((e && e.message) || '파일을 열지 못했습니다.')); return; }
    if ((v = has('data-do'))) { if (st.cur) { const next = nextTodo(st, st.cur); await doAction(root, st.cur, v, (a) => after(a, next)); } return; }
    if (has('data-new')) { navigate('#/edoc/new', { state: { jh: 'fromList' } }); return; }
    if (has('data-eh-daily')) { navigate('#/edoc/new/daily', { state: { jh: 'fromList' } }); return; }
    if ((v = has('data-eh-open'))) { const d = st.docs.find((x) => keyOf(x) === v); if (d && (d.status === 'draft' || d.status === 'rejected')) navigate('#/edoc/edit/' + v, { state: { jh: 'fromList' } }); else if (st.desktop) choose(v); else openPage(v, 'mine'); return; }
    if ((v = has('data-eh-kpi'))) { if (v === 'work') navigate('#/attendance/input'); else if (v === 'leave') navigate('#/edoc/new/leave', { state: { jh: 'fromList' } }); else { showList(v); refocus('[data-eh-kpi="' + v + '"]'); if (!st.desktop) $('list').scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
    if ((v = has('data-eh-list'))) { showList(v); refocus('[data-eh-list="' + v + '"]'); return; }
    if ((v = T.closest('[data-eh-kind]'))) { st.kind = v.getAttribute('data-eh-kind'); paintList(true); if (st.desktop) choose(first()); return; }
    if (has('data-eh-more')) { st.more = true; if (st.desktop || rowsOf(st).length > 40) { const to = { cc: '#/edoc/box?tab=cc', mine: '#/edoc/box?tab=mine' }[st.list]; if (to) { navigate(to, { state: { jh: 'fromList' } }); return; } } paintList(); return; }
    if ((v = has('data-eh-step'))) { const r = rowsOf(st); const n = r[r.findIndex((d) => keyOf(d) === st.sel) + Number(v)]; if (n) { await choose(keyOf(n)); refocus('[data-eh-step="' + v + '"]:not(:disabled)'); } return; }
    if ((v = has('data-open'))) { if (st.desktop) { choose(v); refocus('[data-open="' + CSS.escape(v) + '"]'); } else { const d = st.docs.find((x) => keyOf(x) === v); openPage(v, d && tabsOf(d, me).todo ? '' : st.list === 'mine' ? 'mine' : st.list === 'cc' ? 'cc' : 'all'); } return; }
    if ((v = has('data-eh-day'))) {
      st.day = v; const [y, m] = v.split('-').map(Number); st.month = { y, m: m - 1 }; if (st.two) { const w = twoWeeks(st.anchor); if (v < w[0] || v > w[13]) st.anchor = v; }
      if (st.desktop) { showList('day'); refocus('[data-eh-day="' + v + '"]'); return; }
      const back = st.list; st.list = 'day'; paintCal(); const key = await infoDialog({ title: dayDialogTitle(st), bodyHtml: dayDialogHtml(st) }); st.list = back; if (key && key !== 'close') { const d = st.docs.find((x) => keyOf(x) === key); openPage(key, d && tabsOf(d, me).todo ? '' : d && d.authorUid === me.uid ? 'mine' : 'all'); } return;
    }
    if ((v = has('data-eh-period'))) { st.two = homeMemo.two = v === 'two'; if (st.two) st.anchor = st.list === 'day' ? st.day : today; paintCal(); refocus('[data-eh-period="' + v + '"]'); return; }
    if ((v = has('data-eh-nav'))) { const to = moveCal({ two: st.two, month: st.month, date: st.day, anchor: st.anchor }, v, today); st.month = to.month; st.anchor = to.anchor; paintCal(); refocus('[data-eh-nav="' + v + '"]'); }
  };
}

/* ───────────────────────── 플랫폼 홈 위젯 ───────────────────────── */
const widgetShell = (title, link, body) => '<div class="jh-panel jh-card"><div class="jh-panel__head"><h3>' + title + '</h3>' + (link || '') + '</div>' + body + '</div>';
const loadingBox = (title) => widgetShell(title, '', '<div class="jh-empty">불러오는 중…</div>');
const failBox = (title) => widgetShell(title, '', '<div class="jh-form"><div class="jh-alert" data-tone="danger" role="alert">불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div></div>');

/** 결재 현황 위젯: 결재 요청·반려·게시 대기·수신함 카드(눌러서 결재함으로) */
async function mountTodoWidget(slot, ctx) {
  const { me } = ctx; const T = '✍️ 전자결재';
  slot.innerHTML = loadingBox(T);
  try {
    const [docs] = await Promise.all([ensureDocs(me, false), withPolicy(me), loadHolidays()]);   // 공휴일도 함께 읽는다(업무일지 "작성 전" 경고는 쉬는 날에 띄우지 않음)
    ctx.setBadge('edoc', tabCounts(docs, me).todo);
    slot.innerHTML = widgetShell(T, '', '<div class="jh-form">' + todoHtml(todoCounts(docs, me)) + '<div class="jh-widget__actions"><a class="jh-btn" data-variant="primary" href="#/edoc/new">＋ 새 문서 작성</a><a class="jh-btn" data-variant="secondary" href="#/edoc/home">전자결재 홈</a></div></div>');   // 홈 카드는 할 일 4칸 + 버튼 두 개만(업무일지 목록은 전자결재 홈에 있음)
    slot.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-daily-new]')) { navigate('#/edoc/new/daily', { state: { jh: 'fromList' } }); return; }
      const op = ev.target.closest('[data-open]'); if (op) { const [dt, did] = op.getAttribute('data-open').split('/'); if (dt && did) navigate('#/edoc/doc/' + dt + '/' + did, { state: { jh: 'fromList' } }); return; }
      const t = ev.target.closest('[data-go]'); if (!t) return; const to = homeTarget(t.getAttribute('data-go')); if (to) navigate(to, { state: { jh: 'fromList' } });
    });
  } catch (e) { console.error('결재 현황 위젯', e); slot.innerHTML = failBox(T); }
}
