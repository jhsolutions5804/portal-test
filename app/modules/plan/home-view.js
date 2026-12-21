import { esc } from '../../core/ui.js?v=20261221t10';
import { won, card, chip } from './ui.js?v=20261221t10';
import { homeKpis, homeRows, homeTodo, homeMonth, HOME_TITLES } from './home.js?v=20261221t10';
const kpi = (key, label, value, unit, tone, open, info) => '<button type="button" class="jh-plan__kpi" data-hm-kpi="' + key + '" aria-pressed="' + (open === key) + '"><span class="jh-field__hint">' + esc(label) + '</span><strong' + (tone ? ' data-tone="' + tone + '"' : '') + '>' + value + (unit ? '<span class="jh-field__hint"> ' + esc(unit) + '</span>' : '') + '</strong>' + (info ? '<small>' + esc(info) + '</small>' : '') + '<span class="jh-field__hint">보기 ›</span></button>';
const listRow = (r) => '<a class="jh-plan__row" href="' + esc(r.href) + '"><span class="jh-plan__main"><span class="jh-plan__line">' + chip(r.badge, r.tone) + '<strong>' + esc(r.title) + '</strong></span><span class="jh-field__hint">' + esc(r.meta) + '</span></span><strong>' + won(r.right) + '</strong></a>';
const todoRow = (r, kind) => '<a class="jh-plan__row" href="#/plan/' + (kind === 'invoice' ? 'billing' : 'payout') + '/' + esc(r.id) + '"><span class="jh-plan__main"><span class="jh-plan__line"><strong>' + esc(r.no) + '</strong>' + chip(r.days > 0 ? r.days + '일 지남' : r.days === 0 ? '오늘' : (-r.days) + '일 남음', r.days > 0 ? 'red' : 'amber') + '</span><span class="jh-field__hint">' + esc((r.who ? r.who + ' · ' : '') + (kind === 'invoice' ? '지급요청일 ' : '지급예정일 ') + r.payDate) + '</span></span><strong>' + won(r.total) + '</strong></a>';
/** 영업기획 홈: 요약 카드(누르면 목록) + 챙길 일 + 이번 달 발행 (화면 이동은 사이드 메뉴) */
export function homeHtml(st) {
  const k = homeKpis(st.projects, st.estimates, st.settlements); const todo = homeTodo(st.settlements, st.today, 7); const mon = homeMonth(st.settlements, st.today.slice(0, 7));
  const cards = '<div class="jh-plan__kpis">' +
    kpi('pjt', '프로젝트 수', k.projects, '개', '', st.open, st.desktop && '진행 중 ' + k.run + '개') +
    kpi('est', '유효 견적', k.estCount, '건', '', st.open, st.desktop && '공급가 ' + won(k.estSupply) + '원') +
    kpi('bill', '총 청구액', won(k.billed), '원', '', st.open, st.desktop && '누적 · 공급가 기준') +
    kpi('due', st.desktop ? '미수금' : '미수금 (청구−수금)', won(k.due), '원', k.due > 0 ? 'neg' : 'pos', st.open, st.desktop && '청구액 − 수금액') + '</div>';
  const rows = st.open ? homeRows(st.open, st.projects, st.estimates, st.settlements) : []; const panel = st.open ? card(HOME_TITLES[st.open] + ' (' + rows.length + ')', '<div class="jh-plan__pad">' + (rows.length ? rows.map(listRow).join('') : '<div class="jh-empty">' + ({ pjt: '등록된 프로젝트가 없습니다', est: '유효한 견적이 없습니다', bill: '청구 내역이 없습니다', due: '미수금이 없습니다' }[st.open]) + '</div>') + '</div>', '<button type="button" class="jh-btn" data-variant="ghost" data-hm-kpi="">닫기</button>') : '';
  if (st.desktop) return desktopHome(st, todo, mon, cards, panel);
  const todoBody = '<div class="jh-plan__pad">' + (todo.overdue.length ? '<div class="jh-plan__gtitle">연체 청구서 ' + todo.overdue.length + '건 · ' + won(todo.overdueTotal) + '원 <span class="jh-field__hint">(지급요청일이 지났는데 완결되지 않음)</span></div>' + todo.overdue.map((r) => todoRow(r, 'invoice')).join('') : '')
    + (todo.payments.length ? '<div class="jh-plan__gtitle">지급 예정서 ' + todo.payments.length + '건 · ' + won(todo.paymentsTotal) + '원 <span class="jh-field__hint">(지급일이 지났거나 7일 안, 지급완료 전)</span></div>' + todo.payments.map((r) => todoRow(r, 'payment')).join('') : '')
    + (!todo.overdue.length && !todo.payments.length ? '<div class="jh-empty">지금 챙길 일이 없습니다. 연체 청구서와 임박한 지급이 없습니다.</div>' : '') + '</div>';
  const month = '<div class="jh-plan__pad"><div class="jh-plan__sum"><div class="jh-plan__sumcell"><span class="jh-field__hint">이번 달 청구서</span><strong>' + mon.invoice.count + '건 · ' + won(mon.invoice.total) + '원</strong></div><div class="jh-plan__sumcell"><span class="jh-field__hint">이번 달 지급예정서</span><strong>' + mon.payment.count + '건 · ' + won(mon.payment.total) + '원</strong></div><div class="jh-plan__sumcell"><span class="jh-field__hint">진행 중 프로젝트</span><strong>' + k.run + '개</strong></div><div class="jh-plan__sumcell"><span class="jh-field__hint">유효 견적 공급가</span><strong>' + won(k.estSupply) + '원</strong></div></div></div>';
  return '<div class="jh-plan jh-plan--wide">' + card('영업기획 홈', '<div class="jh-plan__pad">' + cards + '</div>') + panel + '<div id="hm-cal"></div>' + card('챙길 일', todoBody) + card('이번 달', month) + '</div>';
}

