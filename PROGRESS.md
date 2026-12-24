# Progress & knowledge log — Kilterboard

**Standing rule for agents and humans:** after meaningful work (features, decisions, gotchas, defaults), **update the `.md` docs in this repo** so the next session does not rediscover everything from chat.

| File | When to update |
|------|----------------|
| `PROGRESS.md` | This log — ship notes, decisions, open questions |
| `ARCHITECTURE.md` | Design, data contracts, filters, frame format, API |
| `COPILOT.md` | Agent orientation, layout map, product defaults, coding rules |
| `AI.md` | Local boulder AI — pipeline, remix rules, feedback roadmap |
| `COMPACTION.md` | Compact paste block + product snapshot table |
| `README.md` | Human setup only when install/run steps change |

**Always do this** when finishing a task that changes behavior or encoding knowledge (not for pure typo fixes).

---

## 2026-12-25 — v1.5.0 Pinned climbs, on-board bar on phones

- Pins: up to six climbs, rows 1 / 2 / 3 / 2+2 / 3+2 / 3+3, on every screen above the content. Pin button on the climb page and in the desktop side pane (a tap on a tile opens the climb there)
- `NowOnBoardBar` on phones also shows on the lit climb's own page (tap scrolls to top). It used to hide there, so right after "Connect & Set" nothing appeared
- The on-board record is written when the lights are sent and undone if the write fails. Before, a write that never confirms left no record and no bar
- Set: the sticky palette makes room for the bar (they overlapped)
- Climbs list: Back to a scrolled list keeps the filters collapsed; they reopened and shifted the rows
- Checked with a mocked `navigator.bluetooth` only (ok / rejected / never confirmed), not on a phone with a real board

## 2026-12-25 — Boardsesh catalog source moved

- Boardsesh left Tigris for Cloudflare R2: the old `*.t3.tigrisfiles.io` manifest froze on **2026-10-03** and returns **403** since 2026-12-21, which broke the refresh workflow and would fail any Vercel build. Now `https://snapshots.boardsesh.com/board-snapshots/v1-gzip/manifest.json`
- `published_at` is empty for Kilter climbs added after 2026-03-26 → slim DB falls back to `created_at` ("Newest" sort, new-climbs notice)
- New ids for those climbs are dashed UUIDs (36 chars); older ones stay 32 hex chars
- The public dataset leaves out climbs whose setter has a linked Boardsesh account, so some climbs from the October catalog are gone
- Next 16.3.0 → 16.5.3 and transitive bumps via `npm audit fix` (0 known vulnerabilities)

## 2026-11-21 — v1.3.0 Hold AR v2

- Problem found: v1 trained on 40° only and ~64% of its climbs had 0–2 ascents; heuristic mask + `polishClimb` overrode the model; only metric was next-token accuracy
- New eval (`ml/hold-ar/eval_gen.py`, results in `ml/hold-ar/EVAL.md`): grade error by an independent predictor, realism (feature Wasserstein), C2ST AUC, copy rate, diversity vs held-out great climbs @40°
- v2 data (`scripts/ml/export-hold-ar-v2.mjs`): all angles, quality bucket, split by climb
- v2 model (`common.py`, `train_v2.py`): Fourier hold positions + type, tied role·placement output, full-sequence training, grade/angle/quality conditions with dropout; "climb" hold order (starts, hands+feet bottom→top, finishes) beat canonical on C2ST
- Decode: 8 candidates, T=1, no truncation, pick closest predicted grade. Likelihood rerank / top-p made climbs generic (C2ST 0.82)
- Result (shipped int8): C2ST 0.48 (v1 0.76, real 0.46), realism 0.091 (v1 0.246), grade error 0.47 (v1 1.50); 12 MB instead of 33 MB; ~0.3 s per Generate on desktop
- Export gotcha: nn.TransformerEncoder bakes batch size into ONNX; `export_v2.py` swaps in a plain-op encoder (checked equal) before export
- SW: `/ai/` scripts and JSON now network-first (1.2.0 cached the worker forever); model binaries stay cache-first in `kb-ai-v2`
- v1 model moved to `ml/hold-ar/baseline/` (eval only)

## 2026-11-20 — v1.2.0 Versions, notices, offline (ported from mob-recipes)

