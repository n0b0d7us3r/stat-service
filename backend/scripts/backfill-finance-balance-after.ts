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

  for (const userId of ids) {
    const dbPath = path.join(USERS_DIR, `${userId}.sqlite`);
    const db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    applyUserDataSchema(db);
    recomputeFinanceBalanceAfter(db);
    db.close();
    console.log(`User ${userId}: balance after recalculated`);
  }

  console.log(`Done. Processed ${ids.length} user(s).`);
}

main();