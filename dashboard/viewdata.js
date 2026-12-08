/* Row normalization plus the same deterministic route logic encoded in board.json. */
window.D=(()=>{
'use strict';
const R=window.RADAR,U=window.U;
if(!R)return null;
const ix=Object.fromEntries(R.columns.map((n,i)=>[n,i]));
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const rows=R.rows.map((a,i)=>{
  const category=R.categories[a[ix.category]]||'Uncategorized',chains=a[ix.chains].map(c=>R.chain_tokens[c]);
  const cm=R.comp_map[category]||[R.global_residual_x10000,R.global_residual_x10000,0,0];
  const change=a[ix.change_7d],age=a[ix.age_days],tvl=a[ix.tvl_usd];
  const global=R.global_residual_x10000/10000,residual=cm[1]/10000;
  const elasticity=R.scale_elasticity_x1000000/1000000,intercept=R.scale_intercept_x1000000/1000000;
  const scaleRatio=Math.exp(intercept+(elasticity-1)*Math.log(Math.max(1,tvl)));
  const categoryPremium=clamp(global>0?residual/global:1,.45,2.2);
  return {
    rank:i+1,slug:a[ix.slug],name:a[ix.name],category,chains,
    tvl,change,age,value:a[ix.implied_value_usd],prob:a[ix.token_probability_bps]/100,
    difficulty:a[ix.farm_difficulty_score],confidence:a[ix.value_confidence_score],watch:a[ix.watchlist]===1,
    capital:tvl>=1e9?500:tvl>=25e7?250:tvl>=5e7?125:60,
    hold:age===null||age===undefined?42:age<180?63:age<540?49:35,
    kind:R.route_kinds[a[ix.route_kind]]||'generic',residual,rawResidual:cm[0]/10000,
    scaleRatio,categoryPremium,effectiveMultiple:scaleRatio*categoryPremium,elasticity,intercept,globalResidual:global,
    momentum:1+(clamp(change===null||change===undefined?0:change,-30,45)/100)*.55,
    maturity:.78+(clamp(age===null||age===undefined?365:age,0,1460)/1460)*.32,
    distribution:1+Math.min(Math.max(chains.length,0),6)*.012,
    comps:cm[2],compWeight:cm[3]/100
  };
});
const bySlug=new Map(rows.map(r=>[r.slug,r]));
function evidence(r){
  const out=['NO_TOKEN_RECORDED',r.watch?'HOUSE_WATCHLIST':r.tvl>=R.floor_usd?'ABOVE_FLOOR_OUTSIDE_WATCHLIST':'EARLY_BELOW_FLOOR'];
  if(r.change===null||r.change===undefined)out.push('7D_UNREPORTED');else if(r.change>=5)out.push('7D_EXPANSION');else if(r.change<=-5)out.push('7D_CONTRACTION');else out.push('7D_STABLE');
  if(r.age===null||r.age===undefined)out.push('AGE_UNREPORTED');else if(r.age>=730)out.push('TOKENLESS_'+Math.floor(r.age/365)+'Y_PLUS');else if(r.age>=365)out.push('TOKENLESS_1Y_PLUS');else if(r.age<180)out.push('YOUNG_RECORD');
  if(r.chains.length>=4)out.push('MULTICHAIN_'+r.chains.length);
  out.push(r.comps>=5?'COMPS_'+r.comps:r.comps>0?'SPARSE_COMPS_'+r.comps:'NO_EXACT_COMPS');
  return out;
}
function primaryAction(r){
  const chain=r.chains[0]||'the primary chain named in its app';
  switch(r.kind){
    case 'allocator':return `Open ${r.name}'s vault list on ${chain}, compare capacity, leverage and underlying assets, then deposit $${r.capital} into the deepest low-leverage vault without looping the receipt.`;
    case 'rwa':return `Complete any identity check ${r.name} requires, mint or subscribe for $${r.capital} of its yield asset on ${chain}, and keep the receipt token in the same wallet for the holding period.`;
    case 'lending':return `Supply $${r.capital} of a liquid stable asset to ${r.name} on ${chain}; if borrowing is part of the product, borrow no more than 18% of collateral value and leave a wide liquidation buffer.`;
    case 'derivative':return `Deposit $${r.capital} as margin on ${r.name} on ${chain}, open one small hedged position, and keep leverage below 2x so the usage history survives a volatile week.`;
    case 'dex':return `Swap about $25 through ${r.name} on ${chain}, then add $${r.capital} to its most liquid pool rather than a thin incentive pool whose depth can disappear before exit.`;
    case 'yield':return `Deposit $${r.capital} into ${r.name}'s main vault, stablecoin strategy or yield share on ${chain}, choosing the strategy whose underlying asset and withdrawal path are clearest.`;
    case 'staking':return `Stake or delegate $${r.capital} through ${r.name} on ${chain}, keep any receipt token liquid if one exists, and record the exact unbonding period before entering.`;
    case 'payment':return `Fund $${r.capital} in ${r.name}'s payment or balance product on ${chain} and make one genuine transfer or spend rather than only opening an account or cycling funds.`;
    case 'insurance':return `Read ${r.name}'s claims and cover terms, then commit $${r.capital} to its underwriting, cover or protection pool on ${chain} only in the risk tranche you can explain.`;
    case 'index':return `Mint or buy $${r.capital} of ${r.name}'s index share on ${chain}, verify the basket constituents, and avoid leverage or a secondary pool thinner than the index itself.`;
    case 'prediction':return `Fund $${r.capital} on ${r.name} on ${chain}, take two small positions in liquid markets you understand, and size them as information-seeking usage rather than directional gambling.`;
    case 'infrastructure':return `Use ${r.name}'s core network or infrastructure flow on ${chain} with $${r.capital}: deploy, route, settle or hold the asset the system is built around rather than chasing a peripheral quest.`;
    case 'incentive':return `Commit $${r.capital} to ${r.name}'s voting, locking or incentive market on ${chain}, then cast one genuine vote or allocation instead of only parking capital.`;
    default:return `Create one real position of $${r.capital} in ${r.name} on ${chain}, using the core product rather than a peripheral quest, referral or passive wallet-connect page.`;
  }
}
function primaryCostTime(r){
  const cost={allocator:`$${r.capital} of capital plus about $6 network gas`,rwa:`$${r.capital} of capital, possible KYC time, and about $5 gas`,lending:`$${r.capital} supplied plus about $5 gas and borrow interest`,derivative:`$${r.capital} margin, funding or spread cost, and about $6 gas`,dex:`$${r.capital} of liquidity plus swap fees and about $7 gas`,yield:`$${r.capital} deposited plus about $5 gas and any performance fee`,staking:`$${r.capital} staked plus about $5 gas; the opportunity cost is the lock-up`,payment:`$${r.capital} funded plus transfer fees that should stay under $8`,insurance:`$${r.capital} committed plus about $5 gas; claim losses are the risk premium`,index:`$${r.capital} of index exposure plus issuance spread and about $5 gas`,prediction:`$${r.capital} funded, market spread, and about $4 gas`,infrastructure:`$${r.capital} of exposure plus transaction fees that should stay under $8`,incentive:`$${r.capital} committed plus lock-up cost and about $5 gas`,generic:`$${r.capital} of capital plus about $5 network gas`}[r.kind];
  const time={allocator:'20 minutes to compare vaults and deposit',rwa:'30 minutes plus any compliance review',lending:'20 minutes to supply and set the position',derivative:'25 minutes to set up and check liquidation terms',dex:'25 minutes including the test swap',yield:'20 minutes to review the strategy and deposit',staking:"15 minutes to stake, plus the protocol's unbonding period",payment:'20 minutes to fund and transact',insurance:'25 minutes to review terms and enter',index:'20 minutes to inspect the basket and enter',prediction:'20 minutes to select markets and transact',infrastructure:'25 minutes to complete one meaningful flow',incentive:'20 minutes to review the epoch and commit',generic:'20 minutes to read the app flow and transact'}[r.kind];
  return [cost,time];
}
function secondaryAction(r){
  const chain=r.chains[0]||'the primary chain';
  const txt={lending:'Repay a small slice of the debt after one week, then re-borrow only if the rate is still favorable; this creates genuine account history without circular leverage.',dex:'Withdraw and re-add a small fraction of the liquidity once, or compound the earned fees, so the wallet shows normal user behavior rather than a single dormant deposit.',derivative:"Reduce the hedge after one week, pay funding once, and keep the remaining margin below the protocol's first liquidation warning band.",rwa:'If a distribution is paid, reinvest part of it or transfer the receipt once to prove control of the position; do not split it across Sybil wallets.',allocator:"After the first epoch, compare the vault's net return with its benchmark and either rebalance once or leave a documented reason for staying.",insurance:'Review open claims and either renew, reduce or rotate a small slice of cover so the account shows an informed underwriting decision.',prediction:'Close or roll one small position after resolution, keeping the record concentrated in real markets rather than spray-and-pray tickets.',infrastructure:`Use the infrastructure once more on ${chain} in its normal path, keeping the amount small and the transaction history consistent.`}[r.kind];
  return txt||`Use the product once more on ${chain} in a way consistent with its category, keeping the amount small and the transaction history natural.`;
}
function dueSubject(r){
  return {lending:'oracle, borrow-rate, utilization and liquidation terms',derivative:'funding, margin, liquidation and insurance-fund terms',dex:'pool depth, fee tier, impermanent-loss and withdrawal terms',rwa:'issuer, redemption, transfer-restriction and attestation terms',allocator:'curator, leverage, underlying-asset and capacity terms',staking:'slashing, validator, receipt-liquidity and unbonding terms',insurance:'claims, cover-trigger, capital-lock and payout terms',prediction:'market-resolution, oracle, fee and withdrawal terms',infrastructure:'validator, finality, bridge-dependency and withdrawal terms',incentive:'epoch, lock, voting-power and reward-distribution terms'}[r.kind]||'deposit, withdrawal, lock-up, oracle and points terms';
}
function farmPlan(r){
  const chain=r.chains[0]||'the primary chain named in its app',alt=r.chains[1]||null,weeks=Math.max(4,Math.ceil(r.hold/7));
  const test=Math.max(15,Math.round(r.capital*.12)),expand=Math.max(25,Math.round(r.capital/4));
  const [pc,pt]=primaryCostTime(r);
  const expansion=alt?`After the first position settles, repeat a smaller $${expand} position on ${alt} only if the same account can be managed safely; otherwise depth on one chain is better than thin activity everywhere. Cost: the added position plus about $4 gas. Time: 15 minutes.`:`The snapshot names only ${chain}, so do not fragment the wallet across chains; after one week, either increase the same position by no more than 25% or leave it unchanged with the reason written down. Cost: optional added capital plus about $3 gas. Time: 10 minutes.`;
  const budget=Math.max(18,Math.round(r.capital*.08));
  return [
    `Create a fresh wallet dedicated to ${r.name}, fund it with the native gas asset for ${chain}, label the position in a farm log, and store the recovery phrase offline. Cost: about $4 of gas. Time: 10 minutes.`,
    `Read ${r.name}'s ${dueSubject(r)} inside its own app or documentation; write down the exact exit restriction before sizing the farm. Cost: none. Time: 15 minutes.`,
    `Run a $${test} test through the same deposit, mint, trade or stake flow on ${chain}; if the product permits it, withdraw or close a slice so the exit path is proven before scale. Cost: $${test} at risk briefly plus about $3 gas. Time: 12 minutes.`,
    `${primaryAction(r)} Cost: ${pc}. Time: ${pt}.`,
    `${secondaryAction(r)} Cost: about $3 to $8 in fees depending on the chain. Time: 15 minutes after the first week.`,
    expansion,
    `At day 14, compare gas, fees and slippage already spent with a written operating budget of $${budget}; if spend is above budget, the usage record is unclear, or exit terms changed, halve the position instead of adding activity. Cost: about $3 if reducing. Time: 20 minutes.`,
    `Make one real interaction every 7 days for ${weeks} weeks: deposit, withdraw a small slice, repay, compound, vote, settle or use the product's core flow. Cost: roughly $2 to $6 each week. Time: 10 minutes weekly.`,
    `Keep at least $${r.capital} in the position for ${r.hold} days, then reassess; exit early if TVL falls 20% from entry, withdrawal terms worsen, or points stop accruing. Cost: continued exposure to the position. Time: ${r.hold} days.`,
    `Before any future claim or points conversion, verify the announcement inside ${r.name}'s own app, inspect the transaction in the wallet preview, and never sign an unlimited approval or a message reached through a search or advertisement link. Cost: claim gas only. Time: 12 minutes before signing.`,
    `Close the loop after the hold: withdraw or keep the position for a written reason, reconcile transaction hashes, fees, position size, points evidence and exit result in the farm log, and archive the proof offline. Cost: none. Time: 15 minutes.`
  ];
}
function riskNote(r){
  const txt={allocator:'Primary risk is curator selection and vault smart-contract failure; size the position so a total loss does not exceed the expected airdrop value.',rwa:'Primary risk is issuer, redemption and compliance friction; verify the exact share class can be transferred or redeemed before scaling beyond the test position.',lending:'Primary risk is liquidation and oracle failure; keep borrow utilization low enough that a 20% collateral drawdown does not force a sale.',derivative:'Primary risk is funding drift and liquidation; the hedge exists to create usage history, not directional profit.',dex:'Primary risk is impermanent loss and pool migration; prefer the deepest pair even when its displayed incentive rate is lower.',yield:'Primary risk is strategy leverage hidden inside the vault; read the underlying positions rather than trusting the headline APY.',staking:'Primary risk is lock-up and slashing; the unbonding period decides whether the position can be exited before any claim window.',payment:'Primary risk is operational custody and channel liquidity; use a small genuine balance rather than circular transfers.',insurance:'Primary risk is adverse claim selection and locked capital; use only the risk tranche whose loss assumption is written down.',index:'Primary risk is basket concentration and issuance spread; verify constituents rather than treating the index as a diversified black box.',prediction:'Primary risk is resolution ambiguity and thin order books; positions are usage evidence, not a directional betting system.',infrastructure:'Primary risk is chain finality, bridge dependency and developer adoption; keep exposure small enough to exit through the tested path.',incentive:'Primary risk is governance capture and lock-up opportunity cost; do not extend a lock merely to chase marginal points.'}[r.kind];
  return txt||'Primary risk is contract execution and governance change; keep the position small enough to unwind within one week.';
}
function scenarios(r){
  const base=r.tvl*r.maturity*r.distribution;
  return {neutral:Math.round(base*r.effectiveMultiple),global:Math.round(base*r.scaleRatio*r.momentum)};
}
function compExamples(r){return (R.comp_examples&&R.comp_examples[r.category])||[]}
return {R,ix,rows,bySlug,evidence,primaryAction,primaryCostTime,secondaryAction,farmPlan,riskNote,scenarios,compExamples};
})();
