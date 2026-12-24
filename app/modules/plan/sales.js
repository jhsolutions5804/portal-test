import { groupPlanItems } from '../../shared/plan-menu.js?v=20261224t';
import { esc } from '../../core/ui.js?v=20261224t';
import { isVendorCompany } from './logic.js?v=20261224t';
import { won } from './ui.js?v=20261224t';
import { filterEstimates, sortEstimates, clients, estSupply, itemAmt, estTotal, isEstActive } from './estimates.js?v=20261224t';
import { settleSummary } from './settlements.js?v=20261224t';

export function salesRows({companies, estimates, settlements, projects}, payout=false, history=false) {
  const names = new Map(companies.map(x => [x.id,x.company]));
  const sites = new Map(projects.map(x => [x.id,x.name || x.code]));
  const invoices = settlements.filter(x => x.docType === (payout?'payment':'invoice') && x.status !== 'void');
  const active = payout?[]:history?sortEstimates(estimates):estimates.filter(isEstActive);
  const rows = [...active,...invoices].map((x,i) => {
    const bill = i >= active.length;
    const company = bill ? x.recipientId : x.clientId;
    const party = (bill ? x.recipient : x.client)?.company || names.get(company) || '미지정';
    const project = [...new Set([x.pjtId,...(x.pjtIds||[])].map(id=>sites.get(id)).filter(Boolean))].join(', ');
    const title = x.title || project || x.lines?.[0]?.name || (payout?'지급예정서':'대금청구서');
    return { x, bill, company, party, title, project, key:(bill?'b':'e')+x.id, date:(bill?x.issueDate:x.date)||'',
      amount:bill ? Number(x.total)||0 : estTotal(x), status:payout ? (x.status==='done'?'지급 완료':'미지급') : bill ? (x.status==='done'?'수금 완료':'미수금') : x.status==='closed'?'종결':x.status==='void'?(x.replacedBy?'개정 전':'폐기'):'유효 견적' };
  }).sort((a,b)=>b.date.localeCompare(a.date));
  const customers=payout?companies.filter(isVendorCompany):clients(companies);
  // 구분을 바꾼 뒤에도 문서가 있는 업체는 필터에 남긴다.
  for(const r of rows){
    if(r.company&&!customers.some(c=>c.id===r.company))customers.push({id:r.company,company:r.party});
  }
  return {rows,customers, totals: settleSummary(invoices),quoted:active.filter(isEstActive).reduce((v,x)=>v+estTotal(x),0)};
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
  return `<div class="sales-meta">${field(x.docType==='payment'?'협력사':'도급사',row.party)}${field('담당자',bill?x.recipient?.contact:x.clientContact)}
    ${field('프로젝트',project)}${field(bill?'발행일':'작성일',row.date)}${dates}
    ${field(bill?'기준월':'발행처',bill?x.baseMonth:x.issuer?.company)}</div>
    <div class="sales-money">${field('공급가액',money(supply))}${field('부가세',money(vat))}${field('합계',money(amount))}</div>
    ${lines.length?`<div class="sales-lines"><table><thead><tr><th>품목 · ${lines.length}건</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>${lines.map(it=>`<tr><td>${esc(it.name)}<small>${esc(it.spec)}</small></td><td>${esc(it.qty??'—')}</td><td>${it.price==null?'—':won(it.price)}</td><td>${won(itemAmt(it))}</td></tr>`).join('')}</tbody></table></div>`:''}
    ${x.notes?`<details><summary>특기사항</summary>${esc(x.notes)}</details>`:''}`;
}

export function projectDocuments(rows,id){
  return id ? rows.filter(r=>r.bill?settleBelongsToPjt(r.x,id):r.x.pjtId===id) : rows;
}

