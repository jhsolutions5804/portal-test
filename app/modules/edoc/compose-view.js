import { esc } from '../../core/ui.js?v=20261224y';
import { MAX_FILES, ACCEPT, fmtSize } from './attach-logic.js?v=20261224y';
import { isAnnualType } from './home-calc.js?v=20261224y';
import { COMPOSE_TYPES, composeType, fieldRows, emptyItem, isLocked, guideStatus, lineIssues, MAX_APPROVERS, MAX_CC } from './compose.js?v=20261224y';
import { SERVICE_ITEMS, OTHER_ITEMS, REC_KEYS, REC_LABEL, carCalcText, recKey } from '../../shared/car-cost.js?v=20261224y';

const uname = (ctx, uid) => { const u = ctx.byUid[uid]; return u ? esc(u.name) + (u.rank ? ' <small>' + esc(u.rank) + '</small>' : '') : '(알 수 없음)'; };

/** 새 문서 종류 고르기 */
export function chooserHtml(sel) {
  return '<div class="jh-form"><header class="jh-form__head"><h2 class="jh-form__title">새 문서</h2><p class="jh-form__sub">작성할 문서 종류를 고르세요.</p></header>' +
    '<div class="jh-doclist">' + COMPOSE_TYPES.map((t) =>
      '<button type="button" class="jh-docrow' + (sel === t.key ? ' is-selected' : '') + '"' + (sel === t.key ? ' aria-current="true"' : '') + ' data-new-type="' + esc(t.key) + '"><span class="jh-docrow__main"><span class="jh-docrow__title">' + esc(t.icon) + ' ' + esc(t.label) + '</span>' +
      '<span class="jh-docrow__meta">' + esc(t.desc) + '</span></span><span class="jh-docrow__side"><span class="jh-chip" data-tone="accent">작성</span></span></button>').join('') +
    '</div><div class="jh-form__foot"><button type="button" class="jh-btn" data-variant="ghost" data-act="cancel">닫기</button></div></div>';
}

/** 새 문서 분할 화면: 왼쪽에 문서 종류 목록(좁게, 고른 종류 표시), 오른쪽에 작성 화면. 폰에서는 고른 뒤 목록을 감추고 「종류 바꾸기」로 되돌아간다 */
export function newDocLayoutHtml(sel, rightHtml) {
  if (!sel) return '<div class="jh-newdoc jh-newdoc--pick"><div class="jh-card">' + chooserHtml('') + '</div></div>';   // 고르기 전: 종류만 크게 펼쳐 보인다(빈 칸을 두지 않는다)
  return '<div class="jh-newdoc"><aside class="jh-newdoc__side" aria-label="문서 종류"><div class="jh-card">' + chooserHtml(sel) + '</div></aside><div class="jh-newdoc__main">' + rightHtml + '</div></div>';
}

