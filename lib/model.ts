// Token Launch Radar model: deterministic inference from the sealed DefiLlama snapshot.
// No network input, no date input and no protocol-name special cases enter the scoring path.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  token_probability_bps: number;
  farm_difficulty_score: number;
  recommended_capital_usd: number;
  hold_days: number;
  evidence_flags: string[];
  model: {
    category_multiple: number;
    raw_category_median: number;
    global_median: number;
    comparable_count: number;
    comp_evidence_weight: number;
    momentum_multiplier: number;
    maturity_multiplier: number;
    distribution_multiplier: number;
    watchlist_multiplier: number;
  };
  farm_steps: string[];
}

export interface CategoryComp {
  category: string;
  comparable_count: number;
  evidence_weight: number;
  raw_median_ratio: number;
  shrunk_multiple: number;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  generated_by: string;
  watchlist_size: number;
  board_size: number;
  tokenless_universe: number;
  live_reference_size: number;
  columns: string[];
  categories: string[];
  chain_tokens: string[];
  rows: unknown[][];
  live: unknown[][];
  comps: unknown[][];
  totals: Record<string, number>;
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

export const MODEL_VERSION = 'atlas-radar-2';
export const TARGET_ROWS = 140;
export const LIVE_REFERENCE_ROWS = 12;
const DAY_MS = 86_400_000;
const SHRINKAGE_WEIGHT = 6;
const MULTIPLE_FLOOR = 0.045;
const MULTIPLE_CAP = 0.95;
const RATIO_FLOOR = 0.005;
const RATIO_CAP = 3;

const STRUCTURAL_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);
const VERSIONED = /\s(?:V\d+(?:\.\d+)?|v\d+(?:\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD = /(?:^|\s)(?:wrapped|staked|staking)(?:\s|$)/i;
const EXCHANGE_PREFIX = /^(?:binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)(?:\s|$)/i;

const cmpText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const finite = (n: unknown, fallback: number): number => (typeof n === 'number' && Number.isFinite(n) ? n : fallback);

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.gecko_id === null && p.symbol === null;
}

export function structuralReasons(p: SnapshotProtocol): string[] {
  const reasons: string[] = [];
  if (p.category !== null && STRUCTURAL_CATEGORIES.has(p.category)) reasons.push(`category:${p.category}`);
  if (VERSIONED.test(p.name)) reasons.push('versioned-product-name');
  if (PRODUCT_WORD.test(p.name)) reasons.push('wrapped-or-staked-product-name');
  if (EXCHANGE_PREFIX.test(p.name)) reasons.push('exchange-custody-prefix');
  return reasons;
}

export function isRankableCandidate(p: SnapshotProtocol): boolean {
  return isPreToken(p) && structuralReasons(p).length === 0;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

interface RatioObservation {
  ratio: number;
  weight: number;
}

function weightedMedian(observations: RatioObservation[]): number {
  if (observations.length === 0) return 0;
  const sorted = [...observations].sort((a, b) => a.ratio - b.ratio);
  const total = sorted.reduce((sum, item) => sum + item.weight, 0);
  let seen = 0;
  for (const item of sorted) {
    seen += item.weight;
    if (seen >= total / 2) return item.ratio;
  }
  return sorted[sorted.length - 1]!.ratio;
}

function comparisonWeight(tvlUsd: number): number {
  return 0.5 + clamp(Math.log10(Math.max(1, tvlUsd) / 5_000_000), 0, 2);
}

function tokenizedRatios(snapshot: Snapshot): Map<string, RatioObservation[]> {
  const ratios = new Map<string, RatioObservation[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.tvl_usd <= 0 || p.category === null) continue;
    if (STRUCTURAL_CATEGORIES.has(p.category)) continue;
    const ratio = clamp(p.mcap_usd / p.tvl_usd, RATIO_FLOOR, RATIO_CAP);
    const list = ratios.get(p.category) ?? [];
    list.push({ ratio, weight: comparisonWeight(p.tvl_usd) });
    ratios.set(p.category, list);
  }
  return ratios;
}

export function categoryComps(snapshot: Snapshot): { globalMedian: number; comps: Map<string, CategoryComp> } {
  const grouped = tokenizedRatios(snapshot);
  const all: RatioObservation[] = [];
  for (const values of grouped.values()) all.push(...values);
  const globalMedian = weightedMedian(all);
  const comps = new Map<string, CategoryComp>();
  for (const [category, values] of [...grouped.entries()].sort((a, b) => cmpText(a[0], b[0]))) {
    const raw = weightedMedian(values);
    const evidenceWeight = values.reduce((sum, item) => sum + item.weight, 0);
    const shrunk = clamp((raw * evidenceWeight + globalMedian * SHRINKAGE_WEIGHT) / (evidenceWeight + SHRINKAGE_WEIGHT), MULTIPLE_FLOOR, MULTIPLE_CAP);
    comps.set(category, {
      category,
      comparable_count: values.length,
      evidence_weight: round4(evidenceWeight),
      raw_median_ratio: round4(raw),
      shrunk_multiple: round4(shrunk),
    });
  }
  return { globalMedian: round4(globalMedian), comps };
}

function compFor(category: string | null, comps: Map<string, CategoryComp>, globalMedian: number): CategoryComp {
  if (category !== null) {
    const exact = comps.get(category);
    if (exact !== undefined) return exact;
  }
  return { category: category ?? 'Uncategorized', comparable_count: 0, evidence_weight: 0, raw_median_ratio: globalMedian, shrunk_multiple: globalMedian };
}

function momentumMultiplier(change7d: number | null): { pct: number; mult: number } {
  const pct = clamp(finite(change7d, 0), -30, 45);
  return { pct, mult: 1 + (pct / 100) * 0.55 };
}

function maturityMultiplier(age: number | null): number {
  const effective = age ?? 365;
  return 0.78 + (clamp(effective, 0, 1460) / 1460) * 0.32;
}

function distributionMultiplier(chainCount: number): number {
  return 1 + Math.min(Math.max(chainCount, 0), 6) * 0.012;
}

export function impliedValue(p: SnapshotProtocol, snapshot: Snapshot, comps: Map<string, CategoryComp>, globalMedian: number): { implied: number; comp: CategoryComp; momentum: number; maturity: number; distribution: number; watch: number } {
  const comp = compFor(p.category, comps, globalMedian);
  const momentum = momentumMultiplier(p.change_7d).mult;
  const maturity = maturityMultiplier(ageDays(snapshot.as_of, p.listed_at));
  const distribution = distributionMultiplier(p.chains.length);
  const watch = snapshot.watchlist.includes(p.slug) ? 1.04 : 1;
  const implied = Math.max(1, Math.round(p.tvl_usd * comp.shrunk_multiple * momentum * maturity * distribution * watch));
  return { implied, comp, momentum, maturity, distribution, watch };
}

function tvlScore(tvl: number, floor: number): number {
  const lo = Math.log10(Math.max(1, floor / 10));
  const hi = Math.log10(100_000_000_000);
  return clamp((Math.log10(Math.max(1, tvl)) - lo) / (hi - lo), 0, 1);
}

function categoryTokenRate(snapshot: Snapshot): Map<string, number> {
  const total = new Map<string, number>();
  const live = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const cat = p.category ?? 'Uncategorized';
    total.set(cat, (total.get(cat) ?? 0) + 1);
    if (!isPreToken(p)) live.set(cat, (live.get(cat) ?? 0) + 1);
  }
  const out = new Map<string, number>();
  for (const [cat, n] of total) out.set(cat, ((live.get(cat) ?? 0) + 1) / (n + 2));
  return out;
}

