import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

function setup(overrides: Partial<ComponentProps<typeof ConfirmDialog>> = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  const utils = render(
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title={<h3>確認標題</h3>}
      confirmLabel="確定"
      cancelLabel="取消"
      {...overrides}
    />,
  );
  return { onClose, onConfirm, ...utils };
}

describe('ConfirmDialog', () => {
  it('open=false 時完全不渲染', () => {
    const { container } = render(
      <ConfirmDialog
        open={false}
        onClose={() => {}}
        onConfirm={() => {}}
        title={<h3>確認標題</h3>}
        confirmLabel="確定"
        cancelLabel="取消"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('Escape 走取消、Enter 走確認', () => {
    const { onClose, onConfirm } = setup();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('自訂熱鍵回 ignore 時，Escape／Enter 都不動作', () => {
    const { onClose, onConfirm } = setup({ hotkey: () => 'ignore' });
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('點遮罩取消，點面板內容不取消', () => {
    const { container, onClose } = setup();
    fireEvent.click(screen.getByText('確認標題'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('按下確認鈕與取消鈕各自呼叫對應回呼', () => {
    const { onClose, onConfirm } = setup();
    fireEvent.click(screen.getByRole('button', { name: '確定' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