export function salesView(root, model, state, open) {
  const {rows,customers,totals,quoted}=model;
  const pay=state.pay;
  const who=pay?'협력사':'도급사';
  const tabs=pay?['전체','미지급','지급 완료']:[model.archive?'유효 문서':'전체',model.archive?'견적 이력':'견적','청구·수금','미수금'];
  const btn=(action,label,primary=false)=>`<button class="jh-btn" data-variant="${primary?'primary':'secondary'}" data-sales="${action}">${label}</button>`;
  const metric=(label,n)=>`<div><small>${label}</small><b>${won(n)}원</b></div>`;
  root.innerHTML=`<div class="sales-hub"><div class="jh-plan__bar">${salesNav(state)}<input class="jh-input" placeholder="${who} · 공사명 · 문서번호 검색" aria-label="영업 검색">${pay?btn('partners','협력사 관리')+btn('issue','＋ 지급예정서 작성',true):btn('companies','도급사 관리')+btn('issue','청구서 작성')+btn('new','＋ 견적 작성',true)}</div>
    <div class="jh-card sales-stats">${pay?metric('지급예정서 합계',totals.pay)+metric('지급 완료',totals.payDone)+metric('미지급',totals.payable):metric('전체 유효 견적',quoted)+metric('청구액',totals.inv)+metric('수금액',totals.invDone)+metric('미수금',totals.receivable)}</div>
    <div class="sales-panes"><aside class="jh-card"></aside><article class="jh-card"><div class="sales-tabs"></div><div class="sales-docs"></div></article><section class="jh-card"></section></div></div>`;
  const [left,center,right]=root.querySelector('.sales-panes').children;
  const projects=model.projects && sortProjects(model.projects);
  const panes=left.parentElement;
  if(projects)state.expanded??=true;
  const stats=root.querySelector('.sales-stats');
  if(projects){
    center.insertAdjacentHTML('afterbegin',`<div class="sales-controls"><select aria-label="${who} 필터" class="jh-select"><option value="">전체 ${who}</option>${customers.map(c=>`<option value="${esc(c.id)}">${esc(c.company)}</option>`).join('')}</select>
      <input type="month" class="jh-input" aria-label="작성·발행월"><button data-reset>초기화</button></div>`);
    const party=center.querySelector('select'),month=center.querySelector('input');
    party.value=state.company;month.value=state.month||'';
    party.onchange=month.onchange=()=>{state.company=party.value;state.month=month.value;state.top=0;draw();};
    left.innerHTML='<h3>프로젝트 <button data-sales="register">＋ 등록</button></h3><select class="jh-select" aria-label="프로젝트 상태"><option value="">전체 현장</option><option value="run">진행 중</option><option value="done">종료</option></select><input class="jh-input" aria-label="프로젝트 검색" placeholder="프로젝트 · 현장 검색"><div></div>';
    const status=left.querySelector('select');
    status.value=state.siteStatus||'';
    status.onchange=()=>{state.siteStatus=status.value;state.side=0;drawRail();};
    const find=left.querySelector('input');
    find.value=state.find||'';
    find.oninput=()=>{state.find=find.value;state.side=0;drawRail();};
  }
  function drawRail(){
    const visible=filterProjects(projects,{q:state.find,status:state.siteStatus});
    left.lastElementChild.innerHTML=[{id:'',name:'전체 프로젝트'},...visible].map(p=>`<button data-site="${esc(p.id)}" aria-pressed="${(state.projectId||'')===p.id}"><span>${esc(p.name||p.site||p.code)}<small>${esc(p.code)}</small></span><small>${projectDocuments(rows,p.id).length}</small></button>`).join('');
  }
  const filters=center.querySelector('.sales-tabs'),list=center.querySelector('.sales-docs');
  const input=root.querySelector('input');
  input.value=state.q;
  let sel;
  const remember=()=>model.remember?.();
  const reveal=(box,item)=>{
    if(!item)return;
    const area=box.getBoundingClientRect(),rect=item.getBoundingClientRect();
    if(rect.top<area.top)box.scrollTop+=rect.top-area.top;
    else if(rect.bottom>area.bottom)box.scrollTop+=rect.bottom-area.bottom;
  };
  if(projects){
    for(const [box,key] of [[list,'top'],[left,'side'],[right,'detail']]){
      box.onscroll=()=>{if(box.isConnected){state[key]=box.scrollTop;remember();}};
    }
    left.addEventListener('change',remember);
    left.addEventListener('input',remember);
    model.redraw=()=>draw();
  }
  function draw(keepRows=false){
    const scoped=projectDocuments(rows,state.projectId);
    if(projects&&!keepRows){
      drawRail();
      const v=settleSummary(scoped.filter(r=>r.bill).map(r=>r.x));
      const sum=scoped.reduce((n,r)=>r.bill?n:n+r.amount,0);
      stats.innerHTML=pay?metric('지급예정서 합계',v.pay)+metric('지급 완료',v.payDone)+metric('미지급',v.payable):metric('유효 견적',sum)+metric('청구액',v.inv)+metric('수금액',v.invDone)+metric('미수금',v.receivable);
      stats.style.gridTemplateColumns='repeat('+stats.childElementCount+',1fr)';
      const p=projects.find(x=>x.id===state.projectId);
      filters.setAttribute('data-scope',(p?.name||p?.code||'전체 프로젝트')+' · 문서 총액 기준');
    }
    const filtered=scoped.filter(r=>(!projects||!state.month||r.date.startsWith(state.month))&&(!state.company||r.company===state.company)&&[r.title,r.party,r.x.no].join(' ').toLowerCase().includes(state.q.trim().toLowerCase()));
    const groups=pay?[filtered,filtered.filter(r=>r.x.status!=='done'),filtered.filter(r=>r.x.status==='done')]:[filtered,filtered.filter(r=>!r.bill),filtered.filter(r=>r.bill),filtered.filter(r=>r.status==='미수금')];
    const archive=model.archive && state.tab===1;
    if(model.archive){
      const matches=new Set(filterEstimates(model.archive.map(r=>r.x),projects,{
        pjt:state.projectId,month:state.month,status:state.quoteStatus,pjtStatus:state.buildStatus,
        q:state.q.trim(),hideReplaced:!state.previous
      }));
      groups[1]=model.archive.filter(r=>matches.has(r.x)&&(!state.company||r.company===state.company));
    }
    const items=groups[state.tab];
    const old=state.key;
    sel=items.find(r=>r.key===state.key)||items[0];
    if(sel?.key!==old)state.detail=0;
    state.key=sel?.key;remember();
    const counts=new Map();
    rows.forEach(r=>counts.set(r.company,(counts.get(r.company)||0)+1));
    if(!projects)left.innerHTML='<h3>'+who+'</h3>'+[{id:'',company:'전체 '+who},...customers].map(x=>`<button data-party="${esc(x.id)}" aria-pressed="${state.company===x.id}"><span>${esc(x.company)}</span><small>${x.id?counts.get(x.id)||0:rows.length}</small></button>`).join('');
    if(!keepRows){
    filters.innerHTML=tabs.map((x,i)=>`<button data-group="${i}" aria-pressed="${i===state.tab}">${x} ${groups[i].length}</button>`).join('');
    if(archive){
      filters.insertAdjacentHTML('beforeend',`<div class="quote-options">
        <select class="jh-select" aria-label="견적 상태"><option value="">견적 상태 전체</option><option value="active">유효</option><option value="closed">종결</option><option value="void">폐기</option></select>
        <select class="jh-select" aria-label="현장 상태"><option value="">현장 상태 전체</option><option value="run">진행 중</option><option value="done">종료</option></select>
        <label><input type="checkbox" ${state.previous?'':'checked'}> 개정 전 숨김</label></div>`);
      const [status,site,hidden]=filters.querySelectorAll('select,input');
      status.value=state.quoteStatus||'';site.value=state.buildStatus||'';
      status.onchange=site.onchange=hidden.onchange=()=>{
        state.quoteStatus=status.value;state.buildStatus=site.value;state.previous=!hidden.checked;
        state.top=0;draw();
      };
    }
    input.placeholder=archive?'견적명 · 번호 · 도급사 · 현장 · 품목 검색':who+' · 공사명 · 문서번호 검색';
    list.classList.toggle('quote-list',!!archive);
    list.innerHTML=items.map(r=>`<button data-row="${esc(r.key)}" aria-pressed="${sel===r}"><span>${esc(r.party)}<small>${esc(r.date)}</small></span><span title="${esc(r.title)}">${esc(r.title)}<small>${esc(r.x.no)}${archive?' · '+esc(r.project||'현장 미지정')+(r.x.rev>1?' · 개정 '+esc(r.x.rev)+'차':''):''}</small></span><b>${won(r.amount)}</b><small>${r.status}</small></button>`).join('')+(items.length?'':'<p>해당 문서가 없습니다.</p>');
    }
    const x=sel?.x;
    panes.classList.toggle('doc-wide',!!projects&&state.expanded);
    if(projects && state.expanded){
      right.innerHTML=`<div class="doc-tools"><strong>${sel?esc(sel.status)+' · '+esc(x.no):'문서 상세'}</strong>
        ${sel&&!sel.bill&&isEstActive(x)&&x.pjtId?btn('from','청구서 작성'):''}
        ${btn('bills',pay?'지급·정산 전체':'청구·수금 전체')}
        ${btn('width','목록 넓히기 ↗')}</div><div class="doc-inner"></div>`;
      const node=right.lastElementChild;
      if(sel){
        model.showDocument(node,sel,id=>{
          const revision=model.archive.find(r=>r.x.id===id);
          if(!revision)return;
          state.key=revision.key;state.tab=1;state.previous=true;
          if(state.projectId && state.projectId!==revision.x.pjtId){
            state.projectId=revision.x.pjtId||'';
            open('project',{id:state.projectId});
          }
          state.company=state.month=state.q=state.quoteStatus=state.buildStatus='';
          input.value=center.querySelector('select').value=center.querySelector('input').value='';
          draw();
          reveal(list,list.querySelector('[aria-pressed=true]'));
        });
        const linked=sel.bill?[]:rows.filter(r=>r.bill&&r.x.perEst?.[x.id]>0);
        const billed=linked.reduce((total,r)=>total+Number(r.x.perEst[x.id]),0);
        const progress=sel.bill
          ?`<span>처리 상태<strong>${sel.status}</strong></span><span>기준월<strong>${esc(x.baseMonth||'—')}</strong></span>`
          :`<span>연결 청구서<strong>${linked.length}건</strong></span><span>연결 청구액 · 공급가액<strong>${won(billed)}원</strong></span>`;
        right.insertAdjacentHTML('beforeend',`<div class="doc-status">${progress}<span>문서 이력<strong>${esc(sel.date)} · ${sel.bill?'발행':x.rev>1?'개정 r'+esc(x.rev):'최초 발행'}</strong></span></div>`);
      }
      else node.innerHTML='<p>조건에 맞는 문서가 없습니다.</p>';
      right.scrollTop=projects?state.detail||0:0;
      list.scrollTop=state.top;left.scrollTop=state.side;
      return;
    }
    right.innerHTML=sel?`<small>${sel.status} · ${esc(x.no)}</small><h3>${esc(sel.title)}</h3>${preview(sel)}
      ${btn('detail',pay?'지급 상세 · 완결 관리':sel.bill?'청구 상세 · 수금 관리':'견적 상세 · 개정 · 인쇄',true)}
      ${sel.bill||!isEstActive(x)||!x.pjtId?'':btn('from','이 견적으로 청구서 작성')}`:'<p>문서를 선택하세요.</p>';
    if(projects)right.insertAdjacentHTML('afterbegin',btn('width','상세 넓히기 ↗'));
    right.scrollTop=projects?state.detail||0:0;
    right.innerHTML+='<div class="sales-links">'+(pay?btn('bills','지급·정산 전체'):(projects?'':btn('quotes','견적 전체 · 개정 이력'))+btn('bills','청구·수금 전체'))+'</div>';
    list.scrollTop=state.top;left.scrollTop=state.side;
  }
  input.oninput=()=>{state.q=input.value;state.top=0;draw();};
  const hub=root.querySelector('.sales-hub');
  const editing=()=>right.querySelector('[data-es-act="save"],[data-sl-act="link-save"],[data-sl-act="acct-save"]');
  if(projects){
    const lock=()=>{
      const busy=!!editing();
      for(const el of [left,center,hub.firstElementChild,right.querySelector('.doc-tools')])if(el)el.inert=busy;
    };
    new MutationObserver(lock).observe(right,{childList:true,subtree:true});
    list.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      const item=e.target.closest('[data-row]');
      if(!item)return;
      e.preventDefault();
      const next=e.key==='ArrowDown'?item.nextElementSibling:item.previousElementSibling;
      if(next){next.click();next.focus({preventScroll:true});reveal(list,next);}
    };
    list.ondblclick=e=>{
      if(!state.expanded && e.target.closest('[data-row]')){state.expanded=true;draw();}
    };
  }
  hub.onclick=e=>{
    if(e.composedPath().some(el=>el.classList?.contains('doc-inner')))return;
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    state.side=left.scrollTop;state.top=list.scrollTop;
    if(d.site!==undefined||b.hasAttribute('data-reset')){
      if(d.site!==undefined){
        state.projectId=d.site;
        open('project',{id:d.site});
      }
      if(state.tab!==1||pay)state.tab=0;
      state.top=0;state.previous=false;state.quoteStatus=state.buildStatus='';
      state.company=state.month=state.q=input.value=center.querySelector('select').value=center.querySelector('input').value='';
      draw();return;
    }
    if(projects && (d.sales==='width'||d.sales==='detail')){
      state.expanded=!state.expanded;draw();
      reveal(list,list.querySelector('[aria-pressed=true]'));
      return;
    }
    if(d.sales){remember();open(d.sales,sel);return;}
    if(d.party!==undefined){state.company=d.party;state.tab=0;state.q=input.value='';state.top=0;}
    if(d.group!==undefined){state.tab=Number(d.group);state.top=0;}
    if(d.row){
      if(state.key===d.row)return;
      state.detail=0;state.key=d.row;
      list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      draw(true);return;
    }
    draw();
  };
  draw();
  if(projects&&!state.top)reveal(list,list.querySelector('[aria-pressed=true]'));
  const active=left.querySelector('[data-site][aria-pressed=true]');
  if(active && !state.side)reveal(left,active);
}

