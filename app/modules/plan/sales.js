import { esc } from '../../core/ui.js?v=20261221t1';
import { won } from './ui.js?v=20261221t1';
import { clients, estSupply, itemAmt, estTotal, isEstActive } from './estimates.js?v=20261221t1';
import { settleSummary } from './settlements.js?v=20261221t1';

export function salesRows({companies, estimates, settlements, projects}, payout=false) {
  const names = new Map(companies.map(x => [x.id,x.company]));
  const sites = new Map(projects.map(x => [x.id,x.name || x.code]));
  const invoices = settlements.filter(x => x.docType === (payout?'payment':'invoice') && x.status !== 'void');
  const active = payout?[]:estimates.filter(isEstActive);
  const rows = [...active,...invoices].map((x,i) => {
    const bill = i >= active.length;
    const company = bill ? x.recipientId : x.clientId;
    const party = (bill ? x.recipient : x.client)?.company || names.get(company) || '미지정';
    const project = [...new Set([x.pjtId,...(x.pjtIds||[])].map(id=>sites.get(id)).filter(Boolean))].join(', ');
    const title = x.title || project || x.lines?.[0]?.name || (payout?'지급예정서':'대금청구서');
    return { x, bill, company, party, title, project, key:(bill?'b':'e')+x.id, date:(bill?x.issueDate:x.date)||'',
      amount:bill ? Number(x.total)||0 : estTotal(x), status:payout ? (x.status==='done'?'지급 완료':'미지급') : bill ? (x.status==='done'?'수금 완료':'미수금') : '유효 견적' };
  }).sort((a,b)=>b.date.localeCompare(a.date));
  const customers=clients(companies);
  if(payout)for(const r of rows){
    if(r.company&&!customers.some(c=>c.id===r.company))customers.push({id:r.company,company:r.party});
  }
  return {rows,customers, totals: settleSummary(invoices),quoted:active.reduce((v,x)=>v+estTotal(x),0)};
}

function preview(row) {
  const {x,bill,amount,project}=row;
  const supply=bill?x.supply:estSupply(x);
  const vat=bill?x.vat:amount-supply;
  const lines=(bill?x.lines:x.items)||[];
  const field=(label,v)=>`<div><small>${label}</small>${esc(v||'—')}</div>`;
  const money=n=>Number.isFinite(n)?won(n)+'원':'—';
  const pay=x.docType==='payment';
  const dates=bill?field(pay?'지급 예정일':'수금 예정일',x.payDate):field('작성자',x.authorName);
  return `<div class="sales-meta">${field('거래처',row.party)}${field('담당자',bill?x.recipient?.contact:x.clientContact)}
    ${field('프로젝트',project)}${field(bill?'발행일':'작성일',row.date)}${dates}
    ${field(bill?'기준월':'발행처',bill?x.baseMonth:x.issuer?.company)}</div>
    <div class="sales-money">${field('공급가액',money(supply))}${field('부가세',money(vat))}${field('합계',money(amount))}</div>
    ${lines.length?`<div class="sales-lines"><table><thead><tr><th>품목 · ${lines.length}건</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>${lines.map(it=>`<tr><td>${esc(it.name)}<small>${esc(it.spec)}</small></td><td>${esc(it.qty??'—')}</td><td>${it.price==null?'—':won(it.price)}</td><td>${won(itemAmt(it))}</td></tr>`).join('')}</tbody></table></div>`:''}
    ${x.notes?`<details><summary>특기사항</summary>${esc(x.notes)}</details>`:''}`;
}

