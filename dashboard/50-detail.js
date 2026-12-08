/* Protocol inspector: exact value ledger, sensitivity ranks, queue context, risk posture and the complete costed farm loop. */
window.Detail=(()=>{
'use strict';
const D=window.D,U=window.U,F=window.Farm;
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
  return `${U.money(r.tvl)} × scale ${r.scaleRatio.toFixed(4)} × premium ${r.categoryPremium.toFixed(4)} × mom ${r.momentum.toFixed(4)} × age ${r.maturity.toFixed(4)} × dist ${r.distribution.toFixed(4)} = ${U.money(r.value)}`;
}
const LOOP_STAGES=['isolate','terms','probe','position','manage','expand','budget','weekly','hold','claim','audit'];
function loopMap(r,plan){
  const stats=F.routeStats(r);
  return `<div class="loop-map"><div class="loop-title"><b>CLOSED FARM LOOP · ${plan.length} STAGES</b><span>$${r.capital} position · $${stats.opBudget} all-in op budget · first proof ≈${stats.firstProofMinutes}m · ${r.hold}d hold</span></div><div class="loop-grid">${LOOP_STAGES.map((name,i)=>`<div class="loop-node${i<4?' hot':''}${i>=9?' exit':''}"><b>${String(i+1).padStart(2,'0')}</b><span>${name}</span></div>`).join('')}</div><div class="loop-foot"><span>SETUP</span><i></i><span>OPERATE</span><i></i><span>EXIT + RECONCILE</span></div></div>`;
}
function scenarioStrip(r,sc,stab){
  const delta=x=>`${x>=r.value?'+':''}${(((x/r.value)-1)*100).toFixed(0)}%`;
  return `<div class="scenario-strip"><div><span>category neutral</span><b>${U.money(sc.global)}</b><em>${delta(sc.global)} · rank #${stab.categoryRank}</em></div><div class="base"><span>base model</span><b>${U.money(r.value)}</b><em>rank input #${r.rank}</em></div><div><span>momentum neutral</span><b>${U.money(sc.neutral)}</b><em>${delta(sc.neutral)} · rank #${stab.momentumRank}</em></div></div>`;
}
function sensitivityLine(stab){
  return `<div class="sensitivity-line"><span>SENSITIVITY</span><b>#${stab.momentumRank}</b> momentum-neutral <b>#${stab.categoryRank}</b> category-neutral <b>${stab.score}</b>/100 stability</div>`;
}
function compBlock(r){
  const xs=D.compExamples(r);
  if(!xs.length)return `<p class="note small">No exact tokenized category comparable in the snapshot; the residual premium falls back toward the global scale residual.</p>`;
  return xs.map(x=>`<div class="comp-line"><span>${U.esc(x[0])}</span><b>${U.money(x[1])}/${U.money(x[2])} = ${Number(x[3]).toFixed(2)}×</b></div>`).join('');
}
function queueChip(r){
  return r.queueSlot?`<span class="status-chip queue">Q${r.queueSlot} · priority ${r.priorityCalc||r.priority}</span>`:`<span class="status-chip">priority ${r.priorityCalc||r.priority}</span>`;
}
function renderInspector(){
  const st=window.Board.state,r=D.bySlug.get(st.selected)||D.rows[0],flags=D.evidence(r),plan=F.farmPlan(r),sc=D.scenarios(r),stab=D.stability.get(r.slug);
  const catCohort=D.rows.filter(x=>x.category===r.category).sort((a,b)=>b.value-a.value||a.rank-b.rank),catRank=catCohort.findIndex(x=>x.slug===r.slug)+1;
  const percentile=r.rank/D.rows.length*100,exact=U.money(r.value,true),focus=document.body.classList.contains('detail-focus');
  $('inspector').innerHTML=`
  <div class="inspect-head">
    <div class="inspect-topline"><span class="rank-chip">RANK ${r.rank}</span><span class="status-chip">${r.watch?'house watchlist':'early radar'}</span>${queueChip(r)}<span class="status-chip">${U.diffLabel(r.difficulty)} farm</span><span class="status-chip conf">${U.confLabel(r.confidence)} evidence ${r.confidence}</span></div>
    <h2 class="inspect-title">${U.esc(r.name)}</h2><div class="inspect-slug">${U.esc(r.slug)} · ${U.esc(r.category)}</div>
    <div class="context-line">top ${percentile<1?'1':percentile.toFixed(0)}% of board · category rank ${catRank}/${catCohort.length} · ${r.chains.length} chain${r.chains.length===1?'':'s'} · ${U.titleCase(r.kind)} route</div>
    <div class="inspect-value"><strong>${exact}</strong><span>implied token value<br>if today's record persists</span></div>
  </div>
  <div class="inspect-body">
    <div class="metric-grid">
      <div class="mini-metric"><span>TVL</span><strong>${U.money(r.tvl)}</strong></div><div class="mini-metric"><span>7d change</span><strong class="${U.clsChange(r.change)}">${U.pct(r.change)}</strong></div><div class="mini-metric"><span>tokenless age</span><strong>${U.ageFmt(r.age)}</strong></div>
      <div class="mini-metric"><span>suggested position</span><strong>$${r.capital}</strong></div><div class="mini-metric"><span>minimum hold</span><strong>${r.hold}d</strong></div><div class="mini-metric"><span>operating budget</span><strong>$${r.opBudget}</strong></div>
    </div>
    <div class="bars"><div class="bar-row"><span>token prob</span><div class="bar-track"><i style="width:${r.prob}%"></i></div><b>${r.prob.toFixed(0)}%</b></div><div class="bar-row"><span>farm difficulty</span><div class="bar-track diff"><i style="width:${r.difficulty}%"></i></div><b>${r.difficulty}/100</b></div><div class="bar-row"><span>confidence</span><div class="bar-track conf"><i style="width:${r.confidence}%"></i></div><b>${r.confidence}/100</b></div></div>
    <div class="proof-line"><b>VALUE PROOF</b><code>${U.esc(proofLine(r))}</code></div>
    ${sensitivityLine(stab)}
    ${scenarioStrip(r,sc,stab)}
    ${loopMap(r,plan)}
    <div class="route-preview"><div class="route-title">FIRST PROOF STEPS · numbered into the closed loop above</div>${plan.slice(0,4).map(miniStep).join('')}</div>
    <div class="detail-split">
      <div class="detail-left">
        <div class="risk-note"><b>Risk posture</b>${U.esc(F.riskNote(r))}</div>
        <div class="section-label">Evidence flags</div><div class="flags">${flags.map(f=>`<span class="flag">${U.esc(f)}</span>`).join('')}</div>
        <div class="section-label">Value ledger</div><div class="ledger">
          <div><span>TVL base</span><b>${U.money(r.tvl,true)}</b></div><div><span>scale curve ratio · e ${r.elasticity.toFixed(2)}</span><b>× ${r.scaleRatio.toFixed(4)}</b></div>
          <div><span>shrunk category residual · ${r.comps}c · w${r.compWeight.toFixed(2)}</span><b>${r.residual.toFixed(4)}</b></div><div><span>premium vs global residual ${r.globalResidual.toFixed(4)}</span><b>× ${r.categoryPremium.toFixed(4)}</b></div>
          <div><span>effective mcap/TVL multiple</span><b>× ${r.effectiveMultiple.toFixed(4)}</b></div><div><span>7d momentum</span><b>× ${r.momentum.toFixed(4)}</b></div>
          <div><span>tokenless maturity</span><b>× ${r.maturity.toFixed(4)}</b></div><div><span>chain distribution</span><b>× ${r.distribution.toFixed(4)}</b></div>
          <div><span>rank if 7d momentum neutral</span><b>#${stab.momentumRank} · ${U.money(sc.neutral)}</b></div><div><span>rank if category premium neutral</span><b>#${stab.categoryRank} · ${U.money(sc.global)}</b></div>
          <div><span>operator value density</span><b>${(r.densityX100/100).toFixed(0)}× committed $</b></div><div><span>operator priority / campaign slot</span><b>${r.priorityCalc||r.priority} · ${r.queueSlot?'Q'+r.queueSlot:'outside queue'}</b></div>
        </div>
        <div class="section-label">Tokenized comparables used</div><div class="comps-used">${compBlock(r)}</div>
        <div class="section-label">Chains</div><div class="chain-list">${r.chains.map(c=>`<span>${U.esc(c)}</span>`).join('')||'<span>unreported</span>'}</div>
      </div>
      <div class="detail-right"><div class="section-label">Concrete farm route · $${r.capital} suggested position · $${r.opBudget} operating budget</div><ol class="steps ${focus?'':'compact'}">${plan.map(stepMarkup).join('')}</ol></div>
    </div>
  </div>`;
}
function $(id){return document.getElementById(id)}
return {renderInspector};
})();
