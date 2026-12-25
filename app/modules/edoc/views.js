import { esc, escMultiline, money } from '../../core/ui.js?v=20261225b';
import {
  TYPE_LABEL, TYPE_GROUPS, STATUS_LABEL, STATUS_GROUPS, filterDocs, excerptOf, kindLabel, docDay,
  myTurn, canProxy, currentStepIndex, stepState, fmtDate, fmtDateTime, fmtYmd, isPassive, tabsOf, docTitle,
  PAGE_SIZES, normalizeSize, paginate, pageNumbers, pageOfIndex, legacyCurrentStep, availableActions
} from './logic.js?v=20261225b';
import { actionbarHtml } from './compose-view.js?v=20261225b';
import { bulkEligible } from './bulk-logic.js?v=20261225b';
import { FORMS } from './forms.js?v=20261225b';
import { fmtSize as fmtFileSize } from './attach-logic.js?v=20261225b';

export function badgeHtml(status, doc) {
  const label = doc && doc.recorded === true && (status === 'approved' || status === 'posted') ? '기록' : (STATUS_LABEL[status] || status || '-');   // 결재 없이 기록으로 남는 문서(차량 운행일지)
  return '<span class="jh-badge" data-status="' + esc(status) + '">' + esc(label) + '</span>';
}
function optionList(groups, current) {
  return groups.map(g => '<option value="' + esc(g.key) + '"' + (g.key === (current || 'all') ? ' selected' : '') + '>' + esc(g.label) + '</option>').join('');
}

export function pagerHtml(p) {
  if (!p.total) return '';
  const info = '<span class="jh-pager__info">총 ' + p.total + '건 · ' + p.from + '–' + p.to + '</span>';
  const size = '<label class="jh-pager__size"><span>페이지당</span><select class="jh-select" data-pagesize aria-label="페이지당 건수">' +
    PAGE_SIZES.map(n => '<option value="' + n + '"' + (n === p.size ? ' selected' : '') + '>' + n + '건</option>').join('') + '</select></label>';
  if (p.pages <= 1) return '<div class="jh-pager">' + info + size + '</div>';
  const btn = (label, to, off) => '<button type="button" class="jh-pager__btn" data-page="' + to + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
  const nums = pageNumbers(p.page, p.pages).map(n => n === '…'
    ? '<span class="jh-pager__gap" aria-hidden="true">…</span>'
    : '<button type="button" class="jh-pager__page" data-page="' + n + '"' + (n === p.page ? ' aria-current="page"' : '') + ' aria-label="' + n + '페이지">' + n + '</button>').join('');
  return '<div class="jh-pager">' + info +
    '<nav class="jh-pager__nav" aria-label="페이지">' + btn('이전', p.page - 1, p.page <= 1) + nums +
      '<span class="jh-pager__status">' + p.page + ' / ' + p.pages + '</span>' + btn('다음', p.page + 1, p.page >= p.pages) + '</nav>' + size + '</div>';
}

/** 문서 목록 한 줄 — 첫 줄: 종류·올린 사람·날짜, 둘째 줄: 내용(열어 보지 않아도 알 수 있게). todo = 결재할 문서 목록(모두 같은 상태라 상태 표시를 뺀다) */
export function docRowHtml(d, me, selectedKey, todo) {
  const key = d.dtype + '/' + d.id; const on = key === selectedKey; const proxy = !myTurn(d, me) && canProxy(d, me); const day = docDay(d);
  return '<button type="button" class="jh-docrow' + (on ? ' is-selected' : '') + '"' + (on ? ' aria-current="true"' : '') + ' data-open="' + esc(key) + '" title="' + esc(docTitle(d)) + '">' +
    '<span class="jh-docrow__top"><span class="jh-docrow__kind" data-kind-of="' + esc(d.dtype) + '">' + esc(kindLabel(d)) + '</span><strong class="jh-docrow__title">' + esc(d.authorName || '-') + '</strong>' +
      (proxy ? '<span class="jh-chip" data-tone="accent">대리</span>' : '') + (todo ? '' : badgeHtml(d.status, d)) + '<span class="jh-docrow__date">' + esc(day ? Number(day.slice(5, 7)) + '/' + Number(day.slice(8)) : '-') + '</span></span>' +
    '<span class="jh-docrow__summary">' + esc(excerptOf(d) || docTitle(d) || '(내용 없음)') + '</span></button>';
}
/** 결재할 문서 줄: 내 차례인 업무일지에만 일괄 승인 체크박스(문서를 여는 행 버튼과 따로 둔다) */
export function todoRowHtml(d, me, selectedKey, sel) {
  const base = docRowHtml(d, me, selectedKey, true); if (!bulkEligible(d, me)) return base; const k = d.dtype + '/' + d.id;
  return '<div class="jh-bulkrow"><label class="jh-bulkcheck" aria-label="일괄 승인에 포함"><input type="checkbox" data-bulk="' + esc(k) + '"' + (sel && sel.has(k) ? ' checked' : '') + '></label>' + base + '</div>';
}
/** 업무일지 일괄 결재(2-5-104) 막대: 내 차례인 업무일지가 있을 때만 */
export function bulkBarHtml(rows, me, sel) {
  const all = rows.filter((d) => bulkEligible(d, me)); if (!all.length) return ''; const n = all.filter((d) => sel && sel.has(d.dtype + '/' + d.id)).length;
  return '<div class="jh-bulkbar" data-bulkbar><label class="jh-bulkall"><input type="checkbox" data-bulk-all' + (n === all.length ? ' checked' : '') + '> 업무일지 전체 <small>' + all.length + '건</small></label>' +
    '<button type="button" class="jh-btn" data-variant="primary" data-bulk-run' + (n ? '' : ' disabled') + '>' + n + '건 승인</button><span class="jh-field__hint" data-bulk-hint></span></div>';
}

