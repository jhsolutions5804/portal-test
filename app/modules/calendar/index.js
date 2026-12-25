import { fortnight } from './home-grid.js?v=20261225a';
import { calendarProvidersFor } from '../../core/registry.js?v=20261225a';
import { toast } from '../../core/ui.js?v=20261225a';
import { confirmDialog } from '../../core/dialog.js?v=20261225a';
import { loadHolidays, isHoliday } from '../../shared/holidays.js?v=20261225a';
import { dateKey, parseMonth, monthKey, shiftMonth, gridRange, groupByDay, mergeResults, visibleEvents, makeEvent, canWrite, isView, defaultView, viewRange, shiftAnchor, listDates, rangeTitle, AGENDA_DAYS } from './logic.js?v=20261225a';
import { leaveProvider, companyProvider, deleteCompanyEvent, setCompanyDone, invalidateCompany } from './data.js?v=20261225a';
import { showHomeEvent, gridHtml, dayHtml, noticeHtml, widgetFrameHtml, embeddedFrameHtml, fullFrameHtml, agendaHtml, blankDraft, draftOf } from './view.js?v=20261225a';
import { openEventForm } from './form.js?v=20261225a';
import { emptyForm } from '../../shared/schedule-view.js?v=20261225a';
import { openScheduleDialog, deleteScheduleEvent, setScheduleDone } from '../../shared/schedule-actions.js?v=20261225a';
import { formFromEvent, boardEvent } from '../../shared/schedule-logic.js?v=20261225a';

/** 일정 모듈 = 플랫폼 기본 모듈. 자기 일정(회사 일정·연차·휴무)을 내놓고, 다른 모듈이 manifest.calendar 로 등록한 일정도 한 달력에 모은다.
 *  사이드바에는 두지 않는다(nav:false) — 홈의 일정 위젯과 그 안의 보기 방식(안건·하루·3일·월)으로 쓴다. */
export const manifest = {
  id: 'calendar', order: 70, nav: false, title: '일정', icon: '📅', defaultHash: '#/calendar/month',
  calendar: [leaveProvider, companyProvider],
  widgets: [{ id: 'month', order: 90, mobileOrder: 3, mount: mountWidget }]   // 홈: 일정 캘린더 한 장(달력 + 선택한 날 목록)
};