function control(f, v, errs, ctx) {
  const id = 'f-' + f.key; const val = v[f.key] == null ? '' : v[f.key];
  const common = ' id="' + id + '" data-input="' + esc(f.key) + '"' + (f.required ? ' aria-required="true"' : '');
  if (f.type === 'textarea') return '<textarea class="jh-textarea"' + common + ' placeholder="' + esc(f.ph || '') + '">' + esc(val) + '</textarea>';
  if (f.type === 'select') return '<select class="jh-select"' + common + '>' + f.opts.map((o) => '<option value="' + esc(o) + '"' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
  if (f.type === 'person') return '<select class="jh-select"' + common + '><option value="">대리인을 선택하세요</option>' + (ctx.users || []).filter((u) => u.uid !== ctx.me.uid && !/^guest/i.test(u.empNo || '')).map((u) => '<option value="' + esc(u.uid) + '"' + (u.uid === val ? ' selected' : '') + '>' + esc(u.name + (u.rank ? ' ' + u.rank : '') + (u.dept ? ' · ' + u.dept : '')) + '</option>').join('') + '</select>';
  if (f.type === 'vehicle') return '<select class="jh-select"' + common + '><option value="">차량을 선택하세요</option>' + (ctx.vehicles || []).map((x) => '<option value="' + esc(x.id) + '"' + (x.id === val ? ' selected' : '') + '>' + esc(x.name + (x.plate ? ' (' + x.plate + ')' : '')) + '</option>').join('') + '</select>' + ((ctx.vehicles || []).length ? '' : '<div class="jh-field__hint">등록된 차량이 없습니다. 총무 > 차량에서 관리자가 등록해야 선택할 수 있습니다.</div>');
  if (f.type === 'project') return '<select class="jh-select"' + common + '><option value="">프로젝트를 선택하세요</option>' + (f.allowCommon ? '<option value="common"' + (val === 'common' ? ' selected' : '') + '>공통 · 프로젝트 무관(본사 경비)</option>' : '') + (ctx.projects || []).map((p) => '<option value="' + esc(p.id) + '"' + (p.id === val ? ' selected' : '') + '>' + esc((p.code ? p.code + ' · ' : '') + p.name) + '</option>').join('') + '</select>';
  if (f.type === 'date') return '<input class="jh-input" type="date"' + common + ' value="' + esc(val) + '">';
  if (f.type === 'time') return '<input class="jh-input" type="time" step="600"' + common + ' value="' + esc(val) + '">';
  if (f.type === 'calc') return '<div class="jh-input jh-input--static" data-car-calc="' + esc(f.key) + '" aria-live="polite">' + esc(carCalcText(f.key, v)) + '</div>'; // 금액·주유량으로 자동 계산되는 표시 칸(입력 아님)
  if (f.type === 'number') return '<input class="jh-input" type="number" inputmode="decimal" step="' + esc(f.step || '0.5') + '" min="0"' + common + ' value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '">';
  if (f.type === 'money') return '<input class="jh-input" type="text" inputmode="numeric"' + common + ' value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '">';
  return '<input class="jh-input" type="text"' + common + ' value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '" maxlength="200">';
}
function fieldHtml(f, v, errs, ctx) {
  const e = errs[f.key];
  return '<div class="jh-field" data-field="' + esc(f.key) + '"' + (e ? ' data-invalid="true"' : '') + '>' +
    '<label class="jh-field__label" for="f-' + esc(f.key) + '">' + esc(f.label) + (f.required ? ' *' : '') + '</label>' + control(f, v, errs, ctx) +
    (f.hint ? '<span class="jh-field__hint">' + esc(f.hint) + '</span>' : '') + '<span class="jh-field__error">' + esc(e || '') + '</span></div>';
}
function itemsHtml(f, v, errs, ui) {
  if (f.variant === 'car') return carItemsHtml(f, v, errs, ui);
  const rows = v.items && v.items.length ? v.items : [];
  const itemErr = (i, k) => errs['items.' + i + '.' + k];
  const cell = (i, k, label, type, ph, val) => '<div class="jh-field"' + (itemErr(i, k) ? ' data-invalid="true"' : '') + '><label class="jh-field__label">' + label + '</label><input class="jh-input" type="' + type + '" data-item="' + i + '.' + k + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph) + '"' + (type === 'number' ? ' inputmode="decimal" min="0"' : '') + '><span class="jh-field__error">' + esc(itemErr(i, k) || '') + '</span></div>';
  return '<div class="jh-form__section" data-field="items"' + (errs.items ? ' data-invalid="true"' : '') + '><h3 class="jh-form__h">' + esc(f.label) + '</h3>' +
    rows.map((r, i) => '<div class="jh-form__section"><div class="jh-panel__head"><h3>품목 ' + (i + 1) + '</h3><button type="button" class="jh-iconbtn" data-remove-item="' + i + '" aria-label="품목 ' + (i + 1) + ' 삭제">×</button></div>' +
      '<div class="jh-form__row">' + cell(i, 'name', '품목명 *', 'text', '품목명', r.name) + cell(i, 'link', '참고 링크', 'text', 'https://', r.link) + '</div>' +
      '<div class="jh-form__row">' + cell(i, 'qty', '수량', 'number', '1', r.qty) + cell(i, 'unitPrice', '단가 (원)', 'number', '0', r.unitPrice) + '</div></div>').join('') +
    (errs.items ? '<div class="jh-field" data-invalid="true"><span class="jh-field__error">' + esc(errs.items) + '</span></div>' : '') +
    '<div><button type="button" class="jh-btn" data-variant="secondary" data-add-item' + (rows.length >= 20 ? ' disabled' : '') + '>+ 품목 추가</button></div></div>';
}
/** 운행일지의 정비·수리·기타 비용 항목 — 위쪽 「항목 선택」(정비 항목·기타 항목 탭)에서 항목 단추를 누르면 줄이 추가되고, 줄은 항목·금액·메모가 한 줄이다. 목록에 없으면 「직접 입력」. */
function carItemsHtml(f, v, errs, ui) {
  const rows = v.items && v.items.length ? v.items : [];
  const err = (i, k) => errs['items.' + i + '.' + k];
  const open = !(ui && ui.carOpen === false); const tab = ui && ui.carTab === 'other' ? 'other' : 'service';
  const picked = new Set(rows.map((r) => String(r.name || '').trim()).filter(Boolean));
  const list = tab === 'other' ? OTHER_ITEMS : SERVICE_ITEMS;
  const chips = list.map(([name, cycle]) => '<button type="button" class="jh-car-chip" data-car-pick="' + esc(name) + '" aria-pressed="' + picked.has(name) + '"' + (cycle ? ' title="교체 주기 ' + esc(cycle) + '"' : '') + '><span class="jh-car-chip__n">' + esc(name) + '</span>' + (cycle ? '<small>' + esc(cycle) + '</small>' : '') + '</button>').join('');
  const picker = '<div class="jh-car-picker"><button type="button" class="jh-btn" data-variant="ghost" data-car-toggle aria-expanded="' + open + '">' + (open ? '▾ 항목 선택 접기' : '▸ 항목 선택 열기') + '</button>' +
    (open ? '<div class="jh-segmented" role="group" aria-label="항목 종류"><button type="button" class="jh-segmented__item" data-car-tab="service" aria-pressed="' + (tab === 'service') + '">정비 항목</button><button type="button" class="jh-segmented__item" data-car-tab="other" aria-pressed="' + (tab === 'other') + '">기타 항목</button></div><div class="jh-car-chips">' + chips + '</div><span class="jh-field__hint">항목을 누르면 아래에 줄이 추가됩니다. 이미 있는 항목을 누르면 그 줄의 금액 칸으로 이동합니다.</span>' : '') + '</div>';
  const cell = (i, k, label, ph, val, extra) => '<div class="jh-field"' + (err(i, k) ? ' data-invalid="true"' : '') + '><label class="jh-field__label">' + label + '</label><input class="jh-input" type="text"' + (extra || '') + ' data-item="' + i + '.' + k + '" aria-label="항목 ' + (i + 1) + ' ' + esc(label.replace(/ \*$/, '')) + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph) + '" maxlength="100"><span class="jh-field__error">' + esc(err(i, k) || '') + '</span></div>';
  return '<div class="jh-form__section" data-field="items"' + (errs.items ? ' data-invalid="true"' : '') + '><h3 class="jh-form__h">' + esc(f.label) + '</h3>' + picker +
    '<div class="jh-car-rows">' + rows.map((r, i) => '<div class="jh-car-row">' + cell(i, 'name', '항목 *', '항목 이름', r.name, ' autocomplete="off"') + cell(i, 'amount', '금액 (원) *', '0', r.amount, ' inputmode="numeric"') + cell(i, 'memo', '메모', '교체 주기, 보증 여부 등', r.memo) +
      '<button type="button" class="jh-iconbtn" data-remove-item="' + i + '" aria-label="항목 ' + (i + 1) + ' 삭제">×</button></div>').join('') + '</div>' +
    (errs.items ? '<div class="jh-field" data-invalid="true"><span class="jh-field__error">' + esc(errs.items) + '</span></div>' : '') +
    '<div><button type="button" class="jh-btn" data-variant="secondary" data-add-item' + (rows.length >= 20 ? ' disabled' : '') + '>+ 직접 입력</button></div></div>';
}
/** 참여 프로젝트(칩)가 켜진 업무일지는 위쪽 "프로젝트" 칸을 없앤다 — 칩에서 가장 먼저 고른 프로젝트가 문서 제목의 대표 프로젝트(2026-11-09 대표님) */
function withoutMainProject(row) { const fs = row.fields.filter((f) => f.key !== 'pjtId'); return fs.length ? Object.assign({}, row, { fields: fs, cols: fs.length, layout: fs.length === 1 ? '' : row.layout }) : null; }
function fieldsBlock(type, v, errs, ctx, ui, partsOn, partsCell) {
  return fieldRows(type, v).map((row0) => {
    const row = partsOn && type === 'daily' && !row0.items ? withoutMainProject(row0) : row0; if (!row) return '';
    // 첫 줄: 작성일(왼쪽 좁게) + 오늘 참여한 프로젝트(오른쪽) — 프로젝트 칸을 없애고 날짜만 전체 폭으로 남던 빈 줄을 채운다(2026-11-09 대표님)
    if (partsCell && partsOn && type === 'daily' && row.fields.some((f) => f.key === 'date')) return '<div class="jh-form__row" data-cols="narrow-first">' + row.fields.map((f) => fieldHtml(f, v, errs, ctx)).join('') + partsCell + '</div>';
    if (row.items) return itemsHtml(row.fields[0], v, errs, ui);
    const rowHtml = '<div class="jh-form__row" data-cols="' + (row.layout || row.cols) + '">' + row.fields.map((f) => fieldHtml(f, v, errs, ctx)).join('') + '</div>';
  return row.layout === 'narrow-first-3' ? '<div class="jh-form__rowbox">' + rowHtml + '</div>' : rowHtml; // 세 칸 줄은 상자의 폭(화면 폭이 아님)으로 배치를 정한다 — 왼쪽 목록이 있는 분할 화면에서는 폼 칸이 화면보다 훨씬 좁다
  }).join('');
}