/** 내 문서·전체 문서의 칸. view: 올린 문서(up)·운행일지(drive)·그 밖(doc) */
export function boxTabs(me, tab) {
  if (tab === 'all') return me.admin ? [{ key: 'all', label: '결재 문서', view: 'doc', patch: { tab: 'all' } }, { key: 'all/drive', label: '운행일지', view: 'drive', patch: { tab: 'all', type: 'drive' } }] : [{ key: 'all', label: '게시 문서', view: 'doc', patch: { tab: 'all' } }];
  return [{ key: 'mine', label: '올린 문서', view: 'up', patch: { tab: 'mine' } }, { key: 'mine/draft', label: '임시저장', view: 'doc', patch: { tab: 'mine', status: 'draft' } }, { key: 'mine/rejected', label: '반려', view: 'doc', patch: { tab: 'mine', status: 'rejected' } },
    { key: 'cc', label: '참조받은 문서', view: 'doc', patch: { tab: 'cc' } }, { key: 'mine/drive', label: '운행일지', view: 'drive', patch: { tab: 'mine', type: 'drive' } }];
}
export function boxTabOf(me, q) {
  const tab = q.tab === 'cc' || q.tab === 'all' ? q.tab : 'mine'; const tabs = boxTabs(me, tab);
  const key = q.type === 'drive' && tab !== 'cc' && tabs.some((t) => t.key === tab + '/drive') ? tab + '/drive' : tab === 'mine' && (q.status === 'draft' || q.status === 'rejected') ? 'mine/' + q.status : tab;
  return tabs.find((t) => t.key === key) || tabs[0];
}
export const boxRows = (docs, me, q) => filterDocs(docs, me, Object.assign({}, q, { tab: boxTabOf(me, q).patch.tab, view: boxTabOf(me, q).view }));

