import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { monthlyMgmtHtml } from '../app/modules/plan/monthly-mgmt-view.js';
import { reportDocument } from '../app/modules/plan/monthly-report-doc.js';
const { JSDOM } = createRequire(import.meta.url)('../scripts/dev/node_modules/jsdom');
globalThis.document = new JSDOM('').window.document;
const state = { ym:'2026-12', srv:{state:'denied'}, rows:[{id:'x',name:'<img src=x>'}], mgmt:{enabled:true,listState:'ok'} };
const page = new JSDOM(reportDocument(state)).window.document;
assert.match(page.title,/2026-12/);
assert.match(page.body.textContent,/청구·수금 금액만/);
assert.match(page.body.textContent,/<img src=x>/);
assert.doesNotMatch(page.body.textContent,/스냅샷 저장/);
assert.equal(page.querySelectorAll('a,button,img,script').length,0);
for (const act of ['file','print','csv']) {
  const selector = '[data-mm-act="' + act + '"]';
  assert.equal(new JSDOM(monthlyMgmtHtml(state)).window.document.querySelector(selector).disabled,false);
  assert.equal(new JSDOM(monthlyMgmtHtml({...state,srv:{state:'loading'}})).window.document.querySelector(selector).disabled,true);
}

assert.match(page.querySelector('style').textContent,/size:A4 portrait/);
const tables = [...page.querySelectorAll('table')].slice(0,2);
assert.deepEqual(tables.map(t=>t.tHead.rows[0].cells.length),[5,6]);
for (const table of tables) assert.match(table.tBodies[0].textContent,/<img src=x>/);

assert.match(page.querySelector('style').textContent,/break-before:page/);
const analysis = page.querySelector('.mm-analysis');
assert.match(analysis.textContent,/최근 6개월 추이/);
assert.match(analysis.textContent,/원가 달성률/);
assert.ok(!analysis.contains(tables[0]));
