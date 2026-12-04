/**
 * 地圖疊加層的單格裝飾與骨幹箭頭。
 *
 * 從 MapOverlayCanvas 拆出：兩者只吃 CanvasRenderingContext2D 與數字參數，
 * 不依賴幾何或調色盤，搬出來讓主檔回到 888 行以內。
 */

/** 障礙 × 路徑重疊：紅色斜線 + 虛線框，比純色塊更「編輯器」 */
export const drawConflictCell = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.6, size * 0.09);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const cx = x + size * (0.3 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.12, y + size * 0.82);
    ctx.lineTo(cx + size * 0.12, y + size * 0.18);
    ctx.stroke();
  }
  ctx.restore();
};

/** 兩點之間的骨幹與箭頭（箭頭指向下一個路徑點） */
export const drawBackboneArrow = (
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  size: number,
): void => {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const length = Math.hypot(dx, dy);
  if (length < size * 2.4) return;

  const ux = dx / length;
  const uy = dy / length;
  const startX = fromX + ux * size * 1.25;
  const startY = fromY + uy * size * 1.25;
  const endX = toX - ux * size * 1.3;
  const endY = toY - uy * size * 1.3;
  const angle = Math.atan2(uy, ux);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.4);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  const head = Math.max(4, size * 1.2);
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX + Math.cos(angle + Math.PI * 0.78) * head, endY + Math.sin(angle + Math.PI * 0.78) * head);
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX + Math.cos(angle - Math.PI * 0.78) * head, endY + Math.sin(angle - Math.PI * 0.78) * head);
  ctx.stroke();
  ctx.restore();
};