export function tokenProbabilityBps(p: SnapshotProtocol, snapshot: Snapshot): number {
  const rates = categoryTokenRate(snapshot);
  const catRate = rates.get(p.category ?? 'Uncategorized') ?? 0.35;
  const age = ageDays(snapshot.as_of, p.listed_at);
  const ageScore = age === null ? 0.45 : age < 90 ? 0.5 : age < 365 ? 0.82 : age < 1095 ? 1 : 0.58;
  const momentumScore = clamp((finite(p.change_7d, 0) + 15) / 35, 0, 1);
  const chainScore = clamp(p.chains.length / 5, 0, 1);
  const watchScore = snapshot.watchlist.includes(p.slug) ? 1 : 0.45;
  const raw = 15 + 24 * catRate + 24 * tvlScore(p.tvl_usd, snapshot.floor_usd) + 17 * ageScore + 8 * momentumScore + 6 * chainScore + 6 * watchScore;
  return Math.round(clamp(raw, 7, 94) * 100);
}

export function recommendedCapital(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 250_000_000) return 250;
  if (p.tvl_usd >= 50_000_000) return 125;
  return 60;
}

export function holdDays(age: number | null): number {
  if (age === null) return 42;
  if (age < 180) return 63;
  if (age < 540) return 49;
  return 35;
}

