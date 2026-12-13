#!/usr/bin/env node
/**
 * Prints a Markdown report of the usage stats the game has sent
 * (docs/integrations/usage-stats.md).
 *
 *   node scripts/usage-report.mjs                          # local database (wrangler dev / vite preview)
 *   node scripts/usage-report.mjs --remote                 # production (voidmech-site)
 *   node scripts/usage-report.mjs --preview                # the previews' database (voidmech-site-preview)
 *   node scripts/usage-report.mjs --remote --since 30d --version 0.7.0
 *
 * Options:
 *   --since <Nd | YYYY-MM-DD>  only sessions that started since then (default: everything kept)
 *   --version <x.y.z>          only that version
 *   --include-unknown          also count versions with no release file (unknown_version = 1:
 *                              builds past a tag, `dev` builds, modified or fabricated ones).
 *                              A playtest of a branch build (0.6.0-12-g25e7a0f) needs it.
 *
 * The SQL is fixed; the options only add validated filters. It runs as one
 * read-only `wrangler d1 execute` call. Wherever one install could weigh too
 * much (a long or fabricated session), the report counts installs, or gives
 * each install the same weight, rather than counting rows.
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}$/
// The frame-rate buckets in the order of a `frames` array (src/lib/usage-summary.ts).
const FRAME_BUCKETS = ['120+', '90', '60', '50', '40', '30', '20', '10', '<10']
// The funnel: the share of installs whose sessions include each step.
const FUNNEL = [
  ['Made a ship', ['ship_made']],
  ['Launched', ['launch']],
  ['Made or loaded a world', ['world_made', 'world_loaded']],
  ['Docked', ['dock']],
]
const OUTCOMES = [
  ['lost_by', 'Ships lost, by damage type'],
  ['lost_to', 'Ships lost, by the role of the last ship to hit them (`none`: nothing hit it)'],
  ['kills', 'NPC ships destroyed, by role'],
  ['hits', "The player's hits, by weapon"],
  ['damage', "The player's damage dealt, by weapon"],
]

function fail(message) {
  console.error(`usage-report: ${message}`)
  process.exit(2)
}

function parseArgs(argv) {
  const options = { target: 'local', since: null, version: null, includeUnknown: false }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    const value = () => argv[++index] ?? fail(`${arg} needs a value`)
    if (arg === '--remote') options.target = 'remote'
    else if (arg === '--preview') options.target = 'preview'
    else if (arg === '--local') options.target = 'local'
    else if (arg === '--include-unknown') options.includeUnknown = true
    else if (arg === '--since') options.since = sinceDate(value())
    else if (arg === '--version') {
      options.version = value()
      if (!VERSION_PATTERN.test(options.version)) fail(`not a version: ${options.version}`)
    } else if (arg === '--help' || arg === '-h') {
      console.log('node scripts/usage-report.mjs [--remote | --preview] [--since 30d | YYYY-MM-DD] [--version x.y.z] [--include-unknown]')
      console.log('  --include-unknown  also count versions with no release file, such as a branch build (0.6.0-12-g25e7a0f)')
      process.exit(0)
    } else fail(`unknown option ${arg}`)
  }
  return options
}

/** `30d` or `2026-11-01` as the ISO time the window starts. */
function sinceDate(text) {
  const days = /^(\d{1,4})d$/.exec(text)
  if (days) return new Date(Date.now() - Number(days[1]) * 86_400_000).toISOString()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))) return `${text}T00:00:00.000Z`
  fail(`--since takes a number of days (30d) or a date (YYYY-MM-DD), not ${text}`)
}

/**
 * The members of a stored session that the queries read as columns. The rest
 * (the maps) are read from `payload_json`, the whole session.
 */
const SESSION_COLUMNS = [
  'version', 'unknown_version', 'started', 'duration_s',
  'os', 'gpu', 'cpu_cores', 'ram_gb', 'screen', 'ui_scale',
]

/**
 * One row per session. `usage_batches` holds one row per request, with its
 * sessions as a JSON array (`storedSession` in src/lib/endpoints/usage.ts).
 * Kept short: every query repeats it, and Windows caps a command line at
 * 32,767 characters.
 */
const SESSIONS = `SELECT install_hash, j.value AS payload_json, ${SESSION_COLUMNS.map(
  (name) => `j.value->>'${name}' AS ${name}`,
).join(', ')} FROM usage_batches, json_each(sessions_json) j`

/** The WHERE clause every query shares. Values are validated above, then quoted. */
export function filterClause({ since, version, includeUnknown }) {
  const quote = (text) => `'${text.replaceAll("'", "''")}'`
  const clauses = []
  if (!includeUnknown) clauses.push('unknown_version = 0')
  if (since) clauses.push(`started >= ${quote(since)}`)
  if (version) clauses.push(`version = ${quote(version)}`)
  return clauses.length ? clauses.join(' AND ') : '1 = 1'
}

