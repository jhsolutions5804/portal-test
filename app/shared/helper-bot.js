/* 포털 도우미 창(대기열 2-1-250) — 한 줄로 말하면 해당 화면을 열고 값을 미리 채워 준다. 저장·신청·등록은 하지 않는다(사람이 화면에서 누른다).
 * 문장 해석은 helper-route.js(휴가·일정 = helper-parse, 다른 문서 = helper-docs, 메뉴 = helper-menu. AI 없음, 정해진 규칙). 이 파일은 창·단축키·이동만 맡고 서버에 아무것도 보내지 않는다. 못 알아들은 문장은 이 기기에만 최근 20개를 남긴다.
 * 권한(can)과 프로젝트 목록(loadProjects)은 modules/index.js 의 helperDeps 가 넘겨준다 — 메뉴와 같은 판정이다. */
import { esc } from '../core/ui.js?v=20261228c';
import { leaveHash } from './helper-parse.js?v=20261228c';
import { loadHolidays, holidayMap } from './holidays.js?v=20261228c';
import { helperParse } from './helper-route.js?v=20261228c';

export const HELPER_NAME = '빠른 작성';   // 버튼·창 이름(대표님 2026-12-28 확정. 옆의 「문의·건의」와 헷갈려 「도우미」에서 바꿈)
/** 지금은 테섭에서만 켠다. 본섭은 대표님 승인 뒤 이 줄을 고쳐 연다 */
export const helperEnabledFor = (pathname) => /^\/portal-test(\/|$)/.test(String(pathname || ''));
export const UNKNOWN_MAX = 20;
export const unknownKey = (uid) => 'jh_helper_unknown_v1_' + (uid || 'anon');
/** 못 알아들은 문장 목록: 최근 것이 앞, 같은 문장은 하나로, 최대 20개 */
export const pushUnknown = (list, text) => { const t = String(text || '').trim().slice(0, 200); const old = Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x !== t) : []; return (t ? [t] : []).concat(old).slice(0, UNKNOWN_MAX); };
/** 자주 쓰는 예시 — 권한이 있는 것만 */
export const chipsFor = (can) => [can && can.leave ? '연차 신청' : '', can && can.leave ? '반차 신청' : '', can && can.leave ? '업무일지' : '', can && can.leave ? '지출결의' : '', can && can.schedule ? '일정 등록' : ''].filter(Boolean);
export const helpLines = (can) => [can && can.leave ? '「1/7 연차, 사유는 병원 진료, 대리인은 (이름)」처럼 말하면 휴가 신청 화면을 채웁니다. 사유와 대리인은 화면을 연 뒤에 이어서 말해도 됩니다.' : '', can && can.leave ? '업무일지, 지출결의, 구매품의, 근태 수정, 재직증명서, 운행일지도 됩니다. 예: 「어제 식대 35,000원 지출결의」, 「어제 출근 8시 퇴근 18시 수정」' : '', can && can.schedule ? '「(프로젝트 이름) 1/7 오후 3시 회의 일정 등록」처럼 말하면 그 프로젝트의 일정 등록 창을 엽니다.' : '', can && can.pjt ? '「(프로젝트 이름) 어제 공사일보」, 「(프로젝트 이름) 출역」처럼 말하면 그 화면을 엽니다.' : '', '「(메뉴 이름) 열어줘」라고 하면 그 메뉴를 엽니다.'].filter(Boolean);
const optHtml = (o) => '<button type="button" class="jh-btn" data-variant="secondary" ' + (o.hash ? 'data-hb-go="' + esc(o.hash) + '"' : o.fill ? 'data-hb-fill="' + esc(JSON.stringify(o.fill)) + '"' : o.report ? 'data-hb-report="' + esc(o.report) + '"' : 'data-hb-say="' + esc(o.label) + '"') + '>' + esc(o.label) + '</button>';
export const msgHtml = (m) => '<div class="jh-hb__msg" data-who="' + (m.who === 'me' ? 'me' : 'bot') + '"><div class="jh-hb__text">' + esc(m.text) + '</div>' + (m.notes && m.notes.length ? '<ul class="jh-hb__notes">' + m.notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') + (m.options && m.options.length ? '<div class="jh-hb__opts">' + m.options.map(optHtml).join('') + '</div>' : '') + '</div>';
const kstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
const wide = () => !!(window.matchMedia && window.matchMedia('(min-width: 900px)').matches);
const modalOpen = () => [...document.querySelectorAll('dialog[open], [aria-modal="true"]')].some((e) => e.getClientRects().length > 0);   // 숨겨 둔 창은 세지 않는다
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

/** 로그인한 사용자에게 도우미 버튼과 창을 붙인다. 돌려주는 함수로 정리한다(로그아웃 때). deps = { can: { leave, schedule, pjt, myteam, admin }, menus, menusAll, loadProjects(), loadDocProjects(), loadPeople() } */
export function installHelper(me, deps) {
  if (!helperEnabledFor(location.pathname) || !me || !me.uid) return () => {};
  const can = (deps && deps.can) || {}; const none = async () => []; const LOAD = { projects: (deps && deps.loadProjects) || none, docProjects: (deps && deps.loadDocProjects) || none, people: (deps && deps.loadPeople) || none }; const NAMES = { projects: '프로젝트 목록', docProjects: '프로젝트 목록', people: '직원 목록' };
  const old = document.getElementById('jh-hb'); if (old) old.remove();
  const host = document.createElement('div'); host.id = 'jh-hb'; host.className = 'jh-hb'; host.setAttribute('data-open', 'false');
  host.innerHTML = '<button type="button" class="jh-hb__btn" data-hb-toggle aria-expanded="false" aria-controls="jh-hb-panel" title="한 줄로 말하면 화면을 열어 드립니다 (단축키 /)"><span aria-hidden="true">✏️</span><span class="jh-hb__lbl">' + esc(HELPER_NAME) + '</span></button>'
    + '<section class="jh-hb__panel" id="jh-hb-panel" role="dialog" aria-label="' + esc(HELPER_NAME) + '" hidden><div class="jh-hb__head"><strong>' + esc(HELPER_NAME) + '</strong><button type="button" class="jh-btn" data-variant="ghost" data-hb-close aria-label="닫기">✕</button></div><div class="jh-hb__log" role="log" aria-live="polite" tabindex="0" aria-label="대화"></div>'
    + '<div class="jh-hb__chips">' + chipsFor(can).map((c) => optHtml({ label: c })).join('') + '</div><form class="jh-hb__bar"><input class="jh-input" type="text" data-hb-input maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="작성할 내용" placeholder="예: 1/7 연차 등록해줘"><button type="submit" class="jh-btn" data-variant="primary">보내기</button></form>'
    + '<div class="jh-hb__mini"><button type="button" class="jh-btn" data-variant="secondary" data-hb-expand>이어서 쓰기</button><button type="button" class="jh-btn" data-variant="ghost" data-hb-close>닫기</button></div></section>';
  document.body.appendChild(host);
  const q = (s) => host.querySelector(s); const btn = q('.jh-hb__btn'), panel = q('.jh-hb__panel'), log = q('.jh-hb__log'), input = q('[data-hb-input]'), form = q('form');
  let busy = false, composing = false, dead = false, miniTimer = 0; const lists = {}; let filled = [];   // lists: 읽어 둔 목록(1분) · filled: 도우미가 채운 글(사람이 쓴 글과 구분)
  const say = (m) => { if (dead) return; log.insertAdjacentHTML('beforeend', msgHtml(m)); while (log.children.length > 40) log.firstElementChild.remove(); log.scrollTop = log.scrollHeight; };
  const setOpen = (on, mini) => { clearTimeout(miniTimer); host.setAttribute('data-open', String(on)); host.setAttribute('data-mini', String(!!(on && mini))); panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) log.scrollTop = log.children.length > 1 ? log.scrollHeight : 0; };   // 처음 열면 안내를 첫 줄부터 보여 준다
  const open = () => { document.dispatchEvent(new CustomEvent('jh:feedback-close')); if (!log.children.length) say({ who: 'bot', text: '무엇을 도와드릴까요? 화면을 열고 값을 채워 드립니다. 저장·신청·등록은 화면에서 직접 눌러 주세요.', notes: helpLines(can) }); setOpen(true, false); input.focus(); };
  const close = (back) => { setOpen(false); if (back) btn.focus(); };
  /** 쓰던 휴가·결재 문서가 있으면 이동으로 지워질 수 있다 — 바로 옮기지 않고 버튼으로 한 번 더 확인받는다 */
  const hasDraft = (hash) => {
    const box = wide() ? (hash.indexOf('#/edoc/new') === 0 ? document.querySelector('[data-view="#/edoc/new"]') : null) : document.getElementById('jh-root'); if (!box) return false;
    return [...box.querySelectorAll('textarea, input[type="text"][data-input]')].some((t) => t.value.trim() && filled.indexOf(t.value.trim()) === -1 && (wide() || t.offsetParent !== null));
  };
  const go = (hash) => {
    if (!/^#\/[a-z]+\//.test(hash)) return; if (hash.indexOf('#/edoc/new') === 0) filled = filled.concat([...new URLSearchParams(hash.split('?')[1] || '').values()]).slice(-60); setOpen(true, true); if (host.contains(document.activeElement)) document.activeElement.blur();
    miniTimer = setTimeout(() => close(false), wide() ? 15000 : 8000); if (location.hash !== hash) location.hash = hash;   // 옮긴 뒤에는 답 한 줄만 작게 남겼다가 닫는다(폰은 입력칸을 가리므로 더 빨리, 대화는 남아 있다)
  };
  /** 이어서 말한 사유·대리인을 열려 있는 작성 화면에 넣는다. 이미 다른 내용이 있으면 물어보고, 열린 화면이 없으면 새 휴가 신청으로 잇는다 */
  const fill = (values, text, notes, force) => {
    const d = { fill: values, force: !!force }; document.dispatchEvent(new CustomEvent('jh:helper-fill', { detail: d }));
    if (!d.done) { say({ who: 'bot', text: '열려 있는 신청서가 없습니다. 이 내용으로 휴가 신청을 새로 열까요?', options: [{ label: '휴가 신청 열기', hash: leaveHash({ reason: values.reason, deputy: values.deputy }) }] }); return; }
    if (d.had && !force) { say({ who: 'bot', text: '이미 적어 두신 내용이 있습니다. 바꿀까요?', options: [{ label: '바꾸기', fill: values }] }); return; }
    if (values.reason) filled = filled.concat(values.reason).slice(-60); say({ who: 'bot', text, notes }); if (!wide()) { setOpen(true, true); miniTimer = setTimeout(() => close(false), 8000); }
  };
  const context = async () => {
    try { await within(loadHolidays(), 1500); } catch (e) { /* 아래에서 자료가 없다고 알린다 */ } const h = holidayMap();
    const fresh = (k) => (lists[k] && Date.now() - lists[k].at < 60000 ? lists[k].v : undefined);
    return { today: kstToday(), holidays: Object.keys(h).length ? h : null, can, menus: (deps && deps.menus) || [], menusAll: (deps && deps.menusAll) || [], projects: fresh('projects'), docProjects: fresh('docProjects'), people: fresh('people') };
  };
  const remember = (text) => { try { const k = unknownKey(me.uid); let l = []; try { l = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { l = []; } localStorage.setItem(k, JSON.stringify(pushUnknown(l, text))); } catch (e) { /* 저장 공간이 없어도 동작한다 */ } };
  const ask = async (raw) => {
    const text = String(raw || '').trim().slice(0, 200); if (!text || busy) return; busy = true; say({ who: 'me', text });
    try {
      const ctx = await context(); let r = helperParse(text, ctx);
      for (let i = 0; i < 4 && r.status === 'need'; i++) { try { const v = await LOAD[r.need](); lists[r.need] = { v, at: Date.now() }; ctx[r.need] = v; } catch (e) { say({ who: 'bot', text: NAMES[r.need] + '을 읽지 못했습니다. 잠시 뒤 다시 말씀해 주세요.' }); return; } r = helperParse(text, ctx); }
      if (dead) return;
      if (r.status === 'open') { if (hasDraft(r.hash)) say({ who: 'bot', text: '쓰시던 내용이 있습니다. 새 화면을 열면 지워질 수 있습니다.', notes: r.notes, options: [{ label: '그래도 열기', hash: r.hash }] }); else { say({ who: 'bot', text: r.say, notes: r.notes }); go(r.hash); } return; }
      if (r.status === 'fill') { fill(r.fill, r.say, r.notes); return; }
      if (r.status === 'unknown') { remember(text); say({ who: 'bot', text: r.say + ' 할 수 있는 일은 아래와 같습니다.', notes: helpLines(can), options: chipsFor(can).map((label) => ({ label })).concat([{ label: '이 문장을 알려 주기', report: text }]) }); return; }
      say({ who: 'bot', text: r.say, notes: r.notes, options: r.options });
    } catch (e) { console.warn('[도우미]', e); say({ who: 'bot', text: '처리하지 못했습니다. 다시 말씀해 주세요.' }); } finally { busy = false; }
  };
  const submit = () => { if (busy) return; const t = input.value; if (!t.trim()) return; input.value = ''; ask(t); };
  input.addEventListener('compositionstart', () => { composing = true; }); input.addEventListener('compositionend', () => { composing = false; });
  form.addEventListener('submit', (ev) => { ev.preventDefault(); if (composing) setTimeout(submit, 0); else submit(); });   // 한글 조합 중에 누른 Enter 는 마지막 글자가 들어간 뒤에 보낸다
  host.addEventListener('click', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-hb-toggle],[data-hb-close],[data-hb-expand],[data-hb-go],[data-hb-fill],[data-hb-say],[data-hb-report]') : null; if (!t) return;
    if (t.hasAttribute('data-hb-toggle')) { if (panel.hidden || host.getAttribute('data-mini') === 'true') open(); else close(false); return; }
    if (t.hasAttribute('data-hb-close')) { close(true); return; } if (t.hasAttribute('data-hb-expand')) { open(); return; }
    if (t.hasAttribute('data-hb-go')) { say({ who: 'bot', text: '「' + t.textContent + '」 화면을 열겠습니다.' }); go(t.getAttribute('data-hb-go')); return; }
    if (t.hasAttribute('data-hb-fill')) { let v = null; try { v = JSON.parse(t.getAttribute('data-hb-fill')); } catch (e) { v = null; } if (v) fill(v, '채웠습니다.', [], t.textContent === '바꾸기'); return; }
    if (t.hasAttribute('data-hb-report')) { close(false); document.dispatchEvent(new CustomEvent('jh:feedback-draft', { detail: { text: '[' + HELPER_NAME + '에서 못 알아들음] ' + t.getAttribute('data-hb-report') } })); return; }
    ask(t.getAttribute('data-hb-say'));
  });
  const typing = (el) => el instanceof Element && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const onKey = (ev) => {
    if (ev.key === 'Escape' && !panel.hidden && !modalOpen()) { close(host.contains(document.activeElement)); return; }
    if ((ev.key === '/' || (ev.code === 'Slash' && ev.key === 'Process')) && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey && !typing(ev.target) && !modalOpen()) { ev.preventDefault(); open(); }
  };
  const onDoc = (ev) => { if (!panel.hidden && ev.target instanceof Element && ev.target.closest('[data-fb-toggle],[data-fb-report]')) close(false); };   // 문의·건의 창과 같은 자리라 하나만 연다
  document.addEventListener('keydown', onKey); document.addEventListener('click', onDoc, true);
  return () => { dead = true; clearTimeout(miniTimer); document.removeEventListener('keydown', onKey); document.removeEventListener('click', onDoc, true); host.remove(); };
}