function categoryDifficulty(category: string | null): number {
  const c = (category ?? '').toLowerCase();
  if (c.includes('derivat') || c.includes('leveraged') || c.includes('basis')) return 34;
  if (c.includes('rwa') || c.includes('cdp') || c.includes('collateral')) return 28;
  if (c.includes('dex') || c.includes('liquidity') || c.includes('yield')) return 24;
  if (c.includes('lend') || c.includes('curator') || c.includes('allocator')) return 19;
  if (c.includes('payment') || c.includes('card')) return 15;
  return 21;
}

export function farmDifficultyScore(p: SnapshotProtocol): number {
  const capital = recommendedCapital(p);
  const capitalLoad = capital >= 500 ? 26 : capital >= 250 ? 20 : capital >= 125 ? 13 : 8;
  const chainLoad = Math.min(18, Math.max(0, p.chains.length - 1) * 3);
  const crowdLoad = Math.round(tvlScore(p.tvl_usd, 50_000_000) * 12);
  return clamp(15 + categoryDifficulty(p.category) + capitalLoad + chainLoad + crowdLoad, 18, 96);
}

function firstChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'the primary chain named in its app';
}

function secondChain(p: SnapshotProtocol): string | null {
  return p.chains.length > 1 ? p.chains[1]! : null;
}

function primaryAction(p: SnapshotProtocol, capital: number, chain: string): { text: string; cost: string; time: string } {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('risk curator') || c.includes('allocator')) {
    return {
      text: `Open ${p.name}'s vault list on ${chain}, choose the deepest low-leverage vault, and deposit $${capital} in a stable asset without looping it.`,
      cost: `$${capital} of capital plus about $6 network gas`,
      time: '20 minutes to compare vaults and deposit',
    };
  }
  if (c.includes('rwa')) {
    return {
      text: `Complete any identity check ${p.name} requires, mint or subscribe for $${capital} of its yield asset on ${chain}, and keep the receipt token in the farming wallet.`,
      cost: `$${capital} of capital, possible KYC time, and about $5 gas`,
      time: '30 minutes plus any compliance review',
    };
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      text: `Supply $${capital} of a liquid stable asset to ${p.name} on ${chain}; if borrowing is part of the product, borrow no more than 18% of the collateral value.`,
      cost: `$${capital} supplied plus about $5 gas and borrow interest`,
      time: '20 minutes to supply and set the position',
    };
  }
  if (c.includes('derivat') || c.includes('basis') || c.includes('options')) {
    return {
      text: `Deposit $${capital} as margin on ${p.name} on ${chain}, open one small hedged position, and keep leverage below 2x so the farm survives a volatile week.`,
      cost: `$${capital} margin, funding or spread cost, and about $6 gas`,
      time: '25 minutes to set up and check liquidation terms',
    };
  }
  if (c.includes('dex') || c.includes('liquidity')) {
    return {
      text: `Swap about $25 through ${p.name} on ${chain}, then add $${capital} to its most liquid pool rather than a thin incentive pool.`,
      cost: `$${capital} of liquidity plus swap fees and about $7 gas`,
      time: '25 minutes including the test swap',
    };
  }
  if (c.includes('yield') || c.includes('farm')) {
    return {
      text: `Deposit $${capital} into ${p.name}'s main vault or farm on ${chain}, choosing the strategy with the clearest underlying asset and no lock-up surprise.`,
      cost: `$${capital} deposited plus about $5 gas and any performance fee`,
      time: '20 minutes to review the strategy and deposit',
    };
  }
  if (c.includes('staking') || c.includes('restak')) {
    return {
      text: `Stake or delegate $${capital} through ${p.name} on ${chain}, keep the receipt liquid if the product issues one, and note the unbonding period before entering.`,
      cost: `$${capital} staked plus about $5 gas; the opportunity cost is the lock-up`,
      time: "15 minutes to stake, plus the protocol's unbonding period",
    };
  }
  if (c.includes('payment') || c.includes('card')) {
    return {
      text: `Fund $${capital} in ${p.name}'s payment or balance product on ${chain} and make one genuine transfer or spend rather than only opening an account.`,
      cost: `$${capital} funded plus transfer fees that should stay under $8`,
      time: '20 minutes to fund and transact',
    };
  }
  return {
    text: `Create one real position of $${capital} in ${p.name} on ${chain}, using the core product rather than a peripheral quest or referral page.`,
    cost: `$${capital} of capital plus about $5 network gas`,
    time: '20 minutes to read the app flow and transact',
  };
}

