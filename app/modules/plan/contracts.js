/* 영업기획 협력사 위탁(하도급) 계약서(신규) — 순수 규칙(화면·네트워크 없이 시험 가능).
 * 법정 기재사항 점검표는 「하도급거래 공정화에 관한 법률」 제3조와 같은 법 시행령 제3조(2026-08-04 개정판 확인)를 따른다: 서면은 건설위탁이면 수급사업자가 착공하기 전까지 발급하고, 원사업자·수급사업자가 서명 또는 기명날인하며,
 * 하도급계약의 내용(위탁일·목적물등, 납품·인도·제공 시기와 장소, 검사 방법과 시기, 하도급대금(선급금·기성금·조정금액 포함)과 지급방법·지급기일, 원재료 등을 제공하는 경우 그 내용)과 하도급대금 연동 사항(예외 요건 있음)을 적어야 한다.
 * ※ 이 점검표는 입력 누락을 막는 보조 도구이며 법률 자문이 아니다. 이 계약이 하도급법·건설산업기본법의 적용 대상인지(업종·원사업자와 수급사업자의 규모)는 법무 확인이 필요하다.
 * 저장: 협력사 문서(gihoek_companies/<협력사>)의 contracts 배열 — 새 컬렉션을 만들지 않아 보안 규칙을 바꿀 필요가 없다. */
