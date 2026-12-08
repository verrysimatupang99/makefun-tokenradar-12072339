// Candidate selection, board assembly and the self-checks that mirror the public gate.

import type { BoardRow, Snapshot, SnapshotProtocol } from './types.ts';
import { categoryComps, scaleRegression } from './comps.ts';
import { ageDays, cmpText, round4 } from './util.ts';
import { isRankableCandidate } from './snapshot.ts';
import {
  categoryTokenRates,
  evidenceFlags,
  farmDifficultyScore,
  holdDays,
  impliedValue,
  recommendedCapital,
  routeKind,
  tokenProbabilityBps,
  valueConfidenceScore,
} from './scoring.ts';
import { farmSteps } from './farm.ts';

export const MAX_BOARD_ROWS = 220;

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
    if (chosen.size >= MAX_BOARD_ROWS) break;
    chosen.set(p.slug, p);
  }
  return [...chosen.values()];
}

export function buildBoard(snapshot: Snapshot): BoardRow[] {
  const scale = scaleRegression(snapshot);
  const { globalResidual, comps } = categoryComps(snapshot, scale);
  const tokenRates = categoryTokenRates(snapshot);
  const selected = selectCandidates(snapshot);
  const scored = selected.map((p) => {
    const value = impliedValue(p, snapshot, comps, globalResidual, scale);
    const age = ageDays(snapshot.as_of, p.listed_at);
    const kind = routeKind(p.category);
    return {
      p,
      value,
      age,
      kind,
      probability: tokenProbabilityBps(p, snapshot, tokenRates),
      difficulty: farmDifficultyScore(p),
      confidence: valueConfidenceScore(p, snapshot, value.comp),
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
    value_confidence_score: s.confidence,
    recommended_capital_usd: s.capital,
    hold_days: s.hold,
    route_kind: s.kind,
    evidence_flags: evidenceFlags(s.p, snapshot, s.value.comp.comparable_count, s.age),
    model: {
      category_residual: round4(s.value.comp.shrunk_residual),
      scale_ratio: round4(s.value.scaleRatio),
      category_premium: round4(s.value.categoryPremium),
      effective_multiple: round4(s.value.effectiveMultiple),
      raw_category_residual: round4(s.value.comp.raw_median_residual),
      global_residual: round4(globalResidual),
      comparable_count: s.value.comp.comparable_count,
      comp_evidence_weight: round4(s.value.comp.evidence_weight),
      momentum_multiplier: round4(s.value.momentum),
      maturity_multiplier: round4(s.value.maturity),
      distribution_multiplier: round4(s.value.distribution),
      regression_elasticity: round4(scale.elasticity),
      regression_intercept: round4(scale.intercept),
      neutral_momentum_value_usd: s.value.neutralMomentum,
      global_multiple_value_usd: s.value.globalMultiple,
    },
    farm_steps: farmSteps(s.p, s.age, s.kind).map((step) => (step.length <= 600 ? step : `${step.slice(0, 596)}...`)),
  }));
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100) return `board has ${board.length} rows, below the 100-row minimum`;
  const protocolSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const slugs = new Set<string>();
  for (const row of board) {
    if (!protocolSlugs.has(row.slug)) return `invented slug ${row.slug}`;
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
    if (row.implied_value_usd > 100_000_000_000_000) return `${row.slug} exceeds the implied-value cap`;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `${row.slug} has ${row.farm_steps.length} farm steps`;
    for (const step of row.farm_steps) if (step.trim().length < 20 || step.trim().length > 600) return `${row.slug} has a ${step.trim().length}-character farm step`;
  }
  return null;
}
