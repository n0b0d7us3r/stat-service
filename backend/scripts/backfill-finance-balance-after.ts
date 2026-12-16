/**
 * Заполняет balance_after_cents у операций и переводов для всех пользователей.
 *
 * Запуск из каталога backend:
 *   DATA_DIR=./data npx tsx scripts/backfill-finance-balance-after.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { DATA_DIR, USERS_DIR } from '../src/config.js';
import { applyUserDataSchema } from '../src/schema/userSchema.js';
import { recomputeFinanceBalanceAfter } from '../src/services/financeBalanceAfterService.js';

function isSqliteDatabase(filePath: string): boolean {
  let fd: number | undefined;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    return buf.toString('utf8', 0, 15) === 'SQLite format 3';
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }
}

function userIdsFromDataDir(): number[] {
  if (!fs.existsSync(USERS_DIR)) {
    return [];
  }
  return fs.readdirSync(USERS_DIR)
    .map((name) => {
      const match = /^(\d+)\.sqlite$/.exec(name);
      return match ? Number(match[1]) : NaN;
    })
    .filter((id) => Number.isInteger(id) && id > 0)
    .sort((a, b) => a - b);
}

function main(): void {
  const ids = userIdsFromDataDir();
  if (ids.length === 0) {
    console.log(`No user databases in ${USERS_DIR} (DATA_DIR=${DATA_DIR})`);
    return;
  }

  let ok = 0;
  let failed = 0;

  for (const userId of ids) {
    const dbPath = path.join(USERS_DIR, `${userId}.sqlite`);
    if (!isSqliteDatabase(dbPath)) {
      console.warn(`User ${userId}: skip ${dbPath} (not a SQLite database)`);
      failed += 1;
      continue;
    }

    try {
      const db = new Database(dbPath);
      db.pragma('journal_mode = WAL');
      applyUserDataSchema(db);
      recomputeFinanceBalanceAfter(db);
      db.close();
      console.log(`User ${userId}: balance after recalculated`);
      ok += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`User ${userId}: failed — ${message}`);
      failed += 1;
    }
  }

  console.log(`Done. OK: ${ok}, skipped/failed: ${failed}.`);
}

main();