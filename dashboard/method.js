/* Summary, transparent derivation, watchlist audit and separated live-token reference panels. */
window.Method=(()=>{
'use strict';
const D=window.D,R=D.R,U=window.U,$=id=>document.getElementById(id);
function renderKpis(){
  const total=D.rows.reduce((s,r)=>s+r.value,0),medProb=U.median(D.rows.map(r=>r.prob)),medConf=U.median(D.rows.map(r=>r.confidence));
  const kpis=[
    ['Ranked board',D.rows.length,`${R.rankable_universe} rankable universe`,1],['Watchlist audit',`${R.totals.watchlist_covered}/${R.watchlist_size}`,'house floor covered'],
    ['Total implied',U.money(total),'sum of ranked claims',1],['Median token prob',medProb.toFixed(0)+'%','planning prior, not timing'],
    ['Median confidence',medConf.toFixed(0)+'/100','data sufficiency'],['Expansion cohort',R.totals.expansion_count,'7d change ≥ +5%'],['Hard farm routes',R.totals.hard_route_count,'difficulty ≥ 75']
  ];
  $('kpis').innerHTML=kpis.map(([l,v,s,a])=>`<div class="kpi${a?' accent':''}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></div>`).join('');
}
function renderMethodology(){
  const e=R.scale_elasticity_x1000000/1000000,raw=R.scale_raw_elasticity_x1000000/1000000,intercept=R.scale_intercept_x1000000/1000000;
  $('methodology').innerHTML=`<div class="method-formula">implied = TVL × scale_ratio(TVL) × category_premium × momentum × maturity × chain_distribution<br>
scale_ratio(TVL) = exp(${intercept.toFixed(4)} + (${e.toFixed(4)} − 1) × ln TVL), fitted by weighted log-log regression over positive tokenized snapshot comparables; raw elasticity ${raw.toFixed(4)} is clamped to 0.55–0.85<br>
category_premium = shrunk category scale-residual ÷ global residual ${(R.global_residual_x10000/10000).toFixed(4)}, clamped 0.45–2.20. Residual = winsorized comparable mcap ÷ fitted scale-curve mcap; shrinkage = (weighted median × evidence_weight + global residual × 24) / (evidence_weight + 24), so sparse categories cannot dominate through one small outlier.<br>
Momentum uses reported 7d TVL change clamped −30% to +45%; maturity rises with days tracked without a token; distribution rewards up to six chains. Tokenized protocols only supply evidence.<br>
token probability = category tokenization rate + TVL scale + tokenless age + momentum + chain surface + watchlist evidence. Confidence weighs comparable depth, reported momentum, reported age and distribution. Difficulty weighs route type, suggested capital, chain count and crowding. These decision lenses never reorder the value board.</div>
<table class="comp-table"><thead><tr><th>Category</th><th>comps</th><th>evidence wt</th><th>raw residual</th><th>shrunk residual</th></tr></thead><tbody>
${R.comps.slice(0,12).map(c=>`<tr><td>${U.esc(c[0])}</td><td>${c[1]}</td><td>${Number(c[2]).toFixed(2)}</td><td>${Number(c[3]).toFixed(4)}</td><td>${Number(c[4]).toFixed(4)}</td></tr>`).join('')}</tbody></table>`;
}
function renderCoverage(){
  const core=D.rows.filter(r=>r.watch),early=D.rows.filter(r=>!r.watch&&r.tvl<R.floor_usd).length;
  $('coverage').innerHTML=`<div class="coverage-line"><span>House watchlist rows covered</span><b>${core.length}/${R.watchlist_size}</b></div>
<div class="coverage-line"><span>Rankable pre-token universe</span><b>${R.rankable_universe}</b></div><div class="coverage-line"><span>Board coverage of that universe</span><b>${D.rows.length}/${R.rankable_universe}</b></div>
<div class="coverage-line"><span>Early rows below ${U.money(R.floor_usd)} floor</span><b>${early}</b></div><div class="coverage-line"><span>Structural pre-token records excluded</span><b>${R.structural_excluded}</b></div>
<p class="note">The watchlist is a floor, never a ceiling. Wrapped, staked, versioned, bridge, liquid-staking and exchange-custody records are excluded by deterministic structural rules, while every rankable pre-token record in the sealed snapshot is ranked.</p>
${core.slice(0,12).map(r=>`<div class="coverage-line"><span>${U.esc(r.slug)}</span><b>#${r.rank}</b></div>`).join('')}`;
}
function renderLive(){
  $('liveRef').innerHTML=`<p class="note">Already-tokenized protocols are never ranked as opportunities. They only supply the positive market evidence behind the scale regression and shrunk category residuals.</p>`+R.live.slice(0,12).map((x,i)=>`<div class="live-row"><span>${i+1}</span><b>${U.esc(x[1])}</b><span>${U.money(x[3])}</span><span>${Number(x[5]).toFixed(2)}×</span></div>`).join('');
}
function renderAll(){renderKpis();renderMethodology();renderCoverage();renderLive()}
return {renderAll};
})();