function secondaryAction(p: SnapshotProtocol, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp')) return `Repay a small slice of the debt after one week, then re-borrow only if the rate is still favorable; this creates genuine account history without circular leverage.`;
  if (c.includes('dex') || c.includes('liquidity')) return `Withdraw and re-add a small fraction of the liquidity once, or compound the earned fees, so the wallet shows normal user behavior rather than a single dormant deposit.`;
  if (c.includes('derivat') || c.includes('basis')) return `Reduce the hedge after one week, pay funding once, and keep the remaining margin below the protocol's first liquidation warning band.`;
  if (c.includes('rwa')) return `If a distribution is paid, reinvest part of it or transfer the receipt once to prove control of the position; do not split it across Sybil wallets.`;
  if (c.includes('curator') || c.includes('allocator')) return `After the first epoch, compare the vault's net return with its benchmark and either rebalance once or leave a documented reason for staying.`;
  return `Use the product once more on ${chain} in a way consistent with its category, keeping the amount small and the transaction history natural.`;
}

export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const chain = firstChain(p);
  const alt = secondChain(p);
  const capital = recommendedCapital(p);
  const hold = holdDays(age);
  const weeks = Math.max(4, Math.ceil(hold / 7));
  const primary = primaryAction(p, capital, chain);
  const expansionStep = alt === null
    ? `The snapshot names only ${chain}, so do not fragment the wallet across chains; after one week, either increase the same position by no more than 25% or leave it unchanged with the reason written down. Cost: optional added capital plus about $3 gas. Time: 10 minutes.`
    : `After the first position settles, repeat a smaller $${Math.max(25, Math.round(capital / 4))} position on ${alt} only if the same account can be managed safely; otherwise depth on one chain is better than thin activity everywhere. Cost: the added position plus about $4 gas. Time: 15 minutes.`;
  return [
    `Create a fresh wallet dedicated to ${p.name}, fund it with the native gas asset for ${chain}, and store the recovery phrase offline. Cost: about $4 of gas. Time: 10 minutes.`,
    `${primary.text} Cost: ${primary.cost}. Time: ${primary.time}.`,
    `${secondaryAction(p, chain)} Cost: about $3 to $8 in fees depending on the chain. Time: 15 minutes after the first week.`,
    expansionStep,
    `Make one real interaction every 7 days for ${weeks} weeks: deposit, withdraw a small slice, repay, compound, vote, or use the product's core flow. Cost: roughly $2 to $6 each week. Time: 10 minutes weekly.`,
    `Keep at least $${capital} in the position for ${hold} days, then reassess rather than leaving capital in a farm whose rewards never materialize. Cost: continued exposure to the position. Time: ${hold} days.`,
    `Record the wallet address, entry date, transaction hashes, chain, and position size in a farm log; before exit, verify any points or claim page only from links published inside ${p.name}'s own app. Cost: none. Time: 10 minutes.`,
  ];
}

