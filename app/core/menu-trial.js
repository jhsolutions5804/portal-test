import { groupPlanItems } from '../shared/plan-menu.js?v=20261225a';
// Test portal only. Keep the original navigation as the source of permissions and actions.
export function menuTrial(app) {
  const side = app.querySelector('.jh-sidebar');
  const nav = side.querySelector('.jh-nav');
  const body = app.querySelector('.jh-body');
  const bar = body.querySelector('.jh-topbar');
  const tools = bar.querySelector('.jh-topbar__tools');
  const media = matchMedia('(min-width: 900px)');
  const choices = { original:'기존', A:'접이식', C:'아이콘과 이름', D:'업무 탭' };
  const chooser = document.createElement('div');
  chooser.className = 'jh-trial';
  chooser.setAttribute('role','group');
  chooser.setAttribute('aria-label','테스트 메뉴 선택');
  tools.prepend(chooser);
  const panel = document.createElement('div');
  panel.className = 'jh-trial-panel';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'jh-trial-toggle';
  toggle.textContent = '하위 메뉴 ▾';
  bar.querySelector('h1').after(toggle);
  const key = 'jh-menu-test-v2';
  const defaultMode = 'D';
  let mode = defaultMode, source, active, requested, open = false;
  try { mode = localStorage.getItem(key) || mode; } catch {}
  if (!Object.hasOwn(choices,mode)) mode = defaultMode;
  const popup = () => mode === 'C' || mode === 'D';
  function planMenu() {
    const links = [...source.querySelectorAll('a.jh-sidenav__item:not([hidden])')];
    if (!links.some(a => a.getAttribute('href') === '#/plan/home')) return null;
    const merged = links.some(a => a.dataset.key === 'sales');
    return groupPlanItems(links.filter(a => !merged || !['billing','payout','est','projects'].includes(a.dataset.key)).map(a => [a.dataset.key,a]));
  }
  function copyItem(node) {
    const copy = node.cloneNode(true);
    if (node.matches('a')) {
      copy.onclick = e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (popup()) { open = false; visibility(); toggle.focus(); }
        node.click();
      };
    }
    return copy;
  }
  function renderPlan(groups) {
    const current = source.querySelector('[aria-current="page"]')?.dataset.key;
    for (const {label,items} of groups) {
      // 홈과 통합 영업 화면은 하위 항목이 하나뿐이라 폴더 없이 바로 연다.
      if (items.length === 1 && ['home','sales'].includes(items[0][0])) {
        panel.append(copyItem(items[0][1]));
        continue;
      }
      const group = document.createElement('details');
      group.className = 'plan-folder';
      group.name = 'jh-plan-menu';
      group.open = items.some(([key]) => key === current);
      const summary = document.createElement('summary');
      summary.textContent = label;
      group.append(summary);
      for (const [,node] of items) {
        group.append(copyItem(node));
      }
      panel.append(group);
    }
  }
  function visibility() {
    panel.hidden = !source || !open;
    toggle.hidden = !source;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    const current = source?.querySelector('[aria-current="page"]');
    const group = source && planMenu()?.find(g => g.items.some(([,a])=>a===current));
    // PJT 는 프로젝트마다 화면 이름이 같으므로 어느 프로젝트인지 함께 보여 준다(다른 프로젝트에 입력하는 실수 방지).
    const project = current?.closest('.jh-sidenav__sec')?.querySelector('.jh-sidenav__head[data-kind=project]')?.textContent;
    const caption = project ? project + ' › ' + current.textContent
      : group && group.label !== current.textContent
      ? group.label + ' › ' + current.textContent
      : current?.textContent;
    toggle.textContent = (caption || [...body.querySelectorAll('[data-view-title]')].find(n => !n.closest('[hidden]'))?.getAttribute('data-view-title') || '하위 메뉴') + (panel.hidden ? ' ▾' : ' ▴');
  }
  function render() {
    panel.replaceChildren();
    if (!source) return;
    const groups = planMenu();
    if (groups) { renderPlan(groups); visibility(); return; }
    for (const section of source.querySelectorAll('.jh-sidenav__sec')) {
      const group = document.createElement('div');
      const title = section.querySelector('.jh-sidenav__head')?.textContent || '메뉴';
      const heading = document.createElement('strong');
      heading.textContent = title;
      group.append(heading);
      const list = document.createElement('div');
      group.append(list);
      for (const node of section.querySelectorAll('.jh-sidenav__item,.jh-sidenav__sub')) {
        if (node.hidden) continue;
        list.append(copyItem(node));
      }
      panel.append(group);
    }
    visibility();
  }
  const updates = new MutationObserver(render);
  function sync(force = false) {
    const enabled = media.matches && mode !== 'original';
    const next = enabled && [...body.querySelectorAll('nav.jh-sidenav')].find(n => !n.closest('[hidden]') && n.querySelector('.jh-sidenav__sec a'));
    const link = nav.querySelector('.is-active');
    if (!force && (next || null) === source && link === active) return;
    updates.disconnect();
    source?.removeAttribute('data-trial-source');
    source = next || null;
    active = link;
    panel.remove();
    if (source) {
      if (mode === 'A' && link) link.after(panel);
      else bar.after(panel);
      source.setAttribute('data-trial-source','');
      updates.observe(source,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','data-active','hidden']});
      open = !popup() || (!force && !!link && requested === link);
      requested = null;
      render();
    }
    visibility();
  }
  const shortNames = new Map([['입사 입력','입사입력'],['PJT 관리','PJT관리'],['내 팀 공수표','팀공수표']]);
  function apply() {
    for (const item of nav.querySelectorAll('[data-mod]')) {
      const short = shortNames.get(item.title);
      if (short) item.querySelector('.jh-nav__label').textContent = media.matches && mode === 'D' ? short : item.title;
    }
    chooser.hidden = !media.matches;
    side.querySelectorAll(".jh-trial-icon").forEach(icon => { icon.style.display = media.matches && mode !== "original" ? "block" : "none"; });
    if (!media.matches || mode === 'original') delete app.dataset.trial;
    else app.dataset.trial = mode;
    for (const b of chooser.children) b.setAttribute('aria-pressed',String(b.value === mode));
    sync(true);
  }
  for (const [id,title] of Object.entries(choices)) {
    const b = document.createElement('button');
    b.type = 'button'; b.value = id; b.textContent = id === 'original' ? title : id;
    b.title = id === 'original' ? title : id + ' · ' + title;
    b.onclick = () => { mode = id; apply(); try { localStorage.setItem(key,id); } catch {} };
    b.setAttribute('aria-label', b.title);
    chooser.append(b);
  }
  for (const a of side.querySelectorAll('.jh-nav__item')) a.title = a.querySelector('.jh-nav__label')?.textContent || a.textContent;
  const paths = {
    '홈':'M3 10L12 3L21 10V21H15V14H9V21H3Z',
    '영업기획':'M3 3V21H21 M6 15L11 10L14 13L21 6 M16 6H21V11',
    '인사총무':'M9 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8 M2 21v-2q0-4 7-4t7 4v2 M16 4q6 4 0 8 M18 15q4 1 4 6',
    '입사 입력':'M8 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8 M2 21q0-6 6-6t6 6 M18 6V14 M14 10H22',
    '재무회계':'M4 2H20V22H4Z M7 6H17V9H7Z M8 13h1m5 0h1M8 17h1m5 0h1',
    '전자결재':'M6 3H18V21H6Z M9 7H15 M9 14L11 16L15 11',
    'PJT 관리':'M2 5H10L12 8H22V20H2Z',
    '회사':'M4 21V3H16V21M16 10H21V21H2M8 7H12M8 11H12M8 15H12',
    '평가':'M12 15a6 6 0 1 0 0-12a6 6 0 1 0 0 12 M8 14L7 22L12 19L17 22L16 14',
    '내 팀 공수표':'M3 5H21V21H3Z M3 10H21M8 3V7M16 3V7M8 15H10M14 15H16',
    '내 정보':'M12 12a5 5 0 1 0 0-10a5 5 0 1 0 0 10 M4 21q0-6 8-6t8 6',
    '화면 설정':'M3 7H9M13 7H21M3 17H14M18 17H21M9 4H13V10H9ZM14 14H18V20H14Z'
  };
  for (const a of side.querySelectorAll('.jh-nav__item')) {
    a.setAttribute('aria-label', a.title);
    const path = paths[a.title.trim()];
    if (!path) continue;
    a.querySelector('.jh-nav__icon').insertAdjacentHTML('afterend','<svg aria-hidden="true" class="jh-trial-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>');
  }
  toggle.onclick = () => { open = !open; visibility(); };
  app.addEventListener('click', e => {
    if (toggle.contains(e.target) || panel.contains(e.target) || chooser.contains(e.target)) return;
    if (popup() && media.matches) {
      requested = e.target.closest('.jh-sidebar .jh-nav [data-mod]');
      open = !!source && !!requested && requested === active;
      if (open) requested = null;
      visibility();
    }
  });
  app.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (popup() && !panel.hidden) { open = false; visibility(); toggle.focus(); }
  });
  const observer = new MutationObserver(() => sync());
  observer.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
  observer.observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
  media.addEventListener('change', () => { if (app.isConnected) apply(); });
  apply();
}
