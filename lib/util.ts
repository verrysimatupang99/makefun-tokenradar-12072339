// Small deterministic utilities shared by the snapshot parser, model and board checks.

export const DAY_MS = 86_400_000;

export const cmpText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
export const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
export const finite = (n: unknown, fallback: number): number => (typeof n === 'number' && Number.isFinite(n) ? n : fallback);

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface WeightedObservation {
  ratio: number;
  weight: number;
}

export function weightedMedian(observations: WeightedObservation[]): number {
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

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

export function moneyWhole(n: number): number {
  return Math.max(1, Math.round(n));
}