export function evidenceFlags(p: SnapshotProtocol, snapshot: Snapshot, compCount: number, age: number | null): string[] {
  const flags = ['NO_TOKEN_RECORDED'];
  flags.push(snapshot.watchlist.includes(p.slug) ? 'HOUSE_WATCHLIST' : p.tvl_usd >= snapshot.floor_usd ? 'ABOVE_FLOOR_OUTSIDE_WATCHLIST' : 'EARLY_BELOW_FLOOR');
  if (p.change_7d === null) flags.push('7D_UNREPORTED');
  else if (p.change_7d >= 5) flags.push('7D_EXPANSION');
  else if (p.change_7d <= -5) flags.push('7D_CONTRACTION');
  else flags.push('7D_STABLE');
  if (age === null) flags.push('AGE_UNREPORTED');
  else if (age >= 730) flags.push(`TOKENLESS_${Math.floor(age / 365)}Y_PLUS`);
  else if (age >= 365) flags.push('TOKENLESS_1Y_PLUS');
  else if (age < 180) flags.push('YOUNG_RECORD');
  if (p.chains.length >= 4) flags.push(`MULTICHAIN_${p.chains.length}`);
  flags.push(compCount >= 5 ? `COMPS_${compCount}` : compCount > 0 ? `SPARSE_COMPS_${compCount}` : 'NO_EXACT_COMPS');
  return flags;
}

export function selectCandidates(snapshot: Snapshot): SnapshotProtocol[] {
  const bySlug = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = bySlug.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const rankedPool = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankableCandidate(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || cmpText(a.slug, b.slug));
  for (const p of rankedPool) {
    if (chosen.size >= TARGET_ROWS) break;
    chosen.set(p.slug, p);
  }
  return [...chosen.values()];
}

export function buildBoard(snapshot: Snapshot): BoardRow[] {
  const { globalMedian, comps } = categoryComps(snapshot);
  const selected = selectCandidates(snapshot);
  const scored = selected.map((p) => {
    const value = impliedValue(p, snapshot, comps, globalMedian);
    const age = ageDays(snapshot.as_of, p.listed_at);
    return {
      p,
      value,
      age,
      probability: tokenProbabilityBps(p, snapshot),
      difficulty: farmDifficultyScore(p),
      capital: recommendedCapital(p),
      hold: holdDays(age),
    };
  });
  scored.sort((a, b) => b.value.implied - a.value.implied || cmpText(a.p.slug, b.p.slug));
  return scored.map((s, index) => ({
    rank: index + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: Math.round(s.p.tvl_usd),
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    watchlist: snapshot.watchlist.includes(s.p.slug),
    age_days: s.age,
    implied_value_usd: s.value.implied,
    token_probability_bps: s.probability,
    farm_difficulty_score: s.difficulty,
    recommended_capital_usd: s.capital,
    hold_days: s.hold,
    evidence_flags: evidenceFlags(s.p, snapshot, s.value.comp.comparable_count, s.age),
    model: {
      category_multiple: round4(s.value.comp.shrunk_multiple),
      raw_category_median: round4(s.value.comp.raw_median_ratio),
      global_median: round4(globalMedian),
      comparable_count: s.value.comp.comparable_count,
      comp_evidence_weight: round4(s.value.comp.evidence_weight),
      momentum_multiplier: round4(s.value.momentum),
      maturity_multiplier: round4(s.value.maturity),
      distribution_multiplier: round4(s.value.distribution),
      watchlist_multiplier: round4(s.value.watch),
    },
    farm_steps: farmSteps(s.p, s.age).map((step) => (step.length <= 600 ? step : `${step.slice(0, 596)}...`)),
  }));
}