/** Every query, in report order, each selecting from `s`, the filtered sessions. */
export function queries(where) {
  const s = `(SELECT * FROM (${SESSIONS}) WHERE ${where})`
  // Each install's share of its frame time in each bucket, so every install weighs the same.
  const installShares = (groupBy) => `
    WITH per AS (
      SELECT u.install_hash, ${groupBy} AS grp, CAST(b.key AS INTEGER) AS bucket, SUM(b.value) AS seconds
      FROM ${s} u, json_each(u.payload_json, '$.frames') f, json_each(f.value) b
      GROUP BY u.install_hash, grp, bucket
    ),
    totals AS (SELECT install_hash, grp, SUM(seconds) AS total FROM per GROUP BY install_hash, grp HAVING total > 0)
    SELECT per.grp AS grp, per.bucket AS bucket, per.install_hash AS install_hash, per.seconds * 1.0 / totals.total AS share
    FROM per JOIN totals USING (install_hash, grp)`
  const frameTable = (groupBy, limit) => `
    WITH shares AS (${installShares(groupBy)}),
    installs AS (SELECT grp, COUNT(DISTINCT install_hash) AS n FROM shares GROUP BY grp)
    SELECT shares.grp AS grp, installs.n AS installs,
      ${FRAME_BUCKETS.map((_, index) => `ROUND(100.0 * SUM(CASE WHEN bucket = ${index} THEN share ELSE 0 END) / installs.n, 1) AS b${index}`).join(',\n      ')}
    FROM shares JOIN installs USING (grp)
    GROUP BY shares.grp ORDER BY installs DESC, shares.grp LIMIT ${limit}`

  const mapTotals = (path) => `
    SELECT m.key AS key, SUM(m.value) AS total,
      COUNT(DISTINCT CASE WHEN m.value > 0 THEN u.install_hash END) AS installs,
      SUM(CASE WHEN m.value > 0 THEN 1 ELSE 0 END) AS sessions
    FROM ${s} u, json_each(u.payload_json, '${path}') m
    GROUP BY m.key ORDER BY total DESC, m.key LIMIT 40`

  return {
    overview: `
      SELECT COUNT(DISTINCT install_hash) AS installs, COUNT(*) AS sessions,
        ROUND(SUM(duration_s) / 3600.0, 1) AS hours, MIN(started) AS first, MAX(started) AS last
      FROM ${s}`,
    cohorts: `
      WITH weeks AS (SELECT install_hash, date(substr(started, 1, 10), 'weekday 0', '-6 days') AS week FROM ${s}),
      firsts AS (SELECT install_hash, MIN(week) AS cohort FROM weeks GROUP BY install_hash),
      active AS (
        SELECT DISTINCT weeks.install_hash, firsts.cohort,
          CAST(ROUND((julianday(weeks.week) - julianday(firsts.cohort)) / 7) AS INTEGER) AS later
        FROM weeks JOIN firsts USING (install_hash)
      )
      SELECT cohort, COUNT(DISTINCT install_hash) AS installs,
        ${[1, 2, 3, 4].map((k) => `COUNT(DISTINCT CASE WHEN later = ${k} THEN install_hash END) AS w${k}`).join(', ')},
        COUNT(DISTINCT CASE WHEN later >= 5 THEN install_hash END) AS w5
      FROM active GROUP BY cohort ORDER BY cohort`,
    sessionsPerInstall: `
      WITH per AS (SELECT install_hash, COUNT(*) AS n FROM ${s} GROUP BY install_hash)
      SELECT CASE WHEN n >= 20 THEN '20+' WHEN n >= 10 THEN '10-19' WHEN n >= 5 THEN '5-9' WHEN n >= 2 THEN '2-4' ELSE '1' END AS sessions,
        COUNT(*) AS installs, MIN(n) AS sort
      FROM per GROUP BY 1 ORDER BY sort`,
    versions: `
      SELECT version, unknown_version AS unknown, COUNT(DISTINCT install_hash) AS installs, COUNT(*) AS sessions
      FROM ${s} GROUP BY version, unknown_version ORDER BY MAX(started) DESC LIMIT 30`,
    ...Object.fromEntries(
      [
        ['os', 'os'],
        ['gpu', 'gpu'],
        ['ram', 'ram_gb'],
        ['cores', 'cpu_cores'],
        ['screen', 'screen'],
        ['scale', 'ui_scale'],
      ].map(([name, column]) => [
        name,
        `SELECT COALESCE(CAST(${column} AS TEXT), '(not sent)') AS value, COUNT(DISTINCT install_hash) AS installs
         FROM ${s} GROUP BY ${column} ORDER BY installs DESC, value LIMIT 20`,
      ]),
    ),
    framesByMode: frameTable("f.key", 20),
    framesByGpu: frameTable("COALESCE(u.gpu, '(not sent)')", 20),
    loads: `
      SELECT l.key AS kind, COUNT(DISTINCT u.install_hash) AS installs,
        SUM(json_extract(l.value, '$.count')) AS loads,
        ROUND(SUM(json_extract(l.value, '$.total_ms')) * 1.0 / NULLIF(SUM(json_extract(l.value, '$.count')), 0)) AS mean_ms,
        MAX(json_extract(l.value, '$.max_ms')) AS longest_ms
      FROM ${s} u, json_each(u.payload_json, '$.loads') l
      GROUP BY l.key ORDER BY loads DESC`,
    modes: `
      WITH total AS (SELECT COUNT(*) AS sessions FROM ${s})
      SELECT m.key AS mode, COUNT(DISTINCT u.install_hash) AS installs, ROUND(SUM(m.value) / 3600.0, 1) AS hours,
        ROUND(SUM(m.value) / 60.0 / (SELECT sessions FROM total), 1) AS minutes_per_session
      FROM ${s} u, json_each(u.payload_json, '$.modes') m
      GROUP BY m.key ORDER BY hours DESC`,
    use: `
      WITH total AS (SELECT COUNT(*) AS sessions, COUNT(DISTINCT install_hash) AS installs FROM ${s})
      SELECT m.key AS feature,
        COUNT(DISTINCT CASE WHEN m.value > 0 THEN u.install_hash END) AS installs,
        ROUND(100.0 * COUNT(DISTINCT CASE WHEN m.value > 0 THEN u.install_hash END) / (SELECT installs FROM total), 1) AS install_share,
        ROUND(SUM(m.value) * 1.0 / (SELECT sessions FROM total), 2) AS per_session
      FROM ${s} u, json_each(u.payload_json, '$.use') m
      GROUP BY m.key ORDER BY installs DESC, m.key`,
    funnel: `
      WITH total AS (SELECT COUNT(DISTINCT install_hash) AS installs FROM ${s})
      SELECT ${FUNNEL.map(
        ([, keys], index) => `COUNT(DISTINCT CASE WHEN m.key IN (${keys.map((key) => `'${key}'`).join(', ')}) AND m.value > 0 THEN u.install_hash END) AS step${index}`,
      ).join(', ')}, (SELECT installs FROM total) AS installs
      FROM ${s} u LEFT JOIN json_each(u.payload_json, '$.use') m`,
    blocks: mapTotals('$.blocks'),
    ...Object.fromEntries(OUTCOMES.map(([name]) => [`outcome_${name}`, mapTotals(`$.outcomes.${name}`)])),
  }
}

