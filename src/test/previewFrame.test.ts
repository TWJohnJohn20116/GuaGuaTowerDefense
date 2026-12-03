/**
 * 縮略圖共用畫幅
 *
 * 這支測試鎖的是「塔與敵人的縮圖內容一樣大」這個契約：
 * 兩邊原本各自算半徑，同一個 size 傳進去內容佔比不同（50% / 55%），
 * 百科與教學裡並排就看得出大小不齊。
 */
import { describe, expect, it } from 'vitest';
import {
  PREVIEW_ENEMY_RADIUS,
  PREVIEW_FRAME,
  PREVIEW_MIN_BACKING,
  PREVIEW_TOWER_RADIUS,
  createPreviewTransform,
} from '@/components/ui/previewFrame';

/** 塔底座最外圈（本地 46 單位）相對 radius 的倍率，與 nordicShared 的 begin() 一致 */
const TOWER_OUTER_SCALE = 46 / 35;
/** 敵人本體外緣（機身 ±24 ＋ 白邊 3.8）相對 radius 的倍率；22 種造型實測 27.0–27.9 */
const ENEMY_OUTER_SCALE = 28 / 30;

describe('縮略圖畫幅', () => {
  it('塔與敵人的內容外緣相同，並排時大小一致', () => {
    const towerOuter = PREVIEW_TOWER_RADIUS * TOWER_OUTER_SCALE;
    const enemyOuter = PREVIEW_ENEMY_RADIUS * ENEMY_OUTER_SCALE;

    expect(enemyOuter).toBeCloseTo(towerOuter, 10);
  });

  it('內容外緣佔畫幅 25%（直徑 50%），四周留白對稱', () => {
    const outer = PREVIEW_TOWER_RADIUS * TOWER_OUTER_SCALE;
    expect(outer / PREVIEW_FRAME).toBeCloseTo(0.25, 2);
  });

  it('最高大的敵人（實測垂直 29.7）仍在畫幅內，不會被裁掉', () => {
    const tallestOuter = PREVIEW_ENEMY_RADIUS * (29.7 / 30);
    expect(tallestOuter).toBeLessThan(PREVIEW_FRAME / 2);
    // 也仍在畫幅中心附近，不是貼邊
    expect(tallestOuter / PREVIEW_FRAME).toBeLessThan(0.28);
  });

  it('塔半徑仍是遊戲 tile 的 0.35，維持與場上視覺一致', () => {
    expect(PREVIEW_TOWER_RADIUS).toBeCloseTo(72 * 0.35, 10);
  });

  it('大尺寸時內部解析度跟著放大（不會被下限鎖死）', () => {
    const frame = createPreviewTransform(200, 1);
    expect(frame.backing).toBe(200);
    expect(frame.scale).toBeCloseTo(200 / PREVIEW_FRAME, 10);
    expect(frame.cx).toBe(PREVIEW_FRAME / 2);
    expect(frame.cy).toBe(PREVIEW_FRAME / 2);
  });

  it('小尺寸超取樣到 132，16px 縮圖仍有完整墨線', () => {
    const frame = createPreviewTransform(16, 1);
    expect(frame.backing).toBe(PREVIEW_MIN_BACKING);
    expect(frame.backing).toBeGreaterThan(16);
    // 對外仍以 16 顯示，range 之類的遊戲單位換算要用 css 值
    expect(frame.css).toBe(16);
  });

  it('dpr 已足夠時不再額外放大', () => {
    const frame = createPreviewTransform(64, 3);
    expect(frame.backing).toBe(192);
    expect(frame.scale).toBeCloseTo(192 / PREVIEW_FRAME, 10);
  });

  it('尺寸或 dpr 不合法時退回設計畫幅，不會把 canvas 設成 0', () => {
    expect(createPreviewTransform(0, 1)).toMatchObject({ backing: PREVIEW_MIN_BACKING, css: PREVIEW_FRAME });
    expect(createPreviewTransform(Number.NaN, 1).backing).toBe(PREVIEW_MIN_BACKING);
    expect(createPreviewTransform(48, 0).backing).toBe(PREVIEW_MIN_BACKING);
    expect(createPreviewTransform(-8, Number.POSITIVE_INFINITY).backing).toBe(PREVIEW_MIN_BACKING);
  });
});
