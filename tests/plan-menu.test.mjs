import assert from 'node:assert/strict';
import {groupPlanItems} from '../app/shared/plan-menu.js';
import {LEGACY_DEFS,sideConfig} from '../app/modules/legacy/list.js';
const plan=LEGACY_DEFS.find(d=>d.id==='plan');
function groups(me){
  const allowed=sideConfig(plan,'home','',me).sections.flatMap(s=>s.items.map(i=>[i.key,i.href]));
  const menu=groupPlanItems(allowed);
  assert.deepEqual(menu.flatMap(g=>g.items).sort(),allowed.sort());
  return menu.map(g=>g.label);
}
assert.deepEqual(groups({admin:true}),['홈','영업관리','마감·원가','거래처·계약']);
assert.deepEqual(groups({perms:{planSales:true}}),['홈','영업관리','거래처·계약']);
assert.deepEqual(groups({perms:{planClose:true}}),['홈','영업관리','마감·원가']);
assert.deepEqual(groups({perms:{planPlan:true}}),['홈','영업관리','마감·원가','거래처·계약']);
assert.deepEqual(groups({isGuest:true}),[]);

// 묶음 안 항목과 순서(2026-12-24 개편): 팀별 노무비는 마감·원가, 비용장부 대조는 이관 전까지 맨 아래
const keys=(me,label)=>(groupPlanItems(sideConfig(plan,'home','',me).sections.flatMap(s=>s.items.map(i=>[i.key,i.label]))).find(g=>g.label===label)?.items||[]).map(([k])=>k);
assert.deepEqual(keys({admin:true},'마감·원가'),['closing','monthly','teamlabor','acct']);
assert.deepEqual(keys({admin:true},'거래처·계약'),['comp','partners','contracts']);
assert.deepEqual(keys({perms:{planPlan:true}},'마감·원가'),['teamlabor']);
assert.deepEqual(keys({perms:{planClose:true}},'마감·원가'),['closing','monthly','acct']);
assert.equal(plan.sections.find(s=>s.key==='sales').label,'영업관리');
