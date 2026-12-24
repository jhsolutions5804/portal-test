/* 영업기획 — 순수 규칙(화면·네트워크 없이 시험 가능). 구포털 기획(gihoek)의 규칙을 그대로 옮긴다.
 * 업체 구분(대표님 2026-12-24): 도급사(roleClient) = 우리에게 일을 준 원도급사 — 견적서·청구서를 받는다 / 협력사(roleVendor) = 우리가 일을 맡긴 하도급사 — 위탁 계약서·지급예정서를 받는다 / 우리 회사(roleSupplier) = 문서를 보내는 회사.
 * 저장 필드 이름은 구포털과 같게 둔다. 우리 회사는 다른 표시가 함께 있어도 도급사·협력사로 보지 않는다(이엔지·솔루션 사이 정산은 재무회계 '이엔지 정산'에서만 다룬다). */
export const kstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

/** 전화번호 입력 정리(구포털 fmtTel 그대로): 숫자만 남겨 3-3-4 / 3-4-4 모양으로 */
export function fmtTel(v) {
  const d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.length <= 3) return d; if (d.length <= 6) return d.slice(0, 3) + '-' + d.slice(3); if (d.length <= 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7, 11);
}
/** 입력칸을 떠날 때(구포털 fmtTelBlur): 0으로 시작하지 않는 8자리는 휴대폰 앞자리 010 을 붙인다 */
export function fmtTelBlur(v) { let d = String(v == null ? '' : v).replace(/\D/g, ''); if (d.length === 8 && d[0] !== '0') d = '010' + d; return fmtTel(d); }

export const COMP_ROLES = [['roleClient', '도급사', '우리에게 일을 준 원도급사 — 견적서·청구서'], ['roleVendor', '협력사', '우리가 일을 맡긴 하도급사 — 위탁 계약서·지급예정서'], ['roleSupplier', '우리 회사', '문서를 보내는 회사 — 도급사·협력사 목록에는 나오지 않음']];
/** 화면(st.view) → 새 업체를 등록할 때 켜 둘 구분 */
export const VIEW_ROLE = { clients: 'roleClient', partners: 'roleVendor', own: 'roleSupplier' };
export const isOwnCompany = (c) => !!(c && c.roleSupplier);
export const isClientCompany = (c) => !!(c && c.roleClient && !c.roleSupplier);
export const isVendorCompany = (c) => !!(c && c.roleVendor && !c.roleSupplier);
const byName = (a, b) => String(a.company || '').localeCompare(String(b.company || ''), 'ko');
/** 업체별 문서 이력(폐기 제외): paid = 받은 지급예정서 수, asClient = 견적서·청구서를 받은 적이 있는지 */
export function companyHistory(settlements, estimates) {
  const paid = new Map(); const asClient = new Set();
  (settlements || []).forEach((s) => { if (!s || !s.recipientId || s.status === 'void') return; if (s.docType === 'payment') paid.set(s.recipientId, (paid.get(s.recipientId) || 0) + 1); else if (s.docType === 'invoice') asClient.add(s.recipientId); });
  (estimates || []).forEach((e) => { if (e && e.clientId && e.status !== 'void') asClient.add(e.clientId); });
  return { paid, asClient };
}
/** 구분 확인이 필요한 업체: 지급예정서를 받았는데 ① 협력사가 아니거나 ② 견적·청구 이력이 없는데 도급사로도 표시된 곳(예전에는 거래처로 표시해야만 지급할 수 있었다). 바꿀 값(patch)은 화면에서 확인을 받은 뒤에만 저장한다 */
export function roleReview(companies, settlements, estimates) {
  const h = companyHistory(settlements, estimates);
  return (companies || []).filter((c) => !isOwnCompany(c) && h.paid.has(c.id) && (!c.roleVendor || (c.roleClient && !h.asClient.has(c.id)))).sort(byName)
    .map((c) => ({ company: c, paid: h.paid.get(c.id), both: h.asClient.has(c.id), patch: { roleVendor: true, roleClient: h.asClient.has(c.id) } }));
}
/** 지급예정서를 받을 수 있는 곳: 협력사 + 전에 지급예정서를 받았지만 아직 협력사로 지정하지 않은 곳(지급 업무가 끊기지 않게) */
export function payees(companies, settlements) {
  const { paid } = companyHistory(settlements, []); const list = (companies || []).slice().sort(byName);
  return list.filter(isVendorCompany).concat(list.filter((c) => !isOwnCompany(c) && !c.roleVendor && paid.has(c.id)));
}
/** 고르는 목록에 지금 저장된 업체가 없으면(구분을 바꾼 옛 문서) 그 업체를 덧붙인다 — 화면이 빈 값으로 보이지 않게 */
export function keepSelected(list, id, companies) { const c = id && !list.some((x) => x.id === id) ? (companies || []).find((x) => x.id === id) : null; return c ? list.concat([c]) : list; }
export const MAX_CONTACTS = 20;
export const compNew = () => ({ company: '', roleSupplier: false, roleClient: false, roleVendor: false, ceo: '', bizno: '', address: '', contacts: [] });
export const compToForm = (c) => { const x = c || {}; return { company: x.company || '', roleSupplier: !!x.roleSupplier, roleClient: !!x.roleClient, roleVendor: !!x.roleVendor, ceo: x.ceo || '', bizno: x.bizno || '', address: x.address || '', contacts: (x.contacts || []).map((t) => ({ name: (t && t.name) || '', tel: (t && t.tel) || '', email: (t && t.email) || '' })) }; };
export const contactsClean = (list) => (list || []).filter((t) => t && (t.name || t.tel || t.email)).map((t) => ({ name: String(t.name || '').trim(), tel: String(t.tel || '').trim(), email: String(t.email || '').trim() }));

