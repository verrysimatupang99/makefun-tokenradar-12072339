// Costed farm-route synthesis. Routes are category- and chain-aware, but never depend
// on a protocol-name special case; every amount and cadence is derived from the row's data.

import type { RouteKind, SnapshotProtocol } from './types.ts';
import { holdDays, recommendedCapital } from './scoring.ts';

interface ActionSpec {
  text: string;
  cost: string;
  time: string;
}

const firstChain = (p: SnapshotProtocol): string => (p.chains.length > 0 ? p.chains[0]! : 'the primary chain named in its app');
const secondChain = (p: SnapshotProtocol): string | null => (p.chains.length > 1 ? p.chains[1]! : null);

function primaryAction(p: SnapshotProtocol, kind: RouteKind, capital: number, chain: string): ActionSpec {
  switch (kind) {
    case 'allocator':
      return {
        text: `Open ${p.name}'s vault list on ${chain}, compare capacity, leverage and underlying assets, then deposit $${capital} into the deepest low-leverage vault without looping the receipt.`,
        cost: `$${capital} of capital plus about $6 network gas`,
        time: '20 minutes to compare vaults and deposit',
      };
    case 'rwa':
      return {
        text: `Complete any identity check ${p.name} requires, mint or subscribe for $${capital} of its yield asset on ${chain}, and keep the receipt token in the same wallet for the holding period.`,
        cost: `$${capital} of capital, possible KYC time, and about $5 gas`,
        time: '30 minutes plus any compliance review',
      };
    case 'lending':
      return {
        text: `Supply $${capital} of a liquid stable asset to ${p.name} on ${chain}; if borrowing is part of the product, borrow no more than 18% of collateral value and leave a wide liquidation buffer.`,
        cost: `$${capital} supplied plus about $5 gas and borrow interest`,
        time: '20 minutes to supply and set the position',
      };
    case 'derivative':
      return {
        text: `Deposit $${capital} as margin on ${p.name} on ${chain}, open one small hedged position, and keep leverage below 2x so the usage history survives a volatile week.`,
        cost: `$${capital} margin, funding or spread cost, and about $6 gas`,
        time: '25 minutes to set up and check liquidation terms',
      };
    case 'dex':
      return {
        text: `Swap about $25 through ${p.name} on ${chain}, then add $${capital} to its most liquid pool rather than a thin incentive pool whose depth can disappear before exit.`,
        cost: `$${capital} of liquidity plus swap fees and about $7 gas`,
        time: '25 minutes including the test swap',
      };
    case 'yield':
      return {
        text: `Deposit $${capital} into ${p.name}'s main vault, stablecoin strategy or yield share on ${chain}, choosing the strategy whose underlying asset and withdrawal path are clearest.`,
        cost: `$${capital} deposited plus about $5 gas and any performance fee`,
        time: '20 minutes to review the strategy and deposit',
      };
    case 'staking':
      return {
        text: `Stake or delegate $${capital} through ${p.name} on ${chain}, keep any receipt token liquid if one exists, and record the exact unbonding period before entering.`,
        cost: `$${capital} staked plus about $5 gas; the opportunity cost is the lock-up`,
        time: "15 minutes to stake, plus the protocol's unbonding period",
      };
    case 'payment':
      return {
        text: `Fund $${capital} in ${p.name}'s payment or balance product on ${chain} and make one genuine transfer or spend rather than only opening an account or cycling funds.`,
        cost: `$${capital} funded plus transfer fees that should stay under $8`,
        time: '20 minutes to fund and transact',
      };
    case 'insurance':
      return {
        text: `Read ${p.name}'s claims and cover terms, then commit $${capital} to its underwriting, cover or protection pool on ${chain} only in the risk tranche you can explain.`,
        cost: `$${capital} committed plus about $5 gas; claim losses are the risk premium`,
        time: '25 minutes to review terms and enter',
      };
    case 'index':
      return {
        text: `Mint or buy $${capital} of ${p.name}'s index share on ${chain}, verify the basket constituents, and avoid leverage or a secondary pool thinner than the index itself.`,
        cost: `$${capital} of index exposure plus issuance spread and about $5 gas`,
        time: '20 minutes to inspect the basket and enter',
      };
    case 'prediction':
      return {
        text: `Fund $${capital} on ${p.name} on ${chain}, take two small positions in liquid markets you understand, and size them as information-seeking usage rather than directional gambling.`,
        cost: `$${capital} funded, market spread, and about $4 gas`,
        time: '20 minutes to select markets and transact',
      };
    case 'infrastructure':
      return {
        text: `Use ${p.name}'s core network or infrastructure flow on ${chain} with $${capital}: deploy, route, settle or hold the asset the system is built around rather than chasing a peripheral quest.`,
        cost: `$${capital} of exposure plus transaction fees that should stay under $8`,
        time: '25 minutes to complete one meaningful flow',
      };
    case 'incentive':
      return {
        text: `Commit $${capital} to ${p.name}'s voting, locking or incentive market on ${chain}, then cast one genuine vote or allocation instead of only parking capital.`,
        cost: `$${capital} committed plus lock-up cost and about $5 gas`,
        time: '20 minutes to review the epoch and commit',
      };
    default:
      return {
        text: `Create one real position of $${capital} in ${p.name} on ${chain}, using the core product rather than a peripheral quest, referral or passive wallet-connect page.`,
        cost: `$${capital} of capital plus about $5 network gas`,
        time: '20 minutes to read the app flow and transact',
      };
  }
}

