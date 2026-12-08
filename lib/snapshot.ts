// Sealed-snapshot parsing and the structural rules that separate launch candidates
// from wrapped, staked, bridged, versioned and exchange-custody records.

import type { Snapshot, SnapshotProtocol } from './types.ts';

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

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

export function structuralCategoryExcluded(p: SnapshotProtocol): boolean {
  return p.category !== null && STRUCTURAL_CATEGORIES.has(p.category);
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
