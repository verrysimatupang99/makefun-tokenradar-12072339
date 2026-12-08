// Deterministic scoring functions. The board order is implied value alone;
// probability, confidence and difficulty are decision-support scores shown beside it.

import type { CategoryComp, RouteKind, ScaleRegression, Snapshot, SnapshotProtocol } from './types.ts';
import { ageDays, clamp, finite } from './util.ts';
import { compFor } from './comps.ts';

export function momentumMultiplier(change7d: number | null): { pct: number; mult: number } {
  const pct = clamp(finite(change7d, 0), -30, 45);
  return { pct, mult: 1 + (pct / 100) * 0.55 };
}

export function maturityMultiplier(age: number | null): number {
  const effective = age ?? 365;
  return 0.78 + (clamp(effective, 0, 1460) / 1460) * 0.32;
}

export function distributionMultiplier(chainCount: number): number {
  return 1 + Math.min(Math.max(chainCount, 0), 6) * 0.012;
}

export function impliedValue(
  p: SnapshotProtocol,
  snapshot: Snapshot,
  comps: Map<string, CategoryComp>,
  globalResidual: number,
  scale: ScaleRegression,
): {
  implied: number;
  neutralMomentum: number;
  globalMultiple: number;
  comp: CategoryComp;
  scaleRatio: number;
  categoryPremium: number;
  effectiveMultiple: number;
  momentum: number;
  maturity: number;
  distribution: number;
} {
  const comp = compFor(p.category, comps, globalResidual);
  const momentum = momentumMultiplier(p.change_7d).mult;
  const maturity = maturityMultiplier(ageDays(snapshot.as_of, p.listed_at));
  const distribution = distributionMultiplier(p.chains.length);
  // Tokenized comparables show diminishing mcap/TVL as protocols scale. The
  // regression supplies the base ratio at this row's TVL; the shrunk category
  // residual then only moves the row above or below that scale curve.
  const scaleRatio = Math.exp(scale.intercept + (scale.elasticity - 1) * Math.log(Math.max(1, p.tvl_usd)));
  const rawPremium = globalResidual > 0 ? comp.shrunk_residual / globalResidual : 1;
  const categoryPremium = clamp(rawPremium, 0.45, 2.2);
  const effectiveMultiple = scaleRatio * categoryPremium;
  const base = p.tvl_usd * maturity * distribution;
  return {
    implied: Math.max(1, Math.round(base * effectiveMultiple * momentum)),
    neutralMomentum: Math.max(1, Math.round(base * effectiveMultiple)),
    globalMultiple: Math.max(1, Math.round(base * scaleRatio * momentum)),
    comp,
    scaleRatio,
    categoryPremium,
    effectiveMultiple,
    momentum,
    maturity,
    distribution,
  };
}

function tvlScore(tvl: number, floor: number): number {
  const lo = Math.log10(Math.max(1, floor / 10));
  const hi = Math.log10(100_000_000_000);
  return clamp((Math.log10(Math.max(1, tvl)) - lo) / (hi - lo), 0, 1);
}

export function categoryTokenRates(snapshot: Snapshot): Map<string, number> {
  const total = new Map<string, number>();
  const live = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const cat = p.category ?? 'Uncategorized';
    total.set(cat, (total.get(cat) ?? 0) + 1);
    if (!(p.gecko_id === null && p.symbol === null)) live.set(cat, (live.get(cat) ?? 0) + 1);
  }
  const out = new Map<string, number>();
  for (const [cat, n] of total) out.set(cat, ((live.get(cat) ?? 0) + 1) / (n + 2));
  return out;
}

export function tokenProbabilityBps(p: SnapshotProtocol, snapshot: Snapshot, rates = categoryTokenRates(snapshot)): number {
  const catRate = rates.get(p.category ?? 'Uncategorized') ?? 0.35;
  const age = ageDays(snapshot.as_of, p.listed_at);
  const ageScore = age === null ? 0.45 : age < 90 ? 0.5 : age < 365 ? 0.82 : age < 1095 ? 1 : 0.58;
  const momentumScore = clamp((finite(p.change_7d, 0) + 15) / 35, 0, 1);
  const chainScore = clamp(p.chains.length / 5, 0, 1);
  const watchScore = snapshot.watchlist.includes(p.slug) ? 1 : 0.45;
  const raw = 15 + 24 * catRate + 24 * tvlScore(p.tvl_usd, snapshot.floor_usd) + 17 * ageScore + 8 * momentumScore + 6 * chainScore + 6 * watchScore;
  return Math.round(clamp(raw, 7, 94) * 100);
}

export function valueConfidenceScore(p: SnapshotProtocol, snapshot: Snapshot, comp: CategoryComp): number {
  const comparable = clamp(comp.evidence_weight * 1.55, 0, 30);
  const reportedMomentum = p.change_7d === null ? 4 : 12;
  const reportedAge = p.listed_at === null ? 5 : 14;
  const house = snapshot.watchlist.includes(p.slug) ? 10 : 4;
  const distribution = Math.min(4, p.chains.length) * 2;
  return Math.round(clamp(27 + comparable + reportedMomentum + reportedAge + house + distribution, 24, 95));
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

export function routeKind(category: string | null): RouteKind {
  const c = (category ?? '').toLowerCase();
  if (c.includes('risk curator') || c.includes('allocator')) return 'allocator';
  if (c.includes('rwa')) return 'rwa';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'lending';
  if (c.includes('derivat') || c.includes('basis') || c.includes('options') || c.includes('perp')) return 'derivative';
  if (c.includes('dex') || c.includes('liquidity') || c.includes('otc')) return 'dex';
  if (c.includes('yield') || c.includes('farm') || c.includes('stablecoin') || c.includes('btc')) return 'yield';
  if (c.includes('staking') || c.includes('restak')) return 'staking';
  if (c.includes('payment') || c.includes('card') || c.includes('cedefi')) return 'payment';
  if (c.includes('insurance')) return 'insurance';
  if (c.includes('index')) return 'index';
  if (c.includes('prediction')) return 'prediction';
  if (c.includes('chain') || c.includes('privacy')) return 'infrastructure';
  if (c.includes('governance') || c.includes('incentive')) return 'incentive';
  return 'generic';
}

function categoryDifficulty(category: string | null): number {
  const c = (category ?? '').toLowerCase();
  if (c.includes('derivat') || c.includes('leveraged') || c.includes('basis')) return 34;
  if (c.includes('rwa') || c.includes('cdp') || c.includes('collateral')) return 28;
  if (c.includes('dex') || c.includes('liquidity') || c.includes('yield')) return 24;
  if (c.includes('lend') || c.includes('curator') || c.includes('allocator')) return 19;
  if (c.includes('payment') || c.includes('card') || c.includes('prediction')) return 15;
  if (c.includes('chain') || c.includes('infrastructure')) return 27;
  return 21;
}

export function farmDifficultyScore(p: SnapshotProtocol): number {
  const capital = recommendedCapital(p);
  const capitalLoad = capital >= 500 ? 26 : capital >= 250 ? 20 : capital >= 125 ? 13 : 8;
  const chainLoad = Math.min(18, Math.max(0, p.chains.length - 1) * 3);
  const crowdLoad = Math.round(tvlScore(p.tvl_usd, 50_000_000) * 12);
  return clamp(15 + categoryDifficulty(p.category) + capitalLoad + chainLoad + crowdLoad, 18, 96);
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
