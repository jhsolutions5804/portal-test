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
