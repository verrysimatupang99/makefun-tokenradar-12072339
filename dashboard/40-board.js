/* Interactive ranked board: search, segment filters, operator queue, category/chain filters, sorting and the opportunity scan. */
window.Board=(()=>{
'use strict';
const D=window.D,R=D.R,U=window.U,$=id=>document.getElementById(id);
const state={q:'',segment:'all',category:'all',chain:'all',sort:'value',selected:D.rows[0].slug};
const segments=[
 ['all',`All ${D.rows.length} rows`,'complete rankable universe'],['core','House watchlist','40 required floor names'],['early','Below-floor early','radar beyond the floor'],
 ['growth','7d expansion ≥ +5%','reported growth cohort'],['conviction','High conviction','prob ≥62% and value ≥$25M'],['queue','Campaign queue','12-position diversified operating order'],['easy','Difficulty ≤ 55','lighter operating burden'],
 ['multichain','4+ chains','distribution surface'],['large','Implied value ≥ $25M','large-launch surface']
];
function setupControls(){
  $('segment').innerHTML=segments.map(([v,t])=>`<option value="${v}">${U.esc(t)}</option>`).join('');
  const cats=[...new Set(D.rows.map(r=>r.category))].sort();
  $('category').innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option>${U.esc(c)}</option>`).join('');
  const chains=[...new Set(D.rows.flatMap(r=>r.chains))].sort();
  $('chain').innerHTML='<option value="all">All chains</option>'+chains.map(c=>`<option>${U.esc(c)}</option>`).join('');
  const sorts=[['value','Implied value'],['priority','Operator priority'],['prob','Token probability'],['confidence','Value confidence'],['stability','Rank stability'],['difficulty','Farm difficulty'],['density','Value density'],['tvl','TVL'],['growth','7d change'],['age','Tokenless age'],['category','Category'],['chain','Chain count'],['rank','Model rank']];
  $('sort').innerHTML=sorts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
  $('quickfilters').innerHTML=segments.map(([v,t,s])=>`<button type="button" data-segment="${v}" title="${U.esc(s)}">${U.esc(t)}</button>`).join('');
  $('q').addEventListener('input',e=>{state.q=e.target.value.trim().toLowerCase();renderBoard()});
  for(const key of['segment','category','chain','sort'])$(key).addEventListener('change',e=>{state[key]=e.target.value;renderBoard()});
  $('quickfilters').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{state.segment=b.dataset.segment;if(state.segment==='queue'&&state.sort==='value')state.sort='priority';$('segment').value=state.segment;$('sort').value=state.sort;renderBoard()}));
  $('reset').addEventListener('click',()=>{
    Object.assign(state,{q:'',segment:'all',category:'all',chain:'all',sort:'value'});
    $('q').value='';$('segment').value='all';$('category').value='all';$('chain').value='all';$('sort').value='value';
    history.replaceState(null,'','#/board');document.body.classList.remove('detail-focus');renderBoard();
  });
}
function passSegment(r){
  if(state.segment==='core')return r.watch;
  if(state.segment==='early')return !r.watch&&r.tvl<R.floor_usd;
  if(state.segment==='growth')return (r.change??-999)>=5;
  if(state.segment==='conviction')return r.prob>=62&&r.value>=25_000_000;
  if(state.segment==='queue')return !!r.queueSlot;
  if(state.segment==='easy')return r.difficulty<=55;
  if(state.segment==='multichain')return r.chains.length>=4;
  if(state.segment==='large')return r.value>=25_000_000;
  return true;
}
function stabOf(r){return D.stability.get(r.slug)||{score:0,momentumRank:r.rank,categoryRank:r.rank,swing:0}}
function filteredRows(){
  let out=D.rows.filter(passSegment);
  if(state.category!=='all')out=out.filter(r=>r.category===state.category);
  if(state.chain!=='all')out=out.filter(r=>r.chains.includes(state.chain));
  if(state.q)out=out.filter(r=>[r.slug,r.name,r.category,r.chains.join(' ')].join(' ').toLowerCase().includes(state.q));
  const sorters={
    value:(a,b)=>b.value-a.value||a.rank-b.rank,priority:(a,b)=>(b.priorityCalc||b.priority)-(a.priorityCalc||a.priority)||a.rank-b.rank,
    prob:(a,b)=>b.prob-a.prob||a.rank-b.rank,confidence:(a,b)=>b.confidence-a.confidence||a.rank-b.rank,stability:(a,b)=>stabOf(b).score-stabOf(a).score||a.rank-b.rank,
    difficulty:(a,b)=>a.difficulty-b.difficulty||a.rank-b.rank,density:(a,b)=>b.densityX100-a.densityX100||a.rank-b.rank,tvl:(a,b)=>b.tvl-a.tvl||a.rank-b.rank,growth:(a,b)=>(b.change??-999)-(a.change??-999)||a.rank-b.rank,
    age:(a,b)=>(b.age??-1)-(a.age??-1)||a.rank-b.rank,category:(a,b)=>a.category.localeCompare(b.category)||a.rank-b.rank,chain:(a,b)=>b.chains.length-a.chains.length||a.rank-b.rank,rank:(a,b)=>a.rank-b.rank
  };
  return out.sort(sorters[state.sort]||sorters.value);
}
function headerCell(key,label){return `<th data-sort="${key}"${state.sort===key?' data-active="1"':''}>${label}</th>`}
function renderHead(){
  $('thead').innerHTML=`<tr>${headerCell('rank','#')}${headerCell('rank','Protocol / evidence')}${headerCell('category','Category')}${headerCell('chain','Chains')}${headerCell('tvl','TVL')}${headerCell('growth','7d')}${headerCell('age','Age')}${headerCell('prob','Token prob')}${headerCell('difficulty','Farm diff')}${headerCell('value','Implied value')}</tr>`;
  $('thead').querySelectorAll('th[data-sort]').forEach(th=>th.addEventListener('click',()=>{state.sort=th.dataset.sort;$('sort').value=state.sort;renderBoard()}));
}
function scanSvg(){
  const w=236,h=42,pad=4,rows=D.rows;
  const lx=r=>Math.log10(Math.max(1,r.tvl)),ly=r=>Math.log10(Math.max(1,r.value));
  const xs=rows.map(lx),ys=rows.map(ly),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const px=r=>pad+(lx(r)-x0)/Math.max(.001,x1-x0)*(w-2*pad),py=r=>h-pad-(ly(r)-y0)/Math.max(.001,y1-y0)*(h-2*pad);
  const floorX=pad+(Math.log10(R.floor_usd)-x0)/Math.max(.001,x1-x0)*(w-2*pad);
  const dots=rows.map(r=>`<circle cx="${px(r).toFixed(1)}" cy="${py(r).toFixed(1)}" r="${r.slug===state.selected?2.6:r.watch?1.65:1.2}" class="${r.slug===state.selected?'scan-selected':r.watch?'scan-watch':r.tvl<R.floor_usd?'scan-early':'scan-floor'}"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Opportunity scan of TVL against implied value"><line x1="${floorX.toFixed(1)}" y1="3" x2="${floorX.toFixed(1)}" y2="39" class="scan-floorline"/>${dots}<text x="4" y="9">VALUE FRONTIER</text><text x="${w-4}" y="39" text-anchor="end">198 ROWS · TVL →</text></svg>`;
}
function rowHtml(r){
  const scope=r.watch?'wl-core':r.tvl>=R.floor_usd?'floor+':'early';
  const route={allocator:'ALC',rwa:'RWA',lending:'LND',derivative:'DRV',dex:'DEX',yield:'YLD',staking:'STK',payment:'PAY',insurance:'INS',index:'IDX',prediction:'PRD',infrastructure:'INF',incentive:'INC',generic:'GEN'}[r.kind]||'GEN';
  const line=`${scope} · ${route} · ${r.comps}cmp · ${r.chains.length}ch · ${U.ageFmt(r.age)} · c${r.confidence} · p${r.priorityCalc||r.priority}`;
  return `<tr data-slug="${U.esc(r.slug)}" class="${r.slug===state.selected?'selected':''}">
    <td class="rank">${r.rank}</td><td class="protocol-cell"><span class="protocol-name">${U.esc(r.name)}</span>${r.watch?'<span class="pill watch">WL</span>':''}${r.queueSlot?`<span class="pill queue">Q${r.queueSlot}</span>`:''}<span class="protocol-slug">${U.esc(r.slug)} · ${U.esc(line)}</span></td>
    <td class="cat-cell">${U.esc(r.category)}</td><td class="chain-cell" title="${U.esc(r.chains.join(', '))}">${U.esc(r.chains.slice(0,2).join(' + '))}${r.chains.length>2?' +'+(r.chains.length-2):''}</td>
    <td class="num">${U.money(r.tvl)}</td><td class="num ${U.clsChange(r.change)}">${U.pct(r.change)}</td><td class="num">${U.ageFmt(r.age)}</td>
    <td><span class="meter"><i style="width:${U.clamp(r.prob,0,100)}%"></i></span><span>${r.prob.toFixed(0)}%</span></td>
    <td><span class="meter diff"><i style="width:${U.clamp(r.difficulty,0,100)}%"></i></span><span>${r.difficulty}</span></td><td class="num value-cell">${U.money(r.value)}</td></tr>`;
}
function cohortPanel(list){
  if(list.length>=20||!list.length)return '';
  const agg=list.reduce((s,r)=>s+r.value,0),cap=list.reduce((s,r)=>s+r.capital,0),ops=list.reduce((s,r)=>s+r.opBudget,0);
  const cats={};for(const r of list)cats[r.category]=(cats[r.category]||0)+1;
  const chains={};for(const r of list)chains[r.chains[0]||'unreported']=(chains[r.chains[0]||'unreported']||0)+1;
  const catRows=Object.entries(cats).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5),chainRows=Object.entries(chains).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5);
  const maxCat=Math.max(...catRows.map(x=>x[1]),1),maxChain=Math.max(...chainRows.map(x=>x[1]),1);
  const queue=list.filter(r=>r.queueSlot).sort((a,b)=>a.queueSlot-b.queueSlot);
  const cumulative=[];let seen=0;for(const r of queue){seen+=r.capital;cumulative.push({slot:r.queueSlot,capital:seen,slug:r.slug})}
  return `<div class="cohort-head"><b>COHORT OPERATING FEEDBACK</b><span>${list.length} rows · ${U.money(agg)} aggregate implied · ${U.money(cap+ops)} capital+ops · median confidence ${U.median(list.map(r=>r.confidence)).toFixed(0)}</span></div>
  <div class="cohort-grid"><div><div class="cohort-label">Category mix</div>${catRows.map(([k,v])=>`<div class="cohort-line"><span>${U.esc(k)}</span><div><i style="width:${v/maxCat*100}%"></i></div><b>${v}</b></div>`).join('')}</div>
  <div><div class="cohort-label">Primary-chain overlap</div>${chainRows.map(([k,v])=>`<div class="cohort-line chain"><span>${U.esc(k)}</span><div><i style="width:${v/maxChain*100}%"></i></div><b>${v}</b></div>`).join('')}</div>
  <div><div class="cohort-label">Capital deployment order</div><div class="deploy-line">${cumulative.map(x=>`<span title="${U.esc(x.slug)}"><b>Q${x.slot}</b>$${x.capital}</span>`).join('')}</div><p class="cohort-note">Queue order is deterministic: best operator priority first, maximum three positions per category and five per primary chain. Capital figures are the same suggested position sizes carried by every farm route; they are operating exposure, not a return forecast.</p></div></div>
  <div class="loop-schedule"><div><b>DAY 0</b><span>isolate wallets, read terms, run probes</span></div><div><b>DAY 1</b><span>open sized core positions</span></div><div><b>DAY 7</b><span>manage once, expand only where safe</span></div><div><b>DAY 14</b><span>compare spend with written budgets</span></div><div><b>WEEKLY</b><span>one genuine interaction per position</span></div><div><b>EXIT</b><span>hold trigger, claim verification, reconcile hashes</span></div></div>`;
}
function renderBoard(){
  renderHead();
  const list=filteredRows();
  if(list.length&&!list.some(r=>r.slug===state.selected))state.selected=list[0].slug;
  $('tbody').innerHTML=list.length?list.map(rowHtml).join(''):`<tr><td colspan="10" class="empty">No rows pass this filter.</td></tr>`;
  $('tableScroll').style.height=list.length<20?`${Math.max(170,32+list.length*34)}px`:'642px';
  $('cohortPanel').innerHTML=cohortPanel(list);
  $('scan').innerHTML=scanSvg();
  $('resultCount').textContent=`${list.length}/${D.rows.length} rows`;
  const agg=list.reduce((s,r)=>s+r.value,0),allAgg=D.rows.reduce((s,r)=>s+r.value,0),share=allAgg?agg/allAgg*100:0;
  const cap=list.reduce((s,r)=>s+r.capital,0),ops=list.reduce((s,r)=>s+r.opBudget,0);
  const activeBits=[$('segment').selectedOptions[0]?.textContent||'All rows',state.category==='all'?null:state.category,state.chain==='all'?null:state.chain,state.q?`search “${state.q}”`:null].filter(Boolean).join(' · ');
  const sortName=$('sort').selectedOptions[0]?.textContent||'Implied value';
  $('filterBrief').innerHTML=`<span><b>${list.length}</b> rows in view</span><span>aggregate implied <b>${U.money(agg)}</b> · ${share.toFixed(0)}%</span><span>median probability <b>${U.median(list.map(r=>r.prob)).toFixed(0)}%</b></span><span>median difficulty <b>${U.median(list.map(r=>r.difficulty)).toFixed(0)}/100</b></span><span>median priority <b>${U.median(list.map(r=>r.priorityCalc||r.priority)).toFixed(0)}</b></span><span>capital+ops <b>${U.money(cap+ops)}</b></span><span class="spacer">${U.esc(activeBits)} · sort ${U.esc(sortName)} · click a row to pin evidence</span>`;
  $('quickfilters').querySelectorAll('button').forEach(b=>b.dataset.active=b.dataset.segment===state.segment?'1':'0');
  $('tbody').querySelectorAll('tr[data-slug]').forEach(tr=>tr.addEventListener('click',()=>{state.selected=tr.dataset.slug;location.hash='#/detail/'+encodeURIComponent(state.selected)}));
  window.Detail.renderInspector();
}
return {state,setupControls,renderBoard,filteredRows};
})();
