#!/usr/bin/env node
/**
 * Download latest Boardsesh Kilter layout snapshot and build a slim 12×12 DB.
 *
 * Usage:
 *   node scripts/sync-boardsesh.mjs              # skip if already current
 *   node scripts/sync-boardsesh.mjs --force      # always rebuild
 *   node scripts/sync-boardsesh.mjs --check-only # exit 0=fresh, 2=stale/missing, 1=error
 *   node scripts/sync-boardsesh.mjs --keep-full  # keep full layout download
 *
 * Writes:
 *   data/boardsesh/manifest.json
 *   data/boardsesh/manifest-entry.json
 *   data/boardsesh/kilter-12x12.db      (~120MB slim search_rows + meta)
 *   data/boardsesh/kilter-12x12.db.gz   (~37MB — preferred for Vercel function tracing)
 */

import {
  closeSync,
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { createGunzip, createGzip } from 'node:zlib'
import { Readable } from 'node:stream'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'data', 'boardsesh')
/**
 * Public dataset, documented in boardsesh/boardsesh docs/data/board-snapshots-dataset.md.
 * Artifact URLs are pruned after ~2 weeks: always resolve them from the manifest.
 */
const MANIFEST_URL =
  'https://snapshots.boardsesh.com/board-snapshots/v1-gzip/manifest.json'

const BOARD_TYPE = 'kilter'
const LAYOUT_ID = 1
/** 12×12 with kickboard — matches board viewer / Kilter Lookup product_size_id_10 */
const SIZE_ID = 10
/**
 * Setter flag "No matching" (hands may not share a hold). Newer snapshots carry
 * it in `characteristics` (["no_match"]); the Kilter app writes "No matching."
 * into the description, so check both.
 */
const NO_MATCH_SQL = `(COALESCE(c.characteristics, '') LIKE '%no_match%'
  OR lower(COALESCE(c.description, '')) LIKE 'no match%'
  OR lower(COALESCE(c.description, '')) LIKE '%no matching%')`
/** Bump when search_rows gains columns: a local DB without them is rebuilt. */
const REQUIRED_COLUMNS = ['hold_count', 'frame_count', 'is_route', 'no_match']
const KEEP_FULL = process.argv.includes('--keep-full')
const FORCE = process.argv.includes('--force')
const CHECK_ONLY = process.argv.includes('--check-only')

const EXIT_FRESH = 0
const EXIT_ERROR = 1
const EXIT_STALE = 2

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })

  console.log('Fetching Boardsesh manifest…')
  const manifest = await fetchJson(MANIFEST_URL)
  writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))

  const entry = manifest.entries.find(
    (e) => e.boardType === BOARD_TYPE && e.layoutId === LAYOUT_ID,
  )
  if (!entry) {
    throw new Error(`No snapshot for ${BOARD_TYPE} layout ${LAYOUT_ID}`)
  }

  const remoteBuiltAt = entry.builtAt ?? null
  const remoteKey = entry.key ?? null
  const local = readLocalProvenance()

  console.log(`Remote snapshot builtAt=${remoteBuiltAt}`)
  console.log(
    `  climbs=${entry.tables.board_climbs.rowCount}  bytes≈${(entry.bytes / 1e6).toFixed(1)}MB`,
  )
  if (local.builtAt) {
    console.log(`Local  snapshot builtAt=${local.builtAt}${local.source ? ` (${local.source})` : ''}`)
  } else {
    console.log('Local  snapshot: none')
  }

  const pinMatches =
    remoteBuiltAt != null &&
    local.builtAt != null &&
    local.builtAt === remoteBuiltAt &&
    (remoteKey == null || local.key == null || local.key === remoteKey)

  // Always refresh lightweight provenance files (safe to commit; not the DB)
  writeFileSync(path.join(OUT_DIR, 'manifest-entry.json'), JSON.stringify(entry, null, 2))

  if (CHECK_ONLY) {
    // CI only needs pin match — no .db in the repo
    if (!FORCE && pinMatches) {
      console.log('[check] up to date (pin matches remote)')
      process.exit(EXIT_FRESH)
    }
    console.log(
      pinMatches
        ? '[check] force requested'
        : local.builtAt
          ? '[check] stale — remote snapshot is newer'
          : '[check] missing pin — treat as stale',
    )
    process.exit(EXIT_STALE)
  }

  // Full sync: skip heavy download only when pin matches AND slim files exist
  if (!FORCE && pinMatches && local.hasDb) {
    console.log('Already up to date — skip download (pass --force to rebuild)')
    return
  }

  const fullPath = path.join(OUT_DIR, 'kilter-layout-1.db')
  const subsetPath = path.join(OUT_DIR, 'kilter-12x12.db')
  const gzPath = `${subsetPath}.gz`

  console.log('Downloading full layout DB…')
  await download(entry.url, fullPath)
  console.log('Building slim size-10 search DB…')
  buildSlimSubset(fullPath, subsetPath, entry)

  if (!KEEP_FULL) {
    unlinkSync(fullPath)
    console.log('Removed full DB (pass --keep-full to retain)')
  }

  console.log('Gzipping for deploy…')
  if (existsSync(gzPath)) unlinkSync(gzPath)
  await pipeline(createReadStream(subsetPath), createGzip({ level: 6 }), createWriteStream(gzPath))

  const dbMb = (statSync(subsetPath).size / 1e6).toFixed(1)
  const gzMb = (statSync(gzPath).size / 1e6).toFixed(1)
  console.log(`Done → ${subsetPath} (${dbMb}MB) + ${gzPath} (${gzMb}MB)`)
}