- Version source = `package.json` → `NEXT_PUBLIC_APP_VERSION`; `next.config.ts` fails prod build if `public/sw.js` `VERSION`, `SILENT_UPDATE`/`silent`, or newest `lib/changelog.ts` entry disagree
- `SWRegister` + `public/sw.js`: new worker waits → `UpdatePrompt` (Update / Later per session); first install activates at once
- `WhatsNew`: once per version; brand-new users recorded silently; users with existing `kilterboard:*` / `kb-*` keys see all listed releases
- `NewClimbsNotice`: `/api/climbs/new?since=` (`newClimbsSince` in `lib/boardsesh.ts`, distinct uuids by `published_at`); first visit stores mark silently
- Offline: `OfflineBanner` pill ("Climbs will load when you're back online"), list fallback from SW cache with note, auto reload on reconnect; `/offline.html` for never-visited pages
- `KeepPageOffline` posts `KEEP_PAGE` after client-side navigation (next/link never hits the SW as a page request); SW caches pages even with Next's `no-store` on dynamic routes
- Service workers do not run in the Claude desktop browser pane; test in real Chrome (`npm run build && npm start`, then stop the server to simulate offline)
- `buildClimbHref` moved to `lib/climb-list-url.ts` (re-exported from `ClimbList`)
- Boardsesh CDN has not published a new snapshot since **2026-10-03** (all boards); our refresh workflow runs fine and reports "up to date"

## 2026-11-20 — v1.1.8 BLE on iOS Safari (iOSWebBLE extension)

- iOS Safari has no native Web Bluetooth; the **iOSWebBLE / beacio** Safari Web Extension (App Store id6761301368) injects a spec `navigator.bluetooth`. grip-connect reads `navigator.bluetooth` lazily, so it works unchanged (filters + `optionalServices` declared, 20-byte `writeValueWithoutResponse`)
- `lib/aurora/ble-env.ts`: `detectBleEnvironment()` → `supported | ios-safari | ios-standalone | ios-other-browser | unsupported`; `waitForWebBluetooth()` waits up to 2 s (`beacio:extension:ready` event + polling) because the extension can inject after hydration
- `BluetoothSet`: "Checking Bluetooth…" while detecting; per-environment hints (install + enable steps, open in Safari tab instead of Home Screen app / other browser); re-detects on `visibilitychange` (user returns from Settings)
- Gotchas: Safari extensions do not run in Home Screen web apps or other iOS browsers; "Allow for One Day" permission expires silently → tell users "Allow on Every Website"; `requestDevice` still needs a user gesture

## 2026-08-19 — v1.1.6 Open climb in Set + brand icons

- Climb detail: **Open in Set** → new local draft with frames + name `{original} (modified)`
- Helpers: `modifiedDraftName`, `framesMapsFromClimbFrames`, `openClimbInSetDraft` in `lib/set-drafts.ts`
- Roles normalized to classic 12–15; multi-frame → route draft; navigates to `/?mode=set`
- **Brand icons unified** with PWA art: regenerated `favicon.png`, `apple-touch-icon.png`, `icons/icon-{16,32,192}.png`, and `icon.svg` from `icons/icon-512.png` (UI/tab were solid violet orb; PWA already had the geometric mark)

## 2026-08-11 — v1.1.5 Hold search filters

- Removed scroll-to-collapse for filters on `/holds` (open/close only via chip)
- Climbs list keeps scroll auto-collapse behavior

## 2026-08-11 — v1.1.4 board UX polish

- AppBrand: tighter orb (no gap to glow), small space between `v` and version number
- Filters: fix flash-open when closed at scroll≈0 (`filtersPinnedClosed`); Name/Setter always one row; compact `.ui-filter-chip`
- Hold search board chrome matches Set (`ui-card p-0` + header strip)
- Set/Paint/KilterBoard mobile paint hits (pointerdown + anti double-toggle)
- **Phone pan/zoom:** `react-zoom-pan-pinch` via `MobileBoardScroller` on all board surfaces; Set gesture: pan off, pinch on

## 2026-08-11 — v1.1.3 hold search (boulders only)

- Dock tab **Holds** → `/holds` (4-col dock grid)
- Set-style board (`HoldPickBoard` layers + markers); touch-safe pick
- API `requiredPlacements` / `?holds=1,2,3` + forced boulders (AND `p{id}r`)
- Filters: name/setter/angle/grade/sort/ascents/quality; **no** kind control
- Banner: boulders only; back via `from` + `view=holds` → “Hold search”
- Shared compact `.ui-field` on mobile; Name+Setter always one row; `.ui-filter-chip` (no full-width toggle row)
- Scroll-collapse filters (same as Climbs)

