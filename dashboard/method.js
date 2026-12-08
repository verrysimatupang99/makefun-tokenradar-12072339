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
  $('methodology').innerHTML=`<div class="method-formula">implied = tvl_usd × category_multiple × momentum × maturity × distribution × watchlist<br>
category_multiple = (weighted median tokenized mcap/TVL × evidence_weight + global median × 6) / (evidence_weight + 6), clamped 0.045–0.95<br>
evidence_weight = 0.5 + log10(comparable TVL / $5M), clamped to +2. Momentum uses reported 7d TVL change clamped −30% to +45%; maturity rises with days tracked without a token; distribution rewards up to six chains.<br>
token probability, value confidence and farm difficulty are decision-support scores, not ranking inputs. Tokenized protocols are never opportunities; they only supply comparables.</div>
<table class="comp-table"><thead><tr><th>Category</th><th>comps</th><th>evidence wt</th><th>raw median</th><th>shrunk ×</th></tr></thead><tbody>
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
  $('liveRef').innerHTML=`<p class="note">Already-tokenized protocols are never ranked as opportunities. They only supply the market-cap/TVL evidence used to shrink category multiples.</p>`+R.live.slice(0,12).map((x,i)=>`<div class="live-row"><span>${i+1}</span><b>${U.esc(x[1])}</b><span>${U.money(x[3])}</span><span>${Number(x[5]).toFixed(2)}×</span></div>`).join('');
}
function renderAll(){renderKpis();renderMethodology();renderCoverage();renderLive()}
return {renderAll};
})();
