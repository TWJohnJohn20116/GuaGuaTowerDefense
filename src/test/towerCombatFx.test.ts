import { describe, expect, it } from 'vitest';
import { drawMuzzleFlash } from '@/components/scenes/game-scene/GameCanvasDynamic';
import { drawUpgradeAnimations } from '@/components/scenes/game-scene/GameCanvasUpgradeFx';

interface Call { method: string; args: unknown[]; fill: string; stroke: string }

function recorder() {
  const calls: Call[] = [];
  const state: Record<string, unknown> = {
    fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, globalAlpha: 1,
    font: '', textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter',
    shadowBlur: 0, shadowColor: 'transparent',
  };
  const proxy = new Proxy(state, {
    get(target, prop) {
      if (typeof prop === 'string' && prop in target) return target[prop];
      const method = String(prop);
      return (...args: unknown[]) => {
        for (const arg of args) {
          if (typeof arg === 'number' && !Number.isFinite(arg)) throw new Error('Non-finite Canvas coordinate');
        }
        calls.push({ method, args, fill: String(target.fillStyle), stroke: String(target.strokeStyle) });
        return undefined;
      };
    },
    set(target, prop, value: unknown) {
      target[String(prop)] = value;
      return true;
    },
  });
  return { ctx: proxy as unknown as CanvasRenderingContext2D, calls };
}

const upgrade = (over: { startTime?: number; isMaxLevel?: boolean } = {}) => ({
  id: 'u1', towerId: 't1', pos: { x: 4, y: 5 }, newLevel: over.isMaxLevel ? 5 : 2,
  towerColor: '#6496ff', startTime: over.startTime ?? 1000,
  ...(over.isMaxLevel === undefined ? {} : { isMaxLevel: over.isMaxLevel }),
});

describe('槍口閃光貼紙造型', () => {
  it('白邊＋奶油填色＋墨線，中心留塔色', () => {
    const r = recorder();
    drawMuzzleFlash(r.ctx, 100, 100, 0, 20, 1, '#ff9632');
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#ffffff')).toBe(true);
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#2e2440')).toBe(true);
    expect(r.calls.some(c => c.method === 'fill' && c.fill === '#fff8ef')).toBe(true);
    expect(r.calls.some(c => c.method === 'fill' && c.fill === '#ff9632')).toBe(true);
  });

  it('套用砲口位移與塔的旋轉角', () => {
    const r = recorder();
    drawMuzzleFlash(r.ctx, 100, 100, Math.PI / 2, 24, 1, '#6496ff');
    expect(r.calls).toEqual(expect.arrayContaining([
      expect.objectContaining({ method: 'translate', args: [100, 100] }),
      expect.objectContaining({ method: 'rotate', args: [Math.PI / 2] }),
    ]));
    expect(r.calls.some(c => c.method === 'arc' && c.args[0] === 24 && c.args[1] === 0)).toBe(true);
  });

  it.each([0, -0.5, Number.NaN])('強度 %s 不繪製（開火動畫已結束）', (strength) => {
    const r = recorder();
    drawMuzzleFlash(r.ctx, 100, 100, 0, 20, strength, '#6496ff');
    expect(r.calls).toHaveLength(0);
  });

  it('不使用發光模糊或漸層', () => {
    const r = recorder();
    drawMuzzleFlash(r.ctx, 100, 100, 0, 20, 0.8, '#6496ff');
    expect(r.calls.some(c => c.method === 'createRadialGradient' || c.method === 'createLinearGradient')).toBe(false);
    expect(r.calls.some(c => c.method === 'shadowBlur')).toBe(false);
  });
});

describe('升級脈衝貼紙造型', () => {
  function run(list: ReturnType<typeof upgrade>[], now: number) {
    const r = recorder();
    drawUpgradeAnimations(r.ctx, now, 40, 0, 0, list);
    return r;
  }

  it.each([0, 120, 400, 800, 1200, 1600, 2300])('elapsed %s 都以墨線收邊，且不建立漸層', (elapsed) => {
    const r = run([upgrade()], 1000 + elapsed);
    if (r.calls.length === 0) return;
    // 後段只剩等級文字，墨線畫在 strokeText 上，兩者都算墨色收邊
    const inked = r.calls.some(
      c => (c.method === 'stroke' || c.method === 'strokeText') && c.stroke === '#2e2440',
    );
    expect(inked).toBe(true);
    expect(r.calls.some(c => c.method === 'createLinearGradient' || c.method === 'createRadialGradient')).toBe(false);
  });

  it('滿級動畫同樣不用漸層與彩虹換色', () => {
    for (const elapsed of [0, 200, 450, 700, 1000, 1600, 2300]) {
      const r = run([upgrade({ isMaxLevel: true })], 1000 + elapsed);
      expect(r.calls.some(c => c.method === 'createLinearGradient')).toBe(false);
      expect(r.calls.some(c => c.method === 'createRadialGradient')).toBe(false);
      expect(r.calls.some(c => typeof c.fill === 'string' && c.fill.startsWith('hsla('))).toBe(false);
    }
  });

  it('時長維持：普通 1500ms、滿級 2400ms 之後不再繪製', () => {
    expect(run([upgrade()], 1000 + 1501).calls).toHaveLength(0);
    expect(run([upgrade({ isMaxLevel: true })], 1000 + 2401).calls).toHaveLength(0);
    expect(run([upgrade()], 1000 + 900).calls.length).toBeGreaterThan(0);
  });

  it('等級文字改用墨線描邊，仍以金色填字', () => {
    const r = run([upgrade()], 1000 + 700);
    expect(r.calls.some(c => c.method === 'strokeText' && c.stroke === '#2e2440')).toBe(true);
    expect(r.calls.some(c => c.method === 'fillText' && c.fill === '#ffd700')).toBe(true);
  });

  it('空清單不繪製', () => {
    expect(run([], 1200).calls).toHaveLength(0);
  });
});
