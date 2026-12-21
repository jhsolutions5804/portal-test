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
assert.deepEqual(groups({admin:true}),['홈','영업관리','경영분석','거래처 관리']);
assert.deepEqual(groups({perms:{planSales:true}}),['홈','영업관리','거래처 관리']);
assert.deepEqual(groups({perms:{planClose:true}}),['홈','영업관리','경영분석']);
assert.deepEqual(groups({perms:{planPlan:true}}),['홈','영업관리','거래처 관리']);
assert.deepEqual(groups({isGuest:true}),[]);
