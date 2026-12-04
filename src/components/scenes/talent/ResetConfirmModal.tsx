/**
 * 天賦樹 - 重置確認 Modal（共用 ConfirmDialog 外殼）
 */

import { useTranslation } from '@/i18n';
import { RefreshIcon } from '@/components/ui/Icons';
import { Num } from '@/components/hl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface ResetConfirmModalProps {
  open: boolean;
  totalSpentPoints: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetConfirmModal({ open, totalSpentPoints, onConfirm, onCancel }: ResetConfirmModalProps) {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      open={open}
      onClose={onCancel}
      onConfirm={onConfirm}
      zIndex="z-[60]"
      confirmVariant="signal"
      confirmIcon={<RefreshIcon className="h-3.5 w-3.5" />}
      confirmLabel={t.talent.resetConfirm}
      cancelLabel={t.common.cancel}
      title={
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-tight text-[var(--arc-ink)]">
            {t.talent.resetTitle}
          </h3>
          <p className="mt-1 arc-micro">{t.talent.resetDescription}</p>
        </div>
      }
    >
      <div className="flex items-baseline justify-between border-y border-[var(--cn-line-soft)] py-2.5">
        <span className="arc-label">{t.talent.resetWillReturn}</span>
        <Num value={`+${totalSpentPoints}`} size="lg" tone="vital" />
      </div>

      <p className="font-mono text-[10px] leading-relaxed text-[var(--arc-ink-4)]">
        {t.talent.resetIrreversible}
      </p>
    </ConfirmDialog>
  );
}

export default ResetConfirmModal;
