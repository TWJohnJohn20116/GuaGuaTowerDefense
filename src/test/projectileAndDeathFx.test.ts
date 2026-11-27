import { describe, expect, it } from 'vitest';
import { drawProjectilesNordic } from '@/components/scenes/game-scene/projectileRenderNordic';
import { drawDeathAnimations } from '@/components/scenes/game-scene/GameCanvasDeathFx';
import { createRenderSnapshot, writeRenderSnapshot } from '@/data/renderSnapshot';
import type { DeathAnimation, DeathShard, Projectile } from '@/types/game';

interface Call { method: string; args: unknown[]; fill: string; stroke: string; width: number }

/** 記錄 Canvas 呼叫，同時捕捉「發光模糊」這種與平面貼紙風衝突的操作。 */
function recorder() {
  const calls: Call[] = [];
  let litBlur = 0;
  const state: Record<string, unknown> = {
    fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1,
    globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter', globalCompositeOperation: 'source-over',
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
        calls.push({
          method, args,
          fill: String(target.fillStyle),
          stroke: String(target.strokeStyle),
          width: Number(target.lineWidth),
        });
        return undefined;
      };
    },
    set(target, prop, value: unknown) {
      if (prop === 'shadowBlur' && typeof value === 'number' && value > 0) litBlur += 1;
      target[String(prop)] = value;
      return true;
    },
  });
  return { ctx: proxy as unknown as CanvasRenderingContext2D, calls, litBlur: () => litBlur };
}

const projectile = (over: Partial<Projectile> = {}): Projectile => ({
  id: 'p1', x: 2, y: 3, targetId: 'e1', targetX: 6, targetY: 3,
  damage: 10, speed: 0.005, size: 6, color: '#ff9632',
  towerId: 't1', towerType: 'cannon',
  ...over,
});

const snapshotOf = (projectiles: Projectile[], now = 1000) =>
  writeRenderSnapshot({ enemies: [], towers: [], projectiles }, createRenderSnapshot(), now);

const shard = (over: Partial<DeathShard> = {}): DeathShard => ({
  angleStart: 0, angleEnd: 1.1, vx: 22, vy: -34, vRot: 2.4, rotation: 0.2,
  gravity: 150, sizeMul: 0.32, color: '#c83c3c', strokeColor: '#2e2440',
  ...over,
});

const death = (over: Partial<DeathAnimation> = {}): DeathAnimation => ({
  id: 'd1', x: 3, y: 4, enemyType: 'normal', modelType: 'normal',
  color: '#c83c3c', size: 30, glowColor: null, glowIntensity: 0,
  isBoss: false, isElite: false, startTime: 1000, duration: 800,
  shards: [shard(), shard({ angleStart: 1.1, angleEnd: 2.2, sizeMul: 0.26 })],
  splashSeed: 0.25,
  ...over,
});

const EFFECTS = ['normal', 'explosive', 'electric', 'ice', 'poison', 'fire', 'wind'] as const;

const noSkin = () => undefined;

function render(projectiles: Projectile[], now = 1000, tileSize = 40) {
  const r = recorder();
  drawProjectilesNordic(r.ctx, now, tileSize, 10, 10, snapshotOf(projectiles, now), noSkin);
  return r;
}

