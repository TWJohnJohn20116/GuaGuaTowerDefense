/**
 * 縮略圖共用畫幅
 *
 * 背景：塔預覽與敵人預覽原本各自算尺寸——
 * - 塔：固定 132 的設計畫幅、本體半徑 25.2（遊戲 tile 72 的 0.35）
 * - 敵人：`size * 0.32`，直接以 `size` 當畫幅
 *
 * 同一個 `size` 傳進去，兩邊的內容佔比不一樣（塔 50%、敵人 55%），
 * 百科、教學、波次預覽裡並排時一眼就看得出大小不齊；
 * 而且兩邊都把 `size * dpr` 當內部解析度，16–26px 的縮圖只剩 0.5px 的細線，
 * 墨線與白邊全部糊成一團。
 *
 * 現在兩邊共用這一組常數與換算：
 * 1. 內容外緣一律佔畫幅 25%（直徑 50%），邊距相同。
 * 2. 內部解析度不足 132 時超取樣，縮圖仍有完整墨線，再由 CSS 縮回指定尺寸。
 *
 * 這裡只做座標換算，不畫任何東西；維持純函式，方便測試。
 */

/** 設計畫幅邊長（內部座標系 0..132）。塔的長砲管轉滿一圈時仍不裁切。 */
export const PREVIEW_FRAME = 132;

/** 遊戲內典型 tile 大小；塔的砲管厚度、裝飾邊框都以此換算。 */
export const PREVIEW_TILE = 72;

/** 塔本體半徑：與遊戲內視覺一致（tile 的 0.35）。 */
export const PREVIEW_TOWER_RADIUS = PREVIEW_TILE * 0.35;

/**
 * 塔的實際外緣＝底座最外圈（本地 46 單位）換算成半徑的倍率。
 * 貼紙造型的底座比 `radius` 大一圈，佔比要以它為準才不會低估。
 */
const TOWER_OUTER_SCALE = 46 / 35;

/**
 * 敵人本體外緣相對其半徑的倍率。
 *
 * 幾何是 ±24 的機身加上 7.6 寬的白邊（兩側各 3.8）＝ ±27.8；
 * 22 種造型以離屏像素掃描實測：水平 27.0–27.9、垂直 24.9–29.7
 * （法師、轟炸機、干擾者的裝飾較高；向下的 28.5 是淡陰影，不算內容）。
 * 取 28 為代表值，讓多數敵人的縮圖正好落在 25% 外緣上。
 */
const ENEMY_OUTER_SCALE = 28 / 30;

/** 敵人半徑：反推成與塔相同的外緣，兩者並排時內容大小一致。 */
export const PREVIEW_ENEMY_RADIUS = (PREVIEW_TOWER_RADIUS * TOWER_OUTER_SCALE) / ENEMY_OUTER_SCALE;

/** 內部解析度下限：小於它就超取樣，讓 16px 縮圖仍保得住墨線。 */
export const PREVIEW_MIN_BACKING = PREVIEW_FRAME;

/** 只在檔內使用；對外只暴露函式回傳值，不另外匯出型別。 */
interface PreviewTransform {
  /** 對外顯示尺寸（CSS px）；range 之類的遊戲單位換算要用它 */
  css: number;
  /** canvas 實際像素邊長（已含 dpr 與超取樣） */
  backing: number;
  /** 設計畫幅 → canvas 像素的縮放倍率，直接餵給 setTransform */
  scale: number;
  /** 畫幅中心（＝設計座標系的本體中心） */
  cx: number;
  cy: number;
}

/**
 * 依顯示尺寸與 dpr 算出 canvas 的實際像素邊長與座標換算。
 * 尺寸或 dpr 不合法時退回設計畫幅，避免 canvas 被設成 0 而整塊消失。
 */
export function createPreviewTransform(size: number, dpr: number): PreviewTransform {
  const css = Number.isFinite(size) && size > 0 ? size : PREVIEW_FRAME;
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const backing = Math.max(PREVIEW_MIN_BACKING, Math.round(css * ratio));
  return {
    css,
    backing,
    scale: backing / PREVIEW_FRAME,
    cx: PREVIEW_FRAME / 2,
    cy: PREVIEW_FRAME / 2,
  };
}
