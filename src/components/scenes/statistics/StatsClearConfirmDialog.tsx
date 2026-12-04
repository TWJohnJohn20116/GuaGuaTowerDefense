/**
 * 戰績 · 清空紀錄確認（共用 ConfirmDialog 外殼）
 */
import { useTranslation } from '@/i18n';
import { TrashIcon } from '@/components/ui/Icons';
import { resolveStatsClearHotkey } from '@/data/statsClearConfirm';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function StatsClearConfirmDialog({ open, onClose, onConfirm }: Props) {
  const { t } = useTranslation();
  const d = t.statistics.clearDialog;
  const c = t.common;

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      zIndex="z-[120]"
      hotkey={resolveStatsClearHotkey}
      confirmVariant="danger"
      confirmIcon={<TrashIcon className="h-3.5 w-3.5" />}
      confirmLabel={d.confirm}
      cancelLabel={c.cancel}
      title={
        <h3 className="min-w-0 text-[17px] font-semibold leading-tight text-[var(--arc-ink)]">
          {d.title}
        </h3>
      }
    >
      <p className="arc-title">{d.description}</p>
    </ConfirmDialog>
  );
}

export default StatsClearConfirmDialog;
