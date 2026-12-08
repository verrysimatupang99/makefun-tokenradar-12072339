# Token Launch Radar

A deterministic pre-token radar that ranks 140 snapshot protocols by implied launch value, covers all 40 watchlist names, and gives every row a costed farm route.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/verrysimatupang99/makefun-tokenradar-12072339/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/verrysimatupang99/makefun-tokenradar-12072339/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

## Run

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

The program uses only the Node standard library. It writes `board.json`, `data.js`, `dashboard/`, `screenshots/`, and the canonical `dossier.json` to the output directory.

## Model

Implied value is derived deterministically from the sealed snapshot: TVL is multiplied by a size-weighted, shrunken category market-cap/TVL multiple, then adjusted for reported seven-day TVL momentum, tokenless maturity, chain distribution, and watchlist integrity. Token probability and farm difficulty are separate planning scores; they do not reorder the implied-value ranking. Tokenized protocols are excluded from the opportunity board and shown only as market reference evidence.

## Verification performed

- Node 22.23.4: two independent `MAKEFUN_OUTPUT_DIR` runs exited 0 and produced byte-identical output trees.
- 140 rows, ranks 1–140 exactly once, 140 distinct implied values, all 40 watchlist slugs covered.
- Every row has 7 farm steps; step lengths verified within 20–600 characters.
- Three real Chromium captures inspected visually; each is a 1440×1022 PNG below 512 KiB.
- `dossier.json` was rebuilt with `buildDossier` and matched byte for byte; dossier text is untruncated at 64,038 bytes.
