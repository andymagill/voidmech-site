import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

/**
 * A D1 stand-in over a real in-memory SQLite database (Node's `node:sqlite`)
 * with every file in `migrations/` applied, for tests whose point is the SQL
 * itself: conflicts, subqueries, deletes. D1 is SQLite, and `?1`-numbered
 * parameters bind by position here exactly as they do there.
 *
 * Only what the code under test uses: `prepare().bind()` with `run`, `all`
 * and `first`, and `batch`, which runs in one transaction like D1's.
 */
export function sqliteDb() {
  const sqlite = new DatabaseSync(':memory:')
  const dir = join(process.cwd(), 'migrations')
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(join(dir, file), 'utf8'))
  }

  type Bound = { sql: string; binds: SQLInputValue[] }

  const execute = (statement: Bound) => {
    const prepared = sqlite.prepare(statement.sql)
    if (prepared.columns().length > 0) {
      return { success: true, results: prepared.all(...statement.binds), meta: { changes: 0 } }
    }
    const { changes } = prepared.run(...statement.binds)
    return { success: true, results: [], meta: { changes: Number(changes) } }
  }

  const db = {
    prepare(sql: string) {
      const statement: Bound = { sql, binds: [] }
      const bound = {
        statement,
        bind(...binds: unknown[]) {
          // D1 takes booleans and undefined; SQLite takes neither.
          statement.binds = binds.map((value) =>
            typeof value === 'boolean' ? Number(value) : value === undefined ? null : (value as SQLInputValue),
          )
          return bound
        },
        async run() {
          return execute(statement)
        },
        async all() {
          return execute(statement)
        },
        async first() {
          return execute(statement).results[0] ?? null
        },
      }
      return bound
    },
    async batch(statements: Array<{ statement: Bound }>) {
      sqlite.exec('BEGIN')
      try {
        const results = statements.map(({ statement }) => execute(statement))
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }

  /** Runs a query directly, for a test's assertions. */
  const query = <T = Record<string, unknown>>(sql: string, ...binds: SQLInputValue[]) =>
    sqlite.prepare(sql).all(...binds) as T[]

  return { db: db as unknown as D1Database, query, sqlite }
}
