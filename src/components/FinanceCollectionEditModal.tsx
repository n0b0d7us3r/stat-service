import { useState } from 'react';
import { Modal } from './Modal';
import { FinanceIconBadge } from './FinanceIconBadge';
import { ApiError } from '../api/client';
import { updateFinanceAccount, updateFinanceCategory } from '../api/finance';
import type { FinanceAccount, FinanceCategory, FinanceEntryKind } from '../types';
import { FINANCE_COLORS } from '../utils/finance';
import { ACCOUNT_ICONS, FINANCE_ICONS } from '../utils/financeIcons';
import { t, type MessageKey } from '../i18n';

export type FinanceCollectionEditMode = 'account' | FinanceEntryKind;

type FinanceCollectionEditItem = FinanceAccount | FinanceCategory;

interface FinanceCollectionEditModalProps {
  mode: FinanceCollectionEditMode;
  item: FinanceCollectionEditItem;
  onClose: () => void;
  onSaved: (item: FinanceCollectionEditItem) => void;
}

const TITLE: Record<FinanceCollectionEditMode, MessageKey> = {
  account: 'financeAccountEditTitle',
  expense: 'financeCategoryEditExpenseTitle',
  income: 'financeCategoryEditIncomeTitle',
};

const PLACEHOLDER: Record<FinanceCollectionEditMode, MessageKey> = {
  account: 'financeAccountNamePlaceholder',
  expense: 'financeCategoryNamePlaceholder',
  income: 'financeSourceNamePlaceholder',
};

export function FinanceCollectionEditModal({
  mode,
  item,
  onClose,
  onSaved,
}: FinanceCollectionEditModalProps) {
  const icons = mode === 'account'
    ? FINANCE_ICONS.filter(({ key }) => (ACCOUNT_ICONS as readonly string[]).includes(key))
    : FINANCE_ICONS;
  const [name, setName] = useState(item.name);
  const [color, setColor] = useState(item.color);
  const [icon, setIcon] = useState(item.icon);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('financeCategoryNameRequired'));
      return;
    }

    setError('');
    setSaving(true);

    try {
      const saved = mode === 'account'
        ? await updateFinanceAccount(item.id, { name: trimmed, color, icon })
        : await updateFinanceCategory(item.id, { name: trimmed, color, icon });
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('settingsFinanceSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={t(TITLE[mode])} isOpen onClose={onClose} className="glass-modal finance-category-modal">
      <form className="task-editor-form tag-manage-create" onSubmit={handleSubmit}>
        {error && <p className="task-editor-error">{error}</p>}

        <div className="finance-category-preview">
          <FinanceIconBadge icon={icon} color={color} size="lg" />
          <input
            type="text"
            className="task-editor-input finance-category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t(PLACEHOLDER[mode])}
            aria-label={t('name')}
            maxLength={40}
          />
        </div>

        <div className="finance-color-grid" role="radiogroup" aria-label={t('color')}>
          {FINANCE_COLORS.map((preset) => (
            <label key={preset} className="finance-color-option">
              <input
                type="radio"
                name="financeCollectionEditColor"
                value={preset}
                checked={color === preset}
                onChange={() => setColor(preset)}
              />
              <span style={{ backgroundColor: preset }} />
            </label>
          ))}
        </div>

        <div
          className={`finance-icon-grid${mode === 'account' ? ' finance-icon-grid-compact' : ''}`}
          role="radiogroup"
          aria-label={t('financeIcon')}
        >
          {icons.map(({ key, Icon }) => (
            <label key={key} className="finance-icon-option" title={key}>
              <input
                type="radio"
                name="financeCollectionEditIcon"
                value={key}
                checked={icon === key}
                onChange={() => setIcon(key)}
              />
              <span>
                <Icon size={18} strokeWidth={2.2} />
              </span>
            </label>
          ))}
        </div>

        <div className="modal-actions">
          <button type="submit" className="modal-action-submit" disabled={saving}>
            {saving ? t('saving') : t('save')}
          </button>
          <button type="button" className="modal-action-cancel tag-manage-close" onClick={onClose}>
            {t('cancel')}
          </button>
        </div>
      </form>
    </Modal>
  );
}