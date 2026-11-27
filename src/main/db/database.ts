import { app } from 'electron'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { MIGRATIONS } from './migrations'

let db: Database.Database | null = null

export function getDbPath(): string {
  return join(app.getPath('userData'), 'civilintern.sqlite')
}

/** Opens (once) and migrates the local database. Main process only. */
export function getDb(): Database.Database {
  if (db) return db
  db = new Database(getDbPath())
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}

function migrate(conn: Database.Database): void {
  const current = conn.pragma('user_version', { simple: true }) as number
  for (let i = current; i < MIGRATIONS.length; i++) {
    conn.transaction(() => {
      conn.exec(MIGRATIONS[i])
      conn.pragma(`user_version = ${i + 1}`)
    })()
  }
}

export function closeDb(): void {
  db?.close()
  db = null
}
