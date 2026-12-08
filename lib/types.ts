// Shared types for the deterministic token-launch radar pipeline.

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

export interface CategoryComp {
  category: string;
  comparable_count: number;
  evidence_weight: number;
  raw_median_residual: number;
  shrunk_residual: number;
}

export interface ScaleRegression {
  elasticity: number;
  raw_elasticity: number;
  intercept: number;
  comparable_count: number;
  evidence_weight: number;
}

export interface CompExample {
  category: string;
  slug: string;
  name: string;
  mcap_usd: number;
  tvl_usd: number;
  ratio: number;
  weight: number;
}

export type RouteKind =
  | 'allocator'
  | 'rwa'
  | 'lending'
  | 'derivative'
  | 'dex'
  | 'yield'
  | 'staking'
  | 'payment'
  | 'insurance'
  | 'index'
  | 'prediction'
  | 'infrastructure'
  | 'incentive'
  | 'generic';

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
  value_confidence_score: number;
  recommended_capital_usd: number;
  hold_days: number;
  route_kind: RouteKind;
  evidence_flags: string[];
  model: {
    category_residual: number;
    scale_ratio: number;
    category_premium: number;
    effective_multiple: number;
    raw_category_residual: number;
    global_residual: number;
    comparable_count: number;
    comp_evidence_weight: number;
    momentum_multiplier: number;
    maturity_multiplier: number;
    distribution_multiplier: number;
    regression_elasticity: number;
    regression_intercept: number;
    neutral_momentum_value_usd: number;
    global_multiple_value_usd: number;
    rank_if_momentum_neutral: number;
    rank_if_category_neutral: number;
    rank_stability_score: number;
  };
  operator: {
    operating_budget_usd: number;
    value_density_x100: number;
    priority_score: number;
    campaign_slot: number | null;
  };
  farm_steps: string[];
}

export interface AuditStage {
  key: string;
  label: string;
  count: number;
  note: string;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  generated_by: string;
  watchlist_size: number;
  board_size: number;
  tokenless_universe: number;
  rankable_universe: number;
  structural_excluded: number;
  live_reference_size: number;
  global_residual_x10000: number;
  scale_elasticity_x1000000: number;
  scale_raw_elasticity_x1000000: number;
  scale_intercept_x1000000: number;
  scale_evidence_weight_x100: number;
  columns: string[];
  categories: string[];
  chain_tokens: string[];
  route_kinds: RouteKind[];
  rows: unknown[][];
  live: unknown[][];
  comps: unknown[][];
  comp_map: Record<string, unknown[]>;
  comp_examples: Record<string, unknown[]>;
  audit: AuditStage[];
  queue: unknown[][];
  totals: Record<string, number>;
}
