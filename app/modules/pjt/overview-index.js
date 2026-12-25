/* PJT 전체 홈(주소 #/pjt/home)과 종료 PJT(#/pjt/ended) — 새 화면. 규칙은 overview.js, 표시는 overview-view.js.
 * 프로젝트를 만들거나 종료·재개·삭제하면 메뉴의 프로젝트 칩도 바뀌어야 하므로 'jh:pjt-changed' 알림을 보낸다(legacy/frame.js 가 받아 칩을 다시 읽는다). */
import { db, collection, doc, getDocs, setDoc, addDoc, deleteDoc, deleteField, getDoc, serverTimestamp } from '../../core/firebase.js?v=20261225b';
import { esc, toast } from '../../core/ui.js?v=20261225b';
import { confirmDialog } from '../../core/dialog.js?v=20261225b';
import { canAccessProject } from '../../shared/pjt-access.js?v=20261225b';
import { loadHolidays, holidayName } from '../../shared/holidays.js?v=20261225b';
import { pathsFor } from './adapter.js?v=20261225b';
import { appToday } from './attendance.js?v=20261225b';
import { visibleProjects } from './projects.js?v=20261225b';
import { dowOf } from './schedule.js?v=20261225b';
import { overviewHtml, schedInner, detailInner, endedHtml } from './overview-view.js?v=20261225b';
import { deskCalInner, projectsInner } from './overview-desk-view.js?v=20261225b';
import { moveCal } from '../../shared/desk-cal.js?v=20261225b';
import { loadProgress } from './progress-stat.js?v=20261225b';
import { monthWork } from './home.js?v=20261225b';
import { newProjectData, deleteConfirmed, endedSorted, schedHash } from './overview.js?v=20261225b';
const ts = (d) => (d.createdAt && d.createdAt.seconds) || 0;
/** 프로젝트가 바뀌었음을 메뉴(legacy/frame.js)에 알리고, 메뉴가 칩을 다시 읽을 때까지 기다린다 */
export async function notifyPjtChanged() { const waits = []; try { window.dispatchEvent(new CustomEvent('jh:pjt-changed', { detail: { waits } })); await Promise.all(waits); } catch (e) { /* 알림 실패는 화면 동작을 막지 않는다 */ } }
async function readRegistry() { const s = await getDocs(collection(db, 'pjt_registry')); const all = []; s.forEach((d) => all.push(Object.assign({}, d.data(), { id: d.id, name: d.data().name || 'PJT' }))); return all; }
export async function mountOverview(root, route, ctx) {
  root.onclick = null; root.oninput = null; root.onchange = null; root.onkeydown = null;
  const me = (ctx && ctx.me) || {}; const today = appToday(); const t0 = today.split('-').map(Number);
  const st = { admin: !!me.admin, today, ready: false, err: '', projects: [], items: [], y: t0[0], m: t0[1] - 1, sel: today, anchor: today, two: false, stats: {}, form: null, msg: '', busy: false };
  root.innerHTML = '<div id="ov-body" aria-busy="true"><div class="jh-skeleton" style="height:var(--u-220)"></div></div>'; const body = root.querySelector('#ov-body');
  const wide = () => window.matchMedia('(min-width: 900px)').matches;
  const paint = () => { const y = window.scrollY; st.desktop = wide(); body.innerHTML = overviewHtml(st); window.scrollTo(0, y); };
  const paintSched = () => { const c = body.querySelector('#ov-cal'); if (c) { c.innerHTML = deskCalInner(st); return; } const a = body.querySelector('#ov-sched'), d = body.querySelector('#ov-detail'); if (a && d) { a.innerHTML = schedInner(st); d.innerHTML = detailInner(st); } else paint(); };   // 월 이동·날짜 선택은 왼쪽 달력과 오른쪽 일정 목록만 다시 그린다
  try { await Promise.race([loadHolidays(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* 공휴일 없이 표시 */ }
  const load = async () => {
    const all = await readRegistry(); const active = all.filter((x) => x.status !== 'ended').sort((a, b) => ts(a) - ts(b)); st.projects = visibleProjects(me, { registry: active });
    const per = await Promise.all(st.projects.map(async (p) => { const items = []; try { (await getDocs(collection(db, pathsFor(p.key).schedules))).forEach((d) => items.push(Object.assign({}, d.data(), { id: d.id, pjtKey: p.key, pjtName: p.label }))); } catch (e) { /* 이 프로젝트 일정은 못 읽음 */ } return items; })); st.items = [].concat.apply([], per);
  };
  try { await load(); st.ready = true; } catch (e) { st.err = '불러오지 못했습니다: ' + ((e && (e.code || e.message)) || ''); }
  body.removeAttribute('aria-busy'); paint();
  const observer = new ResizeObserver(() => { if (!body.isConnected) observer.disconnect(); else if (body.clientWidth && st.ready && st.desktop !== wide()) paint(); }); observer.observe(body);
  /* 프로젝트 목록의 공정율·오늘 출역: 화면을 먼저 그리고 프로젝트마다 따로 읽는다(프로젝트 홈의 요약 카드와 같은 계산). 하나를 읽지 못해도 나머지는 나온다 */
  if (st.ready) st.projects.forEach((p) => {
    const P = pathsFor(p.key); const s = st.stats[p.key] = {}; const show = () => { const l = body.isConnected && body.querySelector('#ov-list'); if (l) { const top = (l.querySelector('.po-rows') || {}).scrollTop || 0; l.innerHTML = projectsInner(st); const r = l.querySelector('.po-rows'); if (r) r.scrollTop = top; } };
    const fail = (what, e) => console.error('전체 일정 ' + what, p.key, e);
    loadProgress(p.doc, p.label, today, true).then((x) => { s.pct = x.pct; s.items = x.items; }).catch((e) => { fail('공정율', e); s.pct = null; }).then(show);
    Promise.all([getDoc(doc(db, P.attendance, today)), getDoc(doc(db, P.manday, today))]).then(([a, m]) => { s.headcount = monthWork({ [today]: (a.exists() && a.data().checks) || [] }, { [today]: (m.exists() && m.data().md) || {} }, [], today).today.length; }).catch((e) => { fail('오늘 출역', e); s.headcount = null; }).then(show);
  });
  const go = (h) => { location.hash = h; };
  const create = async () => {
    const r = newProjectData(st.form); if (r.error) { st.msg = r.error; paint(); return; }
    st.busy = true; st.msg = ''; paint();
    try { const ref = await addDoc(collection(db, 'pjt_registry'), Object.assign({}, r.data, { createdAt: serverTimestamp() })); st.form = null; await notifyPjtChanged(); toast('프로젝트를 만들었습니다. 설정에서 참여 부서·개인을, 공정 탭에서 구조를 정해 주세요.'); st.busy = false; go('#/pjt/' + encodeURIComponent(ref.id) + '/settings'); return; }
    catch (err) { st.msg = '만들지 못했습니다: ' + ((err && (err.code || err.message)) || ''); }
    st.busy = false; paint();
  };
  root.onclick = (ev) => {
    const t = ev.target; if (!(t instanceof Element)) return; let el;
    if ((el = t.closest('[data-ov-sched]'))) { go(schedHash(el.getAttribute('data-ov-sched'), st.sel)); return; }   // 일정 항목 → 그 프로젝트의 일정 탭(고른 날짜로 열림, 수정은 거기서)
    const refocus = (sel) => { const x = st.desktop && body.querySelector(sel); if (x) x.focus({ preventScroll: true }); };   // 다시 그려도 키보드 자리를 잃지 않게
    if ((el = t.closest('[data-ov-period]'))) { const v = el.getAttribute('data-ov-period'); st.two = v === 'two'; st.anchor = st.sel; paintSched(); refocus('[data-ov-period="' + v + '"]'); return; }
    if ((el = t.closest('[data-ov-nav],[data-ov-shift],[data-ov-today]'))) { const v = el.getAttribute('data-ov-nav') || el.getAttribute('data-ov-shift') || 'today'; const n = moveCal({ two: st.two && st.desktop, month: { y: st.y, m: st.m }, date: st.sel, anchor: st.anchor }, v, today); st.y = n.month.y; st.m = n.month.m; st.sel = n.date; st.anchor = n.anchor; paintSched(); refocus('[data-ov-nav="' + v + '"]'); return; }
    if ((el = t.closest('[data-ov-day]'))) { st.sel = el.getAttribute('data-ov-day'); st.y = +st.sel.slice(0, 4); st.m = +st.sel.slice(5, 7) - 1; paintSched(); refocus('[data-ov-day="' + st.sel + '"]'); return; }
    if (t.closest('[data-ov-new]')) { st.form = { name: '', code: '', site: '', client: '', contractor: '', partner: '', content: '', item: '', qty: '', startDate: '' }; st.msg = ''; paint(); return; }
    if (t.closest('[data-ov-cancel]')) { st.form = null; st.msg = ''; paint(); return; }
    if (t.closest('[data-ov-create]') && !st.busy) { create(); }
  };
  root.oninput = (ev) => { const t = ev.target; if (t instanceof Element && t.hasAttribute('data-ov-f') && st.form) st.form[t.getAttribute('data-ov-f')] = t.value; };
}
/** 종료 PJT: 내가 열 수 있는 종료된 프로젝트. 재개·완전삭제는 관리자(완전삭제는 프로젝트 이름을 다시 입력해야 한다) */
export async function mountEnded(root, route, ctx) {
  root.onclick = null; root.oninput = null; root.onchange = null; root.onkeydown = null;
  const me = (ctx && ctx.me) || {}; const st = { admin: !!me.admin, ready: false, err: '', list: [], busy: false };
  root.innerHTML = '<div id="ed-body" aria-busy="true"><div class="jh-skeleton" style="height:var(--u-220)"></div></div>'; const body = root.querySelector('#ed-body'); const paint = () => { body.innerHTML = endedHtml(st); };
  const load = async () => { st.list = endedSorted((await readRegistry()).filter((x) => x.status === 'ended' && canAccessProject(me, x))); };
  try { await load(); st.ready = true; } catch (e) { st.err = '불러오지 못했습니다: ' + ((e && (e.code || e.message)) || ''); }
  body.removeAttribute('aria-busy'); paint();
  const find = (id) => st.list.find((x) => x.id === id);
  const resume = async (id) => { const d = find(id); if (!d || !st.admin) return; const ok = await confirmDialog({ title: '프로젝트 재개', body: '"' + d.name + '" 프로젝트를 다시 진행 중으로 되돌립니다. 위 메뉴의 프로젝트 목록에 다시 나타납니다.', confirmLabel: '재개' }); if (!ok.ok) return; st.busy = true; paint(); try { await setDoc(doc(db, 'pjt_registry', id), { status: 'active', endedAt: deleteField() }, { merge: true }); await notifyPjtChanged(); await load(); toast('재개했습니다.'); } catch (err) { toast('재개하지 못했습니다: ' + ((err && (err.code || err.message)) || '')); } st.busy = false; paint(); };
  const remove = async (id) => {
    const d = find(id); if (!d || !st.admin) return;
    const ok = await confirmDialog({ title: '프로젝트 완전삭제', body: '"' + d.name + '" 프로젝트를 완전히 삭제합니다.\n프로젝트 정보 자체가 지워져 복구할 수 없습니다(이미 입력된 공정·출역·공수·일정·공사일보 기록은 저장소에 남지만 이 화면에서는 볼 수 없게 됩니다).\n삭제하려면 아래에 프로젝트 이름을 그대로 입력하세요.', confirmLabel: '완전삭제', variant: 'danger', reason: { label: '프로젝트 이름', placeholder: d.name, required: true } }); if (!ok.ok) return;
    if (!deleteConfirmed(d.name, ok.reason)) { toast('입력한 이름이 프로젝트 이름과 달라 삭제하지 않았습니다.'); return; }
    st.busy = true; paint(); try { await deleteDoc(doc(db, 'pjt_registry', id)); await notifyPjtChanged(); await load(); toast('삭제했습니다.'); } catch (err) { toast('삭제하지 못했습니다: ' + ((err && (err.code || err.message)) || '')); } st.busy = false; paint();
  };
  root.onclick = async (ev) => { const t = ev.target; if (!(t instanceof Element) || st.busy) return; let el; if ((el = t.closest('[data-ov-resume]'))) await resume(el.getAttribute('data-ov-resume')); else if ((el = t.closest('[data-ov-del]'))) await remove(el.getAttribute('data-ov-del')); };
}