/**
 * Local built_at from slim meta table, else manifest-entry.json.
 */
function readLocalProvenance() {
  const subsetPath = path.join(OUT_DIR, 'kilter-12x12.db')
  const gzPath = `${subsetPath}.gz`
  const hasDb = existsSync(subsetPath) || existsSync(gzPath)
  let builtAt = null
  let key = null
  let source = null

  if (existsSync(subsetPath)) {
    try {
      const db = new DatabaseSync(subsetPath, { readOnly: true })
      const row = db.prepare('SELECT built_at FROM meta LIMIT 1').get()
      const cols = new Set(db.prepare('PRAGMA table_info(search_rows)').all().map((c) => c.name))
      db.close()
      if (REQUIRED_COLUMNS.some((c) => !cols.has(c))) {
        console.log('Local DB has an older search_rows schema — rebuilding')
        return { hasDb: false, builtAt: null, key: null, source: null }
      }
      if (row?.built_at) {
        builtAt = String(row.built_at)
        source = 'meta'
      }
    } catch {
      /* corrupt / old schema */
    }
  }

  const entryPath = path.join(OUT_DIR, 'manifest-entry.json')
  if (existsSync(entryPath)) {
    try {
      const entry = JSON.parse(readFileSync(entryPath, 'utf8'))
      if (!builtAt && entry.builtAt) {
        builtAt = entry.builtAt
        source = source ?? 'manifest-entry'
      }
      if (entry.key) key = entry.key
    } catch {
      /* ignore */
    }
  }

  return { hasDb, builtAt, key, source }
}

/**
 * One denormalized search table + meta. Drops climbs/climb_stats copies to cut size ~2×.
 */