export function salesView(root, model, state, open) {
  const {rows,customers,totals,quoted}=model;
  const pay=state.pay;
  const tabs=pay?['전체','미지급','지급 완료']:['전체','견적','청구·수금','미수금'];
  const btn=(action,label,primary=false)=>`<button class="jh-btn" data-variant="${primary?'primary':'secondary'}" data-sales="${action}">${label}</button>`;
  const metric=(label,n)=>`<div><small>${label}</small><b>${won(n)}원</b></div>`;
  root.innerHTML=`<div class="sales-hub"><div class="jh-plan__bar"><strong>영업 통합</strong>${state.canPay?btn('in','견적·수금',!pay)+btn('out','지급·정산',pay):''}<a class="jh-btn" data-variant="ghost" href="#/plan/projects">프로젝트별 현황 ↗</a><input class="jh-input" placeholder="거래처 · 공사명 · 문서번호 검색" aria-label="영업 검색">${pay?btn('partners','협력사 관리')+btn('issue','＋ 지급예정서 작성',true):btn('companies','거래처 관리')+btn('issue','청구서 작성')+btn('new','＋ 견적 작성',true)}</div>
    <div class="jh-card sales-stats">${pay?metric('지급예정서 합계',totals.pay)+metric('지급 완료',totals.payDone)+metric('미지급',totals.payable):metric('전체 유효 견적',quoted)+metric('청구액',totals.inv)+metric('수금액',totals.invDone)+metric('미수금',totals.receivable)}</div>
    <div class="sales-panes"><aside class="jh-card"></aside><article class="jh-card"><div class="sales-tabs"></div><div class="sales-docs"></div></article><section class="jh-card"></section></div></div>`;
  const [left,center,right]=root.querySelector('.sales-panes').children;
  const [filters,list]=center.children;
  const input=root.querySelector('input');
  input.value=state.q;
  let sel;
  function draw(){
    const filtered=rows.filter(r=>(!state.company||r.company===state.company)&&[r.title,r.party,r.x.no].join(' ').toLowerCase().includes(state.q.trim().toLowerCase()));
    const groups=pay?[filtered,filtered.filter(r=>r.x.status!=='done'),filtered.filter(r=>r.x.status==='done')]:[filtered,filtered.filter(r=>!r.bill),filtered.filter(r=>r.bill),filtered.filter(r=>r.status==='미수금')];
    const items=groups[state.tab];
    sel=items.find(r=>r.key===state.key)||items[0];
    state.key=sel?.key;
    const counts=new Map();
    rows.forEach(r=>counts.set(r.company,(counts.get(r.company)||0)+1));
    left.innerHTML='<h3>거래처</h3>'+[{id:'',company:'전체 거래처'},...customers].map(x=>`<button data-party="${esc(x.id)}" aria-pressed="${state.company===x.id}"><span>${esc(x.company)}</span><small>${x.id?counts.get(x.id)||0:rows.length}</small></button>`).join('');
    filters.innerHTML=tabs.map((x,i)=>`<button data-group="${i}" aria-pressed="${i===state.tab}">${x} ${groups[i].length}</button>`).join('');
    list.innerHTML=items.map(r=>`<button data-row="${esc(r.key)}" aria-pressed="${sel===r}"><span>${esc(r.party)}<small>${esc(r.date)}</small></span><span title="${esc(r.title)}">${esc(r.title)}<small>${esc(r.x.no)}</small></span><b>${won(r.amount)}</b><small>${r.status}</small></button>`).join('')+(items.length?'':'<p>해당 문서가 없습니다.</p>');
    const x=sel?.x;
    right.innerHTML=sel?`<small>${sel.status} · ${esc(x.no)}</small><h3>${esc(sel.title)}</h3>${preview(sel)}
      ${btn('detail',pay?'지급 상세 · 완결 관리':sel.bill?'청구 상세 · 수금 관리':'견적 상세 · 개정 · 인쇄',true)}
      ${sel.bill||!x.pjtId?'':btn('from','이 견적으로 청구서 작성')}`:'<p>문서를 선택하세요.</p>';
    right.scrollTop=0;
    right.innerHTML+='<div class="sales-links">'+(pay?btn('bills','지급·정산 전체'):btn('quotes','견적 전체 · 개정 이력')+btn('bills','청구·수금 전체'))+'</div>';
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
