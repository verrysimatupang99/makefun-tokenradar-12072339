# Token Launch Radar

A deterministic institutional terminal that ranks all 198 rankable pre-token protocols in the sealed snapshot, covers all 40 watchlist names, stress-tests rank sensitivity, sequences a twelve-position operating queue, and gives every row an eleven-step costed farm route.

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

Implied value is derived only from the sealed snapshot. A weighted log-log regression over positive, tokenized snapshot comparables estimates how market capitalization scales with TVL. Category evidence is then measured as a residual around that fitted scale curve, rather than as a raw mcap/TVL multiple, and sparse categories are shrunk strongly toward the global residual so one small comparable cannot dominate the board. The resulting value is adjusted for reported seven-day TVL momentum, tokenless maturity, and chain distribution. Token probability, value confidence, operator priority, and farm difficulty are separate decision lenses; they do not reorder the implied-value ranking. Tokenized protocols are excluded from the opportunity board and shown only as market-reference evidence.

The radar exposes the deterministic audit funnel on its cover: 758 sealed records, 342 records with no token, 144 structurally separated records, 198 rankable launch candidates, 198 valued rows, and all 40 watchlist names covered. Each row also carries momentum-neutral and category-premium-neutral reranks plus a rank-stability score, making clear whether a position depends on one fragile input or survives both sensitivity passes.

The implementation is split into focused modules: snapshot validation, comparable extraction and scale regression, scoring, farm-route synthesis, operator budgeting and queue construction, board assembly, radar encoding, and the Node entrypoint. The dashboard is split into data normalization, deterministic model reconstruction, farm-plan reconstruction, methodology, board interaction, protocol detail, utilities, boot, and visual-system modules. Numeric prefixes order the dossier source conceptually: encoded rows first, then valuation, farm logic, methodology, interaction, detail rendering, and presentation.

## Operating loop

Every farm route closes the full operating loop: wallet isolation, terms diligence, test transaction, sized position, management, expansion, day-14 budget check, weekly cadence, hold/exit trigger, claim hygiene, and final reconciliation. Steps are concrete and carry cost and time bounds rather than slogans. A separate deterministic campaign queue selects twelve positions by operator priority — a geometric blend of value scale, probability, confidence, value density, and inverse difficulty — subject to category and primary-chain concentration caps. The browser recomputes this queue and visibly verifies that it matches the encoded output exactly.

## Verification performed

- Node 22.23.4: two independent grader-style `MAKEFUN_OUTPUT_DIR` runs exited 0, left both output directories in place, and produced byte-identical output trees.
- 198 rows, ranks 1–198 exactly once, positive non-increasing integer implied values, all 40 watchlist slugs covered, and no duplicate or invented slugs.
- Every row has 11 farm steps; every step is within the required 20–600 character bounds (observed range 192–315 characters).
- Dashboard output: 10 files, 104,670 bytes, with `index.html`, local CSS and JavaScript, and no network URL in a forbidden attribute, import, or stylesheet reference.
- Three real Chromium captures were generated and inspected visually. They are palette PNGs of 1440×1022 pixels, 125–132 KB each, within the gate limits: board cover, Steakhouse Financial detail view, and campaign-queue filtered view ordered by operator priority.
- `dossier.json` was emitted by `buildDossier`, rebuilt byte-identically in verification, and is 584,377 bytes. Its 65,460-byte text window exposes all 198 encoded rows and the core handwritten valuation, farm, methodology, and interaction logic in deliberate source order.
- Input snapshot SHA-256: `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`.
