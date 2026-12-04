/**
 * 狀態列 · 共用（圓點 + 訊息，可帶第二行說明）
 *
 * 單行：設定頁「載入失敗」這類一句話提示。
 * 雙行：更新檢查這類「結果 + 原因」提示。
 */
import type { ReactNode } from 'react';
import { Dot } from '@/components/hl';

export interface StatusLineProps {
  kind: 'success' | 'error';
  title: ReactNode;
  desc?: ReactNode;
}

export function StatusLine({ kind, title, desc }: StatusLineProps) {
  const tone = kind === 'success' ? 'vital' : 'alarm';
  const textColor = kind === 'success' ? 'text-[var(--arc-vital)]' : 'text-[var(--arc-alert)]';

  if (!desc) {
    return (
      <div className="flex items-center gap-2 border-[3px] border-[var(--cn-line-soft)] bg-[var(--arc-void-2)] px-2.5 py-2">
        <Dot tone={tone} />
        <span className={`min-w-0 flex-1 text-[11px] leading-snug ${textColor}`}>{title}</span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 border-[3px] border-[var(--cn-line-soft)] bg-[var(--arc-void-2)] px-2.5 py-2">
      <span className="mt-1">
        <Dot tone={tone} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={`text-[12px] leading-snug ${textColor}`}>{title}</span>
        <span className="text-[10.5px] leading-snug text-[var(--arc-ink-3)]">{desc}</span>
      </span>
    </div>
  );
}
