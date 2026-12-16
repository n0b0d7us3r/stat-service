docker exec stat-api node --input-type=module -e '
import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { applyUserDataSchema } from "/app/dist/schema/userSchema.js";
import { recomputeFinanceBalanceAfter } from "/app/dist/services/financeBalanceAfterService.js";
const dir = "/data/users";
for (const name of fs.readdirSync(dir)) {
  const m = /^(\d+)\.sqlite$/.exec(name);
  if (!m) continue;
  const p = path.join(dir, name);
  const h = Buffer.alloc(16);
  const fd = fs.openSync(p, "r");
  fs.readSync(fd, h, 0, 16, 0);
  fs.closeSync(fd);
  if (h.toString("utf8", 0, 15) !== "SQLite format 3") {
    console.warn("skip", p, "not sqlite");
    continue;
  }
  const db = new Database(p);
  db.pragma("journal_mode = WAL");
  applyUserDataSchema(db);
  recomputeFinanceBalanceAfter(db);
  db.close();
  console.log("User", m[1], "ok");
}
'