import { filterProjects, TYPE_LABEL, pjtSummary, settleAmountForPjt, settleBelongsToPjt, sortProjects } from './projects.js?v=20261224t';

export function projectBalances({projects,estimates,settlements}) {
  const completed=settlements.filter(s=>s.docType==='payment' && s.status==='done');
  return sortProjects(projects).map(p=>{
    const v=pjtSummary(p.id,estimates,settlements);
    const sent=completed.reduce((a,s)=>a+(settleBelongsToPjt(s,p.id)?settleAmountForPjt(s,p.id):0),0);
    return {...v,project:p,sent,pending:v.paid-sent};
  });
}

export function salesNav(state) {
  const tab=(key,name,on)=>`<button class="jh-btn" data-sales="${key}" aria-pressed="${on}" data-variant="${on?'primary':'secondary'}">${name}</button>`;
  return '<strong>영업관리</strong>'+tab('overview','종합현황',!!state.overview)+tab('in','견적·수금',!state.overview&&!state.pay)
    +(state.canPay?tab('out','지급·정산',!!state.pay):'');
}

export function overviewView(host,data,state,open){
  const rows=projectBalances(data);
  const columns=[['est','유효 견적'],['billed','청구액'],['done','수금액'],['due','미수금']];
  if(state.canPay)columns.push(['paid','지급예정서 발행'],['sent','지급 완료'],['pending','미지급금']);
  if(state.canPay && state.margin)columns.push(['profit','잠정 손익']);
  const tools=[['comp','도급사 관리'],['billing','청구·수금 전체']];
  const integrated=matchMedia('(min-width: 900px)').matches;
  if(!integrated)tools.unshift(['projects','프로젝트 관리'],['est','견적 이력']);
  if(state.canPay)tools.push(['payout','지급·정산 전체'],['partners','협력사 관리'],['teamlabor','팀별 노무비'],['contracts','위탁 계약서']);
  if(state.close)tools.push(['closing','월말 마감'],['monthly','월간 보고서'],['acct','비용장부 대조']);
  host.innerHTML=`<div class="sales-hub so-hub"><div class="jh-plan__bar">${salesNav(state)}
    <input class="jh-input" placeholder="프로젝트명 · 코드 · 현장 검색" aria-label="프로젝트 검색">
    ${integrated?'<button class="jh-btn" data-sales="register">＋ 프로젝트 등록</button>':''}
    <select class="jh-select" aria-label="관련 업무 열기"><option value="">관련 업무 열기</option>${groupPlanItems(tools).map(g=>`<optgroup label="${g.label}">${g.items.map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <div class="so-layout"><div class="jh-card so-card"><div class="jh-plan__bar"><strong>프로젝트별 누계</strong><span class="jh-field__hint">프로젝트 연결분 · 공급가액 기준 · 원</span></div>
    <div class="so-scroll"><table><thead><tr><th>프로젝트</th>${columns.map(([,label])=>`<th>${label}</th>`).join('')}</tr></thead><tbody></tbody><tfoot></tfoot></table></div>
    <div class="jh-field__hint">프로젝트명을 누르면 상세 내역이 열립니다. 프로젝트 미연결 문서는 집계에서 제외됩니다.${state.canPay&&state.margin?' 잠정 손익은 청구액에서 지급예정서 발행액을 뺀 값으로, 현장경비와 자체 인건비는 제외됩니다.':''}</div></div><dialog class="so-info jh-card" aria-label="프로젝트 정보"></dialog></div></div>`;
  const search=host.querySelector('input');
  const scroll=host.querySelector('.so-scroll');
  const info=host.querySelector('.so-info');
  const desktop=matchMedia('(min-width: 900px)');
  let selected;
  function syncInfo(){
    if(!desktop.matches){
      if(info.open && !info.matches(':modal'))closeInfo();
      return;
    }
    if(info.matches(':modal'))info.close();
    const buttons=[...scroll.querySelectorAll('[data-project]')];
    const current=buttons.find(b=>b.dataset.project===state.projectId)||buttons[0];
    if(current)inspect(current);
    else {
      selected=null;
      info.open=true;
      info.innerHTML='<strong>프로젝트 정보</strong><p class="jh-field__hint">표시할 프로젝트가 없습니다.</p>';
    }
  }
  const closeInfo=()=>{
    info.close();
    selected?.removeAttribute('aria-pressed');
    selected=null;
  };
  function inspect(b){
    const r=rows.find(row=>row.project.id===b.dataset.project);
    if(!r)return;
    const p=r.project;
    selected?.removeAttribute('aria-pressed');
    selected=b;
    state.projectId=p.id;
    b.setAttribute('aria-pressed','true');
    const fields=[['현장명',p.site],['발주처',p.client],['시공사',p.contractor],['도급사',p.partner],['정산 방식',TYPE_LABEL[p.type]||TYPE_LABEL.general]];
    const group=(title,keys)=>`<section><strong>${title}</strong><dl>${columns.filter(([k])=>keys.includes(k)).map(([k,label])=>`<dt>${label}</dt><dd data-col="${k}" data-sign="${Math.sign(r[k])}">${won(r[k])}원</dd>`).join('')}</dl></section>`;
    info.innerHTML=`<div class="jh-plan__bar"><strong>프로젝트 정보</strong><button type="button" class="jh-btn" data-variant="ghost" data-dismiss aria-label="프로젝트 정보 닫기">닫기 ×</button></div>
      <header><small>${p.status==='done'?'종료':'진행 중'}　${esc(p.code)}</small><h3>${esc(p.name||p.site||p.code||'이름 없음')}</h3></header>
      <dl>${fields.map(([label,v])=>`<dt>${label}</dt><dd>${esc(v||'—')}</dd>`).join('')}</dl>
      ${group('견적·수금',['est','billed','done','due'])}
      ${state.canPay?group('지급·정산',['paid','sent','pending','profit']):''}
      <button type="button" data-full class="jh-btn" data-variant="primary">프로젝트 상세 열기 →</button>`;
    if(!info.open){
      if(desktop.matches)info.open=true;
      else info.showModal();
    }
    info.scrollTop=0;
  }
  info.oncancel=e=>{e.preventDefault();closeInfo();};
  host.querySelector('.so-layout').onkeydown=e=>{
    if(!desktop.matches && e.key==='Escape' && selected){
      e.preventDefault();
      selected.focus({preventScroll:true});
      closeInfo();
    }
  };
  search.value=state.q;
  const cells=r=>columns.map(([k])=>`<td data-col="${k}" data-sign="${Math.sign(r[k])}">${won(r[k])}</td>`).join('');
  function draw(){
    const shown=rows.filter(({project:p})=>[p.code,p.name,p.site].join(' ').toLowerCase().includes(state.q.toLowerCase().trim()));
    const sums=Object.fromEntries(columns.map(([k])=>[k,shown.reduce((a,r)=>a+r[k],0)]));
    host.querySelector('tbody').innerHTML=shown.map(r=>{
      const p=r.project;
      return `<tr><td><button data-project="${esc(p.id)}">${esc(p.name||p.site||p.code||'이름 없음')}<small>${esc(p.code)}</small></button></td>${cells(r)}</tr>`;
    }).join('')||`<tr><td colspan="${columns.length+1}">표시할 프로젝트가 없습니다.</td></tr>`;
    host.querySelector('tfoot').innerHTML=`<tr><th>합계 · ${shown.length}개</th>${cells(sums)}</tr>`;
    scroll.scrollTop=state.top;
    scroll.onscroll=()=>{state.top=scroll.scrollTop;};
    syncInfo();
  }
  search.oninput=()=>{if(!desktop.matches)closeInfo();state.q=search.value;state.top=0;draw();};
  host.querySelector('select').onchange=e=>{
    if(tools.some(([key])=>key===e.target.value)){state.top=scroll.scrollTop;open(e.target.value);}
  };
  host.querySelector('.sales-hub').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    state.top=scroll.scrollTop;
    if(b.dataset.project)inspect(b);
    else if(!desktop.matches && b.hasAttribute('data-dismiss')){selected?.focus({preventScroll:true});closeInfo();}
    else if(b.hasAttribute('data-full') && selected){
      const id=selected.dataset.project;
      closeInfo();
      open('projects',{id});
    }
    else if(b.dataset.sales)open(b.dataset.sales);
  };
  let wide=desktop.matches;
  const layout=host.querySelector('.so-layout');
  const observer=new ResizeObserver(()=>{
    if(!layout.isConnected){observer.disconnect();return;}
    if(wide!==desktop.matches){wide=desktop.matches;syncInfo();}
  });
  observer.observe(layout);
  draw();
}
