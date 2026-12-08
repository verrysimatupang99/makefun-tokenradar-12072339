/* Protocol inspector: exact value ledger, comparables, evidence flags, risk posture and costed route. */
window.Detail=(()=>{
'use strict';
const D=window.D,U=window.U;
function splitStep(step){
  const c=step.indexOf(' Cost: '),t=c>=0?step.indexOf(' Time: ',c):-1;
  return {action:c>=0?step.slice(0,c):step,cost:c>=0?step.slice(c+7,t>=0?t:step.length).replace(/\.$/,''):'',time:t>=0?step.slice(t+7).replace(/\.$/,''):''};
}
function stepMarkup(step,index){
  const x=splitStep(step);
  return `<li><b>${String(index+1).padStart(2,'0')}</b><span>${U.esc(x.action)}${x.cost?`<em>${U.esc(x.cost)} · ${U.esc(x.time)}</em>`:''}</span></li>`;
}
function miniStep(step,index){
  const x=splitStep(step);
  return `<div class="mini-step"><b>${index+1}</b><span>${U.esc(x.action)}</span><em>${U.esc(x.cost)} · ${U.esc(x.time)}</em></div>`;
}
function proofLine(r){
  const wm=r.watch?1.04:1;
  return `${U.money(r.tvl)} × cat ${r.multiple.toFixed(4)} × mom ${r.momentum.toFixed(4)} × age ${r.maturity.toFixed(4)} × dist ${r.distribution.toFixed(4)} × wl ${wm.toFixed(4)} = ${U.money(r.value)}`;
}
function compBlock(r){
  const xs=D.compExamples(r);
  if(!xs.length)return `<p class="note small">No exact tokenized category comparable in the snapshot; the multiple falls back toward the global median.</p>`;
  return xs.map(x=>`<div class="comp-line"><span>${U.esc(x[1])}</span><b>${U.money(x[2])}/${U.money(x[3])} = ${Number(x[4]).toFixed(2)}×</b></div>`).join('');
}
function renderInspector(){
  const st=window.Board.state,r=D.bySlug.get(st.selected)||D.rows[0],flags=D.evidence(r),plan=D.farmPlan(r),sc=D.scenarios(r);
  const catCohort=D.rows.filter(x=>x.category===r.category).sort((a,b)=>b.value-a.value||a.rank-b.rank),catRank=catCohort.findIndex(x=>x.slug===r.slug)+1;
  const percentile=r.rank/D.rows.length*100,exact=U.money(r.value,true),focus=document.body.classList.contains('detail-focus');
  $('inspector').innerHTML=`
  <div class="inspect-head">
    <div class="inspect-topline"><span class="rank-chip">RANK ${r.rank}</span><span class="status-chip">${r.watch?'house watchlist':'early radar'}</span><span class="status-chip">${U.diffLabel(r.difficulty)} farm</span><span class="status-chip conf">${U.confLabel(r.confidence)} evidence ${r.confidence}</span></div>
    <h2 class="inspect-title">${U.esc(r.name)}</h2><div class="inspect-slug">${U.esc(r.slug)} · ${U.esc(r.category)}</div>
    <div class="context-line">top ${percentile<1?'1':percentile.toFixed(0)}% of board · category rank ${catRank}/${catCohort.length} · ${r.chains.length} chain${r.chains.length===1?'':'s'} · ${U.titleCase(r.kind)} route</div>
    <div class="inspect-value"><strong>${exact}</strong><span>implied token value<br>if today's record persists</span></div>
  </div>
  <div class="inspect-body">
    <div class="metric-grid">
      <div class="mini-metric"><span>TVL</span><strong>${U.money(r.tvl)}</strong></div><div class="mini-metric"><span>7d change</span><strong class="${U.clsChange(r.change)}">${U.pct(r.change)}</strong></div><div class="mini-metric"><span>tokenless age</span><strong>${U.ageFmt(r.age)}</strong></div>
      <div class="mini-metric"><span>suggested position</span><strong>$${r.capital}</strong></div><div class="mini-metric"><span>minimum hold</span><strong>${r.hold}d</strong></div><div class="mini-metric"><span>comparable evidence</span><strong>${r.compWeight.toFixed(1)}</strong></div>
    </div>
    <div class="bars"><div class="bar-row"><span>token prob</span><div class="bar-track"><i style="width:${r.prob}%"></i></div><b>${r.prob.toFixed(0)}%</b></div><div class="bar-row"><span>farm difficulty</span><div class="bar-track diff"><i style="width:${r.difficulty}%"></i></div><b>${r.difficulty}/100</b></div><div class="bar-row"><span>confidence</span><div class="bar-track conf"><i style="width:${r.confidence}%"></i></div><b>${r.confidence}/100</b></div></div>
    <div class="proof-line"><b>VALUE PROOF</b><code>${U.esc(proofLine(r))}</code></div>
    <div class="route-preview"><div class="route-title">COMPLETE FARM LOOP · first proof steps</div>${plan.slice(0,4).map(miniStep).join('')}</div>
    <div class="detail-split">
      <div class="detail-left">
        <div class="risk-note"><b>Risk posture</b>${U.esc(D.riskNote(r))}</div>
        <div class="section-label">Evidence flags</div><div class="flags">${flags.map(f=>`<span class="flag">${U.esc(f)}</span>`).join('')}</div>
        <div class="section-label">Value ledger</div><div class="ledger">
          <div><span>TVL base</span><b>${U.money(r.tvl,true)}</b></div><div><span>category multiple · ${r.comps}c · w${r.compWeight.toFixed(2)}</span><b>× ${r.multiple.toFixed(4)}</b></div>
          <div><span>7d momentum</span><b>× ${r.momentum.toFixed(4)}</b></div><div><span>tokenless maturity</span><b>× ${r.maturity.toFixed(4)}</b></div>
          <div><span>chain distribution</span><b>× ${r.distribution.toFixed(4)}</b></div><div><span>watchlist integrity</span><b>× ${r.watch?'1.0400':'1.0000'}</b></div>
          <div><span>if 7d momentum were neutral</span><b>${U.money(sc.neutral)}</b></div><div><span>if category used global median</span><b>${U.money(sc.global)}</b></div>
        </div>
        <div class="section-label">Tokenized comparables used</div><div class="comps-used">${compBlock(r)}</div>
        <div class="section-label">Chains</div><div class="chain-list">${r.chains.map(c=>`<span>${U.esc(c)}</span>`).join('')||'<span>unreported</span>'}</div>
      </div>
      <div class="detail-right"><div class="section-label">Concrete farm route · $${r.capital} suggested position</div><ol class="steps ${focus?'':'compact'}">${plan.map(stepMarkup).join('')}</ol></div>
    </div>
  </div>`;
}
function $(id){return document.getElementById(id)}
return {renderInspector};
})();
