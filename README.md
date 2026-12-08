# Token Launch Radar

A deterministic institutional terminal that ranks all 198 rankable pre-token protocols in the sealed snapshot by implied launch value, covers all 40 watchlist names, and gives every row a nine-step costed farm route.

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

Implied value is derived only from the sealed snapshot: TVL is multiplied by a shrinkage-weighted category market-cap/TVL multiple learned from tokenized snapshot protocols, then adjusted for reported seven-day TVL momentum, tokenless maturity, chain distribution, and watchlist integrity. Token probability, value confidence, and farm difficulty are separate decision lenses; they do not reorder the implied-value ranking. Tokenized protocols are excluded from the opportunity board and shown only as market-reference evidence.

The implementation is split into focused modules: snapshot validation, comparable extraction, scoring, farm-route synthesis, board assembly, radar encoding, and the Node entrypoint. The dashboard is likewise split into data normalization, board interaction, protocol detail, methodology, and boot modules.

## Verification performed

- Node 22.23.4: two independent `MAKEFUN_OUTPUT_DIR` runs exited 0 and produced byte-identical output trees.
- 198 rows, ranks 1–198 exactly once, non-increasing implied values, all 40 watchlist slugs covered, and no duplicate slugs.
- Every row has 9 farm steps; every step is within the required 20–600 character bounds.
- Three real Chromium captures were inspected visually. They are palette PNGs of 1440×1022 pixels, 119–130 KB each, within the gate limits.
- `dossier.json` was emitted by `buildDossier` and is 558,804 bytes. Its 65,530-byte text window contains every hand-written dashboard source file whole; generated radar rows are emitted one per line so the fixed window remains auditable.
