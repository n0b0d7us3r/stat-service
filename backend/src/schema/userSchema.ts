import type Database from 'better-sqlite3';

function getSchemaVersion(db: Database.Database): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER NOT NULL
    )
  `);

  const row = db.prepare('SELECT version FROM schema_version LIMIT 1').get() as { version: number } | undefined;
  return row?.version ?? 0;
}

function setSchemaVersion(db: Database.Database, version: number): void {
  db.exec('DELETE FROM schema_version');
  db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(version);
}

function columnExists(db: Database.Database, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.some((row) => row.name === column);
}

function migrateToV1(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL DEFAULT '',
      password_salt TEXT NOT NULL DEFAULT '',
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
}

function migrateToV2(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS marked_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      UNIQUE (project_id, date)
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_marked_days_project_id ON marked_days(project_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_marked_days_date ON marked_days(date)');
}

function migrateToV3(db: Database.Database): void {
  if (!columnExists(db, 'users', 'is_admin')) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0');
  }
}

function migrateToV4(db: Database.Database): void {
  if (!columnExists(db, 'projects', 'project_type')) {
    db.exec("ALTER TABLE projects ADD COLUMN project_type TEXT NOT NULL DEFAULT 'calendar'");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS day_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      UNIQUE (project_id, date)
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_day_notes_project_id ON day_notes(project_id)');
}

function migrateToV5(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      streak_days INTEGER NOT NULL,
      project_type TEXT NOT NULL DEFAULT 'calendar'
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      achievement_id INTEGER NOT NULL,
      earned_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
      UNIQUE (user_id, achievement_id)
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON user_achievements(user_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_user_achievements_achievement_id ON user_achievements(achievement_id)');
}

function migrateToV6(db: Database.Database): void {
  if (!columnExists(db, 'projects', 'is_mutable')) {
    db.exec('ALTER TABLE projects ADD COLUMN is_mutable INTEGER NOT NULL DEFAULT 0');
  }
}

function migrateToV7(db: Database.Database): void {
  if (!columnExists(db, 'achievements', 'criteria_type')) {
    db.exec("ALTER TABLE achievements ADD COLUMN criteria_type TEXT NOT NULL DEFAULT 'streak'");
  }
}

function migrateToV8(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS goal_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      UNIQUE (project_id, date)
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_goal_days_project_id ON goal_days(project_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_goal_days_date ON goal_days(date)');
}

function migrateToV9(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 4),
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS task_tags (
      task_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (task_id, tag_id),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_task_tags_tag_id ON task_tags(tag_id)');
}

function migrateToV10(db: Database.Database): void {
  if (!columnExists(db, 'tasks', 'description')) {
    db.exec("ALTER TABLE tasks ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  }
}

function migrateToV11(db: Database.Database): void {
  if (!columnExists(db, 'tasks', 'due_date')) {
    db.exec('ALTER TABLE tasks ADD COLUMN due_date TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date)');
}

function migrateToV12(db: Database.Database): void {
  if (!columnExists(db, 'tasks', 'archived')) {
    db.exec('ALTER TABLE tasks ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_archived ON tasks(archived)');
}

function migrateToV13(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  if (!columnExists(db, 'tasks', 'folder_id')) {
    db.exec('ALTER TABLE tasks ADD COLUMN folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_folder_id ON tasks(folder_id)');
}

function migrateToV14(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      category_id INTEGER REFERENCES finance_categories(id) ON DELETE SET NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec('CREATE INDEX IF NOT EXISTS idx_finance_entries_date ON finance_entries(date)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_finance_entries_category_id ON finance_entries(category_id)');
}

function migrateToV15(db: Database.Database): void {
  if (!columnExists(db, 'finance_categories', 'kind')) {
    db.exec(
      "ALTER TABLE finance_categories ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('income', 'expense'))",
    );
  }
  if (!columnExists(db, 'finance_categories', 'icon')) {
    db.exec("ALTER TABLE finance_categories ADD COLUMN icon TEXT NOT NULL DEFAULT 'list'");
  }
  if (!columnExists(db, 'finance_entries', 'currency')) {
    db.exec("ALTER TABLE finance_entries ADD COLUMN currency TEXT NOT NULL DEFAULT 'BYN'");
  }
}

function migrateToV16(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'card',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  if (!columnExists(db, 'finance_entries', 'account_id')) {
    db.exec('ALTER TABLE finance_entries ADD COLUMN account_id INTEGER REFERENCES finance_accounts(id) ON DELETE SET NULL');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_finance_entries_account_id ON finance_entries(account_id)');
}

function migrateToV17(db: Database.Database): void {
  if (!columnExists(db, 'finance_entries', 'rate')) {
    db.exec('ALTER TABLE finance_entries ADD COLUMN rate REAL');
  }
  if (!columnExists(db, 'finance_entries', 'rate_currency')) {
    db.exec('ALTER TABLE finance_entries ADD COLUMN rate_currency TEXT');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);
}

function migrateToV19(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account_id INTEGER REFERENCES finance_accounts(id) ON DELETE SET NULL,
      to_account_id INTEGER REFERENCES finance_accounts(id) ON DELETE SET NULL,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      currency TEXT NOT NULL,
      to_amount_cents INTEGER NOT NULL CHECK (to_amount_cents > 0),
      to_currency TEXT NOT NULL,
      rate REAL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  db.exec('CREATE INDEX IF NOT EXISTS idx_finance_transfers_date ON finance_transfers(date)');
}

function migrateToV20(db: Database.Database): void {
  if (!columnExists(db, 'finance_transfers', 'fee_cents')) {
    db.exec('ALTER TABLE finance_transfers ADD COLUMN fee_cents INTEGER NOT NULL DEFAULT 0');
  }
}

function migrateToV21(db: Database.Database): void {
  if (!columnExists(db, 'finance_accounts', 'archived')) {
    db.exec('ALTER TABLE finance_accounts ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))');
  }
}

function migrateToV22(db: Database.Database): void {
  if (!columnExists(db, 'finance_entries', 'balance_after_cents')) {
    db.exec('ALTER TABLE finance_entries ADD COLUMN balance_after_cents INTEGER');
  }
  if (!columnExists(db, 'finance_transfers', 'from_balance_after_cents')) {
    db.exec('ALTER TABLE finance_transfers ADD COLUMN from_balance_after_cents INTEGER');
  }
  if (!columnExists(db, 'finance_transfers', 'to_balance_after_cents')) {
    db.exec('ALTER TABLE finance_transfers ADD COLUMN to_balance_after_cents INTEGER');
  }
}

function migrateToV18(db: Database.Database): void {
  if (!columnExists(db, 'finance_entries', 'rate_mode')) {
    db.exec("ALTER TABLE finance_entries ADD COLUMN rate_mode TEXT NOT NULL DEFAULT 'fixed'");
  }
}

export function applyUserDataSchema(db: Database.Database): void {
  let version = getSchemaVersion(db);

  if (version < 1) {
    migrateToV1(db);
    version = 1;
    setSchemaVersion(db, version);
  }

  if (version < 2) {
    migrateToV2(db);
    version = 2;
    setSchemaVersion(db, version);
  }

  if (version < 3) {
    migrateToV3(db);
    version = 3;
    setSchemaVersion(db, version);
  }

  if (version < 4) {
    migrateToV4(db);
    version = 4;
    setSchemaVersion(db, version);
  }

  if (version < 5) {
    migrateToV5(db);
    version = 5;
    setSchemaVersion(db, version);
  }

  if (version < 6) {
    migrateToV6(db);
    version = 6;
    setSchemaVersion(db, version);
  }

  if (version < 7) {
    migrateToV7(db);
    version = 7;
    setSchemaVersion(db, version);
  }

  if (version < 8) {
    migrateToV8(db);
    version = 8;
    setSchemaVersion(db, version);
  }

  if (version < 9) {
    migrateToV9(db);
    version = 9;
    setSchemaVersion(db, version);
  }

  if (version < 10) {
    migrateToV10(db);
    version = 10;
    setSchemaVersion(db, version);
  }

  if (version < 11) {
    migrateToV11(db);
    version = 11;
    setSchemaVersion(db, version);
  }

  if (version < 12) {
    migrateToV12(db);
    version = 12;
    setSchemaVersion(db, version);
  }

  if (version < 13) {
    migrateToV13(db);
    version = 13;
    setSchemaVersion(db, version);
  }

  if (version < 14) {
    migrateToV14(db);
    version = 14;
    setSchemaVersion(db, version);
  }

  if (version < 15) {
    migrateToV15(db);
    version = 15;
    setSchemaVersion(db, version);
  }

  if (version < 16) {
    migrateToV16(db);
    version = 16;
    setSchemaVersion(db, version);
  }

  if (version < 17) {
    migrateToV17(db);
    version = 17;
    setSchemaVersion(db, version);
  }

  if (version < 18) {
    migrateToV18(db);
    version = 18;
    setSchemaVersion(db, version);
  }

  if (version < 19) {
    migrateToV19(db);
    version = 19;
    setSchemaVersion(db, version);
  }

  if (version < 20) {
    migrateToV20(db);
    version = 20;
    setSchemaVersion(db, version);
  }

  if (version < 21) {
    migrateToV21(db);
    version = 21;
    setSchemaVersion(db, version);
  }

  if (version < 22) {
    migrateToV22(db);
    version = 22;
    setSchemaVersion(db, version);
  }
}

export function ensureOwnerUserRow(
  db: Database.Database,
  userId: number,
  email: string,
  isAdmin: boolean,
): void {
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (existing) {
    return;
  }

  db.prepare(
    'INSERT INTO users (id, email, password_hash, password_salt, is_admin) VALUES (?, ?, ?, ?, ?)',
  ).run(userId, email, '', '', isAdmin ? 1 : 0);
}
