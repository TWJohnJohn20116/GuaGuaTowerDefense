// 投射物：俯視糖果貼紙風。
//
// 規則（與塔、敵人共用同一套語言）：
//   白色貼紙邊 → 主色填色 → 深紫墨線；尾跡用平面色塊，
//   不再使用 shadowBlur 與逐幀建立的漸層（兩者都是每幀最貴的操作）。
//
// 七種命中形態各有固定剪影：normal 圓／explosive 寬圓／ice 六角／
// poison 毒滴／fire 箭頭／wind 三葉／electric 折角電矢。

import type { TowerType } from '@/types/game';
import type { ProjectileRenderFrame, RenderSnapshot } from '@/data/renderSnapshot';

type GetSkinVisuals = (type: TowerType) => {
  projectileColor?: string;
  trailColor?: string;
} | undefined;

const INK = '#2e2440';
const WHITE = '#ffffff';
const CREAM = '#fff8ef';

const alphaHex = (a: number): string =>
  Math.max(0, Math.min(255, Math.round(a * 255))).toString(16).padStart(2, '0');

/** 已 beginPath 的路徑：白貼紙邊 → 填色 → 墨線。 */
const paintSticker = (
  ctx: CanvasRenderingContext2D,
  fill: string | null,
  width = 2.6,
): void => {
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = width + 3.2;
  ctx.stroke();
  if (fill !== null) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.stroke();
};

export const drawProjectilesNordic = (
  ctx: CanvasRenderingContext2D,
  now: number,
  tileSize: number,
  offsetX: number,
  offsetY: number,
  snapshot: RenderSnapshot,
  getSkinVisuals: GetSkinVisuals,
): void => {
  const frames = snapshot.projectiles;
  for (let i = 0; i < snapshot.projectileCount; i++) {
    const proj = frames[i];
    const half = tileSize / 2;
    const x = offsetX + proj.x * tileSize + half;
    const y = offsetY + proj.y * tileSize + half;
    const targetX = offsetX + proj.targetX * tileSize + half;
    const targetY = offsetY + proj.targetY * tileSize + half;

    const skin = getSkinVisuals(proj.towerType as TowerType);
    const projColor = skin?.projectileColor || proj.color;
    const trailColor = skin?.trailColor || projColor;
    const scale = tileSize / 40;

    if (proj.isInstant) {
      drawInstantSticker(ctx, now, x, y, targetX, targetY, proj, projColor, scale);
      continue;
    }
    drawFlyingSticker(ctx, x, y, targetX, targetY, tileSize, offsetX, offsetY, proj, projColor, trailColor);
  }
};

// ── 瞬發光束（雷射／閃電） ──────────────────────────────
const drawInstantSticker = (
  ctx: CanvasRenderingContext2D,
  now: number,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  proj: ProjectileRenderFrame,
  projColor: string,
  scale: number,
): void => {
  const elapsed = now - (proj.createdAt || now);
  const alpha = Math.max(0, 1 - elapsed / 150);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  if (proj.towerType === 'lightning') {
    const dx = targetX - x;
    const dy = targetY - y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const perpX = -dy / len;
    const perpY = dx / len;
    // 折線固定抖動：用索引決定偏移，不再每次 random，光源穩定也更好辨識
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 1; k < 7; k++) {
      const t = k / 7;
      const off = (k % 2 === 0 ? 1 : -1) * 7 * scale;
      ctx.lineTo(x + dx * t + perpX * off, y + dy * t + perpY * off);
    }
    ctx.lineTo(targetX, targetY);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 7 * scale;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4 * scale;
    ctx.stroke();
    ctx.strokeStyle = projColor;
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(targetX, targetY);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 7.6 * scale;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6 * scale;
    ctx.stroke();
    ctx.strokeStyle = projColor;
    ctx.lineWidth = 2.2 * scale;
    ctx.stroke();
  }

  // 命中點：實心六角標記，雷射與閃電共用
  ctx.save();
  ctx.translate(targetX, targetY);
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    const px = Math.cos(a) * 7 * scale;
    const py = Math.sin(a) * 7 * scale;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  paintSticker(ctx, projColor, 2.2);
  ctx.restore();
  ctx.restore();
};