function secondaryAction(kind: RouteKind, chain: string): string {
  switch (kind) {
    case 'lending':
      return 'Repay a small slice of the debt after one week, then re-borrow only if the rate is still favorable; this creates genuine account history without circular leverage.';
    case 'dex':
      return 'Withdraw and re-add a small fraction of the liquidity once, or compound the earned fees, so the wallet shows normal user behavior rather than a single dormant deposit.';
    case 'derivative':
      return "Reduce the hedge after one week, pay funding once, and keep the remaining margin below the protocol's first liquidation warning band.";
    case 'rwa':
      return 'If a distribution is paid, reinvest part of it or transfer the receipt once to prove control of the position; do not split it across Sybil wallets.';
    case 'allocator':
      return "After the first epoch, compare the vault's net return with its benchmark and either rebalance once or leave a documented reason for staying.";
    case 'insurance':
      return 'Review open claims and either renew, reduce or rotate a small slice of cover so the account shows an informed underwriting decision.';
    case 'prediction':
      return 'Close or roll one small position after resolution, keeping the record concentrated in real markets rather than spray-and-pray tickets.';
    case 'infrastructure':
      return `Use the infrastructure once more on ${chain} in its normal path, keeping the amount small and the transaction history consistent.`;
    default:
      return `Use the product once more on ${chain} in a way consistent with its category, keeping the amount small and the transaction history natural.`;
  }
}

function dueDiligenceSubject(kind: RouteKind): string {
  switch (kind) {
    case 'lending': return 'oracle, borrow-rate, utilization and liquidation terms';
    case 'derivative': return 'funding, margin, liquidation and insurance-fund terms';
    case 'dex': return 'pool depth, fee tier, impermanent-loss and withdrawal terms';
    case 'rwa': return 'issuer, redemption, transfer-restriction and attestation terms';
    case 'allocator': return 'curator, leverage, underlying-asset and capacity terms';
    case 'staking': return 'slashing, validator, receipt-liquidity and unbonding terms';
    case 'insurance': return 'claims, cover-trigger, capital-lock and payout terms';
    case 'prediction': return 'market-resolution, oracle, fee and withdrawal terms';
    case 'infrastructure': return 'validator, finality, bridge-dependency and withdrawal terms';
    case 'incentive': return 'epoch, lock, voting-power and reward-distribution terms';
    default: return 'deposit, withdrawal, lock-up, oracle and points terms';
  }
}

export function farmSteps(p: SnapshotProtocol, age: number | null, kind: RouteKind): string[] {
  const chain = firstChain(p);
  const alt = secondChain(p);
  const capital = recommendedCapital(p);
  const hold = holdDays(age);
  const weeks = Math.max(4, Math.ceil(hold / 7));
  const primary = primaryAction(p, kind, capital, chain);
  const testAmount = Math.max(15, Math.round(capital * 0.12));
  const expansionAmount = Math.max(25, Math.round(capital / 4));
  const expansionStep = alt === null
    ? `The snapshot names only ${chain}, so do not fragment the wallet across chains; after one week, either increase the same position by no more than 25% or leave it unchanged with the reason written down. Cost: optional added capital plus about $3 gas. Time: 10 minutes.`
    : `After the first position settles, repeat a smaller $${expansionAmount} position on ${alt} only if the same account can be managed safely; otherwise depth on one chain is better than thin activity everywhere. Cost: the added position plus about $4 gas. Time: 15 minutes.`;
  const costBudget = Math.max(18, Math.round(capital * 0.08));
  return [
    `Create a fresh wallet dedicated to ${p.name}, fund it with the native gas asset for ${chain}, label the position in a farm log, and store the recovery phrase offline. Cost: about $4 of gas. Time: 10 minutes.`,
    `Read ${p.name}'s ${dueDiligenceSubject(kind)} inside its own app or documentation; write down the exact exit restriction before sizing the farm. Cost: none. Time: 15 minutes.`,
    `Run a $${testAmount} test through the same deposit, mint, trade or stake flow on ${chain}; if the product permits it, withdraw or close a slice so the exit path is proven before scale. Cost: $${testAmount} at risk briefly plus about $3 gas. Time: 12 minutes.`,
    `${primary.text} Cost: ${primary.cost}. Time: ${primary.time}.`,
    `${secondaryAction(kind, chain)} Cost: about $3 to $8 in fees depending on the chain. Time: 15 minutes after the first week.`,
    expansionStep,
    `At day 14, compare gas, fees and slippage already spent with a written operating budget of $${costBudget}; if spend is above budget, the usage record is unclear, or exit terms changed, halve the position instead of adding activity. Cost: about $3 if reducing. Time: 20 minutes.`,
    `Make one real interaction every 7 days for ${weeks} weeks: deposit, withdraw a small slice, repay, compound, vote, settle or use the product's core flow. Cost: roughly $2 to $6 each week. Time: 10 minutes weekly.`,
    `Keep at least $${capital} in the position for ${hold} days, then reassess; exit early if TVL falls 20% from entry, withdrawal terms worsen, or points stop accruing. Cost: continued exposure to the position. Time: ${hold} days.`,
    `Before any future claim or points conversion, verify the announcement inside ${p.name}'s own app, inspect the transaction in the wallet preview, and never sign an unlimited approval or a message reached through a search or advertisement link. Cost: claim gas only. Time: 12 minutes before signing.`,
    `Close the loop after the hold: withdraw or keep the position for a written reason, reconcile transaction hashes, fees, position size, points evidence and exit result in the farm log, and archive the proof offline. Cost: none. Time: 15 minutes.`,
  ];
}