const OFF_KEY = 'jh_cal_off'; const VIEW_KEY = 'jh_cal_view';
const readOff = () => { try { const a = JSON.parse(localStorage.getItem(OFF_KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []; } catch (e) { return []; } };
const saveOff = (a) => { try { localStorage.setItem(OFF_KEY, JSON.stringify(a)); } catch (e) { /* 저장 못 해도 이번 화면에서는 동작 */ } };
const readView = () => { try { return localStorage.getItem(VIEW_KEY) || ''; } catch (e) { return ''; } };
const saveView = (v) => { try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* 저장 못 해도 이번 화면에서는 동작 */ } };
const isPhone = () => !!(window.matchMedia && window.matchMedia('(max-width: 899px)').matches);
const cache = new Map();   // 날짜 범위 → { t, merged }  (등록·수정·삭제·완료하면 비움)
const providersOf = (me, only) => calendarProvidersFor(me).filter((p) => !only || only.indexOf(p.id) !== -1);   // only = 이 달력이 보여 줄 일정 종류(모듈 홈은 그 모듈 일정만)
const clearCache = () => { cache.clear(); invalidateCompany(); };
const ckey = (me, range, only) => range.from + '|' + range.to + '|' + (me.isGuest ? 'g' : 'u') + '|' + (only ? only.join(',') : '');

/** 어떤 날짜 범위든 제공자 전부에서 불러와 합친다(월 달력·안건·하루·3일이 같은 함수를 쓴다). 60초 캐시 */
async function loadRange(me, range, force, only) {
  const hit = cache.get(ckey(me, range, only));
  if (!force && hit && Date.now() - hit.t < 60000) return hit.merged;
  const ps = providersOf(me, only);
  const results = await Promise.all(ps.map((p) => Promise.resolve().then(() => p.load(range, { me })).then((events) => ({ id: p.id, events: (events || []).map((e) => (e && e.source ? e : makeEvent(e))) }), (error) => ({ id: p.id, error }))));
  const merged = mergeResults(results); merged.range = range; cache.set(ckey(me, range, only), { t: Date.now(), merged }); return merged;
}

/** 달력 제어기 — 전체 화면과 홈 위젯(widget=true)이 같은 코드·같은 모양을 쓴다(홈에서는 날짜 목록 dayEl 이 옆 "일정 목록" 카드에 붙는다). 위젯은 월 보기가 6주 고정·URL 주소 갱신 없음이 다를 뿐이다.
 *  화면이 흔들리지 않도록: 틀은 한 번만 그리고, 이동·보기 전환·날짜 선택·불러오기에서는 본문만 제자리에서 바꾼다. */
function createCalendar(el, me, widget, route, opts) {
  const now = new Date(); const q = (route && route.query) || {}; const today = dateKey(now);
  const asked = isView(q.v) ? q.v : (q.ym && !q.v ? 'month' : '');   // 주소에 보기가 있으면 그것, 월(ym)만 있으면 월 보기(옛 링크), 없으면 저장된 선택 → 기기별 기본
  const view = widget ? 'month' : (asked || defaultView(isPhone(), readView()));   // 홈은 월 달력 격자를 2주 보기에도 사용
  const pm = parseMonth(widget ? '' : q.ym, now); const weeks = widget ? 6 : 0;
  const S = { widget: !!widget, readOnly: !!(opts && opts.readOnly) || !!(opts && opts.board && !(me && me.admin)), embedded: !!(opts && opts.embedded), board: (opts && opts.board) || null, view, y: pm.y, m: pm.m, today, off: readOff(), events: [], failed: [], hidden: [], loading: true, seq: 0, weeks, extra: 0, limit: widget ? 5 : Infinity, title: '', sel: '', anchor: '', range: null };
  S.sel = widget ? today : (/^\d{4}-\d{2}-\d{2}$/.test(q.d || '') ? q.d : (pm.y === now.getFullYear() && pm.m === now.getMonth() + 1 ? today : monthKey(pm.y, pm.m) + '-01'));
  const home = widget && !S.embedded;
  S.desktop = home && !isPhone();
  S.period = S.widget && !isPhone();   // 월간·2주 전환: 메인 홈과 모듈 홈이 같다(폰은 월간만)
  S.twoWeeks = false;
  const planHome = S.embedded && S.board?.key === "plan";
  if (S.desktop || (planHome && !isPhone())) S.weeks = 0;
  S.anchor = S.view === 'agenda' && !(q.d && !widget) ? today : S.sel;
  const only = (S.board && S.board.only) || null;
  const providers = providersOf(me, only);
  const rangeOf = () => S.twoWeeks ? fortnight(S.anchor) : (S.view === 'month' ? gridRange(S.y, S.m, S.weeks) : viewRange(S.view, S.anchor, S.extra));
  const titleOf = () => {
    if (S.twoWeeks) return [S.range.from, S.range.to].map(d => d.slice(5).replace('-', '.')).join(' – ');
    return S.view === 'month' ? S.y + '년 ' + S.m + '월' : rangeTitle(S.view, S.range);
  };
  S.range = rangeOf(); S.title = titleOf();
  el.onclick = null; el.onchange = null; el.oninput = null;
  if (S.embedded) el.classList.add('jh-cal-embed');
  el.innerHTML = widget ? (S.embedded ? embeddedFrameHtml(S, providers, me) : widgetFrameHtml(S, providers, me)) : fullFrameHtml(S, providers, me);
  const $ = (s) => el.querySelector(s); const root = $('.jh-cal'); const grid = $('[data-cal-grid]'); let dayEl = $('[data-cal-day]'); const noteEl = $('[data-cal-notice]'); const titleEl = $('[data-cal-title]'); const filter = $('[data-cal-filter]');
  if (filter) filter.open = widget ? false : !isPhone();   // 폰에서는 접어 둔다(화면을 덜 차지하고 칩이 잘리지 않게), PC는 펼침
  let bd = {};
  const reserve = () => { /* 홈은 카드를 내용 높이로 둔다(미리 큰 자리를 잡지 않음) */ };
  const recompute = () => { bd = groupByDay(visibleEvents(S.events, S.off), S.range, { isHoliday }); };
  const paintTitle = () => { S.title = titleOf(); titleEl.textContent = S.title; };
  const paintViews = () => { root.setAttribute('data-view', S.view); el.querySelectorAll('[data-view]').forEach((b) => { if (b.classList.contains('jh-segmented__item')) b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === S.view)); }); reserve(); };
  const paintFilterN = () => { const n = $('[data-cal-filter-n]'); if (n) n.textContent = providers.filter((p) => S.off.indexOf(p.id) === -1).length + '/' + providers.length; };
  const paintBody = () => {
    if (S.widget) {
      const controls = $('[data-home-period]');
      if (home && dayEl) dayEl.hidden = S.twoWeeks;   // 모듈 홈은 2주에서도 오른쪽 목록을 둔다(등록·수정하는 자리)
      controls.hidden = !S.period;
      controls.classList.toggle('jh-segmented', S.period);
      controls.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.period === 'two') === S.twoWeeks)));
    }
    if (S.view === 'month') { grid.innerHTML = gridHtml(S, bd); if (dayEl) dayEl.innerHTML = S.loading || (home && S.twoWeeks) ? '' : dayHtml(S, bd, me); }
    else { const dates = listDates(S.view, bd, S.range, S.today); grid.innerHTML = agendaHtml(S, bd, me, dates, S.view === 'agenda' && !S.loading, S.limit); if (dayEl) dayEl.innerHTML = ''; }
    grid.setAttribute('aria-busy', S.loading ? 'true' : 'false');
  };
  const paintNote = () => { noteEl.innerHTML = noticeHtml(S, me); };
  const urlSync = () => { if (widget) return; const p = S.view === 'month' ? 'ym=' + monthKey(S.y, S.m) + '&d=' + S.sel : 'd=' + S.anchor; history.replaceState(history.state, '', '#/calendar/month?v=' + S.view + '&' + p); };
  const paintAll = () => { recompute(); paintViews(); paintTitle(); paintBody(); paintNote(); paintFilterN(); };
  const selectDay = (key) => {   // 월 보기에서 날짜를 누를 때는 달력을 다시 그리지 않고 선택 표시만 옮긴다(깜박임·스크롤 튐 없음)
    if (S.desktop && dayEl) dayEl.scrollTop = 0;
    S.sel = key; const old = grid.querySelector('[aria-current="date"]'); if (old) old.removeAttribute('aria-current');
    const nw = grid.querySelector('[data-day="' + key + '"]'); if (nw) nw.setAttribute('aria-current', 'date'); if (dayEl && !(home && S.twoWeeks)) dayEl.innerHTML = dayHtml(S, bd, me); urlSync();
  };
  const adapt = (evs) => (S.board ? evs.map((e) => boardEvent(e, S.board)) : evs);   // 모듈 홈: 그 모듈 일정만 고칠 수 있다(등록도 그 모듈 일정으로 저장)
  const afterBoard = () => { clearCache(); load(true); };
  const load = async (force) => {
    const seq = ++S.seq; S.range = rangeOf(); const hit = !force && cache.get(ckey(me, S.range, only));
    S.loading = !(hit && Date.now() - hit.t < 60000); S.events = S.loading ? [] : adapt(hit.merged.events); paintAll();   // 불러오는 동안에도 같은 모양(날짜만)
    if (!S.loading) { S.failed = hit.merged.failed; S.hidden = hit.merged.hidden; paintNote(); urlSync(); return; }
    try { const [mg] = await Promise.all([loadRange(me, S.range, force, only), loadHolidays()]); if (seq !== S.seq) return; S.events = adapt(mg.events); S.failed = mg.failed; S.hidden = mg.hidden; }
    catch (e) { if (seq !== S.seq) return; console.error('일정 불러오기', e); S.events = []; S.failed = providers.map((p) => p.id); }
    S.loading = false; paintAll(); urlSync();
  };
  const goMonth = (y, m, sel) => { S.y = y; S.m = m; S.sel = sel || ((y === +today.slice(0, 4) && m === +today.slice(5, 7)) ? today : monthKey(y, m) + '-01'); load(false); };
  const afterSaved = (d) => { clearCache(); S.sel = S.anchor = d.start; const p = parseMonth(d.start.slice(0, 7), new Date()); S.y = p.y; S.m = p.m; if (S.view !== 'month') { S.anchor = d.start; S.extra = 0; } load(true); };
  const setView = (v) => {
    if (!isView(v) || v === S.view) return; const prev = S.view; S.view = v; saveView(v); S.extra = 0; S.limit = widget ? 5 : Infinity;
    if (v === 'month') { const base = prev === 'month' ? S.sel : S.anchor; const p = parseMonth(base.slice(0, 7), now); S.y = p.y; S.m = p.m; S.sel = base; }
    else { S.anchor = prev === 'month' ? S.sel : S.anchor; if (v === 'agenda' && prev === 'month' && S.sel.slice(0, 7) === today.slice(0, 7) && S.sel <= today) S.anchor = today; }
    load(false);
  };

  // 처리기는 addEventListener 가 아니라 el.onclick/onchange 로 붙인다: 전체 화면은 지속되는 본문 요소(#jh-main)에 그려지는데,
  // addEventListener 는 다른 화면으로 가도 남아 홈 위젯의 같은 버튼을 두 번 처리했다(등록 창이 두 개). 속성 처리기는 다음 화면이 el.onclick = null 로 지운다.
  const onClick = async (ev) => {
    const t = ev.target;
    const detail = t.closest('[data-detail]');
    if (S.desktop && detail) {
      const event = (bd[S.sel] || [])[Number(detail.dataset.detail)];
      if (event) showHomeEvent(S.twoWeeks ? root : dayEl, event, S, me);
      return;
    }
    const upcoming = t.closest('[data-follow-day]');
    if (S.desktop && upcoming) {
      selectDay(upcoming.dataset.followDay);
      grid.querySelector('[aria-current="date"]')?.focus({ preventScroll: true });
      return;
    }
    const period = t.closest('[data-period]');
    if (S.period && period) {
      const two = period.dataset.period === 'two';
      if (two === S.twoWeeks) return;
      S.twoWeeks = two;
      S.anchor = S.sel;
      goMonth(+S.sel.slice(0,4), +S.sel.slice(5,7), S.sel);
      return;
    }
    if (S.twoWeeks) {
      const step = t.closest('[data-cal-nav]');
      if (step || t.closest('[data-cal-today]')) {
        S.anchor = step ? shiftAnchor('agenda', S.anchor, +step.dataset.calNav) : dateKey(new Date());
        S.sel = S.anchor;
        load(false);
        return;
      }
    }
    const vb = t.closest('.jh-segmented__item[data-view]'); if (vb) { setView(vb.getAttribute('data-view')); return; }
    const nav = t.closest('[data-cal-nav]'); if (nav) { const d = +nav.getAttribute('data-cal-nav'); if (S.view === 'month') { const n = shiftMonth(S.y, S.m, d); goMonth(n.y, n.m); } else { S.anchor = shiftAnchor(S.view, S.anchor, d); S.extra = 0; load(false); } return; }
    if (t.closest('[data-cal-today]')) { if (S.view === 'month') { const n = new Date(); goMonth(n.getFullYear(), n.getMonth() + 1, dateKey(n)); } else { S.anchor = today; S.extra = 0; load(false); } return; }
    const mb = t.closest('[data-more]'); if (mb) { if (+mb.getAttribute('data-hidden') > 0) { S.limit += 5; paintBody(); } else { S.extra += AGENDA_DAYS; load(false); } return; }   // 가려 둔 줄이 있으면 먼저 펼치고, 다 보였으면 14일 더 불러옴
    const pv = t.closest('[data-prov]'); if (pv) { const id = pv.getAttribute('data-prov'); S.off = S.off.indexOf(id) === -1 ? S.off.concat(id) : S.off.filter((x) => x !== id); saveOff(S.off); pv.setAttribute('aria-pressed', String(S.off.indexOf(id) === -1)); recompute(); paintBody(); paintFilterN(); return; }
    const dy = t.closest('[data-day]');
    if (dy) {
      const key = dy.dataset.day;
      if (S.twoWeeks) {
        selectDay(key);
        const items = bd[key] || [];
        const chip = t.closest('[data-event-index]');
        if (home && items.length) showHomeEvent(root, chip ? items[Number(chip.dataset.eventIndex)] : items, S, me);
      } else if (dy.hasAttribute('data-out')) {
        const p = key.split('-');
        goMonth(+p[0], +p[1], key);
      } else selectDay(key);
      return;
    }
    if (t.closest('[data-new]')) { if (canWrite(me) && !S.readOnly && S.board) openScheduleDialog({ cfg: S.board, me, form: emptyForm(S.board, S.view === 'month' ? S.sel : (S.anchor || today)), onSaved: afterBoard }); else if (canWrite(me) && !S.readOnly) openEventForm({ me, draft: blankDraft(S.view === 'month' ? S.sel : (S.anchor || today)), editing: null, onSaved: afterSaved }); return; }
    const ed = t.closest('[data-edit]'); if (ed && !S.readOnly) { const e = S.events.find((x) => (x.source === 'company' || (S.board && x.source === S.board.source)) && x.ref === ed.getAttribute('data-edit')); if (e && S.board && e.source === S.board.source) openScheduleDialog({ cfg: S.board, me, form: formFromEvent(e), done: e.done, onSaved: afterBoard }); else if (e) openEventForm({ me, draft: draftOf(e), editing: e.ref, onSaved: afterSaved }); return; }
    const df = t.closest('[data-delfuture]'); if (df && !S.readOnly && S.board) { const e = S.events.find((x) => x.source === S.board.source && x.ref === df.getAttribute('data-delfuture')); if (e && await deleteScheduleEvent(S.board, e, 'future')) afterBoard(); return; }
    const dl = t.closest('[data-del]'); if (dl && !S.readOnly) {
      const e = S.events.find((x) => (x.source === 'company' || (S.board && x.source === S.board.source)) && x.ref === dl.getAttribute('data-del')); if (!e) return;
      if (S.board && e.source === S.board.source) { if (await deleteScheduleEvent(S.board, e, 'one')) afterBoard(); return; }
      const r = await confirmDialog({ title: '일정 삭제', body: '"' + e.title + '" 일정을 삭제할까요? 되돌릴 수 없습니다.', confirmLabel: '삭제', variant: 'danger' }); if (!r.ok) return;
      try { await deleteCompanyEvent(e.ref); clearCache(); toast('일정을 삭제했습니다.'); load(true); } catch (err) { console.error(err); toast('삭제하지 못했습니다.'); }
    }
  };
  el.onclick = onClick;
  const onChange = async (ev) => {
    const c = ev.target.closest('[data-done]'); if (!c || !canWrite(me) || S.readOnly) return; const ref = c.getAttribute('data-done');
    try { const be = S.board && S.events.find((x) => x.ref === ref && x.source === S.board.source); if (be) await setScheduleDone(S.board, ref, c.checked); else await setCompanyDone(ref, c.checked); const e = S.events.find((x) => x.ref === ref); if (e) e.done = c.checked; clearCache(); recompute(); paintBody(); }
    catch (err) { console.error(err); c.checked = !c.checked; toast('완료 표시를 저장하지 못했습니다.'); }
  };
  el.onchange = onChange;
  if (S.embedded) {
    const observer = new ResizeObserver(() => {
      if (!el.isConnected) { observer.disconnect(); return; }
      if (!el.clientWidth || S.period === !isPhone()) return;
      S.period = !isPhone();
      S.twoWeeks = false;
      if (planHome) S.weeks = S.period ? 0 : 6;
      goMonth(+S.sel.slice(0,4), +S.sel.slice(5,7), S.sel);
    });
    observer.observe(el);
  }
  if (widget && !S.embedded) {   // PC 홈과 모바일의 보기 방식 전환
    const observer = new ResizeObserver(() => {
      if (!el.isConnected || !el.clientWidth || S.desktop === !isPhone()) return;
      S.desktop = S.period = !isPhone();
      S.twoWeeks = false;
      S.weeks = S.desktop ? 0 : 6;
      S.anchor = S.sel;
      goMonth(+S.sel.slice(0,4), +S.sel.slice(5,7), S.sel);
    });
    observer.observe(el);
  }
  return load(false);
}

/* 전체 화면 */
export function mount(root, route, ctx) { root.className = 'jh-main'; return createCalendar(root, ctx.me, false, route); }
/* 플랫폼 홈 위젯: 일정 캘린더 한 장(달력 + 선택한 날 목록) */
async function mountWidget(slot, ctx) { return createCalendar(slot, ctx.me, true, null, { readOnly: true }); }   // 홈 일정은 보기 전용 — 일정 등록은 각 모듈(PJT·영업기획·재무회계·인사총무) 화면에서
/** 다른 모듈의 홈(영업기획 홈·재무회계 개요 등)에 같은 달력 카드(달력 + 선택한 날 목록)를 끼워 넣는다 */
export async function mountEmbedded(slot, ctx, board) { return createCalendar(slot, ctx.me, true, null, { embedded: true, board: board || null }); }
