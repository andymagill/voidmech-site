#!/usr/bin/env node
/**
 * Fills the LOCAL database with made-up usage sessions, so
 * scripts/usage-report.mjs has something to report on:
 *
 *   npx wrangler d1 migrations apply voidmech-site --local
 *   node scripts/seed-usage-local.mjs           # adds 60 installs over the last 10 weeks
 *   node scripts/usage-report.mjs
 *
 * Local only: it never takes --remote. The rows are batches as the endpoint
 * stores them (`storedSession` in src/lib/endpoints/usage.ts), tagged with an
 * install_hash starting `seed`, so `--clear` can remove exactly them.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const example = JSON.parse(readFileSync(new URL('../docs/integrations/usage-session-v1.json', import.meta.url), 'utf8'))

// A small seeded generator, so every run makes the same data.
let state = 325
const random = () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
const pick = (list) => list[Math.floor(random() * list.length)]
const between = (low, high) => Math.round(low + random() * (high - low))

const GPUS = [
  ['NVIDIA GeForce RTX 3060', 1.0],
  ['NVIDIA GeForce GTX 1650', 0.6],
  ['AMD Radeon RX 6600', 0.9],
  ['Intel(R) UHD Graphics', 0.25],
  ['NVIDIA GeForce RTX 4070', 1.4],
]
const OSES = ['Windows 11 10.0.26100', 'Windows 10 10.0.19045']
const SCREENS = ['1920x1080', '2560x1440', '1366x768', '3840x2160']
/** The most sessions in one row, as when a few were queued before a launch. */
const BATCH_SIZE = 3
const VERSIONS = [['0.4.0', 0], ['0.5.0', 0], ['0.5.0-2-gabc1234', 1]]

/** Seconds in each of the 9 buckets for `seconds` of play at a GPU `speed`. */
function buckets(seconds, speed) {
  const weights = [0.1, 0.2, 0.4, 0.15, 0.1, 0.03, 0.01, 0.005, 0.005].map((weight, index) =>
    weight * (speed >= 1 ? 1 / (index + 1) ** (speed - 1) : (index + 1) ** (1 - speed)),
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => Math.floor((seconds * 0.95 * weight) / total))
}

/** One made-up session, as an element of `sessions_json`. */
function session(now, installHash, machine, speed, weeksAgo) {
  const started = new Date(now - weeksAgo * 7 * 86_400_000 - between(0, 6) * 86_400_000)
  started.setUTCMinutes(0, 0, 0)
  const duration = between(300, 7200)
  const share = [0.05, between(10, 40) / 100, between(5, 30) / 100]
  const modes = { menu: Math.round(duration * share[0]), dock: Math.round(duration * share[1]), sandbox: Math.round(duration * share[2]) }
  modes.world = duration - modes.menu - modes.dock - modes.sandbox
  const frames = Object.fromEntries(Object.entries(modes).map(([mode, seconds]) => [mode, buckets(seconds, mode === 'menu' ? speed + 0.5 : speed)]))
  const launched = random() < 0.8
  const [version, unknown] = pick(VERSIONS)
  const maps = {
    modes,
    frames,
    loads: {
      world: { count: between(0, 3), total_ms: 0, max_ms: 0 },
      dock: { count: between(1, 4), total_ms: 0, max_ms: 0 },
    },
    use: {
      ship_made: random() < 0.6 ? between(1, 2) : 0,
      ship_edited: between(0, 10),
      launch: launched ? between(1, 6) : 0,
      world_made: random() < 0.3 ? 1 : 0,
      world_loaded: random() < 0.5 ? 1 : 0,
      dock: launched && random() < 0.6 ? between(1, 3) : 0,
      ore_mined_kg: launched ? between(0, 3000) : 0,
      block_salvaged: between(0, 20),
      clip_saved: random() < 0.1 ? 1 : 0,
    },
    blocks: { hull: between(0, 60), thruster: between(0, 10), cannon: between(0, 4), reactor: between(0, 2), laser: between(0, 3) },
    outcomes: {
      lost_by: launched ? { kinetic: between(0, 2), thermal: between(0, 1), explosive: between(0, 1) } : {},
      lost_to: launched ? { attacker: between(0, 2), none: between(0, 1) } : {},
      kills: launched ? { attacker: between(0, 3), miner: between(0, 1) } : {},
      hits: launched ? { cannon: between(0, 200), laser: between(0, 300), railgun: between(0, 10) } : {},
      damage: launched ? { cannon: between(0, 8000), laser: between(0, 6000), railgun: between(0, 3000) } : {},
    },
  }
  for (const load of Object.values(maps.loads)) {
    load.total_ms = load.count * between(300, 4000 / speed)
    load.max_ms = load.count ? Math.min(load.total_ms, between(load.total_ms / load.count, (load.total_ms / load.count) * 1.6)) : 0
  }
  return {
    session_id: `seed-${installHash}-${started.getTime()}-${between(0, 1e9)}`,
    schema: example.schema,
    version,
    unknown_version: unknown,
    build: example.build,
    platform: example.platform,
    ...machine,
    started: started.toISOString(),
    duration_s: duration,
    ...maps,
  }
}

