/* 도급사·협력사·우리 회사 구분(대표님 2026-12-24): 도급사 = 원도급사(견적서·청구서), 협력사 = 하도급사(위탁 계약서·지급예정서), 우리 회사 = 보내는 곳. 공개 저장소라 가짜 업체만 쓴다 */
import assert from 'node:assert/strict';
import * as L from '../app/modules/plan/logic.js';
import { clients, suppliers, newDraft, draftFromEstimate } from '../app/modules/plan/estimates.js';
import { newIssueDraft } from '../app/modules/plan/issue.js';
import { issueFormHtml } from '../app/modules/plan/issue-view.js';
import { estimateFormHtml } from '../app/modules/plan/estimates-view.js';
import { companiesListHtml, companyFormHtml } from '../app/modules/plan/view.js';
import { contractFormHtml } from '../app/modules/plan/contracts-view.js';
import { newContract } from '../app/modules/plan/contracts.js';
import { salesRows } from '../app/modules/plan/sales.js';

const eng = { id: 'eng', company: '제이에이치이엔지', roleSupplier: true, roleClient: true, roleVendor: true }, sol = { id: 'sol', company: '제이에이치솔루션', roleSupplier: true };
const up = { id: 'up', company: '가짜원청', roleClient: true }, sub = { id: 'sub', company: '가짜하청', roleVendor: true };
const old = { id: 'old', company: '옛하청', roleClient: true }, both = { id: 'both', company: '양쪽업체', roleClient: true }, half = { id: 'half', company: '두표시하청', roleClient: true, roleVendor: true }, none = { id: 'none', company: '미지정', };
const C = [eng, sol, up, sub, old, both, half, none]; const ids = (l) => l.map((c) => c.id).join();
const pay = (id, status) => ({ id: 's' + id + (status || ''), docType: 'payment', recipientId: id, status: status || 'active' });
const S = [pay('old'), pay('old', 'done'), pay('both'), pay('half'), pay('sub'), pay('up', 'void'), pay('eng'), { id: 'i1', docType: 'invoice', recipientId: 'both', status: 'done' }];

// 목록
assert.equal(ids(suppliers(C)), 'sol,eng'); assert.equal(ids(clients(C)), 'up,half,both,old', '우리 회사는 도급사 표시가 있어도 제외');
assert.equal(ids(L.payees(C, S)), 'sub,half,both,old', '협력사 먼저, 그 뒤에 지급 이력이 있는 미지정 업체. 폐기 문서만 있는 도급사·우리 회사는 제외');
assert.equal(ids(L.payees([Object.assign({}, old, { roleVendor: true })], [])), 'old');
// 구분 확인 필요
const rv = L.roleReview(C, S, []); assert.deepEqual(rv.map((r) => [r.company.id, r.paid, r.both, r.patch]), [
  ['half', 1, false, { roleVendor: true, roleClient: false }], ['both', 1, true, { roleVendor: true, roleClient: true }], ['old', 2, false, { roleVendor: true, roleClient: false }]]);