function liveReferenceRows(snapshot: Snapshot): unknown[][] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_REFERENCE_ROWS)
    .map((p) => [p.slug, p.name, p.category ?? 'Uncategorized', Math.round(p.mcap_usd ?? 0), Math.round(p.tvl_usd), round4((p.mcap_usd ?? 0) / Math.max(1, p.tvl_usd))]);
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot);
  const { comps } = categoryComps(snapshot);
  const columns = [
    'rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'age_days', 'implied_value_usd',
    'token_probability_bps', 'farm_difficulty_score', 'watchlist', 'recommended_capital_usd', 'hold_days',
    'category_multiple_x10000', 'momentum_multiplier_x10000', 'maturity_multiplier_x10000', 'distribution_multiplier_x10000', 'comparable_count', 'comp_evidence_weight_x100',
  ];
  const categories = [...new Set(board.map((r) => r.category ?? 'Uncategorized'))].sort(cmpText);
  const categoryIndex = new Map(categories.map((name, index) => [name, index]));
  const chainTokens = [...new Set(board.flatMap((r) => r.chains))].sort(cmpText);
  const chainIndex = new Map(chainTokens.map((name, index) => [name, index]));
  const rows = board.map((r) => [
    r.rank, r.slug, r.name, categoryIndex.get(r.category ?? 'Uncategorized'), r.chains.map((chain) => chainIndex.get(chain)), r.tvl_usd, r.change_7d === null ? null : Math.round(r.change_7d * 100) / 100, r.age_days, r.implied_value_usd,
    r.token_probability_bps, r.farm_difficulty_score, r.watchlist ? 1 : 0, r.recommended_capital_usd, r.hold_days,
    Math.round(r.model.category_multiple * 10000), Math.round(r.model.momentum_multiplier * 10000), Math.round(r.model.maturity_multiplier * 10000), Math.round(r.model.distribution_multiplier * 10000), r.model.comparable_count, Math.round(r.model.comp_evidence_weight * 100),
  ]);
  const compRows = [...comps.values()]
    .sort((a, b) => b.comparable_count - a.comparable_count || cmpText(a.category, b.category))
    .slice(0, 18)
    .map((c) => [c.category, c.comparable_count, c.evidence_weight, c.raw_median_ratio, c.shrunk_multiple]);
  const totalImplied = board.reduce((sum, r) => sum + r.implied_value_usd, 0);
  const tokenlessUniverse = snapshot.protocols.filter(isPreToken).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    generated_by: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    tokenless_universe: tokenlessUniverse,
    live_reference_size: LIVE_REFERENCE_ROWS,
    columns,
    categories,
    chain_tokens: chainTokens,
    rows,
    live: liveReferenceRows(snapshot),
    comps: compRows,
    totals: {
      implied_value_usd: totalImplied,
      watchlist_covered: board.filter((r) => r.watchlist).length,
      below_floor_rows: board.filter((r) => r.tvl_usd < snapshot.floor_usd).length,
      median_probability_bps: Math.round(median(board.map((r) => r.token_probability_bps))),
    },
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not valid JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not an object');
  const root = raw as Record<string, unknown>;
  if (typeof root.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(root.as_of)) throw new SnapshotError('snapshot.json has no usable as_of date');
  if (typeof root.source !== 'string') throw new SnapshotError('snapshot.json has no source string');
  if (typeof root.floor_usd !== 'number' || !Number.isSafeInteger(root.floor_usd) || root.floor_usd <= 0) throw new SnapshotError('snapshot.json has no positive integer floor_usd');
  if (!Array.isArray(root.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(root.watchlist) || root.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist string array');
  const protocols = root.protocols.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) throw new SnapshotError(`protocol ${index} is not an object`);
    const p = entry as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string') throw new SnapshotError(`protocol ${index} lacks slug or name`);
    if (typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) throw new SnapshotError(`protocol ${index} lacks a finite tvl_usd`);
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: root.as_of,
    source: root.source,
    floor_usd: root.floor_usd,
    protocols,
    watchlist: root.watchlist as string[],
  };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100) return `board has ${board.length} rows, below the 100-row minimum`;
  const slugs = new Set<string>();
  for (const row of board) {
    if (slugs.has(row.slug)) return `duplicate slug ${row.slug}`;
    slugs.add(row.slug);
  }
  const missing = snapshot.watchlist.filter((slug) => !slugs.has(slug));
  if (missing.length > 0) return `missing watchlist slugs: ${missing.slice(0, 6).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `implied value rises at rank ${i + 1}`;
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return 'all implied values are identical';
  for (const row of board) {
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) return `${row.slug} has invalid implied value`;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `${row.slug} has ${row.farm_steps.length} farm steps`;
    for (const step of row.farm_steps) if (step.trim().length < 20 || step.trim().length > 600) return `${row.slug} has a ${step.trim().length}-character farm step`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