/** 검색 결과 목록 — 입력창과 따로 갱신한다(입력 중인 한글이 끊기지 않게) */
export function suggestHtml(line, ctx, ui) {
  const q = (ui && ui.search) || ''; const picked = ui && ui.picked;
  const taken = new Set([ctx.me.uid].concat(line.approvers, line.cc));
  const cands = q ? ctx.users.filter((u) => !taken.has(u.uid) && (u.name.indexOf(q) !== -1 || (u.dept || '').indexOf(q) !== -1)).slice(0, 8) : [];
  return cands.length ? '<ul class="jh-suggest" role="listbox">' + cands.map((u) => '<li class="jh-suggest__item" role="option" data-pick="' + esc(u.uid) + '" aria-selected="' + (u.uid === picked) + '"><span>' + esc(u.name) + ' <small>' + esc(u.rank) + '</small></span><span>' + esc(u.dept) + '</span></li>').join('') + '</ul>'
    : (q ? '<div class="jh-field__hint">검색 결과가 없습니다.</div>' : '');
}
export function lineEditorHtml(line, ctx, ui) {
  const me = ctx.me; const gs = guideStatus(line, ctx);
  const issues = lineIssues(line, ctx); const selfOk = ctx.selfApprove === true;
  const approverItems = line.approvers.map((uid, i) => {
    const locked = isLocked(uid, ctx);
    return '<li class="jh-line-item" data-kind="approver" data-uid="' + esc(uid) + '"' + (locked ? ' data-locked="true"' : '') + '>' +
      '<span class="jh-line-item__handle" aria-hidden="true">⋮⋮</span><span class="jh-line-item__order">결재' + (line.approvers.length > 1 ? (i + 1) : '') + '</span>' +
      '<span class="jh-line-item__name">' + uname(ctx, uid) + '</span>' + (locked ? '<span class="jh-line-item__tag">' + (ctx.lead && uid === ctx.lead ? '팀장 고정' : '필수') + '</span>' : '') +
      '<span class="jh-line-item__actions">' +
        '<button type="button" class="jh-iconbtn" data-move="' + esc(uid) + ':-1" aria-label="위로"' + (i === 0 || (ctx.lead && (uid === ctx.lead || line.approvers[i - 1] === ctx.lead)) ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="jh-iconbtn" data-move="' + esc(uid) + ':1" aria-label="아래로"' + (i === line.approvers.length - 1 || (ctx.lead && uid === ctx.lead) ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="jh-iconbtn" data-remove="' + esc(uid) + '" aria-label="빼기"' + (locked ? ' disabled' : '') + '>×</button></span></li>';
  }).join('');
  const ccItems = line.cc.map((uid) => { const dep = !!ctx.deputy && uid === ctx.deputy;
    return '<li class="jh-line-item" data-kind="cc" data-uid="' + esc(uid) + '"' + (dep ? ' data-locked="true"' : '') + '><span class="jh-line-item__order">참조</span><span class="jh-line-item__name">' + uname(ctx, uid) + '</span><span class="jh-line-item__tag">' + (dep ? '업무대리' : '열람') + '</span>' +
    '<span class="jh-line-item__actions"><button type="button" class="jh-iconbtn" data-remove="' + esc(uid) + '" aria-label="빼기"' + (dep ? ' disabled' : '') + '>×</button></span></li>'; }).join('');
  const q = (ui && ui.search) || '';
  const picked = ui && ui.picked;
  const guide = gs.hasGuide ? '<div class="jh-guide"' + (gs.matches ? '' : ' data-diff="true"') + '><div class="jh-guide__title">권장 결재선</div><div class="jh-guide__line">' +
      gs.names.map((n, i) => (i ? '<span class="jh-guide__arrow" aria-hidden="true">→</span>' : '') + '<span class="jh-guide__step">' + esc(n) + '</span>').join('') + '</div>' +
      (gs.note ? '<p class="jh-guide__note">' + esc(gs.note) + '</p>' : '') +
      '<p class="jh-guide__diff">현재 결재선이 권장과 다릅니다. (차단되지는 않습니다)</p>' +
      (gs.matches ? '' : '<div><button type="button" class="jh-btn" data-variant="secondary" data-act="apply-guide">권장대로 적용</button></div>') + '</div>' : '';
  return '<div class="jh-line-editor">' + (selfOk ? '<div class="jh-alert" data-tone="info" role="status">내가 작성하는 문서는 <strong>결재선 없이 바로 확정</strong>됩니다. 알려야 할 사람만 참조로 추가하세요.</div>' : '') + (ctx.lead ? '<div class="jh-alert" data-tone="info" role="status">이 문서는 <strong>팀장 결재 → 대표 결재</strong> 순서로 고정됩니다. 팀장(' + uname(ctx, ctx.lead) + ')은 뺄 수 없습니다.</div>' : '') + '<ol class="jh-line-editor__list">' +
      '<li class="jh-line-item" data-kind="author"><span class="jh-line-item__order">작성</span><span class="jh-line-item__name">' + esc(me.name) + (me.rank ? ' <small>' + esc(me.rank) + '</small>' : '') + '</span><span class="jh-line-item__tag">작성자</span></li>' +
      approverItems + ccItems + '</ol>' +
    '<div class="jh-line-editor__add"><input class="jh-input" type="search" data-line-search placeholder="이름 또는 부서로 직원 검색" value="' + esc(q) + '" aria-label="결재선에 추가할 직원 검색" autocomplete="off">' +
      (selfOk ? '' : '<button type="button" class="jh-btn" data-variant="secondary" data-add="approver"' + (picked && line.approvers.length < MAX_APPROVERS ? '' : ' disabled') + '>결재자로 추가</button>') +
      '<button type="button" class="jh-btn" data-variant="secondary" data-add="cc"' + (picked && line.cc.length < MAX_CC ? '' : ' disabled') + '>참조로 추가</button></div>' +
    '<div data-suggest-box>' + suggestHtml(line, ctx, ui) + '</div>' +
    (ui && ui.lineError ? '<div class="jh-alert" data-tone="danger" role="alert">' + esc(ui.lineError) + '</div>' : '') +
    (issues.length ? '<div class="jh-alert" data-tone="warn" role="alert">' + issues.map(esc).join('<br>') + '</div>' : '') + (selfOk ? '' : guide) + '</div>';
}

/** 연차 신청 화면의 잔여 연차 안내 — 신청 일수를 넣으면 신청 후 잔여를 바로 보여 준다(막지는 않음) */
export function balanceHintHtml(b, req, type) {
  if (!b) return '';
  if (!isAnnualType(type)) return '<div class="jh-alert" data-tone="info">이 휴가는 연차에서 차감되지 않습니다.</div>';
  const n = Number(req) || 0; const after = b.remain - n; const over = n > 0 && after < 0;
  return '<div class="jh-alert" data-tone="' + (over ? 'warn' : 'info') + '" role="status">내 연차 — 부여 ' + b.granted + '일 · 사용 ' + b.used + '일 · 잔여 ' + b.remain + '일' +
    (n > 0 ? ' · 이번 신청 ' + n + '일 → 신청 후 잔여 ' + Math.max(after, 0) + '일' : '') + (over ? '. 잔여 연차를 ' + (-after) + '일 초과합니다. 사유에 이유를 적어 주세요.' : '') + '</div>';
}

/** 근태 기록 수정 요청 화면의 안내: 계산된 근무시간 + 그 날의 현재 기록 */
export function attendHintHtml(a) {
  if (!a) return '';
  const cur = a.current ? '현재 기록: ' + (a.current.checkIn || '--:--') + ' ~ ' + (a.current.checkOut || '--:--') + ' (' + (Number(a.current.workHours) || 0).toFixed(1) + 'h) — 승인되면 이 값이 요청 내용으로 바뀝니다.' : (a.date ? '그 날짜에는 기록이 없습니다. 승인되면 새로 만들어집니다.' : '');
  const hrs = a.hours != null ? '요청 근무시간 ' + a.hours.toFixed(1) + 'h (식사 1시간 + 4시간마다 30분 제외 · 5시간 이하는 제외 안 함, 시각은 10분 단위로 맞춰집니다)' : '';
  if (!cur && !hrs) return '';
  return '<div class="jh-alert" data-tone="info" role="status">' + [hrs, cur].filter(Boolean).map(esc).join('<br>') + '</div>';
}

/** 첨부파일 영역: 붙은 파일, 올리는 중인 파일(진행률), 오류 */
export function attachHtml(s) {
  const files = s.files || []; const up = s.uploading || []; const full = files.length + up.length >= MAX_FILES;
  const rows = files.map((f) => '<li class="jh-attach__item" data-file-id="' + esc(f.id) + '"><span class="jh-attach__name">📎 ' + esc(f.name) + '</span><span class="jh-attach__size">' + esc(fmtSize(f.size)) + '</span>' +
    '<span class="jh-attach__actions"><button type="button" class="jh-iconbtn" data-attach-open="' + esc(f.path) + '" aria-label="열기">↗</button><button type="button" class="jh-iconbtn" data-attach-remove="' + esc(f.id) + '" aria-label="지우기"' + (s.busy ? ' disabled' : '') + '>×</button></span></li>').join('') +
    up.map((u) => '<li class="jh-attach__item" data-uploading="true"><span class="jh-attach__name">⏳ ' + esc(u.name) + '</span><span class="jh-attach__size">' + esc(String(u.pct)) + '%</span></li>').join('');
  return '<h3 class="jh-form__h">첨부파일 <small>' + files.length + '/' + MAX_FILES + '</small></h3>' +
    (rows ? '<ul class="jh-attach">' + rows + '</ul>' : '<p class="jh-field__hint">증빙 자료가 있으면 붙여 주세요. (선택)</p>') +
    '<div class="jh-attach__add"><input type="file" id="edoc-file-input" data-attach-input multiple accept="' + esc(ACCEPT) + '" hidden>' +
    '<button type="button" class="jh-btn" data-variant="secondary" data-attach-pick' + (full || s.busy || up.length ? ' disabled' : '') + '>＋ 파일 붙이기</button>' +
    '<span class="jh-field__hint">파일당 10MB · 최대 ' + MAX_FILES + '개 · PDF·이미지·오피스·한글·압축·텍스트</span></div>' +
    (s.attachError ? '<div class="jh-alert" data-tone="danger" role="alert">' + esc(s.attachError) + '</div>' : '');
}

/** 업무일지 "오늘 참여한 프로젝트" 칩 구역 — 직원이 하루에 참여한 프로젝트를 고른다(내근이어도 선택, 프로젝트와 무관하면 "공통" 단독). 둘 이상이면 서버가 계산한 기본 비율(그날 일용직 공수 비율, 없으면 균등)을 보여 주고, 쏠린 날만 직접 % 입력.
 * s = { type, values: { parts }, errors, ctx: { projects }, partsUi: { custom, texts, preview, previewError }, busy }. 업무일지가 아니면 빈 문자열 */
const pctText = (bp) => { const n = Math.round(Number(bp) / 10) / 10; return (isFinite(n) ? n : 0) + '%'; };
export function partsHtml(s) {
  if (!s || s.type !== 'daily') return '';
  const ctx = s.ctx || {}; const projects = Array.isArray(ctx.projects) ? ctx.projects : []; const ui = s.partsUi || {}; const dis = s.busy ? ' disabled' : '';
  const sel = (Array.isArray(s.values && s.values.parts) ? s.values.parts : []).map((p) => String(p && p.pjt || '')).filter(Boolean);
  const labelOf = (id) => { if (id === 'common') return '공통'; const p = projects.find((x) => x.id === id); return p ? (p.code ? p.code + ' · ' : '') + p.name : id; };
  const chip = (id) => { const on = sel.indexOf(id) !== -1; return '<button type="button" class="jh-btn jh-parts__chip"' + (on ? ' data-variant="secondary"' : '') + ' data-part="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + dis + '>' + esc(labelOf(id)) + '</button>'; };
  const multi = sel.length >= 2; let detail = '';
  if (multi) {
    const custom = ui.custom === true; const texts = ui.texts || {};
    const toggle = '<button type="button" class="jh-btn jh-parts__custom" data-variant="ghost" data-parts-custom="1" aria-pressed="' + (custom ? 'true' : 'false') + '"' + dis + '>직접 비율 입력</button>';
    if (custom) detail = '<div class="jh-parts__ratio">' + sel.map((id) => '<label class="jh-parts__row"><span class="jh-parts__name">' + esc(labelOf(id)) + '</span><input class="jh-input jh-parts__input" type="text" inputmode="decimal" data-parts-ratio-input="' + esc(id) + '" value="' + esc(texts[id] == null ? '' : texts[id]) + '" aria-label="' + esc(labelOf(id)) + ' 비율(%)"' + dis + '><span class="jh-parts__unit">%</span></label>').join('') + '<span class="jh-field__hint jh-parts__sum">합계 100%가 되어야 합니다. 쏠린 날만 직접 입력하세요.</span></div>' + toggle;
    else {
      const pv = ui.preview && Array.isArray(ui.preview.projects) ? ui.preview : null;
      const rows = pv ? pv.projects.map((r) => '<span class="jh-parts__line">' + esc(labelOf(r.pjt)) + ' ' + esc(pctText(r.bp)) + '</span>').join('') + '<span class="jh-field__hint">' + (pv.basis === 'manday' ? '그날 일용직 공수 비율로 나눴습니다.' : '일용직 공수가 없거나 일부만 있어 균등하게 나눴습니다.') + '</span>' : '<span class="jh-field__hint">' + (ui.previewError ? esc(ui.previewError) : '비율을 계산하는 중입니다.') + '</span>';
      detail = '<div class="jh-parts__ratio" data-parts-ratio>' + rows + '</div>' + toggle;
    }
  }
  const err = s.errors && s.errors.parts ? String(s.errors.parts) : '';
  return '<div class="jh-field jh-parts" data-parts' + (err ? ' data-invalid="true"' : '') + '><span class="jh-field__label">오늘 참여한 프로젝트 *</span><div class="jh-parts__chips" role="group" aria-label="오늘 참여한 프로젝트">' + projects.map((p) => chip(p.id)).join('') + chip('common') + '</div>'
    + '<span class="jh-field__hint">내근이어도 선택합니다. 프로젝트와 무관하면 "공통". 여럿이면 그날 일용직 공수 비율로 나뉩니다. 문서 제목에는 가장 먼저 고른 프로젝트가 쓰입니다.</span>' + detail + (err ? '<span class="jh-field__error" role="alert">' + esc(err) + '</span>' : '') + '</div>';
}
export function composeHtml(s) {
  const { type, values, errors, ctx, edit, rejectReason } = s; const t = composeType(type);
  const kind = type === 'spend' ? '<div class="jh-form__section"><div class="jh-segmented" role="group" aria-label="구분">' +
      ['purchase:구매품의', 'expense:지출결의'].map((x) => { const [k, l] = x.split(':'); return '<button type="button" class="jh-segmented__item" data-kind="' + k + '" aria-pressed="' + (values.kind === k) + '"' + (edit && values.kind !== k ? ' disabled' : '') + '>' + l + '</button>'; }).join('') +
      '</div>' + (edit ? '<span class="jh-field__hint">작성한 문서의 구분은 바꿀 수 없습니다.</span>' : '') + '</div>' : '';
  const rk = recKey(values.rec);
  const rec = type === 'drive' ? '<div class="jh-form__section"><div class="jh-segmented" role="group" aria-label="기록 종류">' +
    REC_KEYS.map((k) => '<button type="button" class="jh-segmented__item" data-rec="' + k + '" aria-pressed="' + (rk === k) + '"' + (edit && rk !== k ? ' disabled' : '') + '>' + esc(REC_LABEL[k]) + '</button>').join('') +
    '</div><span class="jh-field__hint">' + (edit ? '작성한 기록의 종류는 바꿀 수 없습니다.' : '운행·주유·정비·수리·기타 비용을 한곳에 기록합니다. 주유와 정비는 운행기록부(주행거리·업무사용비율)에 섞이지 않고, 총무의 「차량 비용」에 금액과 연비로 모입니다.') + '</span></div>' : '';
  return '<form class="jh-form jh-compose" data-compose="' + esc(type) + '" novalidate autocomplete="off">' +
    '<header class="jh-form__head"><h2 class="jh-form__title">' + esc(t ? t.label : '') + (edit ? ' 수정' : ' 작성') + '</h2><p class="jh-form__sub">작성자: ' + esc(ctx.me.name) + (ctx.me.rank ? ' ' + esc(ctx.me.rank) : '') + (ctx.me.dept ? ' · ' + esc(ctx.me.dept) : '') + '</p>' + (edit ? '' : '<button type="button" class="jh-btn jh-compose__types" data-variant="ghost" data-act="types">‹ 종류 바꾸기</button>') + '</header><div class="jh-compose__cols"><div class="jh-compose__main">' +
    (rejectReason ? '<div class="jh-alert" data-tone="danger" role="alert"><strong>반려 사유</strong><br>' + esc(rejectReason).replace(/\n/g, '<br>') + '</div>' : '') +
    kind + rec + '<section class="jh-form__section"><h3 class="jh-form__h">내용</h3>' + fieldsBlock(type, values, errors || {}, ctx, s.ui, s.partsOn === true, type === 'daily' && s.partsOn === true ? '<div id="edoc-parts">' + partsHtml(s) + '</div>' : '') + (type === 'leave' ? '<div id="edoc-balance" aria-live="polite">' + balanceHintHtml(s.balance, values.days, values.leaveType) + '</div>' : '') + (type === 'attend' ? '<div id="edoc-attend-hint" aria-live="polite">' + attendHintHtml(s.attend) + '</div>' : '') + '</section></div><div class="jh-compose__side">' +
  '<section class="jh-form__section" id="edoc-attach">' + attachHtml(s) + '</section>' +
    (s.type === 'drive' ? '<section class="jh-form__section"><div class="jh-alert" data-tone="info" role="status">결재 없이 <strong>기록하기</strong>를 누르면 바로 기록됩니다. ' + (rk === 'trip' ? '총무가 모든 사람의 운행일지를 시간 순으로 모아 봅니다.' : '총무 → 운행일지의 <strong>차량 비용</strong>에서 월별 금액과 연비를 모아 봅니다.') + '</div></section>' : '<section class="jh-form__section" id="edoc-line-section"><h3 class="jh-form__h">결재선</h3>' + lineEditorHtml(s.line, ctx, s.ui) + '</section>') + '</div></div>' +
    (s.formError ? '<div class="jh-alert" data-tone="danger" role="alert" id="edoc-form-error">' + esc(s.formError) + '</div>' : '') +
    '<div class="jh-form__foot"><button type="button" class="jh-btn" data-variant="ghost" data-act="cancel">취소</button>' +
      '<button type="button" class="jh-btn" data-act="save"' + (s.busy ? ' disabled' : '') + '>임시저장</button>' +
      '<button type="button" class="jh-btn" data-variant="primary" data-act="submit"' + (s.busy ? ' disabled' : '') + '>' + (s.busy ? '처리 중…' : (s.type === 'drive' ? '기록하기' : '결재 상신')) + '</button></div></form>';
}
export { emptyItem };

/** 상세 하단 처리 버튼 줄 */
export function actionbarHtml(actions) {
  if (!actions.length) return '';
  const grp = (g) => actions.filter((a) => a.group === g).map((a) => '<button type="button" class="jh-btn" data-variant="' + a.variant + '" data-do="' + a.key + '">' + esc(a.label) + '</button>').join('');
  return '<div class="jh-actionbar"><div class="jh-actionbar__primary">' + grp('primary') + '</div><div class="jh-actionbar__danger">' + grp('danger') + '</div><div class="jh-actionbar__secondary">' + grp('secondary') + '</div></div>';
}
