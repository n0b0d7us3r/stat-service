import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Modal } from './Modal';
import { FinanceIconBadge } from './FinanceIconBadge';
import { dateLocaleTag, t } from '../i18n';
import type { FinanceAccount, FinanceTransfer } from '../types';
import { parseLocalDate } from '../utils/date';
import { formatMoney, formatSignedMoney, formatTransferRateQuote } from '../utils/finance';
import { TRANSFER_ICON } from '../utils/financeIcons';

export const TRANSFER_COLOR = '#0a84ff';

interface FinanceTransferDetailsModalProps {
  transfer: FinanceTransfer;
  fromAccount: FinanceAccount | undefined;
  toAccount: FinanceAccount | undefined;
  deleting: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function transferAmountLabel(transfer: FinanceTransfer): string {
  const sent = formatMoney(transfer.amount_cents, transfer.currency);
  if (transfer.currency === transfer.to_currency && transfer.amount_cents === transfer.to_amount_cents) return sent;
  return `${sent} → ${formatMoney(transfer.to_amount_cents, transfer.to_currency)}`;
}

export type TransferListAmount = {
  text: string;
  kind: 'income' | 'expense' | null;
};

/** Сумма перевода в списке операций с учётом выбранного счёта. */
export function transferBalanceAfterForAccount(
  transfer: FinanceTransfer,
  accountId: number | null,
): { cents: number; currency: string } | null {
  if (accountId == null) return null;
  if (transfer.to_account_id === accountId && transfer.to_balance_after_cents != null) {
    return { cents: transfer.to_balance_after_cents, currency: transfer.to_currency };
  }
  if (transfer.from_account_id === accountId && transfer.from_balance_after_cents != null) {
    return { cents: transfer.from_balance_after_cents, currency: transfer.currency };
  }
  return null;
}

export function transferListAmount(
  transfer: FinanceTransfer,
  accountId: number | null,
): TransferListAmount {
  if (accountId != null) {
    if (transfer.to_account_id === accountId) {
      return {
        text: `+${formatMoney(transfer.to_amount_cents, transfer.to_currency)}`,
        kind: 'income',
      };
    }
    if (transfer.from_account_id === accountId) {
      return {
        text: `−${formatMoney(transfer.amount_cents, transfer.currency)}`,
        kind: 'expense',
      };
    }
  }

  return { text: transferAmountLabel(transfer), kind: null };
}

function AccountChip({ account }: { account: FinanceAccount | undefined }) {
  if (!account) return <>{t('financeNoAccount')}</>;
  return (
    <span className="finance-details-chip">
      <FinanceIconBadge icon={account.icon} color={account.color} size="sm" />
      {account.name}
    </span>
  );
}

export function FinanceTransferDetailsModal({
  transfer,
  fromAccount,
  toAccount,
  deleting,
  onClose,
  onEdit,
  onDelete,
}: FinanceTransferDetailsModalProps) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <Modal
        title={t('financeDeleteTransferTitle')}
        isOpen
        onClose={() => setConfirming(false)}
        className="glass-modal"
      >
        <p className="finance-modal-hint">
          {t('financeDeleteTransferConfirm', { amount: transferAmountLabel(transfer) })}
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="modal-action-cancel finance-details-delete is-confirming"
            disabled={deleting}
            onClick={onDelete}
          >
            {deleting ? t('deleting') : t('delete')}
          </button>
          <button
            type="button"
            className="modal-action-cancel"
            disabled={deleting}
            onClick={() => setConfirming(false)}
          >
            {t('cancel')}
          </button>
        </div>
      </Modal>
    );
  }

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    { label: t('financeType'), value: t('financeTransferOne') },
    { label: t('financeTransferFrom'), value: <AccountChip account={fromAccount} /> },
    { label: t('financeTransferTo'), value: <AccountChip account={toAccount} /> },
  ];

  if (transfer.currency !== transfer.to_currency || transfer.amount_cents !== transfer.to_amount_cents) {
    rows.push({ label: t('financeTransferReceived'), value: formatMoney(transfer.to_amount_cents, transfer.to_currency) });
  }
  if (transfer.fee_cents > 0) {
    rows.push({ label: t('financeTransferFee'), value: formatMoney(transfer.fee_cents, transfer.currency) });
  }
  if (transfer.rate) {
    rows.push({ label: t('financeRate'), value: formatTransferRateQuote(transfer.currency, transfer.to_currency, transfer.rate) });
  }

  rows.push({
    label: t('financeDate'),
    value: parseLocalDate(transfer.date).toLocaleDateString(dateLocaleTag, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  });

  if (transfer.note) {
    rows.push({ label: t('financeNote'), value: transfer.note });
  }

  if (transfer.from_balance_after_cents != null && fromAccount) {
    rows.push({
      label: t('financeBalanceAfterAccount', { account: fromAccount.name }),
      value: formatSignedMoney(transfer.from_balance_after_cents, transfer.currency),
    });
  }
  if (transfer.to_balance_after_cents != null && toAccount) {
    rows.push({
      label: t('financeBalanceAfterAccount', { account: toAccount.name }),
      value: formatSignedMoney(transfer.to_balance_after_cents, transfer.to_currency),
    });
  }

  return (
    <Modal
      title={t('financeTransferOne')}
      isOpen
      onClose={onClose}
      className="task-editor-modal glass-modal"
      headerExtra={(
        <button
          type="button"
          className="task-icon-btn task-editor-edit"
          aria-pressed={false}
          aria-label={t('financeEditTransfer')}
          onClick={onEdit}
        >
          <Pencil size={20} />
        </button>
      )}
    >
      <div className="finance-details">
        <div className="finance-details-hero">
          <FinanceIconBadge icon={TRANSFER_ICON} color={TRANSFER_COLOR} size="lg" />
          <span className="finance-details-amount">{formatMoney(transfer.amount_cents, transfer.currency)}</span>
        </div>

        <dl className="finance-details-list">
          {rows.map((row) => (
            <div key={row.label} className="finance-details-row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="modal-actions">
          <button
            type="button"
            className="modal-action-cancel finance-details-delete"
            onClick={() => setConfirming(true)}
          >
            {t('delete')}
          </button>
          <button type="button" className="modal-action-cancel" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