function buildSlimSubset(fullPath, subsetPath, entry) {
  if (existsSync(subsetPath)) unlinkSync(subsetPath)

  const db = new DatabaseSync(fullPath)

  const tmpPath = `${subsetPath}.tmp.db`
  if (existsSync(tmpPath)) unlinkSync(tmpPath)

  db.exec(`ATTACH '${tmpPath.replaceAll("'", "''")}' AS out`)

  db.exec(`
    CREATE TABLE out.climbs AS
    SELECT
      c.uuid,
      c.name,
      c.setter_username AS setter,
      c.frames,
      c.created_at,
      -- Newer Kilter climbs come without published_at; "Newest" and the
      -- new-climbs notice need a date.
      COALESCE(c.published_at, c.created_at) AS published_at,
      ${NO_MATCH_SQL} AS no_match
    FROM board_climbs c, json_each(c.compatible_size_ids) j
    WHERE j.value = ${SIZE_ID}
      AND c.is_listed = 1
      AND c.is_draft = 0;

    CREATE TABLE out.climb_stats AS
    SELECT
      s.climb_uuid,
      s.angle,
      s.display_difficulty,
      s.ascensionist_count,
      s.quality_average
    FROM board_climb_stats s
    WHERE s.board_type = '${BOARD_TYPE}'
      AND s.climb_uuid IN (SELECT uuid FROM out.climbs);
  `)

  const subsetCount = db.prepare('SELECT COUNT(*) AS n FROM out.climbs').get().n
  const watermark =
    entry.tables?.board_climbs?.watermarkUpdatedAt ??
    db.prepare(
      "SELECT watermark_updated_at FROM snapshot_meta WHERE table_name='board_climbs'",
    ).get()?.watermark_updated_at ??
    null

  db.exec('DETACH out')
  db.close()

  const mid = new DatabaseSync(tmpPath)
  const out = new DatabaseSync(subsetPath)

  out.exec(`
    CREATE TABLE search_rows (
      uuid TEXT NOT NULL,
      name TEXT,
      setter TEXT,
      frames TEXT,
      published_at TEXT,
      created_at TEXT,
      angle INTEGER,
      difficulty REAL,
      ascents INTEGER,
      quality REAL,
      hold_count INTEGER,
      frame_count INTEGER,
      is_route INTEGER,
      no_match INTEGER
    );
    CREATE TABLE meta (
      source TEXT,
      board_type TEXT,
      layout_id INTEGER,
      size_id INTEGER,
      built_at TEXT,
      watermark_updated_at TEXT,
      full_row_count INTEGER,
      subset_row_count INTEGER
    );
  `)

  out
    .prepare(
      `INSERT INTO meta
       (source, board_type, layout_id, size_id, built_at, watermark_updated_at, full_row_count, subset_row_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      'boardsesh',
      BOARD_TYPE,
      LAYOUT_ID,
      SIZE_ID,
      entry.builtAt,
      watermark,
      entry.tables.board_climbs.rowCount,
      subsetCount,
    )

  const insert = out.prepare(
    `INSERT INTO search_rows
     (uuid, name, setter, frames, published_at, created_at, angle, difficulty, ascents, quality, hold_count, frame_count, is_route, no_match)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )

  const rows = mid
    .prepare(
      `SELECT
         c.uuid, c.name, c.setter, c.frames, c.published_at, c.created_at, c.no_match,
         s.angle,
         s.display_difficulty AS difficulty,
         s.ascensionist_count AS ascents,
         s.quality_average AS quality
       FROM climbs c
       INNER JOIN climb_stats s ON s.climb_uuid = c.uuid`,
    )
    .iterate()

  out.exec('BEGIN')
  let searchCount = 0
  for (const r of rows) {
    const frames = r.frames ?? ''
    const isRoute = frames.includes(',"') ? 1 : 0
    const holdCount = (frames.match(/p\d+r\d+/g) || []).length
    const frameCount = isRoute ? frames.split(',"').length : 1
    insert.run(
      r.uuid,
      r.name,
      r.setter,
      frames,
      r.published_at,
      r.created_at,
      r.angle,
      r.difficulty,
      r.ascents,
      r.quality,
      holdCount,
      frameCount,
      isRoute,
      r.no_match ? 1 : 0,
    )
    searchCount++
  }
  out.exec('COMMIT')

  out.exec(`
    CREATE INDEX idx_sr_angle_pop ON search_rows(angle, ascents DESC);
    CREATE INDEX idx_sr_angle_diff ON search_rows(angle, difficulty);
    CREATE INDEX idx_sr_angle_quality ON search_rows(angle, quality DESC);
    CREATE INDEX idx_sr_name ON search_rows(name);
    CREATE INDEX idx_sr_setter ON search_rows(setter);
    CREATE INDEX idx_sr_published ON search_rows(published_at DESC);
    CREATE INDEX idx_sr_route ON search_rows(is_route);
  `)
  out.exec('VACUUM')
  out.close()
  mid.close()

  unlinkSync(tmpPath)
  console.log(`  subset climbs=${subsetCount}, search_rows=${searchCount}`)
}

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  return res.json()
}

async function download(url, dest) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))

  // fetch() decodes `Content-Encoding: gzip`, but a proxy may drop that header
  // and hand over the raw gzip stream, so trust the first bytes instead.
  if (isGzipFile(dest)) {
    const packed = `${dest}.gz`
    renameSync(dest, packed)
    await pipeline(createReadStream(packed), createGunzip(), createWriteStream(dest))
    unlinkSync(packed)
  }
}

function isGzipFile(file) {
  const head = Buffer.alloc(2)
  const fd = openSync(file, 'r')
  try {
    readSync(fd, head, 0, 2, 0)
  } finally {
    closeSync(fd)
  }
  return head[0] === 0x1f && head[1] === 0x8b
}

main().catch((err) => {
  console.error(err)
  process.exit(EXIT_ERROR)
})
