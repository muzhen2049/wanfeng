import fs from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { DATA_DIR, DB_PATH, INVITE_CODES_ENV } from './config'

fs.mkdirSync(DATA_DIR, { recursive: true })

export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_seen_at TEXT
  );

  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS my_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    about_me TEXT NOT NULL DEFAULT '',
    patterns TEXT NOT NULL DEFAULT '',
    goals TEXT NOT NULL DEFAULT '',
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS relationships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    stage TEXT NOT NULL DEFAULT 'new',
    personality TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL CHECK (mode IN ('advisor', 'practice')),
    title TEXT NOT NULL DEFAULT '',
    tone TEXT NOT NULL DEFAULT 'coach',
    relationship_id INTEGER,
    persona_json TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    report_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS content_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (user_id, content_type, content_id)
  );

  CREATE TABLE IF NOT EXISTS reflections (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, exercise_id)
  );

  CREATE TABLE IF NOT EXISTS ai_usage (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  );

  CREATE INDEX IF NOT EXISTS idx_conv_user_mode ON conversations(user_id, mode, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, id);
  CREATE INDEX IF NOT EXISTS idx_rel_user ON relationships(user_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS story_branches (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    root TEXT NOT NULL,
    version INTEGER NOT NULL,
    state TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_story_user ON story_branches(user_id, updated_at DESC);

  -- 形象诊断只保存文字结论和用户填写的结构化数据，不保存照片。
  CREATE TABLE IF NOT EXISTS style_analyses (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    summary TEXT NOT NULL DEFAULT '',
    input_json TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_style_user ON style_analyses(user_id, created_at DESC);

  -- BYOK：用户自己的模型凭据，加密后保存；照片和原始 Key 明文都不落库。
  CREATE TABLE IF NOT EXISTS user_ai_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    encrypted_key TEXT NOT NULL,
    key_hint TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT 'deepseek-flash',
    updated_at TEXT NOT NULL
  );
`)

export function nowIso(): string {
  return new Date().toISOString()
}

export function get<T = Record<string, unknown>>(sql: string, ...args: unknown[]): T | undefined {
  const stmt = db.prepare(sql)
  return stmt.get(...(args as never[])) as T | undefined
}

export function all<T = Record<string, unknown>>(sql: string, ...args: unknown[]): T[] {
  const stmt = db.prepare(sql)
  return stmt.all(...(args as never[])) as T[]
}

export function run(sql: string, ...args: unknown[]): { changes: number; lastInsertRowid: number } {
  const stmt = db.prepare(sql)
  const result = stmt.run(...(args as never[]))
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  }
}

export function getSetting(key: string): string | undefined {
  return get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value
}

export function setSetting(key: string, value: string): void {
  run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  )
}

/**
 * 邀请码：优先用 WANFENG_INVITE_CODE（支持逗号分隔多个）；
 * 不设置时首次启动生成一个，保存到 settings，重启后仍有效。
 */
export function resolveInviteCodes(): { codes: string[]; generated: string | null } {
  if (INVITE_CODES_ENV.length > 0) {
    return { codes: INVITE_CODES_ENV, generated: null }
  }
  let saved = getSetting('invite_code')
  if (!saved) {
    const a = randomBytes(3).toString('hex').toUpperCase()
    const b = randomBytes(2).toString('hex').toUpperCase()
    saved = `WF-${a}-${b}`
    setSetting('invite_code', saved)
  }
  return { codes: [saved], generated: saved }
}

/** 上海时区的日期 YYYY-MM-DD（产品面向中文用户，统一按东八区算“今天”） */
export function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function dayOfYearShanghai(): number {
  const today = todayKey()
  const start = Date.parse(`${today.slice(0, 4)}-01-01T00:00:00+08:00`)
  const now = Date.parse(`${today}T00:00:00+08:00`)
  return Math.floor((now - start) / 86_400_000) + 1
}

export function newConversationId(): string {
  return randomUUID()
}

export function getOrCreateMyProfile(userId: number): {
  about_me: string
  patterns: string
  goals: string
  updated_at: string | null
} {
  let row = get<{ about_me: string; patterns: string; goals: string; updated_at: string | null }>(
    'SELECT about_me, patterns, goals, updated_at FROM my_profiles WHERE user_id = ?',
    userId,
  )
  if (!row) {
    run(
      'INSERT INTO my_profiles (user_id, about_me, patterns, goals, updated_at) VALUES (?, ?, ?, ?, ?)',
      userId,
      '',
      '',
      '',
      nowIso(),
    )
    row = { about_me: '', patterns: '', goals: '', updated_at: nowIso() }
  }
  return row
}

export function consumeAiQuota(userId: number, limit: number): boolean {
  const day = todayKey()
  const row = get<{ count: number }>('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?', userId, day)
  const count = row?.count ?? 0
  if (count >= limit) return false
  run(
    `INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1)
     ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1`,
    userId,
    day,
  )
  return true
}

export function aiUsedToday(userId: number): number {
  return get<{ count: number }>('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?', userId, todayKey())?.count ?? 0
}

export function cleanupSessions(): void {
  run('DELETE FROM auth_sessions WHERE expires_at < ?', nowIso())
}
