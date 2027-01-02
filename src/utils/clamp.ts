/** 把數值限制在 [min, max] 區間內。 */
export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
