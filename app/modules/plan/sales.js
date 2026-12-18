import { esc } from '../../core/ui.js?v=20261218t8';
import { won } from './ui.js?v=20261218t8';
import { clients, estTotal, isEstActive } from './estimates.js?v=20261218t8';
import { settleSummary } from './settlements.js?v=20261218t8';

export function salesRows({companies, estimates, settlements, projects}) {
  const names = new Map(companies.map(x => [x.id,x.company]));
  const sites = new Map(projects.map(x => [x.id,x.name || x.code]));
  const invoices = settlements.filter(x => x.docType === 'invoice' && x.status !== 'void');
  const active = estimates.filter(isEstActive);
  const rows = [...active,...invoices].map((x,i) => {
    const bill = i >= active.length;
    const company = bill ? x.recipientId : x.clientId;
    const party = (bill ? x.recipient : x.client)?.company || names.get(company) || '미지정';
    const title = x.title || sites.get(x.pjtId) || '대금청구서';
    return { x, bill, company, party, title, key:(bill?'b':'e')+x.id, date:(bill?x.issueDate:x.date)||'',
      amount:bill ? Number(x.total)||0 : estTotal(x), status:bill ? (x.status==='done'?'수금 완료':'미수금') : '유효 견적' };
  }).sort((a,b)=>b.date.localeCompare(a.date));
  return {rows,customers:clients(companies), totals: settleSummary(invoices),quoted:active.reduce((v,x)=>v+estTotal(x),0)};
}

export function salesView(root, model, state, open) {
  const {rows,customers,totals,quoted}=model;
  const btn=(action,label,primary=false)=>`<button class="jh-btn" data-variant="${primary?'primary':'secondary'}" data-sales="${action}">${label}</button>`;
  const metric=(label,n)=>`<div><small>${label}</small><b>${won(n)}원</b></div>`;
  root.innerHTML=`<div class="sales-hub"><div class="jh-plan__bar"><strong>영업 통합</strong><input class="jh-input" placeholder="거래처 · 공사명 · 문서번호 검색" aria-label="영업 검색">${btn('companies','거래처 관리')}${btn('issue','청구서 작성')}${btn('new','＋ 견적 작성',true)}</div>
    <div class="jh-card sales-stats">${metric('전체 유효 견적',quoted)}${metric('청구액',totals.inv)}${metric('수금액',totals.invDone)}${metric('미수금',totals.receivable)}</div>
    <div class="sales-panes"><aside class="jh-card"></aside><article class="jh-card"></article><section class="jh-card"></section></div></div>`;
  const [left,list,right]=root.querySelector('.sales-panes').children;
  const input=root.querySelector('input');
  input.value=state.q;
  let sel;
  function draw(){
    const filtered=rows.filter(r=>(!state.company||r.company===state.company)&&[r.title,r.party,r.x.no].join(' ').toLowerCase().includes(state.q.trim().toLowerCase()));
    const groups=[filtered,filtered.filter(r=>!r.bill),filtered.filter(r=>r.bill),filtered.filter(r=>r.status==='미수금')];
    const items=groups[state.tab];
    sel=items.find(r=>r.key===state.key)||items[0];
    state.key=sel?.key;
    const counts=new Map();
    rows.forEach(r=>counts.set(r.company,(counts.get(r.company)||0)+1));
    left.innerHTML='<h3>거래처</h3>'+[{id:'',company:'전체 거래처'},...customers].map(x=>`<button data-party="${esc(x.id)}" aria-pressed="${state.company===x.id}"><span>${esc(x.company)}</span><small>${x.id?counts.get(x.id)||0:rows.length}</small></button>`).join('');
    list.innerHTML='<div>'+['전체','견적','청구·수금','미수금'].map((x,i)=>`<button data-group="${i}" aria-pressed="${i===state.tab}">${x} ${groups[i].length}</button>`).join('')+'</div>'+items.map(r=>`<button data-row="${esc(r.key)}" aria-pressed="${sel===r}"><span>${esc(r.party)}<small>${esc(r.date)}</small></span><span title="${esc(r.title)}">${esc(r.title)}<small>${esc(r.x.no)}</small></span><b>${won(r.amount)}</b><small>${r.status}</small></button>`).join('')+(items.length?'':'<p>해당 문서가 없습니다.</p>');
    const x=sel?.x;
    right.innerHTML=sel?`<small>${sel.status} · ${esc(x.no)}</small><h3>${esc(sel.title)}</h3><p>${esc(sel.party)}</p><small>${esc((sel.bill?x.recipient?.contact:x.clientContact)||'담당자 미지정')}</small>
      ${metric('합계 (부가세 포함)',sel.amount)}
      ${btn('detail',sel.bill?'청구 상세 · 수금 관리':'견적 상세 · 개정 · 인쇄',true)}
      ${sel.bill||!x.pjtId?'':btn('from','이 견적으로 청구서 작성')}`:'<p>문서를 선택하세요.</p>';
    right.innerHTML+='<hr>'+btn('quotes','견적 전체 · 개정 이력')+btn('bills','청구·수금 전체');
    list.scrollTop=state.top;left.scrollTop=state.side;
  }
  input.oninput=()=>{state.q=input.value;state.top=0;draw();};
  root.querySelector('.sales-hub').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    state.side=left.scrollTop;state.top=list.scrollTop;
    if(d.sales){open(d.sales,sel);return;}
    if(d.party!==undefined){state.company=d.party;state.tab=0;state.q=input.value='';state.top=0;}
    if(d.group!==undefined){state.tab=Number(d.group);state.top=0;}
    if(d.row)state.key=d.row;
    draw();
  };
  draw();
}