describe('投射物貼紙造型', () => {
  it.each(EFFECTS)('%s 使用白色貼紙邊與深紫墨線，且不開發光', (hitEffect) => {
    const r = render([projectile({ hitEffect })]);
    expect(r.calls.length).toBeGreaterThan(4);
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#ffffff')).toBe(true);
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#2e2440')).toBe(true);
    expect(r.litBlur()).toBe(0);
  });

  it.each(EFFECTS)('%s 的剪影與其他命中形態不同', (hitEffect) => {
    const signature = (effect: (typeof EFFECTS)[number]) =>
      JSON.stringify(render([projectile({ hitEffect: effect })]).calls);
    for (const other of EFFECTS) {
      if (other === hitEffect) continue;
      expect(signature(hitEffect)).not.toBe(signature(other));
    }
  });

  it('主色沿用投射物顏色，皮膚覆蓋時改用皮膚色', () => {
    const base = render([projectile({ hitEffect: 'normal' })]);
    expect(base.calls.some(c => c.method === 'fill' && c.fill === '#ff9632')).toBe(true);

    const skinned = recorder();
    drawProjectilesNordic(
      skinned.ctx, 1000, 40, 10, 10,
      snapshotOf([projectile({ hitEffect: 'normal' })]),
      () => ({ projectileColor: '#22d3ee' }),
    );
    expect(skinned.calls.some(c => c.method === 'fill' && c.fill === '#22d3ee')).toBe(true);
    expect(skinned.calls.some(c => c.method === 'fill' && c.fill === '#ff9632')).toBe(false);
  });

  it('軌跡點以平面小圓繪製，不建立漸層', () => {
    const r = render([projectile({
      hitEffect: 'normal',
      trailPoints: [{ x: 1.2, y: 3, alpha: 0.8 }, { x: 1.5, y: 3, alpha: 0.4 }],
    })]);
    expect(r.calls.some(c => c.method === 'arc')).toBe(true);
    expect(r.calls.some(c => c.method === 'createLinearGradient' || c.method === 'createRadialGradient')).toBe(false);
  });

  it('雷射光束描邊三層並在時間窗後消失', () => {
    const live = render([projectile({ isInstant: true, towerType: 'laser', createdAt: 950 })], 1000);
    expect(live.calls.some(c => c.method === 'stroke' && c.stroke === '#2e2440')).toBe(true);

    const expired = render([projectile({ isInstant: true, towerType: 'laser', createdAt: 700 })], 1000);
    expect(expired.calls).toHaveLength(0);
  });

  it('閃電光束與雷射使用不同路徑，且都帶墨線', () => {
    const laser = render([projectile({ isInstant: true, towerType: 'laser', createdAt: 980 })], 1000);
    const bolt = render([projectile({ isInstant: true, towerType: 'lightning', createdAt: 980 })], 1000);
    expect(JSON.stringify(bolt.calls)).not.toBe(JSON.stringify(laser.calls));
    expect(bolt.calls.some(c => c.method === 'stroke' && c.stroke === '#2e2440')).toBe(true);
  });

  it.each([0, 8, 96])('畫格尺寸 %s 都能安全繪製且座標有限', (tileSize) => {
    const r = recorder();
    expect(() => drawProjectilesNordic(
      r.ctx, 1000, tileSize, 0, 0,
      snapshotOf([projectile({ hitEffect: 'ice', size: 12 })]),
      noSkin,
    )).not.toThrow();
  });
});

describe('死亡與命中特效貼紙造型', () => {
  function run(list: DeathAnimation[], now: number) {
    const r = recorder();
    drawDeathAnimations(r.ctx, now, 40, 0, 0, list);
    return r;
  }

  it('碎片、飛濺與衝擊環都使用墨線，不再使用加亮合成', () => {
    const r = run([death({ isElite: true })], 1400);
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#2e2440')).toBe(true);
    expect(r.calls.some(c => c.method === 'stroke' && c.stroke === '#ffffff')).toBe(true);
    expect(r.calls.some(c => c.method === 'createRadialGradient')).toBe(false);
    expect(r.litBlur()).toBe(0);
  });

  it('Boss 死亡多出地面印記與雙重衝擊環', () => {
    const elite = run([death({ isElite: true })], 1300);
    const boss = run([death({ isBoss: true })], 1300);
    expect(boss.calls.length).toBeGreaterThan(elite.calls.length);
    expect(boss.calls.some(c => c.method === 'ellipse')).toBe(true);
  });

  it('時間窗外與空清單都不繪製', () => {
    expect(run([death()], 2000).calls).toHaveLength(0);
    expect(run([], 1400).calls).toHaveLength(0);
  });

  it('碎片隨時間推進，同一幀重繪結果穩定', () => {
    const early = run([death()], 1100);
    const late = run([death()], 1600);
    expect(JSON.stringify(late.calls)).not.toBe(JSON.stringify(early.calls));
    expect(JSON.stringify(run([death()], 1600).calls)).toBe(JSON.stringify(late.calls));
  });
});
