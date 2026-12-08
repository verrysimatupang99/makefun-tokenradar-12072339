/* Farm-route synthesis mirrored in the static page: category-aware actions, explicit cost, time and closed-loop audit metadata. */
window.Farm=(()=>{
'use strict';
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
const COST={allocator:'$CAPITAL of capital plus about $6 network gas',rwa:'$CAPITAL of capital, possible KYC time, and about $5 gas',lending:'$CAPITAL supplied plus about $5 gas and borrow interest',derivative:'$CAPITAL margin, funding or spread cost, and about $6 gas',dex:'$CAPITAL of liquidity plus swap fees and about $7 gas',yield:'$CAPITAL deposited plus about $5 gas and any performance fee',staking:'$CAPITAL staked plus about $5 gas; the opportunity cost is the lock-up',payment:'$CAPITAL funded plus transfer fees that should stay under $8',insurance:'$CAPITAL committed plus about $5 gas; claim losses are the risk premium',index:'$CAPITAL of index exposure plus issuance spread and about $5 gas',prediction:'$CAPITAL funded, market spread, and about $4 gas',infrastructure:'$CAPITAL of exposure plus transaction fees that should stay under $8',incentive:'$CAPITAL committed plus lock-up cost and about $5 gas',generic:'$CAPITAL of capital plus about $5 network gas'};
const TIME={allocator:['20 minutes to compare vaults and deposit',20],rwa:['30 minutes plus any compliance review',30],lending:['20 minutes to supply and set the position',20],derivative:['25 minutes to set up and check liquidation terms',25],dex:['25 minutes including the test swap',25],yield:['20 minutes to review the strategy and deposit',20],staking:["15 minutes to stake, plus the protocol's unbonding period",15],payment:['20 minutes to fund and transact',20],insurance:['25 minutes to review terms and enter',25],index:['20 minutes to inspect the basket and enter',20],prediction:['20 minutes to select markets and transact',20],infrastructure:['25 minutes to complete one meaningful flow',25],incentive:['20 minutes to review the epoch and commit',20],generic:['20 minutes to read the app flow and transact',20]};
function primaryCostTime(r){
  const cost=(COST[r.kind]||COST.generic).replace('$CAPITAL','$'+r.capital);
  const time=TIME[r.kind]||TIME.generic;
  return [cost,time[0]];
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
function routeStats(r){
  const t=TIME[r.kind]||TIME.generic,weeks=Math.max(4,Math.ceil(r.hold/7));
  return {firstProofMinutes:10+15+12+t[1],primaryMinutes:t[1],weeks,opBudget:r.opBudget,setupGas:7,writtenBudget:Math.max(18,Math.round(r.capital*.08))};
}
return {primaryAction,primaryCostTime,secondaryAction,farmPlan,riskNote,routeStats};
})();
