/**
 * 確認對話框 · 共用外殼（遮罩 + 置中 Deck notch + 直向全寬按鈕）
 *
 * 只負責殼：遮罩、面板、警示章、按鈕列、Esc／Enter 熱鍵。
 * 標題區塊與中間內容由呼叫端傳入，兩邊的文案結構各自保留。
 */
import { useEffect, type ReactNode } from 'react';
import { WarningIcon } from './Icons';
import { Btn, Deck } from '@/components/hl';

export type ConfirmDialogHotkey = (key: string) => 'ignore' | 'cancel' | 'confirm';

const defaultHotkey: ConfirmDialogHotkey = (key) => {
  if (key === 'Escape') return 'cancel';
  if (key === 'Enter') return 'confirm';
  return 'ignore';
};

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  confirmIcon?: ReactNode;
  confirmVariant?: 'danger' | 'signal';
  icon?: ReactNode;
  zIndex?: string;
  hotkey?: ConfirmDialogHotkey;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel,
  cancelLabel,
  confirmIcon,
  confirmVariant = 'danger',
  icon,
  zIndex = 'z-[120]',
  hotkey = defaultHotkey,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      const action = hotkey(e.key);
      if (action === 'ignore') return;
      e.preventDefault();
      if (action === 'cancel') onClose();
      else onConfirm();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose, onConfirm, hotkey]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndex} flex items-center justify-center bg-[rgba(6,7,10,0.82)] p-4`}
      onClick={onClose}
    >
      <div className="w-full max-w-[400px]" onClick={(e) => e.stopPropagation()}>
        <Deck notch className="arc-enter flex w-full flex-col gap-4 p-5" as="section">
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-[rgba(255,61,113,0.4)] text-[var(--arc-alert)]">
              {icon ?? <WarningIcon className="h-4 w-4" />}
            </span>
            {title}
          </div>

          {children}

          <div className="flex flex-col gap-2">
            <Btn variant={confirmVariant} size="lg" block icon={confirmIcon} onClick={onConfirm}>
              {confirmLabel}
            </Btn>
            <Btn variant="line" size="md" block onClick={onClose}>
              {cancelLabel}
            </Btn>
          </div>
        </Deck>
      </div>
    </div>
  );
}
