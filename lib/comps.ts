// Tokenized-market comparables: the only market evidence the valuation model uses.
// Every ratio is computed from rows in the sealed snapshot; no external price or name list enters.

import type { CategoryComp, CompExample, Snapshot } from './types.ts';
import { clamp, cmpText, round4, weightedMedian, type WeightedObservation } from './util.ts';
import { isPreToken, structuralCategoryExcluded } from './snapshot.ts';

const SHRINKAGE_WEIGHT = 6;
const MULTIPLE_FLOOR = 0.045;
const MULTIPLE_CAP = 0.95;
const RATIO_FLOOR = 0.005;
const RATIO_CAP = 3;

function comparisonWeight(tvlUsd: number): number {
  return 0.5 + clamp(Math.log10(Math.max(1, tvlUsd) / 5_000_000), 0, 2);
}

function tokenizedRatios(snapshot: Snapshot): Map<string, WeightedObservation[]> {
  const ratios = new Map<string, WeightedObservation[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.tvl_usd <= 0 || p.category === null) continue;
    if (structuralCategoryExcluded(p)) continue;
    const ratio = clamp(p.mcap_usd / p.tvl_usd, RATIO_FLOOR, RATIO_CAP);
    const list = ratios.get(p.category) ?? [];
    list.push({ ratio, weight: comparisonWeight(p.tvl_usd) });
    ratios.set(p.category, list);
  }
  return ratios;
}

export function categoryComps(snapshot: Snapshot): { globalMedian: number; comps: Map<string, CategoryComp> } {
  const grouped = tokenizedRatios(snapshot);
  const all: WeightedObservation[] = [];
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

export function compFor(category: string | null, comps: Map<string, CategoryComp>, globalMedian: number): CategoryComp {
  if (category !== null) {
    const exact = comps.get(category);
    if (exact !== undefined) return exact;
  }
  return {
    category: category ?? 'Uncategorized',
    comparable_count: 0,
    evidence_weight: 0,
    raw_median_ratio: globalMedian,
    shrunk_multiple: globalMedian,
  };
}

export function comparisonExamples(snapshot: Snapshot, perCategory = 2): Map<string, CompExample[]> {
  const examples = new Map<string, CompExample[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.tvl_usd <= 0 || p.category === null) continue;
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