// ── 飛行中的子彈 ────────────────────────────────────
const drawFlyingSticker = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  tileSize: number,
  offsetX: number,
  offsetY: number,
  proj: ProjectileRenderFrame,
  projColor: string,
  trailColor: string,
): void => {
  const scale = tileSize / 40;
  const r = Math.max(1.6, (proj.size || 5) * scale);
  const angle = proj.rotation ?? Math.atan2(targetY - y, targetX - x);
  const hitEffect = proj.hitEffect || 'normal';

  // 歷史殘影：平面小圓，不做漸層
  if (proj.trailPoints && proj.trailPoints.length > 0) {
    for (let i = 0; i < proj.trailPoints.length; i++) {
      const point = proj.trailPoints[i];
      const px = offsetX + point.x * tileSize + tileSize / 2;
      const py = offsetY + point.y * tileSize + tileSize / 2;
      ctx.globalAlpha = Math.max(0, point.alpha) * 0.35;
      ctx.fillStyle = trailColor;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1, r * (1 - i * 0.1) * point.alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  drawTrailSticker(ctx, r, hitEffect, projColor, trailColor);
  drawBodySticker(ctx, r, hitEffect, projColor);
  ctx.restore();
};

/** 尾跡：平面色塊，越靠近彈體越實。 */
const drawTrailSticker = (
  ctx: CanvasRenderingContext2D,
  r: number,
  hitEffect: string,
  projColor: string,
  trailColor: string,
): void => {
  if (hitEffect === 'fire' || hitEffect === 'explosive') {
    const len = r * (hitEffect === 'fire' ? 4 : 3.4);
    ctx.fillStyle = trailColor + '66';
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(-len * 0.45, -r * 0.95, r * 0.6, 0);
    ctx.quadraticCurveTo(-len * 0.45, r * 0.95, -len, 0);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (hitEffect === 'ice') {
    const len = r * 3.2;
    ctx.fillStyle = trailColor + '55';
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(-len * 0.4, -r * 0.55);
    ctx.lineTo(r * 0.4, 0);
    ctx.lineTo(-len * 0.4, r * 0.55);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (hitEffect === 'poison') {
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = 0.42 - i * 0.08;
      ctx.fillStyle = trailColor;
      ctx.beginPath();
      ctx.arc(-r * 1.1 * i, Math.sin(i * 1.5) * r * 0.35, r * (0.62 - i * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (hitEffect === 'wind') {
    ctx.strokeStyle = trailColor;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = Math.max(1, r * 0.34);
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-r * (2.4 + i * 0.9), (i === 0 ? -1 : 1) * r * 0.5);
      ctx.quadraticCurveTo(-r * 1.4, 0, -r * 0.7, 0);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (hitEffect === 'electric') {
    ctx.strokeStyle = trailColor;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = Math.max(1, r * 0.3);
    ctx.beginPath();
    ctx.moveTo(-r * 2.6, 0);
    ctx.lineTo(-r * 1.7, -r * 0.6);
    ctx.lineTo(-r * 1.1, r * 0.5);
    ctx.lineTo(-r * 0.4, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = trailColor + '55';
  ctx.fillRect(-r * 2.6, -r * 0.28, r * 2.6, r * 0.56);
};

/** 彈體：固定白色貼紙邊 + 墨線，剪影依命中形態區分。 */
const drawBodySticker = (
  ctx: CanvasRenderingContext2D,
  r: number,
  hitEffect: string,
  projColor: string,
): void => {
  if (hitEffect === 'ice') {
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      const px = Math.cos(a) * r * 1.05;
      const py = Math.sin(a) * r * 1.05;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    paintSticker(ctx, projColor, 2.2);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = WHITE;
    ctx.fill();
    return;
  }
  if (hitEffect === 'explosive') {
    // 寬圓炸彈：外圈彈殼 + 內圈奶油核心，與火焰的箭頭剪影分開
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.26, 0, Math.PI * 2);
    paintSticker(ctx, projColor, 2.4);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    return;
  }
  if (hitEffect === 'fire') {
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r * 0.6, -r * 0.88);
    ctx.lineTo(-r * 0.6, r * 0.88);
    ctx.closePath();
    paintSticker(ctx, projColor, 2.4);
    ctx.beginPath();
    ctx.moveTo(r * 0.6, 0);
    ctx.lineTo(-r * 0.22, -r * 0.4);
    ctx.lineTo(-r * 0.22, r * 0.4);
    ctx.closePath();
    ctx.fillStyle = CREAM;
    ctx.fill();
    return;
  }
  if (hitEffect === 'wind') {
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.45, r * 1.35, 0);
      ctx.quadraticCurveTo(r * 0.55, r * 0.45, 0, 0);
      ctx.closePath();
      paintSticker(ctx, projColor, 1.9);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    return;
  }
  if (hitEffect === 'poison') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    paintSticker(ctx, projColor, 2.2);
    for (let i = 0; i < 3; i += 1) {
      const a = (Math.PI * 2 * i) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = CREAM;
      ctx.fill();
    }
    return;
  }
  if (hitEffect === 'electric') {
    ctx.beginPath();
    ctx.moveTo(r * 1.1, -r * 1.15);
    ctx.lineTo(r * 0.05, -r * 0.15);
    ctx.lineTo(r * 0.62, -r * 0.15);
    ctx.lineTo(-r * 0.45, r * 1.2);
    ctx.lineTo(-r * 0.02, r * 0.12);
    ctx.lineTo(-r * 0.72, r * 0.12);
    ctx.closePath();
    paintSticker(ctx, projColor, 2.1);
    return;
  }
  // normal：實心圓 + 奶油高光
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  paintSticker(ctx, projColor, r > 6 ? 2.6 : 2.2);
  ctx.beginPath();
  ctx.arc(-r * 0.24, -r * 0.24, r * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = CREAM;
  ctx.fill();
};

/** 供測試與除錯辨識目前使用的墨色。 */
export const PROJECTILE_INK = INK;