/** 목록 묶음(이름 가나다순): 도급사 화면은 도급사와 구분 미지정, 협력사 화면은 협력사, 우리 회사 화면은 우리 회사만 */
export function compGroups(list, view) {
  const sorted = (list || []).slice().sort(byName);
  if (view === 'partners') return { vendors: sorted.filter(isVendorCompany) };
  if (view === 'own') return { own: sorted.filter(isOwnCompany) };
  return { cli: sorted.filter(isClientCompany), none: sorted.filter((c) => !c.roleSupplier && !c.roleClient && !c.roleVendor) };
}
/** 저장 검사. 구포털 saveComp 와 같은 규칙: 회사명 필수, 역할이 하나도 없으면 확인(warnings), 비어 있는 담당자 줄은 버림. id 는 기존 것 또는 'co_' + 시각 */
export function compBuild(form, opt) {
  const f = form || {}; const o = opt || {}; const errors = []; const warnings = []; const T = (v, max, label) => { const s = String(v == null ? '' : v).trim(); if (s.length > max) errors.push(label + '은(는) ' + max + '자 이내로 입력해 주세요.'); return s; };
  const company = T(f.company, 100, '회사명'); if (!company) errors.push('회사명을 입력하세요.');
  const roleSupplier = !!f.roleSupplier, roleClient = !!f.roleClient, roleVendor = !!f.roleVendor;
  if (!roleSupplier && !roleClient && !roleVendor) warnings.push('구분이 지정되지 않았습니다. 그래도 저장할까요?\n(견적서·정산서에서 고를 수 없습니다)');
  const contacts = contactsClean(f.contacts); if (contacts.length > MAX_CONTACTS) errors.push('담당자는 ' + MAX_CONTACTS + '명까지 등록할 수 있습니다.'); contacts.forEach((t) => { if (t.name.length > 40 || t.tel.length > 20 || t.email.length > 80) errors.push('담당자 정보가 너무 깁니다.'); });
  const data = { company, ceo: T(f.ceo, 40, '대표자'), bizno: T(f.bizno, 20, '사업자번호'), address: T(f.address, 200, '주소'), contacts, roleSupplier, roleClient, roleVendor };
  const dup = (o.others || []).find((c) => c.id !== o.id && String(c.company || '').trim() === company);
  if (errors.length) return { ok: false, errors, warnings };
  return { ok: true, errors: [], warnings, id: o.id || ('co_' + (o.now || Date.now())), data, duplicate: dup ? dup.company : '' };
}

/** 목록 글자 검색(2026-11-09, 대기열 2-1-15): 띄어 쓴 낱말이 모두 들어 있는 줄만(대소문자 무시). 낱말이 없으면 모두 통과 */
export function matchesQuery(parts, q) {
  const words = String(q == null ? '' : q).toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return true;
  const hay = (parts || []).filter((x) => x != null && x !== '').join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

