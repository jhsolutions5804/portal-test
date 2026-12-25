import { esc } from '../../core/ui.js?v=20261225a';
import { COMP_ROLES, VIEW_ROLE, compGroups } from './logic.js?v=20261225a';
const card = (title, body, right) => '<section class="jh-card"><div class="jh-panel__head"><h3>' + esc(title) + '</h3>' + (right || '') + '</div>' + body + '</section>';
const roleChips = (c, view) => COMP_ROLES.filter(([k]) => c[k] && k !== VIEW_ROLE[view] && (k === 'roleSupplier' || !c.roleSupplier)).map(([k, l]) => '<span class="jh-plan__chip" data-role="' + k + '">' + esc(l) + ' 겸함</span>').join(' ');
const compRow = (view) => (c) => '<button type="button" class="jh-plan__row" data-pc-open="' + esc(c.id) + '"><span class="jh-plan__main"><span class="jh-plan__line"><strong>' + esc(c.company || '-') + '</strong>' + roleChips(c, view) + '</span><span class="jh-field__hint">' + esc([c.ceo ? '대표 ' + c.ceo : '', c.bizno || '', c.tel || ''].filter(Boolean).join(' · ')) + '</span></span><span class="jh-field__hint">수정 ›</span></button>';
const group = (title, list, emptyText, view) => '<div class="jh-plan__group"><div class="jh-plan__gtitle">' + esc(title) + ' <span class="jh-field__hint">' + list.length + '</span></div>' + (list.length ? list.map(compRow(view)).join('') : '<div class="jh-empty">' + esc(emptyText) + '</div>') + '</div>';
export const VIEW_TITLE = { clients: '도급사', partners: '협력사', own: '우리 회사' };
const VIEW_HINT = { clients: '우리에게 일을 준 원도급사입니다. 견적서와 청구서를 받는 곳으로 고를 수 있습니다.', partners: '우리가 일을 맡긴 하도급사입니다. 위탁 계약서와 지급예정서를 받는 곳으로 고를 수 있습니다.', own: '문서를 보내는 우리 회사입니다. 도급사·협력사 목록에는 나오지 않습니다.' };
/** 구분 확인 필요(협력사 화면): 지급예정서를 받았는데 구분이 맞지 않는 업체. 버튼을 누르고 확인해야 바뀐다 */
const reviewHtml = (list) => '<div class="jh-plan__group"><div class="jh-alert" data-tone="warn" role="status"><strong>구분 확인 필요 ' + list.length + '곳</strong> — 지급예정서를 받은 적이 있지만 협력사로 정리되지 않은 업체입니다. 정리하기 전에도 지급예정서는 발행할 수 있습니다.</div>'
  + list.map((r) => '<div class="jh-plan__party"><div class="jh-plan__bar"><span class="jh-plan__main"><strong>' + esc(r.company.company || '-') + '</strong><span class="jh-field__hint">' + esc('지급예정서 ' + r.paid + '건 · ' + (r.both ? '견적·청구 이력도 있어 도급사와 협력사를 함께 하는 곳' : r.company.roleVendor ? '도급사로도 표시되어 있지만 견적·청구 이력 없음' : '협력사로 지정되지 않음')) + '</span></span><span class="jh-plan__line"><button type="button" class="jh-btn" data-variant="ghost" data-pc-open="' + esc(r.company.id) + '">직접 수정</button><button type="button" class="jh-btn" data-variant="secondary" data-pc-fix="' + esc(r.company.id) + '">' + (r.both ? '도급사·협력사로 지정' : '협력사로 지정') + '</button></span></div></div>').join('') + '</div>';
