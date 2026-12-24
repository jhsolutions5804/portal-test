/* 위탁 계약서 새 양식(19개 조 + 별첨 3종). 공개 저장소라 가짜 업체·금액만 쓴다 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { FORM, newContract, upgradeContract, changeFrom, validateContract, contractChecklist, practiceChecklist, worksTotal, workAmount } from '../app/modules/plan/contracts.js';
import { contractDocPage } from '../app/modules/plan/contract-doc.js';
import { contractFormHtml, contractDetailHtml } from '../app/modules/plan/contracts-view.js';
const I = { id: 'i', company: '가짜우리', ceo: '갑돌', bizno: '1', address: '가' }, P = { id: 'p', company: '가짜하청', ceo: '을순', bizno: '2', address: '나' };
const mk = (x) => Object.assign(newContract({ issuer: I, partner: P, today: '2027-01-04', now: 1 }), { no: '2701001', scope: '설치', site: '현장', startDate: '2027-01-11', endDate: '2027-01-29', inspection: '함께 확인', supply: 1000, payMethod: '이체', payDue: '익월 말', works: [{ name: '설치', spec: '', qty: '2.5', unit: '식', price: '400' }] }, x);
const c = mk(); const doc = contractDocPage(c, { projectName: '가짜현장' });
// 조항과 별첨
assert.equal(c.form, FORM); for (let i = 1; i <= 19; i++) assert.equal(doc.split('<h2>제' + i + '조 (').length, 2, '제' + i + '조가 한 번'); for (const a of ['별첨 1. 공사내역서', '별첨 2. 공정표', '별첨 3. 안전보건 준수사항']) assert.ok(doc.includes(a));
for (const s of ['재하도급 금지', '안전보건 및 산업재해', '비밀유지', '분쟁 해결', '60일이 되는 날', '15일이 되는 날', '30일 이내', '10일 이내', '가장 먼저 오는 날', '원수급인이 가입', '발주처의 지급이 늦어져도', '0.1%', '10%를 넘지']) assert.ok(doc.includes(s), s); assert.ok(!doc.includes('undefined') && !doc.includes('[object') && !doc.includes('NaN'));
assert.ok(/각자의 책임 비율/.test(doc) && !/산업재해는 을이 책임/.test(doc) && !/청구 근거가 되지 않는다/.test(doc), '산재 책임과 추가 공사 대금을 을에게 떠넘기는 문구가 없다');
assert.ok(!/서면으로 합의한 경우가 아니면 대금에서 공제/.test(doc) && doc.includes('책임이 있는 정당한 사유'), '합의만으로 대금을 깎지 못한다');
assert.ok(doc.split('<td>등록 없음</td>').length === 3 && !doc.includes('필요한 등록과 자격을 갖추었음') && contractDocPage(mk({ issuerLicense: '가짜-1' }), {}).includes('가짜-1'), '등록이 없으면 없다고 적고, 갖추었다는 확인을 넣지 않는다');
// 내역 계산·선택 항목
assert.equal(workAmount({ qty: '1,000', price: '2.5' }), 2500); assert.equal(workAmount({ qty: 'x', price: '5' }), 0); assert.equal(worksTotal(c), 1000); assert.ok(practiceChecklist(c)[0].status === 'ok' && practiceChecklist(mk({ supply: 999 }))[0].note.includes('다릅니다') && practiceChecklist(mk({ works: [] }))[0].status === 'check');
assert.ok(contractDocPage(mk({ delayRate: '' }), {}).includes('실제 손해를 배상') && contractDocPage(mk({ defectYears: '2', defectBondRate: '3' }), {}).includes('인수일부터 2년') && !doc.includes('하자보수보증서') && contractDocPage(mk({ defectBondRate: '3' }), {}).includes('3%에 해당하는 하자보수보증서'));
assert.ok(validateContract(c).ok); for (const bad of [{ delayRate: 'a' }, { delayCap: '101' }, { defectYears: '0' }, { secretYears: '31' }, { works: [{ name: '', qty: '1', price: '1' }] }]) assert.equal(validateContract(mk(bad)).ok, false, JSON.stringify(bad));
assert.equal(contractChecklist(c, '2027-01-04').length, 9, '법정 점검표는 그대로');
// 입력한 글자는 그대로 실행되지 않는다
const x = '<img src=x onerror=1>'; const evil = mk({ scope: x, foreman: x, equipment: x, upstream: x, insurance: x, court: x, schedule: x + '|' + x, safety: x, delayRate: x, defectYears: x, secretYears: x, performBondRate: x, works: [{ name: x, spec: x, qty: x, unit: x, price: x }], special: x, adjustment: x, defect: x });
assert.ok(!contractDocPage(Object.assign({}, evil, { kind: 'change', lateRate: x, wage: x, safetyCost: x, tierNote: x, payBond: 'exempt', payBondNote: x, tier: 'sub', mainSupply: x, issuerLicense: x }), { projectName: x, parent: Object.assign({}, evil, { no: x, startDate: x, endDate: x }) }).includes('<img')); const st = (k, o) => Object.assign({ companies: [Object.assign({ roleSupplier: true }, I), Object.assign({ roleVendor: true }, P)], projects: [], contracts: [k], form: k, sel: k.id, today: '2027-01-04' }, o); assert.ok(!contractFormHtml(st(evil)).includes('<img') && !contractDetailHtml(st(evil)).includes('<img'));
// 예전 양식: 인쇄 모양이 바뀌지 않는다
const old = mk({ status: 'issued', issuedDate: '2027-01-05', issuerSignedDate: '2027-01-05', partnerSignedDate: '2027-01-05' }); for (const k of ['form', 'issuerLicense', 'partnerLicense', 'upstream', 'priceType', 'nightCost', 'equipment', 'foreman', 'delayRate', 'delayCap', 'defectYears', 'defectBondRate', 'performBondRate', 'insurance', 'secretYears', 'court', 'works', 'schedule', 'safety']) delete old[k];
const od = contractDocPage(old, { projectName: '가짜현장' }); assert.equal(createHash('sha256').update(od).digest('hex'), '00070ee90c9203ca1c97ba3e93f9da1c5b66c746ba14134a679f6dbd7a16cb12', '예전 양식의 인쇄 결과가 바뀌었다'); assert.ok(od.includes('제9조 (계약의 변경)') && !od.includes('제10조') && !od.includes('별첨'));
assert.equal(upgradeContract(old), old, '발급한 계약은 그대로'); const od2 = Object.assign({}, old, { status: 'draft', special: '메모' }); const up = upgradeContract(od2); assert.ok(up.form === FORM && up.special === '메모' && up.safety && !od2.form); assert.equal(upgradeContract(Object.assign({}, od2, { kind: 'change' })).form, undefined);
assert.ok(!contractFormHtml(st(Object.assign({}, od2, { kind: 'change' }))).includes('별첨 1') && contractFormHtml(st(up)).includes('별첨 1') && !contractDetailHtml(st(old)).includes('실무 점검') && contractDetailHtml(st(c)).includes('실무 점검'));
const ch = changeFrom(c, '2027-01-15', 9); assert.equal(ch.form, FORM); assert.ok(ch.works !== c.works && contractDocPage(ch, { parent: c }).includes('계약번호 2701001 계약의 내용을'));
const cp = contractDocPage(Object.assign({}, ch, { supply: 1500, endDate: '2027-02-05' }), { parent: c }); assert.ok(cp.includes('<td>1,100원</td><td>1,650원</td><td>+550원</td>') && cp.includes('바꾼 뒤의 총액') && !doc.includes('변경 전'), '변경 계약은 바꾸기 전과 뒤, 증감을 보여 준다');
// 선택에 따라 바뀌는 문구
const pg = (x) => contractDocPage(mk(x), {}); assert.ok(pg({ lateRate: '15.5' }).includes('연 15.5%의 지연이자') && doc.includes('법정 이율의 지연이자') && pg({ payBond: 'give' }).includes('대금지급보증서를 교부한다.') && pg({ payBond: 'exempt', payBondNote: '사유가' }).includes('다음 사유로 교부하지 않는다: 사유가') && pg({ tier: 'sub' }).includes('서면 승낙: 기록 없음') && pg({ tier: 'sub', tierNote: '가짜발주 1/2' }).includes('서면 승낙: 가짜발주 1/2') && pg({ safetyCost: '해당 없음' }).includes('<th>산업안전보건관리비</th>') && pg({ mainSupply: 'client' }).includes('발주처 또는 원도급사가 공급') && pg({ wage: '500원' }).includes('하도급대금 중 노임'));
assert.ok(doc.includes('연동 약정서를 붙이지 않는다') && pg({ supply: 200000000, endDate: '2027-12-31' }).includes('주요 원재료와 에너지') && pg({ supply: 200000000 }).includes('붙이지 않는다'), '연동 문구는 기간과 금액에 맞게 나온다');
assert.ok(doc.includes('신청을 받은 날부터 10일 이내에 협의를 시작') && doc.includes('상당한 기간(7일 이상)') && doc.includes('부분은 효력이 없다'));
// 실무 점검 경고
const pc = (x, l) => (practiceChecklist(mk(x)).find((y) => y.label.startsWith(l)) || {}).status; const big = { supply: 20000000 };
assert.ok(pc({}, '갑의 건설업') === 'check' && pc({ issuerLicense: '가짜-1' }, '갑의 건설업') === 'ok' && pc({}, '을의 건설업') === 'check' && pc({}, '갑의 도급') === 'check' && pc({ tier: 'sub' }, '갑의 도급') === 'check' && pc({ tier: 'direct' }, '갑의 도급') === 'ok');
for (const u of ['인', '명', '공수', '일']) assert.equal(pc({ works: [{ name: '설치', qty: '2', unit: u, price: '500' }] }, '공사내역서의 단위'), 'check', u); assert.ok(pc({}, '공사내역서의 단위') === undefined && pc({ works: [{ name: '설치', qty: '2', unit: '대', price: '500' }] }, '공사내역서의 단위') === undefined && pc({}, '산업안전보건관리비') === 'check');
assert.ok(pc({}, '대금지급보증') === 'ok' && pc(big, '대금지급보증') === 'check' && pc(Object.assign({ payBond: 'give' }, big), '대금지급보증') === 'ok' && pc(Object.assign({ payBond: 'exempt' }, big), '대금지급보증') === 'check' && pc(Object.assign({ payBond: 'exempt', payBondNote: 'x' }, big), '대금지급보증 면제') === 'check');
assert.ok(pc({ mainSupply: 'gap' }, '주요 장비') === 'check' && pc({ mainSupply: 'gap', materials: { provided: true, detail: 'x' } }, '주요 장비') === 'ok' && pc({ mainSupply: 'eul' }, '주요 장비') === 'ok' && pc({ defectYears: '5' }, '하자담보') === 'check' && pc({}, '하자담보') === 'ok' && pc({ performBondRate: '11' }, '계약이행') === 'check' && pc({ performBondRate: '10' }, '계약이행') === undefined && pc({ nightCost: 'incl' }, '야간') === 'check' && pc({ special: 'x' }, '특약') === 'check');
assert.equal(validateContract(mk({ delayCap: '' })).ok, false, '지연배상금 한도는 꼭 있어야 한다'); assert.ok(validateContract(mk({ delayRate: '', delayCap: '' })).ok);
console.log('전부 통과');
