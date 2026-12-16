import { createPortal } from 'react-dom';
import { Modal } from './Modal';
import { ModalActions } from './ModalActions';
import type { FinanceAccount } from '../types';
import { t } from '../i18n';

export type ArchivedFinanceAccountAction = 'restore' | 'delete';

interface ArchivedFinanceAccountConfirmModalProps {
  account: FinanceAccount;
  action: ArchivedFinanceAccountAction;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const COPY = {
  restore: {
    title: 'settingsRestoreFinanceAccountTitle',
    message: 'settingsRestoreFinanceAccountConfirm',
    submit: 'restore',
    pending: 'restoring',
  },
  delete: {
    title: 'settingsDeleteFinanceAccountTitle',
    message: 'settingsDeleteFinanceAccountConfirm',
    submit: 'delete',
    pending: 'deleting',
  },
} as const;

export function ArchivedFinanceAccountConfirmModal({
  account,
  action,
  pending,
  onClose,
  onConfirm,
}: ArchivedFinanceAccountConfirmModalProps) {
  const copy = COPY[action];

  return createPortal(
    <Modal
      title={t(copy.title)}
      isOpen
      onClose={() => {
        if (pending) return;
        onClose();
      }}
      className="glass-modal settings-archived-account-confirm-modal"
    >
      <form
        className="task-delete-form"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        <p>{t(copy.message, { name: account.name })}</p>
        <ModalActions
          onCancel={() => {
            if (pending) return;
            onClose();
          }}
          submitLabel={t(copy.submit)}
          pending={pending}
          pendingLabel={t(copy.pending)}
        />
      </form>
    </Modal>,
    document.body,
  );
}