## 2026-08-09 — v1.1.2 auto Boardsesh catalog

- **Stale-aware** `sync-boardsesh.mjs`: compare CDN `builtAt` to local `meta` / `manifest-entry.json`; skip download when current
- Flags: `--force`, `--check-only` (exit 0 fresh / 2 stale)
- `ensure-boardsesh-db.mjs`: always stale-aware; offline-local keeps cache; Vercel/CI requires success
- `predev` + `build` run ensure; scripts `sync:climbs:force`, `sync:climbs:check`
- GitHub Action `.github/workflows/boardsesh-refresh.yml` — **every 6h** (4×/day) + `workflow_dispatch`; if pin stale → `VERCEL_DEPLOY_HOOK_URL` + commit pin files
- No always-on backend (serverless cannot own mutable SQLite); redeploy = fresh catalog on build
- Secret once: Vercel Deploy Hook → GitHub Actions secret `VERCEL_DEPLOY_HOOK_URL`

## 2026-08-07 — Preserve climb list filters on back

- **Bug:** `/climb/:id` “All climbs” was always `href="/"` → search/filters lost
- **Fix:** list query synced to URL + `sessionStorage` (`kb:climb-list-qs`); climb links carry `from=<list qs>`; `BackToClimbs` restores `/?…`
- Helpers: `lib/climb-list-url.ts`
- **v1.1.1** (shipped with 1.1.2)

## 2026-08-06 — Prod 503 /api/climbs (Vercel)

- **Cause:** `data/boardsesh/*.db` gitignored → no catalog on deploy → API returned 503
- **Fix:** slim DB (~120MB) + `.gz` (~37MB) from `sync-boardsesh.mjs`; `ensure-boardsesh-db.mjs` on `npm run build` (Vercel); runtime gunzip to `/tmp`; `outputFileTracingIncludes` for API routes
- Optional `BOARDSESH_DB_URL` for hosted db/gz

## 2026-08-06 — v1.1.0 PWA polish

- Floating glass **dock** (Climbs / Set / Hold AR) + safe-area insets
- Install chip (`beforeinstallprompt` + iOS tip), standalone CSS
- Manifest: shortcuts, maskable icons, categories; new icon art
- Footer above dock with version **1.1.0**; sticky Set palette clears dock
- Home header app-style title; mobile mode switch hidden (dock is primary)

## 2026-08-06 — Remove Approve/tags from playground

- Playground is gen + paint only (Hold AR); no feedback labels UI
- `lib/ai/feedback.ts` / `apply-feedback` left as legacy (unused by UI)

## 2026-08-06 — Transformer HoldAR + remix removed

- **Arch:** causal Transformer (d=384, 4 layers, 6 heads, ~8.7M params) + BOS/grade
- **Train complete (12 ep, ~2.9h MPS):** best **epoch 8** val_acc **19.9%** / top-5 **44.8%** (GRU was 17.6%)
- **ONNX** `public/ai/boulder/hold-ar-v1.onnx` (~33MB fp32) from best ckpt; parity ok
- **UI:** remix removed; Set + Playground = Hold AR only
- **Worker:** reach/foot masks + polishClimb

## 2026-08-06 — Plan B4: Hold-AR in browser Worker

- `public/ai/boulder/hold-ar-worker.js` — onnxruntime-web WASM, AR decode, illegal mask, polishClimb
- `public/ai/ort/*` — ORT wasm assets; dep `onnxruntime-web`
- `lib/ai/boulder-ai.ts` — dual worker: remix + `hold-ar` (`loadHoldArAi`)
- UI toggle **Grade remix | Hold AR (NN)** in Set + Playground
- Default remains remix; Hold AR loads ONNX on demand / prefetch
- Next: B5 human A/B + optional eval script for hold-ar

## 2026-08-06 — Plan B3: ONNX export (no quant)

- `ml/hold-ar/export_onnx.py` — fp32 ONNX, TorchScript exporter (`dynamo=False`)
- Forward made ONNX-friendly (no `pack_padded_sequence`)
- Parity: max_abs **~5e-6**, argmax **32/32**
- Artifacts: `artifacts/hold-ar-v1.onnx` (~2.7MB) → `public/ai/boulder/hold-ar-v1.onnx` + `hold-ar-v1.meta.json`
- `npm run ml:export-onnx`
- Next: **B4 Worker + decode**

## 2026-08-05 — Plan B2: train hold-ar (MPS)