const T = (n) => Math.round(Number(n) || 0);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const CONTRACT_STATUS = { draft: '작성 중', issued: '서면 발급', void: '폐기' };
export const KIND_LABEL = { basic: '기본 계약', change: '변경 계약' };
export const LINKAGE_DAYS = 90, LINKAGE_AMOUNT = 100000000;   // 하도급대금 연동 약정 예외 기준(시행령 제3조 제4항: 기간 90일·금액 1억원) — 적용 여부는 법무 확인
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
/** 협력사 문서들에서 계약서를 한 줄로 펼친다(최신 계약 번호 순) */
export function flattenContracts(companies) {
  const out = []; (companies || []).forEach((c) => (c.contracts || []).forEach((k) => out.push(Object.assign({}, k, { partnerId: c.id, partnerName: c.company || '' }))));
  return out.sort((a, b) => String(b.no || '').localeCompare(String(a.no || '')));
}
/** 새 계약 번호: 작성일의 yymm + 세 자리, 모든 협력사의 계약서에서 그달 가장 큰 번호 + 1 */
export function nextContractNo(contracts, date) {
  const yymm = String(date).slice(2, 4) + String(date).slice(5, 7); let max = 0;
  (contracts || []).forEach((k) => { const no = String(k.no || ''); if (no.startsWith(yymm) && /^\d{3,}$/.test(no.slice(4))) max = Math.max(max, parseInt(no.slice(4), 10)); });
  return yymm + String(max + 1).padStart(3, '0');
}
/* ── 새 양식(form 2, 대표님 2026-12-24): 19개 조 + 별첨 3종. form 이 없는 계약서는 예전 9개 조 양식 그대로 인쇄한다(이미 발급한 서면이 바뀌지 않게) ── */
export const FORM = 2;
export const SAFETY_DEFAULT = ['갑이 주관하는 작업 전 안전점검회의(TBM)와 위험성평가에 현장 대리인과 근로자가 참여하고, 확인한 위험 요인과 대책을 작업자에게 알린다.', '안전모, 안전화, 안전대 등 작업에 맞는 보호구를 착용한다.', '높은 곳에서 작업할 때는 작업발판과 안전난간을 확인하고 안전대를 건다. 사다리와 이동식 비계는 점검한 것만 쓴다.', '양중·운반 작업은 신호수를 두고, 매단 물건 아래에 사람이 들어가지 않게 한다.', '전동공구와 전선은 쓰기 전에 점검하고, 전기 작업은 전원을 끊고 잠금·표지를 한 뒤 시작한다.', '용접·절단 등 불을 쓰는 작업은 허가를 받고, 소화기와 불꽃 막이를 갖추고 감시자를 둔다.', '밀폐된 공간은 산소와 유해가스 농도를 재고 허가를 받은 뒤 들어간다.', '법에서 정한 안전보건교육, 건강진단, 자격을 갖춘 사람만 투입한다.', '술을 마신 상태로 작업하지 않으며, 정해진 곳에서만 담배를 피운다.', '사고나 위험을 발견하면 작업을 멈추고 대피한 뒤 바로 갑의 현장 담당자에게 알린다.', '작업이 끝나면 자재와 폐기물을 정리하고 통로를 비워 둔다.'].join('\n');
export const blankWork = () => ({ name: '', spec: '', qty: '', unit: '', price: '' });
const formDefaults = () => ({ form: FORM, issuerLicense: '', partnerLicense: '', tier: '', tierNote: '', upstream: '', mainSupply: '', lateRate: '', wage: '', safetyCost: '', payBond: '', payBondNote: '', priceType: 'fixed', nightCost: 'extra', equipment: '', foreman: '', delayRate: '0.1', delayCap: '10', defectYears: '2', defectBondRate: '', performBondRate: '', insurance: '', secretYears: '3', court: '', works: [blankWork()], schedule: '', safety: SAFETY_DEFAULT });
/** 작성 중인 예전 양식의 기본 계약을 수정할 때 새 양식의 칸을 채운다(적어 둔 값은 그대로). 발급·폐기한 계약과 예전 계약의 변경 계약은 바꾸지 않는다 */
export function upgradeContract(c) { return !c || c.form || c.status !== 'draft' || c.kind === 'change' ? c : Object.assign(formDefaults(), c, { form: FORM }); }
const dec = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
export const workAmount = (w) => Math.round(dec(w && w.qty) * dec(w && w.price));
export const worksOf = (c) => ((c && c.works) || []).filter((w) => w && ['name', 'spec', 'qty', 'unit', 'price'].some((k) => String(w[k] == null ? '' : w[k]).trim()));
export const worksTotal = (c) => worksOf(c).reduce((a, w) => a + workAmount(w), 0);
/** 새 양식의 실무 점검(법정 기재사항과 따로, 발급을 막지 않는다) */
export function practiceChecklist(c) {
  if (!c || c.form !== FORM) return []; const has = (v) => !!String(v == null ? '' : v).trim(); const out = []; const add = (label, good, note) => out.push({ label, status: good ? 'ok' : 'check', note: good ? '' : note });
  const n = worksOf(c).length, sum = worksTotal(c);
  add('별첨 1 공사내역서', n > 0 && sum === T(c.supply), !n ? '공종·수량·단가를 적어 주세요' : '내역 합계 ' + sum.toLocaleString('ko-KR') + '원이 하도급대금 공급가액 ' + T(c.supply).toLocaleString('ko-KR') + '원과 다릅니다');
  add('별첨 2 공정표', has(c.schedule), '작업 순서와 기간을 적어 주세요'); add('별첨 3 안전보건 준수사항', has(c.safety), '준수사항이 비어 있습니다');
  add('을의 현장 대리인', has(c.foreman), '현장에서 지시와 보고를 맡을 사람을 적어 주세요');
  add('하자담보 기간', has(c.defectYears) && Number(c.defectYears) <= 2, has(c.defectYears) ? '냉난방·공조 설비의 법정 기간은 2년으로 조사됐습니다. 더 길게 정하면 부당특약이 될 수 있으니 원도급 계약과 법정 기간을 확인하세요' : '비워 두면 "관계 법령이 정한 기간"으로 인쇄됩니다');
  add('갑의 건설업 등록', has(c.issuerLicense), '등록이 없으면 전문공사 1,500만원 미만의 경미한 공사만 맡을 수 있고(제공받은 자재값 포함, 난방공사 등은 금액과 관계없이 제외), 이 공사를 맡아도 되는지 전문가 확인이 필요합니다');
  add('을의 건설업 등록', has(c.partnerLicense), '등록이 없는 업체에 맡겨도 되는 공사인지 계약 전에 확인하세요. 무등록 업체 하도급은 작은 공사라도 위반이 될 수 있습니다');
  if (worksOf(c).some((w) => /^(인|명|공수|품|일|人|M\/?D)$/i.test(String(w.unit || '').trim()))) add('공사내역서의 단위(인원·일수)', false, '사람 수나 일수로 정산하면 공사를 맡긴 도급이 아니라 인력을 받은 것(불법파견)으로 볼 위험이 있습니다. "FCU 설치 10대"처럼 완성한 물량으로 적어 주세요');
  add('산업안전보건관리비', has(c.safetyCost), '계상해야 하는 공사인지 확인하고 금액 또는 "해당 없음"을 적어 주세요');
  add('갑의 도급 지위(재하도급 여부)', c.tier === 'direct', c.tier === 'sub' ? '하도급받은 공사를 다시 맡기는 재하도급은 원칙적으로 금지됩니다. 예외에 해당하는지와 발주자·원도급사의 서면 승낙을 확인하세요' + (has(c.tierNote) ? '' : ' (승낙 기록이 비어 있습니다)') : '발주자에게서 직접 받은 공사인지, 원도급사에게서 하도급받은 공사인지 선택하세요');
  add('주요 장비(FCU 본체 등) 공급자', has(c.mainSupply) && (c.mainSupply !== 'gap' || !!(c.materials && c.materials.provided && has(c.materials.detail))), has(c.mainSupply) ? '갑이 공급하면 "원재료 등을 제공한다"에 품명·수량·제공일·대가를 적어야 합니다' : '누가 공급하는지 선택하세요');
  add('대금지급보증', has(c.payBond) && (c.payBond !== 'exempt' || has(c.payBondNote)) || contractTotals(c).total <= PAYBOND_FREE, c.payBond === 'exempt' ? '보증하지 않는 사유를 적어 주세요' : '1천만원을 넘는 공사는 하도급법이 적용되면 직불합의가 있어도 30일 안에 지급보증서를 주어야 합니다. 교부 여부를 선택하세요');
  if (c.payBond === 'exempt' && contractTotals(c).total > PAYBOND_FREE) add('대금지급보증 면제 사유', false, '1천만원을 넘는 공사입니다. 하도급법 적용 대상이 아닌지 법무 확인이 필요합니다');
  if (Number(c.performBondRate) > 10) add('계약이행보증 비율', false, '법정 비율 10%를 넘습니다. 부당특약이 될 수 있습니다');
  if (Number(c.defectBondRate) > 5) add('하자보수보증금 비율', false, '통상 비율(2~5%)을 넘습니다. 원도급 계약의 비율을 확인하세요');
  if (c.nightCost === 'incl') add('야간·휴일 비용 포함', worksOf(c).some((w) => /야간|휴일/.test(w.name + ' ' + w.spec)), '별첨 1에 야간·휴일 작업의 수량과 금액을 따로 적어야 포함한 것으로 볼 수 있습니다');
  if (has(c.special) || has(c.insurance)) add('특약사항·추가 보험', false, '산재 비용 전가, 추가 공사비 불인정, 대금 유보처럼 을에게 일방적으로 불리한 내용은 무효이거나 제재 대상이 될 수 있습니다. 서명 전에 확인하세요');
  add('사업자 정보(대표자·사업자등록번호·주소)', ['issuer', 'partner'].every((k) => c[k] && has(c[k].ceo) && has(c[k].bizno) && has(c[k].address)), '업체 정보에서 빈 칸을 채운 뒤 계약서를 다시 저장하면 반영됩니다');
  return out;
}
const PAYBOND_FREE = 10000000;   // 하도급대금 지급보증 예외(1건 공사금액 1천만원 이하, 2026-08-11 시행 개정). 부가세 포함 여부가 확인되지 않아 포함한 금액으로 넓게 알린다
const snap = (c) => (c ? { company: c.company || '', ceo: c.ceo || '', bizno: c.bizno || '', address: c.address || '', tel: c.tel || '' } : { company: '', ceo: '', bizno: '', address: '', tel: '' });
/** 새 계약서 초안: 원사업자(발행처)·수급사업자(협력사)·프로젝트를 정하면 거래처 정보를 그대로 박제한다 */
export function newContract(o) {
  const x = o || {}; const today = x.today || '';
  return { id: 'ct_' + (x.now || Date.now()), no: '', kind: 'basic', parentId: '', title: x.title || '하도급 계약', status: 'draft', partnerId: x.partner ? x.partner.id : '', issuerId: x.issuer ? x.issuer.id : '', pjtId: x.pjtId || '', issuer: snap(x.issuer), partner: snap(x.partner),
    consignDate: today, scope: '', site: '', startDate: '', endDate: '', delivery: '', inspection: '', supply: 0, vatOverride: null, advance: '', progressPay: '', payMethod: '', payDue: '', materials: { provided: false, detail: '' }, adjustment: '', defect: '', special: '', issuerSignedDate: '', partnerSignedDate: '', issuedDate: '', createdDate: today, ...formDefaults() };
}
export function periodDays(c) { return DATE.test(c.startDate || '') && DATE.test(c.endDate || '') && c.endDate >= c.startDate ? dayDiff(c.endDate, c.startDate) + 1 : null; }
export function contractTotals(c) { const supply = T(c.supply); const vat = c.vatOverride != null ? T(c.vatOverride) : Math.round(supply * 0.1); return { supply, vat, total: supply + vat }; }
/** 저장 전 입력 검사(작성 중 문서는 법정 사항이 비어 있어도 저장 가능) */
export function validateContract(c) {
  const errors = []; if (!c.partnerId) errors.push('수급사업자(협력사)를 선택하세요.'); if (!c.issuerId) errors.push('원사업자(우리 회사)를 선택하세요.'); if (!String(c.title || '').trim()) errors.push('계약명을 입력하세요.');
  ['consignDate', 'startDate', 'endDate', 'issuerSignedDate', 'partnerSignedDate', 'issuedDate'].forEach((k) => { if (c[k] && !DATE.test(c[k])) errors.push('날짜 형식이 올바르지 않습니다(' + k + ').'); });
  if (c.startDate && c.endDate && DATE.test(c.startDate) && DATE.test(c.endDate) && c.endDate < c.startDate) errors.push('준공일이 착공일보다 빠릅니다.');
  if (!(T(c.supply) >= 0)) errors.push('하도급대금(공급가액)은 0 이상의 숫자여야 합니다.'); if (c.vatOverride != null && !(T(c.vatOverride) >= 0)) errors.push('부가세는 0 이상의 숫자여야 합니다.');
  if (c.form === FORM) {
    [['delayRate', '지연배상금 비율'], ['delayCap', '지연배상금 한도'], ['defectBondRate', '하자보수보증금 비율'], ['lateRate', '지연이자율'], ['performBondRate', '계약이행보증 비율']].forEach(([k, l]) => { const v = String(c[k] == null ? '' : c[k]).trim(); if (v && !(/^\d+(\.\d+)?$/.test(v) && Number(v) <= 100)) errors.push(l + '은 0~100 사이 숫자로 입력하세요.'); });
    [['defectYears', '하자담보 기간'], ['secretYears', '비밀유지 기간']].forEach(([k, l]) => { const v = String(c[k] == null ? '' : c[k]).trim(); if (v && !(/^\d+(\.\d+)?$/.test(v) && Number(v) > 0 && Number(v) <= 30)) errors.push(l + '은 30년 이하의 숫자로 입력하세요.'); });
    if (Number(c.delayRate) > 0 && !(Number(c.delayCap) > 0)) errors.push('지연배상금 한도를 입력하세요. 한도가 없으면 배상금이 끝없이 늘어납니다.');
    worksOf(c).forEach((w, i) => { if (!String(w.name || '').trim()) errors.push('공사내역서 ' + (i + 1) + '번째 줄의 공종을 입력하세요.'); });
  }
  return { ok: !errors.length, errors };
}
const filled = (s) => !!String(s == null ? '' : s).trim();
/** 법정 기재사항 점검표. status: ok(갖춤) · missing(비어 있음) · check(확인 필요) · info(안내) */
export function contractChecklist(c, today) {
  const tot = contractTotals(c); const days = periodDays(c); const out = []; const add = (key, label, law, status, note) => out.push({ key, label, law, status, note: note || '' });
  add('consign', '위탁일과 위탁받은 것(목적물등)의 내용', '시행령 제3조 제1항 제1호', c.consignDate && filled(c.scope) ? 'ok' : 'missing', c.consignDate ? (filled(c.scope) ? '' : '위탁 내용(공사 내용)을 적어 주세요') : '위탁일을 입력하세요');
  add('delivery', '목적물등의 납품·인도·제공 시기 및 장소', '제2호', periodDays(c) != null && (filled(c.site) || filled(c.delivery)) ? 'ok' : 'missing', periodDays(c) == null ? '착공일·준공일을 입력하세요' : '공사 장소 또는 인도 장소를 적어 주세요');
  add('inspection', '목적물등의 검사 방법 및 시기', '제3호', filled(c.inspection) ? 'ok' : 'missing', filled(c.inspection) ? '' : '검사 방법과 시기를 적어 주세요');
  add('price', '하도급대금(선급금·기성금 포함)과 지급방법·지급기일', '제4호', tot.total > 0 && filled(c.payMethod) && filled(c.payDue) ? 'ok' : 'missing', tot.total > 0 ? (filled(c.payMethod) && filled(c.payDue) ? '' : '지급방법과 지급기일을 모두 적어 주세요') : '하도급대금을 입력하세요');
  add('materials', '원재료 등을 제공하는 경우 품명·수량·제공일·대가·대가의 지급방법과 기일', '제5호', !c.materials || !c.materials.provided ? 'ok' : (filled(c.materials.detail) ? 'ok' : 'missing'), !c.materials || !c.materials.provided ? '제공 없음' : (filled(c.materials.detail) ? '' : '제공하는 원재료 내용을 적어 주세요'));
  const linked = days != null && days <= LINKAGE_DAYS ? 'ok' : (tot.total <= LINKAGE_AMOUNT ? 'ok' : (filled(c.adjustment) ? 'ok' : 'check'));
  add('linkage', '하도급대금 연동에 관한 사항(대상 목적물·원재료·에너지·조정요건·기준 지표·산식 등)', '법 제3조 제2항 제3호, 시행령 제3조 제2항', linked, days != null && days <= LINKAGE_DAYS ? '하도급거래 기간 ' + LINKAGE_DAYS + '일 이내 — 해당 없음으로 보임(법무 확인)' : tot.total <= LINKAGE_AMOUNT ? '하도급대금 1억원 이하 — 해당 없음으로 보임(법무 확인)' : (filled(c.adjustment) ? '대금 조정·연동 약정이 적혀 있음(7개 사항 충족 여부는 법무 확인)' : '기간 ' + LINKAGE_DAYS + '일 초과·1억원 초과 — 연동 약정이 필요한지 확인하고 설계변경·대금조정란에 적어 주세요'));
  const sign = c.issuerSignedDate && c.partnerSignedDate; add('sign', '원사업자·수급사업자의 서명 또는 기명날인', '법 제3조 제2항', sign ? 'ok' : 'missing', sign ? '' : '양쪽 서명(기명날인)일을 기록하세요 — 한쪽이라도 없으면 서면 미발급으로 봅니다');
  let ts = 'check', tn = '착공 전에 서면을 발급해야 합니다(건설위탁).';
  if (c.issuedDate && DATE.test(c.startDate || '')) { if (c.issuedDate <= c.startDate) { ts = 'ok'; tn = '착공 전 발급'; } else { ts = 'missing'; tn = '착공 후 발급(' + dayDiff(c.issuedDate, c.startDate) + '일 늦음) — 서면 발급 시기를 지키지 못함'; } }
  else if (!c.issuedDate && DATE.test(c.startDate || '') && today && today > c.startDate) { ts = 'missing'; tn = '착공일이 ' + dayDiff(today, c.startDate) + '일 지났는데 아직 서면을 발급하지 않았습니다'; }
  else if (!DATE.test(c.startDate || '')) { ts = 'check'; tn = '착공일을 입력하면 발급 시기를 점검합니다'; }
  add('timing', '서면 발급 시기(착공 전)', '법 제3조 제1항', ts, tn);
  add('keep', '하도급 서류의 보존', '법 제3조, 시행령 제3조', 'info', '계약서·변경계약서·기성·정산 서류를 대통령령에 따라 보존하세요(보존 기간은 시행령 확인)');
  return out;
}
export const checklistSummary = (list) => ({ missing: list.filter((x) => x.status === 'missing').length, check: list.filter((x) => x.status === 'check').length, ok: list.filter((x) => x.status === 'ok').length });
/** 서면 발급(서명 완료 기록) 전 막아야 할 항목: 계약 내용(1~5)과 양쪽 서명·발급일. 발급 시기(착공 전)는 막지 않고 경고만 */
export function issueBlockers(c, today) {
  const list = contractChecklist(c, today); const must = list.filter((x) => ['consign', 'delivery', 'inspection', 'price', 'materials', 'sign'].includes(x.key) && x.status === 'missing').map((x) => x.label + (x.note ? ' — ' + x.note : ''));
  if (!c.issuedDate) must.push('서면 발급일을 입력하세요'); const warn = list.filter((x) => x.key === 'timing' && x.status === 'missing').map((x) => x.note); return { blockers: must, warnings: warn };
}
/** 협력사 문서의 계약서 배열에 이 계약서를 넣은 새 배열(같은 id 면 교체, 없으면 추가) */
export function upsertContract(list, c) { const arr = (list || []).slice(); const i = arr.findIndex((k) => k.id === c.id); if (i < 0) arr.push(c); else arr[i] = c; return arr; }
/** 변경 계약 초안: 기본 계약의 내용을 이어받고 서명·발급은 비운다(금액·기간 등 바뀐 부분만 고치면 된다) */
export function changeFrom(parent, today, now) {
  return Object.assign({}, JSON.parse(JSON.stringify(parent)), { id: 'ct_' + (now || Date.now()), no: '', kind: 'change', parentId: parent.id, title: '변경 계약 — ' + parent.title, status: 'draft', consignDate: today, issuerSignedDate: '', partnerSignedDate: '', issuedDate: '', createdDate: today });
}
export const contractStatusTone = (s) => (s === 'issued' ? 'green' : s === 'void' ? 'gray' : 'amber');
