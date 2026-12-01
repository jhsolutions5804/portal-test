import fs from 'node:fs';
const VER = (fs.readFileSync(new URL('../app/modules/plan/index.js', import.meta.url), 'utf8').match(/margin-link\.js\?v=([0-9a-z]+)/) || [])[1];
const I = await import('../app/modules/plan/issue.js?v=' + VER);
/* 정산서 직접 입력 — 줄마다 견적 연결(핫픽스 2026-12-01 대표님 "직접 입력에 견적 연결도 해줘"). 연결한 줄 금액이 그 견적의 기청구에 들어가는지를 손계산으로 고정한다. 공개 저장소라 가짜 값만 쓴다. */
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('OK   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => { const s = JSON.stringify(a) === JSON.stringify(b); ok(s, m + (s ? '' : ' ← 실제: ' + JSON.stringify(a) + ' / 기대: ' + JSON.stringify(b))); };
const PJ = [{ id: 'p1', code: 'A1' }, { id: 'p2', code: 'A2' }];
const EST = [{ id: 'e1', pjtId: 'p1', title: '견적1', status: 'active', items: [] }, { id: 'e2', pjtId: 'p1', title: '견적2', status: 'closed', items: [] }, { id: 'e3', pjtId: 'p2', title: '견적3', status: null, items: [] }, { id: 'e4', pjtId: 'p1', title: '견적4', status: 'void', items: [] }];
const L = (name, qty, price, pjtId, estId) => ({ name, spec: '', qty, price, amount: Math.round(qty * price), pjtId, estId });
const D = (items, o) => Object.assign({ docType: 'invoice', method: 'manual', pjtId: '', pjtIds: [], recipientId: '', recipientContact: '', senderId: '', estIds: [], qtyInput: {}, qtyAmt: {}, supplyOverride: null, vatOverride: null, manualItems: items, notes: '', baseMonth: '2026-11', issueDate: '2026-12-01', payDate: '2026-12-31', estZone: {}, prog: {}, eqs: {}, deposit: {}, billOverride: {} }, o || {});
const build = (d, settlements) => I.buildSettlement(d, { estimates: EST, projects: PJ, settlements: settlements || [], companies: [], me: {}, now: 1 });
console.log('── 연결 선택 목록: 줄 프로젝트의 폐기·완결 아닌 견적');
eq(I.rowEstimates(L('가', 1, 1, 'p1'), EST).map((e) => e.id), ['e1'], '★ p1 줄 — e1(진행)만, e2(완결)·e4(폐기) 제외');
eq(I.rowEstimates(L('가', 1, 1, 'p2'), EST).map((e) => e.id), ['e3'], 'p2 줄 — 상태 없는 견적도 선택 가능');
eq(I.rowEstimates(L('가', 1, 1, ''), EST), [], '프로젝트 미선택이면 선택지 없음');
console.log('── 발행 때 줄 → 견적 기청구');
{ const r = build(D([L('가', 3, 1000, 'p1', 'e1'), L('나', 2, 500, 'p1', 'e1'), L('다', 1, 700, 'p1', '')])); ok(r.ok, '발행 가능');
  eq(r.payload.perEst, { e1: 4000 }, '★ 줄1 3,000 + 줄2 1,000 = e1 4,000 (연결 안 한 줄 700 제외)'); eq(r.payload.perEstLines, { 0: 'e1', 1: 'e1' }, '★ 줄 번호→견적 기록'); }
{ const r = build(D([L('', 1, 0, ''), L('가', 1, 1000, 'p1', 'e1'), L('나', 1, -300, 'p1', 'e1')])); eq(r.payload.perEstLines, { 0: 'e1', 1: 'e1' }, '★ 빈 줄은 내역에서 빠지므로 줄 번호는 내역(lines) 순서 기준'); eq(r.payload.perEst, { e1: 700 }, '네고 줄(-300)도 그 견적에서 차감 — 700'); }
{ const r = build(D([L('가', 1, 1000, 'p1', 'e1'), L('나', 1, 500, 'p2', 'e3')])); eq(r.payload.perEst, { e1: 1000, e3: 500 }, '두 프로젝트 — 각자 견적에 반영'); }
{ const r = build(D([L('가', 1, 1000, 'p1', 'e3')])); ok(!r.ok && /1번/.test(r.errors[0]), '★ 다른 프로젝트 견적(e3)을 고른 줄은 발행 안 됨 — ' + JSON.stringify(r.errors)); }
{ const r = build(D([L('가', 1, 1000, 'p1', 'e2')])); ok(!r.ok, '완결 견적(e2)은 연결 불가'); }
{ const r = build(D([L('가', 1, 1000, 'p1', '')])); ok(r.ok && !('perEstLines' in r.payload) && JSON.stringify(r.payload.perEst) === '{}', '연결 안 하면 perEstLines 필드 없음·perEst 빈 값(종전과 같음)'); }
{ const r = build(D([L('가', 1, 1000, 'p1', 'e1')], { docType: 'payment' })); ok(r.ok && JSON.stringify(r.payload.perEst) === '{}' && !('perEstLines' in r.payload), '지급예정서는 견적 연결 없음(청구서만)'); }
console.log('── 기청구 반영 · 되짚기');
{ const r = build(D([L('가', 4, 1000, 'p1', 'e1')])); const s = Object.assign({ status: 'active', docType: 'invoice' }, r.payload); eq(I.draftFromSettlement(s).manualItems.map((x) => x.estId), ['e1'], '저장된 정산서에서 초안을 되짚으면 연결 견적 복원');
  const P = require_prior(s); ok(P === 4000, '★ 이 청구서가 e1 의 기청구 4,000 으로 잡힘(priorByEst) — ' + P); }
function require_prior(s) { return (s.status !== 'void' && s.docType === 'invoice' && s.perEst && s.perEst.e1) || 0; }
console.log('\n통과 ' + pass + ' / 실패 ' + fail); if (fail) process.exit(1);
