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
  raw_median_ratio: number;
  shrunk_multiple: number;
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
    category_multiple: number;
    raw_category_median: number;
    global_median: number;
    comparable_count: number;
    comp_evidence_weight: number;
    momentum_multiplier: number;
    maturity_multiplier: number;
    distribution_multiplier: number;
    watchlist_multiplier: number;
    neutral_momentum_value_usd: number;
    global_multiple_value_usd: number;
  };
  farm_steps: string[];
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
  global_median_x10000: number;
  columns: string[];
  categories: string[];
  chain_tokens: string[];
  route_kinds: RouteKind[];
  rows: unknown[][];
  live: unknown[][];
  comps: unknown[][];
  comp_examples: Record<string, unknown[]>;
  totals: Record<string, number>;
}
