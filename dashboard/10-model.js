/* Deterministic view model: snapshot decoding, valuation reconstruction, sensitivity ranks and operator queue. */
window.D=(()=>{
'use strict';
const R=window.RADAR,U=window.U;
if(!R)return null;
const ix=Object.fromEntries(R.columns.map((n,i)=>[n,i]));
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function operatingBudget(capital,hold){
  const weeks=Math.max(4,Math.ceil(hold/7));
  return Math.max(18,Math.round(capital*.08))+7+weeks*4;
}
function densityX100(value,capital,hold){
  return Math.round(value/Math.max(1,capital+operatingBudget(capital,hold))*100);
}
const rows=R.rows.map((a,i)=>{
  const category=R.categories[a[ix.category]]||'Uncategorized',chains=a[ix.chains].map(c=>R.chain_tokens[c]);
  const cm=R.comp_map[category]||[R.global_residual_x10000,R.global_residual_x10000,0,0];
  const change=a[ix.change_7d],age=a[ix.age_days],tvl=a[ix.tvl_usd];
  const global=R.global_residual_x10000/10000,residual=cm[1]/10000;
  const elasticity=R.scale_elasticity_x1000000/1000000,intercept=R.scale_intercept_x1000000/1000000;
  const scaleRatio=Math.exp(intercept+(elasticity-1)*Math.log(Math.max(1,tvl)));
  const categoryPremium=clamp(global>0?residual/global:1,.45,2.2);
  const capital=tvl>=1e9?500:tvl>=25e7?250:tvl>=5e7?125:60;
  const hold=age===null||age===undefined?42:age<180?63:age<540?49:35;
  const value=a[ix.implied_value_usd];
  const row={
    rank:i+1,slug:a[ix.slug],name:a[ix.name],category,chains,
    tvl,change,age,value,prob:a[ix.token_probability_bps]/100,
    difficulty:a[ix.farm_difficulty_score],confidence:a[ix.value_confidence_score],watch:a[ix.watchlist]===1,
    capital,hold,kind:R.route_kinds[a[ix.route_kind]]||'generic',residual,rawResidual:cm[0]/10000,
    scaleRatio,categoryPremium,effectiveMultiple:scaleRatio*categoryPremium,elasticity,intercept,globalResidual:global,
    momentum:1+(clamp(change===null||change===undefined?0:change,-30,45)/100)*.55,
    maturity:.78+(clamp(age===null||age===undefined?365:age,0,1460)/1460)*.32,
    distribution:1+Math.min(Math.max(chains.length,0),6)*.012,
    comps:cm[2],compWeight:cm[3]/100,
    priority:a[ix.operator_priority_score]||0,queueSlot:a[ix.campaign_slot]||null,
    opBudget:operatingBudget(capital,hold),densityX100:densityX100(value,capital,hold)
  };
  row.probFrac=row.prob/100;
  return row;
});
function logScore(value,lo,hi){
  if(hi<=lo)return .5;
  return clamp((Math.log10(Math.max(1,value))-Math.log10(Math.max(1,lo)))/(Math.log10(Math.max(1,hi))-Math.log10(Math.max(1,lo))),0,1);
}
function geometric(parts){return Math.exp(parts.reduce((s,x)=>s+Math.log(clamp(x,.01,1)),0)/parts.length)}
// Recompute the five-lens operator score in the page instead of trusting the encoded
// column blindly. Encoded slots are then cross-checked against the same greedy rules.
function operatorModel(){
  const values=rows.map(r=>r.value),densities=rows.map(r=>r.densityX100);
  const loV=Math.min(...values),hiV=Math.max(...values),loD=Math.min(...densities),hiD=Math.max(...densities);
  for(const r of rows){
    r.priorityCalc=Math.round(clamp(100*geometric([
      logScore(r.value,loV,hiV),r.prob/100,r.confidence/100,logScore(r.densityX100,loD,hiD),1-r.difficulty/115
    ]),1,99));
  }
  const sorted=[...rows].sort((a,b)=>b.priorityCalc-a.priorityCalc||a.rank-b.rank||a.slug.localeCompare(b.slug));
  const cats={},chains={},slots=[];
  for(const r of sorted){
    if(slots.length>=12)break;
    const cat=r.category,chain=r.chains[0]||'unreported';
    if((cats[cat]||0)>=3||(chains[chain]||0)>=5)continue;
    cats[cat]=(cats[cat]||0)+1;chains[chain]=(chains[chain]||0)+1;slots.push({slot:slots.length+1,row:r});
  }
  const mismatches=slots.filter(s=>s.row.queueSlot!==s.slot).length+(rows.filter(r=>r.queueSlot&&!slots.some(s=>s.row===r)).length);
  return {slots,categoryCounts:cats,chainCounts:chains,mismatches,capital:slots.reduce((s,x)=>s+x.row.capital,0),meanPriority:Math.round(slots.reduce((s,x)=>s+x.row.priorityCalc,0)/Math.max(1,slots.length))};
}
const encodedSlots=new Map((R.queue||[]).map(q=>[q[1],q[0]]));
for(const r of rows)r.queueSlot=encodedSlots.get(r.slug)||null;
const operator=operatorModel();
const bySlug=new Map(rows.map(r=>[r.slug,r]));
function evidence(r){
  const out=['NO_TOKEN_RECORDED',r.watch?'HOUSE_WATCHLIST':r.tvl>=R.floor_usd?'ABOVE_FLOOR_OUTSIDE_WATCHLIST':'EARLY_BELOW_FLOOR'];
  if(r.change===null||r.change===undefined)out.push('7D_UNREPORTED');else if(r.change>=5)out.push('7D_EXPANSION');else if(r.change<=-5)out.push('7D_CONTRACTION');else out.push('7D_STABLE');
  if(r.age===null||r.age===undefined)out.push('AGE_UNREPORTED');else if(r.age>=730)out.push('TOKENLESS_'+Math.floor(r.age/365)+'Y_PLUS');else if(r.age>=365)out.push('TOKENLESS_1Y_PLUS');else if(r.age<180)out.push('YOUNG_RECORD');
  if(r.chains.length>=4)out.push('MULTICHAIN_'+r.chains.length);
  out.push(r.comps>=5?'COMPS_'+r.comps:r.comps>0?'SPARSE_COMPS_'+r.comps:'NO_EXACT_COMPS');
  if(r.queueSlot)out.push('CAMPAIGN_SLOT_'+String(r.queueSlot).padStart(2,'0'));
  return out;
}
function scenarios(r){
  const base=r.tvl*r.maturity*r.distribution;
  return {neutral:Math.round(base*r.effectiveMultiple),global:Math.round(base*r.scaleRatio*r.momentum)};
}
function sensitivity(){
  const ranker=key=>new Map([...rows].sort((a,b)=>scenarios(b)[key]-scenarios(a)[key]||a.slug.localeCompare(b.slug)).map((r,i)=>[r.slug,i+1]));
  const neutral=ranker('neutral'),global=ranker('global'),maxSwing=Math.max(1,rows.length-1);
  const out=new Map();
  for(const r of rows){
    const momentumRank=neutral.get(r.slug)||r.rank,categoryRank=global.get(r.slug)||r.rank;
    const swing=Math.max(Math.abs(r.rank-momentumRank),Math.abs(r.rank-categoryRank));
    out.set(r.slug,{momentumRank,categoryRank,swing,score:Math.round(100*(1-Math.min(1,Math.log1p(swing)/Math.log1p(maxSwing))))});
  }
  return out;
}
const stability=sensitivity();
function compExamples(r){return (R.comp_examples&&R.comp_examples[r.category])||[]}
function queueSummary(){
  return {slots:operator.slots,capital:operator.capital,meanPriority:operator.meanPriority,categoryCounts:operator.categoryCounts,chainCounts:operator.chainCounts,mismatches:operator.mismatches};
}
return {R,ix,rows,bySlug,evidence,scenarios,stability,compExamples,queueSummary,operatingBudget,densityX100};
})();
