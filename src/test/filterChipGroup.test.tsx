import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterChipGroup } from '@/components/hl';

type Mode = 'all' | 'win' | 'lose';
const options: { id: Mode; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'win', label: '勝利' },
  { id: 'lose', label: '失敗' },
];

describe('FilterChipGroup', () => {
  it('渲染全部選項，選中的帶 data-active', () => {
    render(<FilterChipGroup options={options} value="win" onChange={() => {}} />);
    expect(screen.getByText('全部').closest('button')).toHaveAttribute('data-active', 'false');
    expect(screen.getByText('勝利').closest('button')).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('失敗').closest('button')).toHaveAttribute('data-active', 'false');
  });

  it('點選項回傳對應 id', () => {
    const onChange = vi.fn();
    render(<FilterChipGroup options={options} value="all" onChange={onChange} />);
    fireEvent.click(screen.getByText('失敗'));
    expect(onChange).toHaveBeenCalledWith('lose');
  });

  it('className 可覆寫容器；contents 不影響點擊', () => {
    const onChange = vi.fn();
    const { container } = render(
      <FilterChipGroup className="contents" options={options} value="all" onChange={onChange} />,
    );
    expect(container.firstElementChild).toHaveClass('contents');
    fireEvent.click(screen.getByText('勝利'));
    expect(onChange).toHaveBeenCalledWith('win');
  });

  it('keyPrefix 只影響 key，不影響渲染內容', () => {
    render(<FilterChipGroup options={options} value="all" onChange={() => {}} keyPrefix="o" />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
