import assert from 'node:assert/strict';
import {salesRows} from '../app/modules/plan/sales.js';
const invoice={docType:'invoice',recipientId:'c',status:'active',total:110};
const model=salesRows({companies:[{id:'c',company:'가상',roleClient:true}],projects:[],
  estimates:['active','void','closed'].map(status=>({status,clientId:'c',items:[{amount:1000}]})),
  settlements:[invoice,{...invoice,status:'done',total:220},{...invoice,status:'void'},{...invoice,docType:'payment'}]});
assert.equal(model.quoted,1100);
assert.equal(model.rows.length,3);
assert.equal(model.totals.inv,330);
assert.equal(model.totals.receivable,110);
assert.equal(model.totals.invDone,220);
assert.ok(model.rows.every(r=>r.party==='가상'));
const payment={...invoice,docType:'payment',total:550};
const payout=salesRows({companies:[],projects:[],estimates:[{id:'e'}],
  settlements:[invoice,payment,{...payment,status:'void'},{...payment,status:'done',total:330}]},true);
assert.equal(payout.rows.length,2);
assert.equal(payout.totals.pay,880);
assert.equal(payout.totals.payDone,330);
assert.equal(payout.totals.payable,550);
assert.equal(payout.totals.inv,0);
assert.equal(payout.quoted,0);

import { projectBalances } from '../app/modules/plan/sales.js';
const pair={pjtIds:['a','b'],status:'active',docType:'payment',amount:500,perPjtAmount:{a:350,b:150}};
const summary=projectBalances({
  projects:[{id:'a'},{id:'b'}],
  estimates:[{pjtId:'a',items:[{amount:1000}]},{pjtId:'a',status:'void',items:[{amount:900}]}],
  settlements:[pair,{...pair,status:'void'},{docType:'payment',pjtId:'a',amount:80,status:'done'},
    {docType:'invoice',pjtId:'a',amount:550,status:'done'},{docType:'invoice',pjtId:'a',amount:230,status:'active'}]
});
const a=summary.find(r=>r.project.id==='a');
assert.deepEqual([a.est,a.billed,a.done,a.due,a.paid,a.sent,a.pending,a.profit],[1000,780,550,230,430,80,350,350]);
assert.equal(summary.find(r=>r.project.id==='b').pending,150);

import {projectDocuments} from '../app/modules/plan/sales.js';
const shared={bill:true,x:{pjtId:'a',pjtIds:['a','b']}};
const solo={bill:false,x:{pjtId:'b'}};
const docs=[shared,solo,{bill:true,x:{}}];
assert.deepEqual(projectDocuments(docs,'a'),[shared]);
assert.deepEqual(projectDocuments(docs,'b'),[shared,solo]);
assert.deepEqual(projectDocuments(docs,'c'),[]);
assert.deepEqual(projectDocuments(docs,''),docs);

const history=salesRows({companies:[],projects:[],settlements:[],
  estimates:['active','closed','void'].map((status,i)=>({status,id:String(i),items:[{amount:1000}],replacedBy:i===2?'r2':''}))},false,true);
assert.deepEqual(history.rows.map(r=>r.status),['유효 견적','종결','개정 전']);
assert.equal(history.quoted,1100);