/** 내 문서·전체 문서의 목록 칸. ctx: { docs, me, query, selectedKey } */
export function listHtml(ctx) {
  const { docs, me, query, selectedKey } = ctx; const cur = boxTabOf(me, query); const tab = cur.patch.tab; const drive = cur.view === 'drive'; const fixed = cur.key === 'mine/draft' || cur.key === 'mine/rejected';
  const base = (t) => filterDocs(docs, me, Object.assign({ view: t.view }, t.patch)); const mineRows = base(cur);
  const defs = boxTabs(me, tab); const tabs = defs.length > 1 ? '<div class="jh-edoc-tabs" role="tablist">' + defs.map((t) => '<button type="button" role="tab" class="jh-tab' + (t.key === cur.key ? ' is-active' : '') + '" aria-selected="' + (t.key === cur.key) + '" data-box="' + t.key + '">' + esc(t.label) + '<span class="jh-tab__count">' + base(t).length + '</span></button>').join('') + '</div>' : '';
  const all = boxRows(docs, me, query);
  // 주소로 문서를 바로 열었는데 page 가 없으면, 그 문서가 있는 페이지를 보여준다
  const size = normalizeSize(query.size); let want = query.page; if (!want && selectedKey) want = pageOfIndex(all.findIndex((d) => d.dtype + '/' + d.id === selectedKey), size);
  const pg = paginate(all, want, size);
  const yms = [...new Set(mineRows.map((d) => docDay(d).slice(0, 7)).filter(Boolean))].sort().reverse();
  const people = [...new Map(mineRows.map((d) => [d.authorUid || d.authorName, d.authorName || '-'])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'ko'));
  const opt = (v, l, on) => '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>';
  const pick = (k, label, first, rows, now) => '<select class="jh-select" data-filter="' + k + '" aria-label="' + label + '">' + opt('', first, !now) + rows.map((x) => opt(x[0], x[1], x[0] === now)).join('') + '</select>';
  const filters = '<div class="jh-filters">' +
    (drive ? '' : '<select class="jh-select" data-filter="type" aria-label="문서 종류">' + optionList(TYPE_GROUPS.filter((g) => g.key !== 'drive').map((g) => (g.key === 'all' ? { key: 'all', label: '모든 종류' } : g)), query.type) + '</select>') +
    pick('ym', '달', '모든 달', yms.map((y) => [y, y.slice(0, 4) + '년 ' + Number(y.slice(5)) + '월']), query.ym || '') +
    (tab !== 'mine' ? pick('by', '사람', '모든 사람', people, query.by || '') : '') +
    (fixed || drive || (tab === 'all' && !me.admin) ? '' : '<select class="jh-select" data-filter="status" aria-label="상태">' + optionList(STATUS_GROUPS.filter((g) => g.key !== 'draft' || tab === 'all').map((g) => (g.key === 'all' ? { key: 'all', label: '모든 상태' } : g)), query.status) + '</select>') +
    '<input class="jh-input" type="search" data-filter="q" placeholder="내용·사람으로 찾기" value="' + esc(query.q || '') + '" aria-label="찾기"></div>';
  return tabs + filters + '<div class="jh-doclist" data-rows>' + (pg.rows.length ? pg.rows.map((d) => docRowHtml(d, me, selectedKey)).join('') : '<div class="jh-empty">조건에 맞는 문서가 없습니다.</div>') + '</div>' + pagerHtml(pg);
}

function fmtValue(row, d) {
  const raw = row.get ? row.get(d) : d[row.key];
  if (raw == null || raw === '' || (Array.isArray(raw) && !raw.length)) return '';
  switch (row.fmt) {
    case 'multiline': return escMultiline(raw);
    case 'date': return esc(fmtYmd(raw));
    case 'dateRange': return esc(String(raw).split(' ~ ').map(fmtYmd).join(' ~ '));
    case 'money': return esc(money(raw));
    case 'days': return esc(raw) + '일';
    case 'list': return (Array.isArray(raw) ? raw : [raw]).map(u => '<span class="jh-kv__item">' + esc(u) + '</span>').join('');
    default: return esc(raw);
  }
}

export function timelineHtml(d) {
  const line = Array.isArray(d.approvalLine) ? d.approvalLine : [];
  if (!line.length) return '<div class="jh-empty">결재선 정보가 없습니다.</div>';
  const label = { done: '완료', current: '결재 차례', pending: '대기', rejected: '반려', ref: '열람', skipped: '전결 생략' };
  return '<ol class="jh-timeline">' + line.map((s, i) => {
    const st = stepState(d, i);
    const when = s.approvedAt ? fmtDateTime(s.approvedAt) : '';
    return '<li class="jh-step" data-state="' + st + '">' +
      '<span class="jh-step__role">' + esc(s.role || '') + (s.deputy ? '·업무대리' : '') + '</span>' +
      '<span class="jh-step__name">' + esc(s.name || '미지정') + (s.rank ? ' <small>' + esc(s.rank) + '</small>' : '') + '</span>' +
      '<span class="jh-step__state">' + esc(st === 'done' && s.role === '작성' ? '작성' : label[st]) + '</span>' +
      (when ? '<span class="jh-step__time">' + esc(when) + '</span>' : '') +
    '</li>';
  }).join('') + '</ol>';
}

