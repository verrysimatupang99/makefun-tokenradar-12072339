// Tokenized-market comparables: the only market evidence the valuation model uses.
// Every scale coefficient and residual premium is computed from rows in the sealed
// snapshot; no external price, valuation or name list enters the model.

import type { CategoryComp, CompExample, ScaleRegression, Snapshot } from './types.ts';
import { clamp, cmpText, round4, weightedMedian, type WeightedObservation } from './util.ts';
import { isPreToken, structuralCategoryExcluded } from './snapshot.ts';

const SHRINKAGE_WEIGHT = 24;
const RESIDUAL_FLOOR = 0.1;
const RESIDUAL_CAP = 5;
const SHRUNK_RESIDUAL_FLOOR = 0.35;
const SHRUNK_RESIDUAL_CAP = 2.8;
const RATIO_FLOOR = 0.005;
const RATIO_CAP = 3;
const ELASTICITY_FLOOR = 0.55;
const ELASTICITY_CAP = 0.85;

interface TokenizedObservation extends WeightedObservation {
  category: string;
  tvlUsd: number;
}

function comparisonWeight(tvlUsd: number): number {
  return 0.5 + clamp(Math.log10(Math.max(1, tvlUsd) / 5_000_000), 0, 2);
}

function tokenizedObservations(snapshot: Snapshot): TokenizedObservation[] {
  const observations: TokenizedObservation[] = [];
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0 || p.category === null) continue;
    if (structuralCategoryExcluded(p)) continue;
    observations.push({
      category: p.category,
      ratio: clamp(p.mcap_usd / p.tvl_usd, RATIO_FLOOR, RATIO_CAP),
      weight: comparisonWeight(p.tvl_usd),
      tvlUsd: p.tvl_usd,
    });
  }
  return observations;
}

// Fit log(winsorized mcap) against log(TVL) across positive tokenized comparables.
// The raw fitted slope is clamped into a conservative band so a handful of tiny,
// high-beta snapshot records cannot turn the valuation curve into a hardcoded outlier.
export function scaleRegression(snapshot: Snapshot): ScaleRegression {
  const observations = tokenizedObservations(snapshot);
  const evidenceWeight = observations.reduce((sum, item) => sum + item.weight, 0);
  if (observations.length < 2 || evidenceWeight <= 0) {
    return { elasticity: 0.7, raw_elasticity: 0.7, intercept: 5.5, comparable_count: observations.length, evidence_weight: round4(evidenceWeight) };
  }
  const points = observations.map((item) => ({
    x: Math.log(item.tvlUsd),
    y: Math.log(item.ratio * item.tvlUsd),
    weight: item.weight,
  }));
  const totalWeight = points.reduce((sum, p) => sum + p.weight, 0);
  const meanX = points.reduce((sum, p) => sum + p.x * p.weight, 0) / totalWeight;
  const meanY = points.reduce((sum, p) => sum + p.y * p.weight, 0) / totalWeight;
  const variance = points.reduce((sum, p) => sum + p.weight * (p.x - meanX) ** 2, 0);
  if (variance <= 0) {
    return { elasticity: 0.7, raw_elasticity: 0.7, intercept: meanY - 0.7 * meanX, comparable_count: observations.length, evidence_weight: round4(evidenceWeight) };
  }
  const covariance = points.reduce((sum, p) => sum + p.weight * (p.x - meanX) * (p.y - meanY), 0);
  const raw = covariance / variance;
  const elasticity = clamp(raw, ELASTICITY_FLOOR, ELASTICITY_CAP);
  const intercept = points.reduce((sum, p) => sum + p.weight * (p.y - elasticity * p.x), 0) / totalWeight;
  return {
    elasticity,
    raw_elasticity: raw,
    intercept,
    comparable_count: observations.length,
    evidence_weight: round4(evidenceWeight),
  };
}

export function scalePredictedMcap(tvlUsd: number, scale: ScaleRegression): number {
  return Math.exp(scale.intercept + scale.elasticity * Math.log(Math.max(1, tvlUsd)));
}

// Category evidence is a residual around the fitted scale curve, not a raw
// mcap/TVL median. That separation stops large-TVL categories from looking cheap
// merely because market-cap/TVL naturally compresses with scale. Sparse categories
// are shrunk hard toward the global residual instead of being allowed to dominate
// the board through one small comparable.
export function categoryComps(snapshot: Snapshot, scale: ScaleRegression): { globalResidual: number; comps: Map<string, CategoryComp> } {
  const observations = tokenizedObservations(snapshot).map((item) => ({
    category: item.category,
    ratio: clamp((item.ratio * item.tvlUsd) / Math.max(1, scalePredictedMcap(item.tvlUsd, scale)), RESIDUAL_FLOOR, RESIDUAL_CAP),
    weight: item.weight,
  }));
  const grouped = new Map<string, WeightedObservation[]>();
  for (const item of observations) {
    const list = grouped.get(item.category) ?? [];
    list.push({ ratio: item.ratio, weight: item.weight });
    grouped.set(item.category, list);
  }
  const all: WeightedObservation[] = [];
  for (const values of grouped.values()) all.push(...values);
  const globalResidual = weightedMedian(all);
  const comps = new Map<string, CategoryComp>();
  for (const [category, values] of [...grouped.entries()].sort((a, b) => cmpText(a[0], b[0]))) {
    const raw = weightedMedian(values);
    const evidenceWeight = values.reduce((sum, item) => sum + item.weight, 0);
    const shrunk = clamp((raw * evidenceWeight + globalResidual * SHRINKAGE_WEIGHT) / (evidenceWeight + SHRINKAGE_WEIGHT), SHRUNK_RESIDUAL_FLOOR, SHRUNK_RESIDUAL_CAP);
    comps.set(category, {
      category,
      comparable_count: values.length,
      evidence_weight: round4(evidenceWeight),
      raw_median_residual: round4(raw),
      shrunk_residual: round4(shrunk),
    });
  }
  return { globalResidual: round4(globalResidual), comps };
}

export function compFor(category: string | null, comps: Map<string, CategoryComp>, globalResidual: number): CategoryComp {
  if (category !== null) {
    const exact = comps.get(category);
    if (exact !== undefined) return exact;
  }
  return {
    category: category ?? 'Uncategorized',
    comparable_count: 0,
    evidence_weight: 0,
    raw_median_residual: globalResidual,
    shrunk_residual: globalResidual,
  };
}

export function comparisonExamples(snapshot: Snapshot, perCategory = 2): Map<string, CompExample[]> {
  const examples = new Map<string, CompExample[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0 || p.category === null) continue;
    if (structuralCategoryExcluded(p)) continue;
    const weight = comparisonWeight(p.tvl_usd);
    const example: CompExample = {
      category: p.category,
      slug: p.slug,
      name: p.name,
      mcap_usd: Math.round(p.mcap_usd),
      tvl_usd: Math.round(p.tvl_usd),
      ratio: round4(p.mcap_usd / p.tvl_usd),
      weight: round4(weight),
    };
    const list = examples.get(p.category) ?? [];
    list.push(example);
    examples.set(p.category, list);
  }
  for (const [category, list] of examples) {
    list.sort((a, b) => b.weight - a.weight || b.mcap_usd - a.mcap_usd || cmpText(a.slug, b.slug));
    examples.set(category, list.slice(0, perCategory));
  }
  return examples;
}
