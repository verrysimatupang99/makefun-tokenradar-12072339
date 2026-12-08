// Public model facade kept deliberately small: implementation lives in focused modules
// for snapshot validation, comparables, scoring, farm-route synthesis, board assembly and encoding.

export { parseSnapshot, SnapshotError, isPreToken, isRankableCandidate, structuralReasons } from './snapshot.ts';
export { categoryComps, comparisonExamples, scaleRegression } from './comps.ts';
export { buildBoard, boardIssue, selectCandidates, MAX_BOARD_ROWS } from './board.ts';
export { buildRadar, dataScript, MODEL_VERSION } from './radar.ts';
export { farmSteps } from './farm.ts';
export { campaignQueue, operatingBudget, priorityScores, valueDensityX100 } from './operator.ts';
export {
  evidenceFlags,
  farmDifficultyScore,
  holdDays,
  impliedValue,
  recommendedCapital,
  routeKind,
  tokenProbabilityBps,
  valueConfidenceScore,
} from './scoring.ts';
export type { BoardRow, RadarData, Snapshot, SnapshotProtocol } from './types.ts';
