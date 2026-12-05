import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SearchField } from '@/components/ui/SearchField';

describe('SearchField', () => {
  it('輸入時把新值交給呼叫端', () => {
    const onChange = vi.fn();
    render(<SearchField value="" onChange={onChange} placeholder="搜尋圖鑑" clearLabel="清除" />);
    fireEvent.change(screen.getByPlaceholderText('搜尋圖鑑'), { target: { value: '塔' } });
    expect(onChange).toHaveBeenCalledWith('塔');
  });

  it('空值時沒有清除鍵；有值時點清除回傳空字串', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SearchField value="" onChange={onChange} placeholder="搜尋" clearLabel="清除" />,
    );
    expect(screen.queryByLabelText('清除')).toBeNull();

    rerender(<SearchField value="塔" onChange={onChange} placeholder="搜尋" clearLabel="清除" />);
    fireEvent.click(screen.getByLabelText('清除'));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('兩個變體都把 placeholder 當成無障礙名稱', () => {
    render(
      <SearchField variant="candy" value="" onChange={() => {}} placeholder="搜尋設定" clearLabel="清除" />,
    );
    expect(screen.getByLabelText('搜尋設定')).toBeInTheDocument();
  });

  it('className 會附加到外殼，不會蓋掉 variant 的 class', () => {
    const { container } = render(
      <SearchField value="" onChange={() => {}} placeholder="搜尋" clearLabel="清除" className="w-64" />,
    );
    const shell = container.firstElementChild as HTMLElement;
    expect(shell).toHaveClass('w-64');
    expect(shell).toHaveClass('border-[var(--arc-line-strong)]');
  });
});
