import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusLine } from '@/components/ui/StatusLine';

describe('StatusLine', () => {
  it('沒有 desc 時只渲染單行訊息', () => {
    render(<StatusLine kind="error" title="載入失敗" />);
    expect(screen.getByText('載入失敗')).toBeInTheDocument();
  });

  it('有 desc 時標題與說明都出現', () => {
    render(<StatusLine kind="success" title="已是最新" desc="目前版本 dev-0019" />);
    expect(screen.getByText('已是最新')).toBeInTheDocument();
    expect(screen.getByText('目前版本 dev-0019')).toBeInTheDocument();
  });

  it('success 與 error 用不同語意色', () => {
    render(<StatusLine kind="success" title="ok" />);
    expect(screen.getByText('ok')).toHaveClass('text-[var(--arc-vital)]');
    render(<StatusLine kind="error" title="bad" />);
    expect(screen.getByText('bad')).toHaveClass('text-[var(--arc-alert)]');
  });
});
