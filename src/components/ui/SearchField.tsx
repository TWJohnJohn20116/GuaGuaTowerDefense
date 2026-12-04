/**
 * 搜尋框 · 共用（圖標 + 輸入 + 清除）
 *
 * 兩個設計語言共用同一組結構，差別只在 token：
 *   hardline → 方角細框、mono 11.5px（圖鑑等 HARDLINE 場景）
 *   candy    → 圓角厚框、semibold 12px（設定，CANDY POP）
 *
 * 文案一律由呼叫端傳入，元件本身不碰 i18n。
 */
import { SearchIcon, CrossIcon } from './Icons';
import { IconBtn, Input } from '@/components/hl';

export type SearchFieldVariant = 'hardline' | 'candy';

const SHELL: Record<SearchFieldVariant, string> = {
  hardline:
    'flex w-44 items-center gap-2 border border-[var(--arc-line-strong)] bg-[var(--arc-void-2)] pl-2.5 sm:w-60',
  candy:
    'flex w-24 items-center gap-2 rounded-full border-[3px] border-[var(--cn-line-soft)] bg-[var(--cn-card)] pl-3 sm:w-44 lg:w-64',
};

const ICON: Record<SearchFieldVariant, string> = {
  hardline: 'h-3.5 w-3.5 shrink-0 text-[var(--arc-ink-3)]',
  candy: 'h-3.5 w-3.5 shrink-0 text-[var(--cn-ink-3)]',
};

const INPUT: Record<SearchFieldVariant, string> = {
  hardline:
    'h-9 min-w-0 flex-1 border-0 bg-transparent px-0 font-mono text-[11.5px] placeholder:text-[var(--arc-ink-4)] focus:border-0',
  candy:
    'h-9 min-w-0 flex-1 border-0 bg-transparent px-0 text-[12px] font-semibold placeholder:text-[var(--cn-ink-4)] focus:border-0',
};

const CLEAR: Record<SearchFieldVariant, string> = {
  hardline: 'pr-2 text-[var(--arc-ink-4)] transition-colors hover:text-[var(--arc-ink-2)]',
  candy: 'pr-2.5 text-[var(--cn-ink-4)] transition-colors hover:text-[var(--cn-ink-2)]',
};

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  variant?: SearchFieldVariant;
  className?: string;
}

export function SearchField({
  value,
  onChange,
  placeholder,
  clearLabel,
  variant = 'hardline',
  className = '',
}: SearchFieldProps) {
  return (
    <div className={`${SHELL[variant]} ${className}`}>
      <SearchIcon className={ICON[variant]} />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={INPUT[variant]}
      />
      {value.length > 0 && (
        <IconBtn label={clearLabel} onClick={() => onChange('')} className={CLEAR[variant]}>
          <CrossIcon className="h-3.5 w-3.5" />
        </IconBtn>
      )}
    </div>
  );
}