const quote = (text) => `'${text.replaceAll("'", "''")}'`

/** The made-up batches, one per row of `usage_batches`. */
export function seedBatches(now = Date.now()) {
  const batches = []
  for (let install = 0; install < 60; install++) {
    const hash = `seed${install.toString(16).padStart(4, '0')}${'0'.repeat(56)}`
    const [gpu, speed] = pick(GPUS)
    const machine = { os: pick(OSES), gpu, cpu_cores: pick([4, 6, 8, 12, 16]), ram_gb: pick([8, 16, 16, 32]), screen: pick(SCREENS), ui_scale: pick([1, 1, 1.25, 1.5]) }
    const firstWeek = between(0, 9)
    const sessions = Array.from({ length: between(1, 8) }, (_, n) => {
      const weeksAgo = Math.max(0, firstWeek - (n === 0 ? 0 : between(0, firstWeek)))
      return session(now, hash, machine, speed, weeksAgo)
    }).sort((a, b) => a.started.localeCompare(b.started))
    for (let n = 0; n < sessions.length; n += BATCH_SIZE) {
      batches.push({
        install_hash: hash,
        // Only has to differ within the install (the primary key): the report reads `started`.
        received_at: new Date(now + n).toISOString(),
        sessions: sessions.slice(n, n + BATCH_SIZE),
      })
    }
  }
  return batches
}

export const seedSql = (batches) =>
  batches
    .map(
      ({ install_hash, received_at, sessions }) =>
        `INSERT INTO usage_batches (install_hash, received_at, sessions_json) VALUES (${[install_hash, received_at, JSON.stringify(sessions)].map(quote).join(', ')});`,
    )
    .join('\n')

export const CLEAR_SQL = "DELETE FROM usage_batches WHERE install_hash LIKE 'seed%';"

function main() {
  const clear = process.argv.includes('--clear')
  const batches = clear ? [] : seedBatches()
  const dir = mkdtempSync(join(tmpdir(), 'vm-usage-seed-'))
  const file = join(dir, 'seed.sql')
  writeFileSync(file, clear ? CLEAR_SQL : seedSql(batches))
  const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))
  const result = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'voidmech-site', '--local', '--file', file], { stdio: 'inherit' })
  rmSync(dir, { recursive: true, force: true })
  if (result.status === 0) {
    const sessions = batches.reduce((sum, batch) => sum + batch.sessions.length, 0)
    console.log(clear ? 'Removed the seeded usage batches.' : `Seeded ${sessions} usage sessions, in ${batches.length} batches, into the local database.`)
  }
  process.exit(result.status ?? 1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
