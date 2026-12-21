import { widgetsFor } from './registry.js?v=20261221t10';
import { esc } from './ui.js?v=20261221t10';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
/** 플랫폼 홈 — 모듈이 등록한 위젯을 순서대로 모아 보여 준다(모듈이 늘어도 이 파일은 그대로) */
export function mountPlatformHome(root, ctx) {
  const { me } = ctx; const now = new Date();
  root.onclick = null; root.onchange = null; root.oninput = null;
  root.innerHTML = '<div class="jh-dashboard"><header class="jh-form__head"><h2 class="jh-form__title">안녕하세요, ' + esc(me.name || '') + '님</h2>' +
    '<p class="jh-form__sub">' + now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + WD[now.getDay()] + '요일</p></header>' +
    '<div class="jh-dashboard__grid" data-widgets></div></div>';
  const grid = root.querySelector('[data-widgets]'); const ws = widgetsFor(me);
  if (!ws.length) { grid.innerHTML = '<div class="jh-empty">표시할 항목이 없습니다.</div>'; return; }
  const actions = document.createElement('div');
  actions.className = 'jh-home-actions jh-pc-only';
  root.querySelector('header').append(actions);
  ws.forEach((w) => {
    const slot = document.createElement('div'); slot.className = 'jh-widget'; slot.setAttribute('data-widget', w.module + '/' + w.id); if (w.wide) slot.setAttribute('data-wide', 'true'); if (w.reserve) slot.setAttribute('data-reserve', w.reserve); if (w.mobileOrder != null) slot.style.setProperty('--m-order', String(w.mobileOrder)); if (w.mobileHide) slot.setAttribute('data-mobile-hide', 'true'); grid.appendChild(slot);   // data-reserve: 불러오기 전에 자리를 잡아 둔다 · --m-order: 폰에서만 보이는 순서(CSS order)
    if (w.module === 'attendance' || w.module === 'edoc') bindAction(actions, slot, w.module);
    try { const p = w.mount(slot, ctx); if (p && p.catch) p.catch((e) => fail(slot, e)); } catch (e) { fail(slot, e); }   // 위젯 하나가 실패해도 홈 전체는 보인다
  });
}
function fail(slot, e) { console.error('위젯 오류', e); slot.innerHTML = '<div class="jh-panel jh-card"><div class="jh-form"><div class="jh-alert" data-tone="danger" role="alert">이 항목을 불러오지 못했습니다.</div></div></div>'; }

// Keep the original module in place, including its permissions, state and handlers.
function bindAction(actions, slot, module) {
  const clock = module === 'attendance';
  const button = document.createElement('button');
  button.type = 'button';
  slot.id = 'home-' + module;
  button.setAttribute('aria-controls', slot.id);
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = (clock ? '출퇴근' : '전자결재') + ' <strong></strong> <span aria-hidden="true">⌄</span>';
  const status = button.querySelector('strong');
  const sync = () => {
    if (clock) {
      const chip = slot.querySelector('.jh-clock .jh-chip');
      status.textContent = slot.querySelector('[data-tone="warn"]') ? '기록 확인' : chip?.textContent.split(' · ')[0] || '';
    } else {
      status.textContent = Array.from(slot.querySelectorAll('.jh-todo:not([data-zero])'), row =>
        row.querySelector('.jh-todo__label').textContent + ' ' + row.querySelector('.jh-todo__value').textContent
      ).join(' · ');
    }
  };
  new MutationObserver(sync).observe(slot, {childList:true, subtree:true, characterData:true});
  const close = () => {
    slot.removeAttribute('data-open');
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside);
    document.removeEventListener('focusin', outside);
    document.removeEventListener('keydown', escape);
    window.removeEventListener('hashchange', close);
  };
  const outside = e => { if (!slot.contains(e.target) && !button.contains(e.target)) close(); };
  const escape = e => { if (e.key === 'Escape') { close(); button.focus(); } };
  button.onclick = () => {
    if (slot.hasAttribute('data-open')) return close();
    slot.setAttribute('data-open', '');
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('hashchange', close);
    slot.tabIndex = -1;
    slot.focus({preventScroll:true});
  };
  if (clock) actions.append(button);
  else {
    const create = document.createElement('a');
    create.href = '#/edoc/new';
    create.textContent = '＋ 새 문서';
    actions.prepend(button, create);
  }
}