- Full train: **87 877** climbs → **1.13M** train prefixes, 8 epochs, batch 512, **MPS**
- Params ~**708k**; best **val_loss 3.65**, **val_acc 0.176** (next-token / STOP)
- Checkpoint: `ml/hold-ar/artifacts/hold-ar-v1.pt` + `metrics.json`
- Fixed batched GRU (`pack_padded_sequence`); device `auto|mps|cuda|cpu`
- Next: **B3 ONNX export** + Worker inference

## 2026-08-05 — Plan B1: export sequences + train scaffold

- `npm run ml:export-sequences` → `data/ml/climbs-40.jsonl` (**97 737** climbs), split train 87 877 / val 9 860
- `placement_index.json`: N=476, vocab=1905; slim in `public/ai/boulder/`
- Scaffold: `ml/hold-ar/train.py` (GRU), `requirements.txt`, README

## 2026-08-05 — Plan B: structured local NN

- Added `docs/AI-PLAN-B-STRUCTURED.md`: autoregressive next-hold policy, ONNX in Worker, phases B0–B7

## 2026-08-04 — Playground edit holds (replaces bad-flag UX)

- **PaintBoard**: add/change/erase holds after gen (palette); yellow ring = changed vs AI
- Feedback: `holds` = final, `originalHolds` = gen, `edited`; reject allowed if only edited
- apply-feedback: removed → downweight, added → boost (legacy holdFlags still supported)
- Still: screw-on rules in genRemix; too-hard + actualGrade

## 2026-08-04 — Hold flags + screw-on rules (partially superseded)

- Tap-to-flag shipped then replaced by full edit; holdFlags kept as legacy in apply-feedback
- genRemix screw-on / setByPlacement still active

## 2026-08-03 — Feedback tags + apply-feedback

- Playground: fixed multi-select tags (`reach`, `feet`, `left-right`, `line`, `grade`, `hold-quality`, `mutation-too-strong`) + optional comment
- Worker meta: `templateId` fingerprint of source remix template
- `scripts/apply-feedback.mjs` + `npm run apply-feedback` → `data/feedback/report.txt` + `patch.json` (no auto-retrain)
- Patch: template/pair/placement weights; report grouped by tag with rule hints

## 2026-08-03 — UI language = English only

- Standing rule: **all product UI English** (labels, buttons, toasts, confirms)
- Chat with user may stay Russian; docs mostly English
- Translated remaining RU copy in Set AI block + `/playground`
- Recorded in COPILOT, ARCHITECTURE, AI.md, COMPACTION

## 2026-08-03 — AI playground → `/playground`

- Moved feedback sandbox **out of Set** into **`/playground`**
  - `app/playground/page.tsx` + `components/AiPlayground.tsx`
  - gen + board preview + Approve / Comment + export / history
- Set keeps product gen only + link to playground
- Home header: link «AI playground»
- `AI.md` rewritten: project context, full AI done, **problem statement**, volumes, roadmap
- **Next:** accumulate ~50–100 labels → `scripts/apply-feedback.mjs` + rule tweaks

## 2026-08-03 — AI feedback playground (v1, later moved)

- First pass: Approve/Comment inside Set (superseded by `/playground`)
- Storage: `lib/ai/feedback.ts` → `kilterboard:ai-feedback:v1`

## 2026-08-03 — Docs: AI.md + COPILOT/ARCHITECTURE/COMPACTION refresh

- Added/expanded **`AI.md`**: done (pipeline, remix-only UI, biomechanics rules, strongMutation) + roadmap (feedback playground, volumes 50–100 / 200–500, export schema)
- Linked from COPILOT / ARCHITECTURE / COMPACTION; PROGRESS docs table includes AI.md

## 2026-08-03 — Local boulder AI

- **4 models** trained offline from ~101k Boardsesh boulders @40° → `public/ai/boulder/models.json` (~3MB, v2)
  1. **freq** — role-wise frequency sampling (UI hidden)  
  2. **cooccur** — pairwise co-occurrence growth (UI hidden)  
  3. **spatial** — bottom-up spatial chain (UI hidden)  
  4. **remix** — grade-band real templates + rule-aware mutation (**only in UI**)  
- Biomechanics rules: L/R, reach, feet under hands, hold quality; toggle **strong mutation** (default off)
- Web Worker: `public/ai/boulder/boulder-worker.js`  
- Client: `lib/ai/boulder-ai.ts` · UI in Set studio  
- Train: `npm run train:boulder-ai` · Eval vs real: `npm run eval:boulder-ai`
- Eval (400×/model): all 4 models pass structural checks vs ~4k real boulders (starts/finishes, vertical flow, size, spanY)
- Feedback playground: **shipped** (see entry above)

