/* Interactive ranked board: search, segment filters, category/chain filters and sorting. */
window.Board=(()=>{
'use strict';
const D=window.D,R=D.R,U=window.U,$=id=>document.getElementById(id);
const state={q:'',segment:'all',category:'all',chain:'all',sort:'value',selected:D.rows[0].slug};
const segments=[
 ['all',`All ${D.rows.length} rows`,'complete rankable universe'],['core','House watchlist','40 required floor names'],['early','Below-floor early','radar beyond the floor'],
 ['growth','7d expansion ≥ +5%','reported growth cohort'],['conviction','High conviction','prob ≥62% and value ≥$25M'],['easy','Difficulty ≤ 55','lighter operating burden'],
 ['multichain','4+ chains','distribution surface'],['large','Implied value ≥ $25M','large-launch surface']
];
function setupControls(){
  $('segment').innerHTML=segments.map(([v,t])=>`<option value="${v}">${U.esc(t)}</option>`).join('');
  const cats=[...new Set(D.rows.map(r=>r.category))].sort();
  $('category').innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option>${U.esc(c)}</option>`).join('');
  const chains=[...new Set(D.rows.flatMap(r=>r.chains))].sort();
  $('chain').innerHTML='<option value="all">All chains</option>'+chains.map(c=>`<option>${U.esc(c)}</option>`).join('');
  const sorts=[['value','Implied value'],['prob','Token probability'],['confidence','Value confidence'],['difficulty','Farm difficulty'],['tvl','TVL'],['growth','7d change'],['age','Tokenless age'],['category','Category'],['chain','Chain count'],['rank','Model rank']];
  $('sort').innerHTML=sorts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
  $('quickfilters').innerHTML=segments.map(([v,t,s])=>`<button type="button" data-segment="${v}" title="${U.esc(s)}">${U.esc(t)}</button>`).join('');
  $('q').addEventListener('input',e=>{state.q=e.target.value.trim().toLowerCase();renderBoard()});
  for(const key of['segment','category','chain','sort'])$(key).addEventListener('change',e=>{state[key]=e.target.value;renderBoard()});
  $('quickfilters').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{state.segment=b.dataset.segment;$('segment').value=state.segment;renderBoard()}));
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
  if(state.segment==='easy')return r.difficulty<=55;
  if(state.segment==='multichain')return r.chains.length>=4;
  if(state.segment==='large')return r.value>=25_000_000;
  return true;
}
function filteredRows(){
  let out=D.rows.filter(passSegment);
  if(state.category!=='all')out=out.filter(r=>r.category===state.category);
  if(state.chain!=='all')out=out.filter(r=>r.chains.includes(state.chain));
  if(state.q)out=out.filter(r=>[r.slug,r.name,r.category,r.chains.join(' ')].join(' ').toLowerCase().includes(state.q));
  const sorters={
    value:(a,b)=>b.value-a.value||a.rank-b.rank,prob:(a,b)=>b.prob-a.prob||a.rank-b.rank,confidence:(a,b)=>b.confidence-a.confidence||a.rank-b.rank,
    difficulty:(a,b)=>a.difficulty-b.difficulty||a.rank-b.rank,tvl:(a,b)=>b.tvl-a.tvl||a.rank-b.rank,growth:(a,b)=>(b.change??-999)-(a.change??-999)||a.rank-b.rank,
    age:(a,b)=>(b.age??-1)-(a.age??-1)||a.rank-b.rank,category:(a,b)=>a.category.localeCompare(b.category)||a.rank-b.rank,chain:(a,b)=>b.chains.length-a.chains.length||a.rank-b.rank,rank:(a,b)=>a.rank-b.rank
  };
  return out.sort(sorters[state.sort]||sorters.value);
}
function headerCell(key,label){return `<th data-sort="${key}"${state.sort===key?' data-active="1"':''}>${label}</th>`}
function renderHead(){
  $('thead').innerHTML=`<tr>${headerCell('rank','#')}${headerCell('rank','Protocol / evidence')}${headerCell('category','Category')}${headerCell('chain','Chains')}${headerCell('tvl','TVL')}${headerCell('growth','7d')}${headerCell('age','Age')}${headerCell('prob','Token prob')}${headerCell('difficulty','Farm diff')}${headerCell('value','Implied value')}</tr>`;
  $('thead').querySelectorAll('th[data-sort]').forEach(th=>th.addEventListener('click',()=>{state.sort=th.dataset.sort;$('sort').value=state.sort;renderBoard()}));
}
function rowHtml(r){
  const scope=r.watch?'wl-core':r.tvl>=R.floor_usd?'floor+':'early';
  const route={allocator:'ALC',rwa:'RWA',lending:'LND',derivative:'DRV',dex:'DEX',yield:'YLD',staking:'STK',payment:'PAY',insurance:'INS',index:'IDX',prediction:'PRD',infrastructure:'INF',incentive:'INC',generic:'GEN'}[r.kind]||'GEN';
  const line=`${scope} · ${route} · ${r.comps}cmp · ${r.chains.length}ch · ${U.ageFmt(r.age)} · c${r.confidence}`;
  return `<tr data-slug="${U.esc(r.slug)}" class="${r.slug===state.selected?'selected':''}">
    <td class="rank">${r.rank}</td><td class="protocol-cell"><span class="protocol-name">${U.esc(r.name)}</span>${r.watch?'<span class="pill watch">WL</span>':''}<span class="protocol-slug">${U.esc(r.slug)} · ${U.esc(line)}</span></td>
    <td class="cat-cell">${U.esc(r.category)}</td><td class="chain-cell" title="${U.esc(r.chains.join(', '))}">${U.esc(r.chains.slice(0,2).join(' + '))}${r.chains.length>2?' +'+(r.chains.length-2):''}</td>
    <td class="num">${U.money(r.tvl)}</td><td class="num ${U.clsChange(r.change)}">${U.pct(r.change)}</td><td class="num">${U.ageFmt(r.age)}</td>
    <td><span class="meter"><i style="width:${U.clamp(r.prob,0,100)}%"></i></span><span>${r.prob.toFixed(0)}%</span></td>
    <td><span class="meter diff"><i style="width:${U.clamp(r.difficulty,0,100)}%"></i></span><span>${r.difficulty}</span></td><td class="num value-cell">${U.money(r.value)}</td></tr>`;
}
function renderBoard(){
  renderHead();
  const list=filteredRows();
  if(list.length&&!list.some(r=>r.slug===state.selected))state.selected=list[0].slug;
  $('tbody').innerHTML=list.length?list.map(rowHtml).join(''):`<tr><td colspan="10" class="empty">No rows pass this filter.</td></tr>`;
  $('resultCount').textContent=`${list.length}/${D.rows.length} rows`;
  const agg=list.reduce((s,r)=>s+r.value,0);
  const activeBits=[$('segment').selectedOptions[0]?.textContent||'All rows',state.category==='all'?null:state.category,state.chain==='all'?null:state.chain,state.q?`search “${state.q}”`:null].filter(Boolean).join(' · ');
  $('filterBrief').innerHTML=`<span><b>${list.length}</b> rows in view</span><span>aggregate implied <b>${U.money(agg)}</b></span><span>median token probability <b>${U.median(list.map(r=>r.prob)).toFixed(0)}%</b></span><span>median difficulty <b>${U.median(list.map(r=>r.difficulty)).toFixed(0)}/100</b></span><span>median confidence <b>${U.median(list.map(r=>r.confidence)).toFixed(0)}</b></span><span class="spacer">${U.esc(activeBits)}</span>`;
  $('quickfilters').querySelectorAll('button').forEach(b=>b.dataset.active=b.dataset.segment===state.segment?'1':'0');
  $('tbody').querySelectorAll('tr[data-slug]').forEach(tr=>tr.addEventListener('click',()=>{state.selected=tr.dataset.slug;location.hash='#/detail/'+encodeURIComponent(state.selected)}));
  window.Detail.renderInspector();
}
return {state,setupControls,renderBoard,filteredRows};
})();
