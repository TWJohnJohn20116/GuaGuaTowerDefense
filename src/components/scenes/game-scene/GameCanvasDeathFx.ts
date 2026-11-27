/**
 * GameCanvasDeathFx.ts — 敵人死亡與命中閃光（俯視糖果貼紙風）
 *
 * 與塔、敵人共用同一套語言：平面色塊 + 白色貼紙邊 + 深紫墨線。
 * 不再使用 lighter 合成與徑向漸層，整幀只做路徑填充與描邊。
 *
 * 層次：衝擊閃光 → Boss 地面印記 → 飛濺碎屑 → 三角碎片 → 衝擊環。
 */

import type { DeathAnimation, DeathShard } from '@/types/game';
import { fxProgress } from '@/data/fxProgress';

const TWO_PI = Math.PI * 2;
const INK = '#2e2440';
const WHITE = '#ffffff';
const CREAM = '#fff8ef';

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

const hexToRgba = (hex: string, alpha: number): string => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return 'rgba(239, 68, 68, ' + alpha + ')';
  }
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
};

const getDeathRadius = (size: number, tileSize: number): number =>
  (size / 50) * tileSize * 0.4;

/** 衝擊閃光：奶油底 + 墨線的貼紙圓，取代原本的加亮漸層。 */
const drawImpactFlash = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  flashProgress: number,
): void => {
  if (flashProgress >= 1) return;
  const alpha = 1 - flashProgress;
  const radius = baseRadius * (1 + flashProgress * 0.55);

  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, TWO_PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};

/** Boss 地面印記：平面橢圓，不做徑向漸層。 */
const drawBossStain = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  progress: number,
): void => {
  ctx.save();
  ctx.globalAlpha = (1 - progress * 0.8) * 0.42;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + baseRadius * 0.16,
    baseRadius * (1.35 + progress * 0.5),
    baseRadius * (0.44 + progress * 0.16),
    0,
    0,
    TWO_PI,
  );
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
};

/** 飛濺碎屑：實心小圓，數量沿用 Boss／精英／一般三檔。 */
const drawSplashSpecks = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  progress: number,
  count: number,
  seed: number,
): void => {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress) * 0.8;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TWO_PI + seed * TWO_PI;
    const speed = baseRadius * (1.3 + ((i * 13 + seed * 31) % 1) * 1.2);
    const px = cx + Math.cos(angle) * speed * progress;
    const py = cy + Math.sin(angle) * speed * progress + baseRadius * progress * progress * 1.5;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.8, baseRadius * 0.085 * (1 - progress * 0.35)), 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
};

/** 單顆碎片：拋物線 + 自旋，維持「白邊 → 填色 → 墨線」。 */
const drawShard = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  shard: DeathShard,
  elapsedSec: number,
  progress: number,
): void => {
  const px = cx + shard.vx * elapsedSec;
  const py = cy + shard.vy * elapsedSec + 0.5 * shard.gravity * elapsedSec * elapsedSec;
  const rot = shard.rotation + shard.vRot * elapsedSec;
  const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
  if (alpha <= 0) return;

  const radius = baseRadius * shard.sizeMul;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(shard.angleStart) * radius, Math.sin(shard.angleStart) * radius);
  ctx.lineTo(Math.cos(shard.angleEnd) * radius, Math.sin(shard.angleEnd) * radius);
  ctx.closePath();

  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.fillStyle = shard.color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
};

/** 衝擊環：白色外圈 + 墨線內圈，平面擴散。 */
const drawShockRing = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  progress: number,
  scale: number,
): void => {
  if (progress >= 1) return;
  const radius = baseRadius * (0.45 + easeOutCubic(progress) * 2.1 * scale);
  const alpha = (1 - progress) * 0.8;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(color, 1);
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.restore();
};

export function drawDeathAnimations(
  ctx: CanvasRenderingContext2D,
  now: number,
  tileSize: number,
  offsetX: number,
  offsetY: number,
  deathAnimations: DeathAnimation[],
): void {
  if (deathAnimations.length === 0) return;

  for (const d of deathAnimations) {
    const elapsed = now - d.startTime;
    if (elapsed < 0 || elapsed >= d.duration) continue;

    const progress = fxProgress(d.startTime, d.duration, now);
    const elapsedSec = elapsed / 1000;
    const cx = offsetX + d.x * tileSize + tileSize / 2;
    const cy = offsetY + d.y * tileSize + tileSize / 2;
    const baseRadius = getDeathRadius(d.size, tileSize);

    drawImpactFlash(ctx, cx, cy, baseRadius, d.color, Math.min(1, elapsed / 140));

    if (d.isBoss) {
      drawBossStain(ctx, cx, cy, baseRadius, d.color, progress);
    }

    const speckCount = d.isBoss ? 18 : d.isElite ? 14 : 10;
    drawSplashSpecks(ctx, cx, cy, baseRadius, d.color, progress, speckCount, d.splashSeed);

    for (const shard of d.shards) {
      drawShard(ctx, cx, cy, baseRadius, shard, elapsedSec, progress);
    }

    if (d.isBoss) {
      drawShockRing(ctx, cx, cy, baseRadius, d.color, progress, 1.7);
      drawShockRing(ctx, cx, cy, baseRadius, CREAM, Math.max(0, Math.min(1, (progress - 0.08) / 0.85)), 1.25);
    } else if (d.isElite) {
      drawShockRing(ctx, cx, cy, baseRadius, d.color, progress, 1.35);
    }
  }
}