assert.equal(L.roleReview(C.map((c) => { const r = rv.find((x) => x.company.id === c.id); return r ? Object.assign({}, c, r.patch) : c; }), S, []).length, 0, '정리한 뒤에는 다시 나오지 않는다');
assert.equal(L.roleReview([half], [pay('half')], [{ clientId: 'half', status: 'active' }]).length, 0, '견적 이력이 있는 도급사 겸 협력사는 정상');
assert.equal(L.roleReview([half], [pay('half')], [{ clientId: 'half', status: 'void' }]).length, 1, '폐기 견적은 이력으로 치지 않는다');
// 기본 발신자
assert.equal(newDraft({ companies: C }).issuerId, 'eng'); assert.equal(newDraft({ companies: [sol, up] }).issuerId, 'sol'); assert.equal(newDraft({ companies: [up] }).issuerId, '');
assert.equal(newIssueDraft({ docType: 'invoice', companies: C, today: '2026-12-24' }).senderId, 'eng'); assert.equal(newIssueDraft({ docType: 'payment', companies: C, today: '2026-12-24' }).senderId, 'sol');
assert.equal(draftFromEstimate({ id: 'e', no: 'E', issuerId: 'sol', clientId: 'eng', items: [] }, { companies: C }).issuerId, 'sol', '옛 견적의 발행처는 그대로');
// 고르는 칸
const opts = (html, attr) => { const m = html.match(new RegExp('<select[^>]*' + attr + '[^>]*>(.*?)</select>', 's')); return [...m[1].matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)/g)].map((x) => ({ id: x[1], on: x[2].includes('selected'), text: x[3] })); };
const st = (docType, d) => ({ companies: C, projects: [], estimates: [], settlements: S, draft: Object.assign(newIssueDraft({ docType, companies: C, today: '2026-12-24' }), { method: 'manual' }, d) });
const oi = opts(issueFormHtml(st('invoice')), 'data-is-f="recipientId"'), op = opts(issueFormHtml(st('payment')), 'data-is-f="recipientId"');
assert.equal(ids(oi), ',up,half,both,old'); assert.ok(oi[0].text.includes('도급사 선택')); assert.equal(ids(op), ',sub,half,both,old'); assert.ok(op[0].text.includes('협력사 선택'));
assert.deepEqual(op.filter((o) => o.text.includes('구분 확인 필요')).map((o) => o.id), ['both', 'old']);
const oe = opts(estimateFormHtml({ companies: C, projects: [], estimates: [], draft: draftFromEstimate({ id: 'e', no: 'E', clientId: 'eng', issuerId: 'sol', items: [] }, { companies: C }) }), 'data-es-f="clientId"');
assert.equal(oe.find((o) => o.on).id, 'eng', '받는 곳이 우리 회사인 옛 견적을 개정해도 받는 곳이 비지 않는다'); assert.ok(!opts(estimateFormHtml({ companies: C, projects: [], estimates: [], draft: newDraft({ companies: C }) }), 'data-es-f="clientId"').some((o) => o.id === 'eng'));
const oc = opts(contractFormHtml({ companies: C, projects: [], contracts: [], form: newContract({ issuer: sol, partner: null, today: '2026-12-24' }) }), 'data-cf="partnerId"'); assert.equal(ids(oc.filter((o) => o.id)).split(',').sort().join(), 'half,sub');
// 화면
const list = (view, x) => companiesListHtml(Object.assign({ view, companies: C }, x)); const cl = list('clients'), pa = list('partners', { review: rv }), ow = list('own');
assert.ok(cl.includes('가짜원청') && !cl.includes('가짜하청') && !cl.includes('제이에이치') && cl.includes('우리 회사 관리') && cl.includes('구분 미지정'));
assert.ok(pa.includes('가짜하청') && !pa.includes('가짜원청') && !pa.includes('제이에이치') && pa.includes('구분 확인 필요 3곳') && !list('partners', { review: [] }).includes('구분 확인 필요') && list('partners', { review: [], reviewErr: true }).includes('불러오지 못해'));
assert.ok(ow.includes('제이에이치이엔지') && ow.includes('제이에이치솔루션') && !ow.includes('가짜') && !ow.includes('겸함'), '우리 회사에는 도급사·협력사 표시가 보이지 않는다');
assert.ok(companyFormHtml({ view: 'partners', form: L.compNew(), sel: '' }).includes('← 협력사 목록'));
// 영업관리 필터
assert.equal(ids(salesRows({ companies: C, projects: [], estimates: [], settlements: [] }, false).customers), 'up,half,both,old');
assert.equal(salesRows({ companies: C, projects: [], estimates: [], settlements: S.map((s) => Object.assign({ no: 'n', total: 1, supply: 1, issueDate: '2026-12-01', recipient: { company: 'x' } }, s)) }, true).customers.some((c) => c.id === 'old'), true, '문서가 있는 업체는 지급 필터에 남는다');
console.log('전부 통과');