## 2026-08-03 — Set studio

- Home header: removed Climbs title/blurb; big **Climbs / Set** switch (`?mode=set`)
- **SetStudio**: single board only; Connect + play **above** board
- **Input modes** (persisted): **Swipe** (hold + ↑Start →Hand ↓Finish ←Foot · center/tap erase) or **Palette**
- **Rules**: max 2 starts on first-frame prefix (matching); max 2 finishes on last-frame suffix (matching)
- **Drafts**: localStorage auto-save; restore on return; nameless title `Nameless draft from date time`
- **Multi-frame fix**: encode keeps empty deltas; split no longer drops empty frames (preview was boulder)
- Helpers: `listEditablePlacements`, `encodeFramesFromStates`, `lib/set-rules.ts`, `lib/set-drafts.ts`

## 2026-08-03 (all angles default)

- List / API default angle filter: **All angles** (not 40°). Specific angle only via UI toggle off or `?angle=N`.

## 2026-08-03 (later)

### Filters collapse + header logo

- Header uses circular gradient logo (`/icon.svg`) instead of letter “K”
- List filters: Name/Setter always sticky; Type/Angle/Grade/Sort/Ascents auto-collapse on scroll down, expand near top or via chevron; collapsed summary chips

### Icons + route stats

- **PWA / tab icons:** circular violet mesh gradient — `public/icon.svg`, `favicon.png`, `icons/icon-{16,32,192,512}.png`, `apple-touch-icon.png`; `app/manifest.ts`
- **Route list stats:** not first-frame hold count; instead:
  - **moveCount (перехваты):** hand holds (roles start/middle/finish, not feet); each new hand vs previous frame counts once (adjacent continuity not double-counted)
  - **frameCount:** number of Aurora frames
  - Boulders still show **holdCount** (first/only frame, all roles)
- Implemented in `analyzeClimbFrames` (`lib/aurora/board.ts`)

## 2026-08-03

### UI redesign (Claude-inspired)

- Warm dark canvas (`#14120b`), **violet accent** `#8B5CF6` (hover `#A78BFA`), soft borders, ambient purple glow + grain
- Fonts: **DM Sans** (body) + **Fraunces** (display titles) via `next/font`
- Shared primitives in `app/globals.css`: `.ui-shell`, `.ui-card`, `.ui-chip`, `.ui-btn-*`, `.climb-row`
- Restyled list filters, climb rows, detail, FramePlayer, BluetoothSet, sliders
- Grade badges retuned to warm palette

## 2026-07-31

### Shipped

- **Climb kind filter** on list: **Both / Boulders / Routes**
  - Boulder = single-frame climb (`instr(frames, ',"') = 0`)
  - Route = multi-frame lead/circuit (`instr(frames, ',"') > 0`)
  - API + URL: `?kind=boulders` | `?kind=routes` (omit = both)
  - UI chips + list badge `route` on multi-frame rows
- **Multi-frame player** (`FramePlayer`): Aurora deltas split on `,"`, ops `p…r…` / `x…`, play/scrub, optional BLE auto-update
- **All angles** toggle + **URL query sync** for filters
- **Min ascents** default Any (0); no LED roles on list
- Catalog: **Boardsesh** → `search_rows` SQLite; not Kilter Lookup

### Key knowledge (do not regress)

1. Multi-frame delimiter is literally **`,"`** (comma + quote), not bare comma.
2. Frame deltas are **cumulative**; first frame is absolute-ish start, later frames add/recolor/clear.
3. List hold count uses **first frame only** (not all `p` tokens across deltas).
4. Filters that must stay shareable live in the **URL** (non-default params only).
5. `lib/boardsesh.ts` is **server-only** (`node:sqlite`); client constants in `boardsesh-client.ts`.

### Files touched (kind filter)

- `lib/boardsesh.ts` — `climbKind` SQL
- `lib/boardsesh-client.ts` — `ClimbKind`, `CLIMB_KIND_OPTIONS`
- `app/api/climbs/route.ts` — `kind` query param
- `components/ClimbList.tsx` — Type chips + URL + list badge

### Open / next (optional)

- Other board sizes / Tension
- PWA + offline DB UX
- Official Kilter PowerSync if API stabilizes
- Index on multi-frame expression if routes filter is slow on large DB (currently `instr` on frames text)
