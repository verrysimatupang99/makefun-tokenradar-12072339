// Operator-priority and campaign-queue systems. These never reorder the implied-value
// board: they answer the separate operating question of which already-ranked rows are
// cheapest to prove first under explicit concentration limits.

import type { BoardRow } from './types.ts';
import { clamp, cmpText } from './util.ts';

export interface OperatorInput {
  slug: string;
  category: string | null;
  chains: string[];
  rank: number;
  implied_value_usd: number;
  token_probability_bps: number;
  farm_difficulty_score: number;
  value_confidence_score: number;
  recommended_capital_usd: number;
  hold_days: number;
}

export interface OperatorMetrics {
  operating_budget_usd: number;
  value_density_x100: number;
  priority_score: number;
  campaign_slot: number | null;
}

export interface CampaignQueueSlot {
  slot: number;
  slug: string;
  category: string;
  primary_chain: string;
  capital_usd: number;
  priority_score: number;
  board_rank: number;
  hold_days: number;
}

export interface CampaignQueue {
  slots: CampaignQueueSlot[];
  capital_required_usd: number;
  category_counts: Record<string, number>;
  chain_counts: Record<string, number>;
  mean_priority_score: number;
}

export const QUEUE_SIZE = 12;
export const MAX_PER_CATEGORY = 3;
export const MAX_PER_PRIMARY_CHAIN = 5;

export function operatingBudget(capitalUsd: number, holdDays: number): number {
  const weeks = Math.max(4, Math.ceil(holdDays / 7));
  const writtenBudget = Math.max(18, Math.round(capitalUsd * 0.08));
  const setupAndProbeGas = 7;
  const weeklyCadenceGas = weeks * 4;
  return writtenBudget + setupAndProbeGas + weeklyCadenceGas;
}

// Value density is a relative exposure heuristic, not a personal return forecast:
// how much protocol launch value each dollar of suggested capital-plus-operating
// budget is attached to. The x100 integer keeps board.json exact and readable.
export function valueDensityX100(impliedValueUsd: number, capitalUsd: number, holdDays: number): number {
  const denominator = Math.max(1, capitalUsd + operatingBudget(capitalUsd, holdDays));
  return Math.round((impliedValueUsd / denominator) * 100);
}

function logScore(value: number, lo: number, hi: number): number {
  if (hi <= lo) return 0.5;
  return clamp((Math.log10(Math.max(1, value)) - Math.log10(Math.max(1, lo))) / (Math.log10(Math.max(1, hi)) - Math.log10(Math.max(1, lo))), 0, 1);
}

function geometricMean(parts: number[]): number {
  return Math.exp(parts.reduce((sum, part) => sum + Math.log(clamp(part, 0.01, 1)), 0) / parts.length);
}

// The operator priority is a five-lens geometric mean. A row weak in any one lens
// falls sharply, while a photogenic but difficult or thin-evidence row cannot pass
// a balanced route merely through a large headline valuation.
export function priorityScores<T extends OperatorInput>(rows: T[]): Map<string, number> {
  const values = rows.map((r) => r.implied_value_usd);
  const densities = rows.map((r) => valueDensityX100(r.implied_value_usd, r.recommended_capital_usd, r.hold_days));
  const loValue = Math.min(...values);
  const hiValue = Math.max(...values);
  const loDensity = Math.min(...densities);
  const hiDensity = Math.max(...densities);
  const out = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const density = densities[i]!;
    const score = 100 * geometricMean([
      logScore(r.implied_value_usd, loValue, hiValue),
      r.token_probability_bps / 10000,
      r.value_confidence_score / 100,
      logScore(density, loDensity, hiDensity),
      1 - r.farm_difficulty_score / 115,
    ]);
    out.set(r.slug, Math.round(clamp(score, 1, 99)));
  }
  return out;
}

// Greedy deterministic queue construction: priority order first, then explicit
// concentration constraints. The queue size is a reader-facing operating dozen,
// not a valuation claim; all rows outside it remain ranked and farmable.
export function campaignQueue(rows: OperatorInput[]): CampaignQueue {
  const priorities = priorityScores(rows);
  const sorted = [...rows].sort((a, b) =>
    (priorities.get(b.slug) ?? 0) - (priorities.get(a.slug) ?? 0) ||
    a.rank - b.rank ||
    cmpText(a.slug, b.slug),
  );
  const slots: CampaignQueueSlot[] = [];
  const categoryCounts: Record<string, number> = {};
  const chainCounts: Record<string, number> = {};
  for (const row of sorted) {
    if (slots.length >= QUEUE_SIZE) break;
    const category = row.category ?? 'Uncategorized';
    const primaryChain = row.chains[0] ?? 'unreported';
    if ((categoryCounts[category] ?? 0) >= MAX_PER_CATEGORY) continue;
    if ((chainCounts[primaryChain] ?? 0) >= MAX_PER_PRIMARY_CHAIN) continue;
    categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
    chainCounts[primaryChain] = (chainCounts[primaryChain] ?? 0) + 1;
    slots.push({
      slot: slots.length + 1,
      slug: row.slug,
      category,
      primary_chain: primaryChain,
      capital_usd: row.recommended_capital_usd,
      priority_score: priorities.get(row.slug) ?? 1,
      board_rank: row.rank,
      hold_days: row.hold_days,
    });
  }
  return {
    slots,
    capital_required_usd: slots.reduce((sum, slot) => sum + slot.capital_usd, 0),
    category_counts: categoryCounts,
    chain_counts: chainCounts,
    mean_priority_score: slots.length === 0 ? 0 : Math.round(slots.reduce((sum, slot) => sum + slot.priority_score, 0) / slots.length),
  };
}

export function annotateOperators(rows: BoardRow[]): void {
  const inputs: OperatorInput[] = rows.map((r) => ({
    slug: r.slug,
    category: r.category,
    chains: r.chains,
    rank: r.rank,
    implied_value_usd: r.implied_value_usd,
    token_probability_bps: r.token_probability_bps,
    farm_difficulty_score: r.farm_difficulty_score,
    value_confidence_score: r.value_confidence_score,
    recommended_capital_usd: r.recommended_capital_usd,
    hold_days: r.hold_days,
  }));
  const priorities = priorityScores(inputs);
  const queue = campaignQueue(inputs);
  const slots = new Map(queue.slots.map((slot) => [slot.slug, slot.slot]));
  for (const row of rows) {
    row.operator = {
      operating_budget_usd: operatingBudget(row.recommended_capital_usd, row.hold_days),
      value_density_x100: valueDensityX100(row.implied_value_usd, row.recommended_capital_usd, row.hold_days),
      priority_score: priorities.get(row.slug) ?? 1,
      campaign_slot: slots.get(row.slug) ?? null,
    };
  }
}