function queue(title, note, rows, total, route) {
  const lines = rows.map(r => {
    const due = r.days > 0 ? r.days + '일 경과' : r.days === 0 ? '오늘' : 'D−' + (-r.days);
    return '<a class="ph-entry" href="#/plan/' + route + '/' + esc(r.id) + '">' +
      '<span class="ph-date">' + esc(r.payDate.slice(5).replace('-', '.')) + '</span>' +
      '<span class="ph-party"><b>' + esc(r.who || r.no || '거래처 미지정') + '</b><small>' + esc(r.who ? r.no : '') + '</small></span>' +
      '<span class="ph-money">' + won(r.total) + '원</span><span class="ph-term" data-late="' + (r.days > 0) + '">' + due + '</span></a>';
  }).join('');
  return '<section class="ph-box"><header><div><h3>' + title + ' <em>' + rows.length + '</em></h3><small>' + note + '</small></div><b>' + won(total) + '원</b></header>' +
    '<div class="ph-list">' + (lines || '<p class="jh-empty">해당 내역이 없습니다.</p>') + '</div></section>';
}

function desktopHome(st, todo, mon, cards, panel) {
  const month = [['청구서', mon.invoice], ['지급예정서', mon.payment]].map(([label,m]) =>
    '<span>' + label + ' · ' + m.count + '건</span><b>' + won(m.total) + '원</b>').join('');
  const active = st.open ? '' : st.calendar ? 'calendar' : 'tasks';
  const tab = (key,label) => '<button type="button" data-ph-view="' + key + '" aria-pressed="' + (key === active) + '">' + label + '</button>';
  const tasks = active === 'tasks' ? '<div class="ph-queues">' +
    queue('연체 청구','지급요청일 경과 · 수금 미완료',todo.overdue,todo.overdueTotal,'billing') +
    queue('지급 예정','기한 경과 및 7일 이내 · 지급 미완료',todo.payments,todo.paymentsTotal,'payout') + '</div>' : '';
  return '<div class="jh-plan jh-plan--wide ph-home"><header class="ph-head"><h2>영업기획</h2><span>' + esc(st.today.replaceAll('-', '.')) + ' 기준</span>' +
    '<div>' + tab('calendar','일정') + tab('tasks','수금·지급') + '</div></header>' +
    cards +
    '<div class="ph-work">' + tasks + panel + '<div class="ph-calendar"' + (active === 'calendar' ? '' : ' hidden') + '><div id="hm-cal"></div></div></div>' +
    '<footer><strong>' + Number(st.today.slice(5,7)) + '월 발행</strong>' + month + '</footer></div>';
}