/** 결재 의견: 승인·반려 때 남긴 글을 단계별로 모아 보여 준다(반려 사유는 상단 경고에도 나오므로 여기서는 반려 의견만 표시하지 않고 승인 의견 위주) */
export function commentsHtml(d) {
  const line = Array.isArray(d.approvalLine) ? d.approvalLine : [];
  const rows = line.filter((s) => s.comment && String(s.comment).trim() && s.status === 'approved');
  if (!rows.length) return '';
  return '<section class="jh-detail__comments"><h3 class="jh-detail__h">결재 의견</h3><ul class="jh-comments">' + rows.map((s) =>
    '<li class="jh-comment"><div class="jh-comment__head"><strong>' + esc(s.name || s.approvedBy || '') + '</strong>' + (s.rank ? ' <small>' + esc(s.rank) + '</small>' : '') +
    '<span class="jh-comment__meta">' + esc(s.role || '') + (s.proxyByName ? ' · 대리 ' + esc(s.proxyByName) : '') + (s.approvedAt ? ' · ' + esc(fmtDateTime(s.approvedAt)) : '') + '</span></div>' +
    '<div class="jh-comment__body">' + escMultiline(s.comment) + '</div></li>').join('') + '</ul></section>';
}

/** 상세의 첨부파일 목록(열기는 저장소 권한을 거쳐 새 창으로) */
export function attachmentsHtml(d) {
  const list = Array.isArray(d.attachments) ? d.attachments.filter((a) => a && a.path) : [];
  if (!list.length) return '';
  return '<section class="jh-detail__attach"><h3 class="jh-detail__h">첨부파일 <small>' + list.length + '개</small></h3><ul class="jh-attach">' + list.map((a) =>
    '<li class="jh-attach__item"><span class="jh-attach__name">📎 ' + esc(a.name || '파일') + '</span><span class="jh-attach__size">' + esc(fmtFileSize(a.size)) + '</span><span class="jh-attach__actions"><button type="button" class="jh-btn" data-variant="secondary" data-file="' + esc(a.path) + '">열기</button></span></li>').join('') + '</ul></section>';
}

/** ctx: { doc, me, loading, empty(빈 칸 안내), next(처리한 뒤 이어서 볼 결재 문서가 있음) } */
export function detailHtml(ctx) {
  const { doc: d, me } = ctx;
  if (ctx.loading) return '<div class="jh-empty">불러오는 중…</div>';
  if (!d) return '<div class="jh-empty">' + esc(ctx.empty || '왼쪽 목록에서 문서를 선택하세요.') + '</div>';
  const form = FORMS[d.dtype] || { rows: [] };
  const rows = form.rows.map(r => { const v = fmtValue(r, d); return v ? '<div class="jh-kv__row"><dt>' + esc(r.label) + '</dt><dd>' + v + '</dd></div>' : ''; }).join('');
  const notes = [];
  if (myTurn(d, me)) notes.push('<span class="jh-chip" data-tone="accent">내 차례</span>');
  else if (canProxy(d, me)) notes.push('<span class="jh-chip">대리 승인 가능</span>');
  if (legacyCurrentStep(d)) notes.push('<span class="jh-chip" data-tone="warn">계정 정보 없는 구 문서 · 관리자 확인 필요</span>');
  return '<article class="jh-detail">' +
    '<button type="button" class="jh-btn jh-detail__back" data-variant="ghost" data-back>← 목록</button>' +
    '<header class="jh-detail__head">' +
      '<div class="jh-detail__type">' + esc(TYPE_LABEL[d.dtype] || d.dtype) + '</div>' +
      '<h2 class="jh-detail__title">' + esc(docTitle(d) || '(제목 없음)') + '</h2>' +
      '<div class="jh-detail__meta">' + esc(d.authorName || '-') + (d.authorRank ? ' ' + esc(d.authorRank) : '') +
        (d.authorDept ? ' · ' + esc(d.authorDept) : '') + ' · ' + fmtDateTime(d._ms) + '</div>' +
      '<div class="jh-detail__state">' + badgeHtml(d.status, d) + notes.join('') + '</div>' +
    '</header>' +
    (d.status === 'rejected' && d.rejectReason ? '<div class="jh-alert" data-tone="danger" role="alert"><strong>반려 사유</strong><br>' + escMultiline(d.rejectReason) + '</div>' : '') +
    '<section class="jh-detail__body"><dl class="jh-kv">' + (rows || '<div class="jh-empty">표시할 내용이 없습니다.</div>') + '</dl></section>' +
    attachmentsHtml(d) + '<section class="jh-detail__line"><h3 class="jh-detail__h">결재선</h3>' + timelineHtml(d) + '</section>' + commentsHtml(d) +
    actionbarHtml(availableActions(d, me).map((a) => (ctx.next && a.key === 'approve' ? Object.assign({}, a, { label: a.label + '하고 다음 ›' }) : a))) +
  '</article>';
}