function runWrangler(target, sql) {
  const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))
  const location = {
    local: ['voidmech-site', '--local'],
    remote: ['voidmech-site', '--remote'],
    preview: ['voidmech-site-preview', '--remote', '--config', 'wrangler.preview-migrations.jsonc'],
  }[target]
  // No shell: the SQL goes to wrangler as one argument, whatever it contains.
  const result = spawnSync(process.execPath, [wrangler, 'd1', 'execute', ...location, '--json', '--command', sql], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr)
    fail(`wrangler d1 execute failed (${target})`)
  }
  return JSON.parse(result.stdout)
}

const percent = (part, whole) => (whole ? `${((100 * part) / whole).toFixed(1)}%` : '-')
const cell = (value) => (value === null || value === undefined ? '' : String(value).replaceAll('|', '\\|'))

function table(headings, rows) {
  if (rows.length === 0) return '_Nothing yet._\n'
  return [
    `| ${headings.join(' | ')} |`,
    `| ${headings.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n') + '\n'
}

function render(results, options) {
  const out = []
  const section = (title, body) => out.push(`## ${title}\n\n${body}`)
  const overview = results.overview[0] ?? {}

  const filters = [
    options.since ? `since ${options.since.slice(0, 10)}` : 'everything kept',
    options.version ? `version ${options.version}` : 'every version',
    options.includeUnknown ? 'including unknown versions' : 'released versions only',
  ]
  out.push(`# VoidMech usage stats\n\n${options.target} database; ${filters.join(', ')}. Generated ${new Date().toISOString().slice(0, 16)}Z.\n`)

  section(
    'Installs and sessions',
    table(
      ['Installs', 'Sessions', 'Sessions per install', 'Hours played', 'First session', 'Last session'],
      [[
        overview.installs ?? 0,
        overview.sessions ?? 0,
        overview.installs ? (overview.sessions / overview.installs).toFixed(1) : '-',
        overview.hours ?? 0,
        overview.first?.slice(0, 13).replace('T', ' ') ?? '',
        overview.last?.slice(0, 13).replace('T', ' ') ?? '',
      ]],
    ) +
      '\n' +
      table(['Sessions', 'Installs'], results.sessionsPerInstall.map((row) => [row.sessions, row.installs])),
  )

  section(
    'Returns, by the week first seen',
    'The share of each week\'s new installs with a session 1, 2, 3, 4 and 5 or more weeks later. Weeks start on Monday (UTC); recent weeks have not had the time to return yet.\n\n' +
      table(
        ['First seen (week of)', 'Installs', '+1 week', '+2 weeks', '+3 weeks', '+4 weeks', '+5 or more'],
        results.cohorts.map((row) => [
          row.cohort,
          row.installs,
          ...['w1', 'w2', 'w3', 'w4', 'w5'].map((week) => percent(row[week], row.installs)),
        ]),
      ),
  )

  section(
    'Versions',
    table(
      ['Version', 'Installs', 'Sessions'],
      results.versions.map((row) => [row.unknown ? `${row.version} (unknown)` : row.version, row.installs, row.sessions]),
    ),
  )

  const machine = [
    ['os', 'OS'],
    ['gpu', 'GPU'],
    ['ram', 'RAM (GB band)'],
    ['cores', 'CPU cores'],
    ['screen', 'Screen'],
    ['scale', 'UI scale'],
  ]
  section(
    'Machines',
    'Installs per value (an install that changed machines counts under each).\n\n' +
      machine
        .map(([name, title]) => `### ${title}\n\n${table([title, 'Installs', 'Share'], results[name].map((row) => [row.value, row.installs, percent(row.installs, overview.installs)]))}`)
        .join('\n'),
  )

  const frameRows = (rows) => rows.map((row) => [row.grp, row.installs, ...FRAME_BUCKETS.map((_, index) => `${row[`b${index}`]}%`)])
  const bucketHeadings = FRAME_BUCKETS.map((bucket) => `${bucket} fps`)
  section(
    'Frame rate',
    'The share of focused play time spent at each frame rate, averaged over installs (each install weighs the same). A bucket holds the time from its rate up to the next one.\n\n' +
      `### By mode\n\n${table(['Mode', 'Installs', ...bucketHeadings], frameRows(results.framesByMode))}\n` +
      `### By GPU, all modes\n\n${table(['GPU', 'Installs', ...bucketHeadings], frameRows(results.framesByGpu))}`,
  )

  section(
    'Load times',
    table(
      ['Load', 'Installs', 'Loads', 'Mean', 'Longest'],
      results.loads.map((row) => [row.kind, row.installs, row.loads, `${row.mean_ms ?? '-'} ms`, `${row.longest_ms} ms`]),
    ),
  )

  section(
    'Time per mode',
    table(
      ['Mode', 'Installs', 'Hours', 'Minutes per session'],
      results.modes.map((row) => [row.mode, row.installs, row.hours, row.minutes_per_session]),
    ),
  )

  const funnel = results.funnel[0] ?? {}
  section(
    'Feature use and the funnel',
    '### The funnel\n\nThe share of installs whose sessions include each step (not a sequence: each is counted on its own).\n\n' +
      table(
        ['Step', 'Installs', 'Share'],
        [['Played', funnel.installs ?? 0, percent(funnel.installs, funnel.installs)]].concat(
          FUNNEL.map(([title], index) => [title, funnel[`step${index}`] ?? 0, percent(funnel[`step${index}`], funnel.installs)]),
        ),
      ) +
      '\n### Feature use\n\n' +
      table(
        ['Feature', 'Installs', 'Share of installs', 'Per session'],
        results.use.map((row) => [row.feature, row.installs, `${row.install_share}%`, row.per_session]),
      ) +
      '\n### Blocks placed\n\n' +
      table(['Block', 'Placed', 'Installs'], results.blocks.map((row) => [row.key, row.total, row.installs])),
  )

  section(
    'Flight outcomes',
    OUTCOMES.map(
      ([name, title]) =>
        `### ${title}\n\n${table(['Key', 'Total', 'Installs', 'Sessions'], results[`outcome_${name}`].map((row) => [row.key, row.total, row.installs, row.sessions]))}`,
    ).join('\n'),
  )

  return out.join('\n')
}

function main() {
  const options = parseArgs(process.argv.slice(2))
  const named = Object.entries(queries(filterClause(options)))
  const sql = named.map(([, text]) => text.trim()).join(';\n')
  const answers = runWrangler(options.target, sql)
  if (!Array.isArray(answers) || answers.length !== named.length) fail('wrangler returned an unexpected result')
  const results = Object.fromEntries(named.map(([name], index) => [name, answers[index].results ?? []]))
  process.stdout.write(render(results, options))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
