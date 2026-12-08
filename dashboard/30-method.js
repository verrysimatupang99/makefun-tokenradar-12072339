/* Summary, deterministic evidence funnel, transparent derivation, watchlist audit, campaign queue and separated live-token reference panels. */
window.Method=(()=>{
'use strict';
const D=window.D,R=D.R,U=window.U,$=id=>document.getElementById(id);
function renderKpis(){
  const total=D.rows.reduce((s,r)=>s+r.value,0),medProb=U.median(D.rows.map(r=>r.prob)),medConf=U.median(D.rows.map(r=>r.confidence)),queue=D.queueSummary();
  const kpis=[
    ['Ranked board',D.rows.length,`${R.rankable_universe} rankable universe`,1],['Watchlist audit',`${R.totals.watchlist_covered}/${R.watchlist_size}`,'house floor covered'],
    ['Total implied',U.money(total),'sum of ranked claims',1],['Median token prob',medProb.toFixed(0)+'%','planning prior, not timing'],
    ['Median confidence',medConf.toFixed(0)+'/100','data sufficiency'],['Median rank stability',R.totals.median_rank_stability_score+'/100','two sensitivity reranks'],
    ['Campaign queue',U.money(queue.capital),`${queue.slots.length} positions · mean priority ${queue.meanPriority}`],['Expansion cohort',R.totals.expansion_count,'7d change ≥ +5%']
  ];
  $('kpis').innerHTML=kpis.map(([l,v,s,a])=>`<div class="kpi${a?' accent':''}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></div>`).join('');
}
function renderProofFlow(){
  $('proofFlow').innerHTML=R.audit.map((x,i)=>`<div class="proof-node${i===3||i===5?' hot':''}"><b>${x.count}</b><span>${U.esc(x.label)}</span><em>${U.esc(x.note)}</em></div>`).join('');
}
function renderMethodology(){
  const e=R.scale_elasticity_x1000000/1000000,raw=R.scale_raw_elasticity_x1000000/1000000,intercept=R.scale_intercept_x1000000/1000000;
  $('methodology').innerHTML=`<div class="method-formula">implied = TVL × scale_ratio(TVL) × category_premium × momentum × maturity × chain_distribution<br>
scale_ratio(TVL) = exp(${intercept.toFixed(4)} + (${e.toFixed(4)} − 1) × ln TVL), fitted by weighted log-log regression over positive tokenized snapshot comparables; raw elasticity ${raw.toFixed(4)} is clamped to 0.55–0.85.<br>
category_premium = shrunk category scale-residual ÷ global residual ${(R.global_residual_x10000/10000).toFixed(4)}, clamped 0.45–2.20. Residual = winsorized comparable mcap ÷ fitted scale-curve mcap; shrinkage = (weighted median × evidence_weight + global residual × 24) / (evidence_weight + 24), so sparse categories cannot dominate through one small outlier.<br>
Momentum uses reported 7d TVL change clamped −30% to +45%; maturity rises with days tracked without a token; distribution rewards up to six chains. Tokenized protocols only supply evidence. Each row is reranked twice for sensitivity: once with momentum neutral and once with the category premium neutral; rank stability is the log-scaled worst swing.<br>
Token probability, confidence, difficulty and operator priority never reorder the implied-value board. Priority is a geometric mean of log value scale, probability, confidence, log value density and inverse difficulty. The campaign queue greedily takes the best priority rows subject to at most three per category and five per primary chain; it is an operating order, not a return forecast.</div>
<table class="comp-table"><thead><tr><th>Category</th><th>comps</th><th>evidence wt</th><th>raw residual</th><th>shrunk residual</th></tr></thead><tbody>
${R.comps.slice(0,18).map(c=>`<tr><td>${U.esc(c[0])}</td><td>${c[1]}</td><td>${Number(c[2]).toFixed(2)}</td><td>${Number(c[3]).toFixed(4)}</td><td>${Number(c[4]).toFixed(4)}</td></tr>`).join('')}</tbody></table>`;
}
function renderCoverage(){
  const core=D.rows.filter(r=>r.watch),early=D.rows.filter(r=>!r.watch&&r.tvl<R.floor_usd).length;
  $('coverage').innerHTML=`<div class="coverage-line major"><span>House watchlist rows covered</span><b>${core.length}/${R.watchlist_size}</b></div>
<div class="coverage-line"><span>Rankable pre-token universe</span><b>${D.rows.length}/${R.rankable_universe}</b></div><div class="coverage-line"><span>Early rows below ${U.money(R.floor_usd)} floor</span><b>${early}</b></div><div class="coverage-line"><span>Structural pre-token records separated</span><b>${R.structural_excluded}</b></div>
<p class="note">The watchlist is a floor, never a ceiling. Wrapped, staked, versioned, bridge, liquid-staking and exchange-custody records are separated by deterministic structural rules; every rankable pre-token record in the sealed snapshot is ranked. All ${core.length} required names appear below with their board rank.</p>
<div class="watch-matrix">${core.map(r=>`<div><span>${U.esc(r.slug)}</span><b>#${r.rank}</b></div>`).join('')}</div>`;
}
function renderQueue(){
  const q=D.queueSummary();
  const catMax=Math.max(...Object.values(q.categoryCounts)),chainMax=Math.max(...Object.values(q.chainCounts));
  const cats=Object.entries(q.categoryCounts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([k,v])=>`<div class="alloc-line"><span>${U.esc(k)}</span><div><i style="width:${v/catMax*100}%"></i></div><b>${v}</b></div>`).join('');
  const chains=Object.entries(q.chainCounts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(([k,v])=>`<div class="alloc-line chain"><span>${U.esc(k)}</span><div><i style="width:${v/chainMax*100}%"></i></div><b>${v}</b></div>`).join('');
  $('queuePanel').innerHTML=`<div class="queue-verdict ${q.mismatches?'bad':'good'}">${q.mismatches?'client queue differs from encoded output':'browser recomputation matches encoded queue exactly'} · ${q.slots.length} slots · ${U.money(q.capital)} suggested capital · mean priority ${q.meanPriority}</div>
${q.slots.map(({slot,row:r})=>`<div class="queue-row"><b>Q${slot}</b><span>${U.esc(r.name)}<em>${U.esc(r.category)} · ${U.esc(r.chains[0]||'unreported')}</em></span><strong>$${r.capital}</strong><i>${r.priorityCalc||r.priority}</i></div>`).join('')}
<div class="alloc-grid"><div><div class="section-label">Category concentration</div>${cats}</div><div><div class="section-label">Primary-chain overlap</div>${chains}</div></div>`;
}
function renderLive(){
  $('liveRef').innerHTML=`<p class="note">Already-tokenized protocols are never ranked as opportunities. They only supply the positive market evidence behind the scale regression and shrunk category residuals.</p>`+R.live.slice(0,12).map((x,i)=>`<div class="live-row"><span>${i+1}</span><b>${U.esc(x[1])}</b><span>${U.money(x[3])}</span><span>${Number(x[5]).toFixed(2)}×</span></div>`).join('');
}
function renderAll(){renderKpis();renderProofFlow();renderMethodology();renderCoverage();renderQueue();renderLive()}
return {renderAll};
})();
