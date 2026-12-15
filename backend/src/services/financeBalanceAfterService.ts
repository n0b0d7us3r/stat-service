import type Database from 'better-sqlite3';
import { getUserDb } from '../db/userDb.js';
import { runStatement } from '../query.js';

type EntryLedgerRow = {
  id: number;
  kind: 'income' | 'expense';
  amount_cents: number;
  currency: string;
  account_id: number | null;
  date: string;
  created_at: string;
};

type TransferLedgerRow = {
  id: number;
  from_account_id: number | null;
  to_account_id: number | null;
  amount_cents: number;
  currency: string;
  to_amount_cents: number;
  to_currency: string;
  date: string;
  created_at: string;
};

type TimelineEvent =
  | { kind: 'entry'; date: string; created_at: string; id: number; row: EntryLedgerRow }
  | { kind: 'transfer'; date: string; created_at: string; id: number; row: TransferLedgerRow };

function ledgerKey(accountId: number, currency: string): string {
  return `${accountId}\0${currency}`;
}

function compareTimeline(a: TimelineEvent, b: TimelineEvent): number {
  const byDate = a.date.localeCompare(b.date);
  if (byDate !== 0) return byDate;
  const byCreated = a.created_at.localeCompare(b.created_at);
  if (byCreated !== 0) return byCreated;
  if (a.kind !== b.kind) {
    return a.kind === 'entry' ? -1 : 1;
  }
  return a.id - b.id;
}

/** Пересчитывает остатки после каждой операции по валютам счёта (по порядку даты и создания). */
export function recomputeFinanceBalanceAfter(db: Database.Database): void {
  const entries = db.prepare(`
    SELECT id, kind, amount_cents, currency, account_id, date, created_at
    FROM finance_entries
  `).all() as EntryLedgerRow[];

  const transfers = db.prepare(`
    SELECT id, from_account_id, to_account_id, amount_cents, currency,
           to_amount_cents, to_currency, date, created_at
    FROM finance_transfers
  `).all() as TransferLedgerRow[];

  const timeline: TimelineEvent[] = [
    ...entries.map((row) => ({
      kind: 'entry' as const,
      date: row.date,
      created_at: row.created_at,
      id: row.id,
      row,
    })),
    ...transfers.map((row) => ({
      kind: 'transfer' as const,
      date: row.date,
      created_at: row.created_at,
      id: row.id,
      row,
    })),
  ].sort(compareTimeline);

  const balances = new Map<string, number>();

  const applyDelta = (accountId: number | null, currency: string, delta: number): number | null => {
    if (accountId == null) return null;
    const key = ledgerKey(accountId, currency);
    const next = (balances.get(key) ?? 0) + delta;
    balances.set(key, next);
    return next;
  };

  db.transaction(() => {
    runStatement(db, 'UPDATE finance_entries SET balance_after_cents = NULL');
    runStatement(db, 'UPDATE finance_transfers SET from_balance_after_cents = NULL, to_balance_after_cents = NULL');

    const updateEntry = db.prepare('UPDATE finance_entries SET balance_after_cents = ? WHERE id = ?');
    const updateTransfer = db.prepare(
      'UPDATE finance_transfers SET from_balance_after_cents = ?, to_balance_after_cents = ? WHERE id = ?',
    );

    for (const event of timeline) {
      if (event.kind === 'entry') {
        const { row } = event;
        if (row.account_id == null) {
          updateEntry.run(null, row.id);
          continue;
        }
        const delta = row.kind === 'income' ? row.amount_cents : -row.amount_cents;
        const after = applyDelta(row.account_id, row.currency, delta);
        updateEntry.run(after, row.id);
        continue;
      }

      const { row } = event;
      const fromAfter = applyDelta(row.from_account_id, row.currency, -row.amount_cents);
      const toAfter = applyDelta(row.to_account_id, row.to_currency, row.to_amount_cents);
      updateTransfer.run(fromAfter, toAfter, row.id);
    }
  })();
}

export function recomputeFinanceBalanceAfterForUser(userId: number): void {
  recomputeFinanceBalanceAfter(getUserDb(userId));
}