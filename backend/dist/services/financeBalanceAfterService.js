import { getUserDb } from '../db/userDb.js';
import { runStatement } from '../query.js';
function ledgerKey(accountId, currency) {
    return `${accountId}\0${currency}`;
}
function compareTimeline(a, b) {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0)
        return byDate;
    const byCreated = a.created_at.localeCompare(b.created_at);
    if (byCreated !== 0)
        return byCreated;
    if (a.kind !== b.kind) {
        return a.kind === 'entry' ? -1 : 1;
    }
    return a.id - b.id;
}
/** Пересчитывает остатки после каждой операции по валютам счёта (по порядку даты и создания). */
export function recomputeFinanceBalanceAfter(db) {
    const entries = db.prepare(`
    SELECT id, kind, amount_cents, currency, account_id, date, created_at
    FROM finance_entries
  `).all();
    const transfers = db.prepare(`
    SELECT id, from_account_id, to_account_id, amount_cents, currency,
           to_amount_cents, to_currency, date, created_at
    FROM finance_transfers
  `).all();
    const timeline = [
        ...entries.map((row) => ({
            kind: 'entry',
            date: row.date,
            created_at: row.created_at,
            id: row.id,
            row,
        })),
        ...transfers.map((row) => ({
            kind: 'transfer',
            date: row.date,
            created_at: row.created_at,
            id: row.id,
            row,
        })),
    ].sort(compareTimeline);
    const balances = new Map();
    const applyDelta = (accountId, currency, delta) => {
        if (accountId == null)
            return null;
        const key = ledgerKey(accountId, currency);
        const next = (balances.get(key) ?? 0) + delta;
        balances.set(key, next);
        return next;
    };
    db.transaction(() => {
        runStatement(db, 'UPDATE finance_entries SET balance_after_cents = NULL');
        runStatement(db, 'UPDATE finance_transfers SET from_balance_after_cents = NULL, to_balance_after_cents = NULL');
        const updateEntry = db.prepare('UPDATE finance_entries SET balance_after_cents = ? WHERE id = ?');
        const updateTransfer = db.prepare('UPDATE finance_transfers SET from_balance_after_cents = ?, to_balance_after_cents = ? WHERE id = ?');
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
export function recomputeFinanceBalanceAfterForUser(userId) {
    recomputeFinanceBalanceAfter(getUserDb(userId));
}
