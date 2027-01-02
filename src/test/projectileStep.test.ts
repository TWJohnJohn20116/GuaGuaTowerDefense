/**
 * stepProjectile：投射物單步模擬純函式（P4 第一、二刀）
 *
 * 鎖住：直接命中扣血並回傳 false、addDamage 收到傷害；目標消失時續飛回傳 true；逾時回傳 false。
 */
import { describe, expect, it, vi } from 'vitest';
import { stepProjectile, type ProjStepCtx } from '@/engine/projectileStep';
import { makeEnemy } from '@/test/fixtures';
import { buildSpatialHash } from '@/utils/spatialHash';
import { DEFAULT_PATH } from '@/data/gameData';
import type { Enemy, Projectile } from '@/types/game';

const noop = (): void => {};

const makeProjectile = (over: Partial<Projectile> = {}): Projectile => ({
  id: 'p1', x: 5, y: 5, targetId: 'e1', targetX: 5, targetY: 5,
  damage: 10, speed: 0.003, size: 5, color: '#ffffff', towerId: 't1', towerType: 'basic',
  isInstant: false, isCrit: false, createdAt: 1_000_000, rotation: 0, prevX: 5, prevY: 5,
  trailPoints: [], homingStrength: 0.8, curveOffset: 0, lifetime: 0, maxLifetime: 3000,
  piercing: false, hitEffect: 'normal',
  ...over,
});

const makeCtx = (enemies: Enemy[], over: Partial<ProjStepCtx> = {}): ProjStepCtx => {
  const enemyIdxById = new Map<string, number>();
  enemies.forEach((e, i) => enemyIdxById.set(e.id, i));
  return {
    now: 1_000_000, deltaTime: 16, updatedEnemies: enemies, enemyIdxById,
    enemyHash: buildSpatialHash(enemies),
    addDamage: noop, checkKill: noop,
    addDamageText: noop, addStatusText: noop, addImpactParticles: noop, addShake: noop,
    selectedPath: DEFAULT_PATH,
    ...over,
  };
};

describe('stepProjectile', () => {
  it('直接命中：敵人扣血、回傳 false（移除投射物）、addDamage 收到傷害', () => {
    const enemies = [makeEnemy({ id: 'e1', x: 5, y: 5, health: 100, maxHealth: 100, speed: 0 })];
    const addDamage = vi.fn();
    const ctx = makeCtx(enemies, { addDamage });
    const proj = makeProjectile();
    const kept = stepProjectile(proj, ctx);
    expect(kept).toBe(false);
    expect(ctx.updatedEnemies[0].health).toBeLessThan(100);
    expect(addDamage).toHaveBeenCalled();
    expect(addDamage.mock.calls[0][0]).toBe('t1');
    expect(addDamage.mock.calls[0][1]).toBeGreaterThan(0);
  });

  it('目標已不存在：非瞬間投射物續飛一小段並回傳 true', () => {
    const ctx = makeCtx([]);
    const proj = makeProjectile({ targetId: 'gone', rotation: 0 });
    const kept = stepProjectile(proj, ctx);
    expect(kept).toBe(true);
    expect(proj.x).toBeGreaterThan(5);
  });

  it('超過 maxLifetime：回傳 false（移除）', () => {
    const ctx = makeCtx([makeEnemy({ id: 'e1', x: 5, y: 5 })]);
    const proj = makeProjectile({ lifetime: 5000, maxLifetime: 3000 });
    expect(stepProjectile(proj, ctx)).toBe(false);
  });
});