/** 업체 목록. st.view: 'clients'(도급사·구분 미지정) | 'partners'(협력사·구분 확인 필요) | 'own'(우리 회사) */
export function companiesListHtml(st) {
  const v = st.view; const g = compGroups(st.companies, v); const review = v === 'partners' ? st.review || [] : [];
  const head = '<div class="jh-plan__bar"><button type="button" class="jh-btn" data-variant="primary" data-pc-act="new">+ ' + VIEW_TITLE[v] + ' 등록</button>' + (v === 'clients' ? '<button type="button" class="jh-btn" data-variant="secondary" data-pc-act="own">우리 회사 관리</button>' : '') + '</div><div class="jh-field__hint">' + VIEW_HINT[v] + '</div>'
    + (v === 'partners' && st.reviewErr ? '<div class="jh-alert" data-tone="warn" role="status">문서 이력을 불러오지 못해 구분 확인이 필요한 업체를 표시하지 못했습니다.</div>' : '');
  const body = v === 'partners' ? (review.length ? reviewHtml(review) : '') + group('협력사 (하도급사)', g.vendors, '등록된 협력사가 없습니다.', v)
    : v === 'own' ? group('우리 회사', g.own, '등록된 우리 회사가 없습니다.', v)
      : group('도급사 (원도급사)', g.cli, '등록된 도급사가 없습니다.', v) + (g.none.length ? group('구분 미지정', g.none, '', v) : '');
  return '<div class="jh-plan">' + (v === 'own' ? '<div class="jh-plan__bar"><button type="button" class="jh-btn" data-variant="ghost" data-pc-act="clients">← 도급사</button></div>' : '') + card(VIEW_TITLE[v], '<div class="jh-plan__pad">' + head + body + '</div>') + '</div>';
}
const fld = (label, inner, hint) => '<div class="jh-field"><label class="jh-field__label">' + esc(label) + '</label>' + inner + (hint ? '<div class="jh-field__hint">' + esc(hint) + '</div>' : '') + '</div>';
const inp = (key, val, attr) => '<input class="jh-input" data-pc-f="' + key + '" value="' + esc(val == null ? '' : val) + '" ' + (attr || '') + '>';
/** 업체 등록·수정 폼. st.form(compToForm), st.sel(수정 중인 문서 id 또는 '') */
export function companyFormHtml(st) {
  const f = st.form; const edit = !!st.sel;
  const roles = COMP_ROLES.map(([k, l, h]) => '<label class="jh-plan__check"><input type="checkbox" data-pc-role="' + k + '"' + (f[k] ? ' checked' : '') + '> <span><strong>' + esc(l) + '</strong> <span class="jh-field__hint">' + esc(h) + '</span></span></label>').join('');
  const cts = f.contacts.map((t, i) => '<div class="jh-plan__ct"><input class="jh-input" placeholder="이름" data-pc-ct="' + i + ':name" value="' + esc(t.name) + '"><input class="jh-input" placeholder="전화번호" inputmode="tel" data-pc-ct="' + i + ':tel" value="' + esc(t.tel) + '"><input class="jh-input" placeholder="이메일" data-pc-ct="' + i + ':email" value="' + esc(t.email) + '"><button type="button" class="jh-btn" data-variant="ghost" data-pc-ctdel="' + i + '" aria-label="담당자 삭제">✕</button></div>').join('');
  const body = '<div class="jh-plan__pad">' + fld('회사명', inp('company', f.company)) + fld('구분 (도급사와 협력사를 함께 하는 곳은 둘 다 선택)', '<div class="jh-plan__checks">' + roles + '</div>') + '<div class="jh-plan__grid">' + fld('대표자', inp('ceo', f.ceo)) + fld('사업자번호', inp('bizno', f.bizno)) + '</div>' + fld('주소', inp('address', f.address))
    + '<div class="jh-field"><div class="jh-plan__bar"><label class="jh-field__label">담당자</label><button type="button" class="jh-btn" data-variant="ghost" data-pc-act="ct-add">+ 담당자 추가</button></div>' + cts + '<div class="jh-field__hint">담당자를 등록하면 견적서·정산서를 쓸 때 업체 선택 후 담당자를 선택할 수 있습니다.</div></div>'
    + '<div class="jh-plan__bar">' + (edit ? '<button type="button" class="jh-btn" data-variant="danger" data-pc-act="del">삭제</button>' : '') + '<button type="button" class="jh-btn" data-variant="ghost" data-pc-act="cancel">취소</button><button type="button" class="jh-btn" data-variant="primary" data-pc-act="save">저장</button></div></div>';
  return '<div class="jh-plan"><div class="jh-plan__bar"><button type="button" class="jh-btn" data-variant="ghost" data-pc-act="cancel">← ' + (VIEW_TITLE[st.view] || '업체') + ' 목록</button></div>' + card(edit ? '업체 수정' : '업체 등록', body) + '</div>';
}
