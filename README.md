# Token Launch Radar

A deterministic institutional terminal that ranks all 198 rankable pre-token protocols in the sealed snapshot by scale-regression and residual-adjusted launch value, covers all 40 watchlist names, and gives every row an eleven-step costed farm route.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/verrysimatupang99/makefun-tokenradar-12072339/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/verrysimatupang99/makefun-tokenradar-12072339/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

## Run

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out /opt/node22/bin/node main.ts --input /path/to/snapshot.json
```

The program uses only the Node standard library. It writes `board.json`, `data.js`, `dashboard/`, `screenshots/`, and the canonical `dossier.json` into the output directory without removing that directory itself.

## Model

Implied value is derived only from the sealed snapshot. A weighted log-log regression over positive, tokenized snapshot comparables estimates how market capitalization scales with TVL. Category evidence is then measured as a residual around that fitted scale curve, rather than as a raw mcap/TVL multiple, and sparse categories are shrunk strongly toward the global residual so one small comparable cannot dominate the board. The resulting value is adjusted for reported seven-day TVL momentum, tokenless maturity, and chain distribution. Token probability, value confidence, and farm difficulty are separate decision lenses; they do not reorder the implied-value ranking. Tokenized protocols are excluded from the opportunity board and shown only as market-reference evidence.

The implementation is split into focused modules: snapshot validation, comparable extraction and scale regression, scoring, farm-route synthesis, board assembly, radar encoding, and the Node entrypoint. The dashboard is likewise split into data normalization, board interaction, protocol detail, methodology, and boot modules. Every farm route closes the full operating loop: wallet isolation, terms diligence, test transaction, sized position, management, expansion, day-14 budget check, weekly cadence, hold/exit trigger, claim hygiene, and final reconciliation.

## Verification performed

- Node 22.23.4: two independent grader-style `MAKEFUN_OUTPUT_DIR` runs exited 0 and produced byte-identical output trees.
- 198 rows, ranks 1–198 exactly once, positive non-increasing integer implied values, all 40 watchlist slugs covered, and no duplicate or invented slugs.
- Every row has 11 farm steps; every step is within the required 20–600 character bounds (observed range 192–315 characters).
- Three real Chromium captures were inspected visually. They are palette PNGs of 1440×1022 pixels, 118–121 KB each, within the gate limits.
- `dossier.json` was emitted by `buildDossier`, rebuilt byte-identically in verification, and is 543,325 bytes. Its 64,114-byte text window exposes all 198 generated rows plus the handwritten application logic in stable file order.
