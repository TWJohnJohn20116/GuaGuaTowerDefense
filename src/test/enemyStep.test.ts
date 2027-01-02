/**
 * stepEnemies：敵人單步模擬純函式（P4 第三刀）
 *
 * 鎖住：普通路徑前進、中毒 DOT 扣血、無敵人時的空結果、無塔受傷時 towers 為 null。
 */
import { describe, expect, it } from 'vitest';
import { stepEnemies, type EnemyStepCtx } from '@/engine/enemyStep';
import { makeEnemy } from '@/test/fixtures';
import { DEFAULT_PATH } from '@/data/gameData';
import type { Enemy } from '@/types/game';

const noop = (): void => {};

const makeCtx = (enemies: Enemy[], over: Partial<EnemyStepCtx> = {}): EnemyStepCtx => ({
  enemies,
  towers: [],
  selectedPath: DEFAULT_PATH,
  selectedTower: null,
  now: 1_000_000,
  deltaTime: 16,
  addDamageText: noop,
  addImpactParticles: noop,
  addShake: noop,
  ...over,
});

describe('stepEnemies', () => {
  it('一般敵人沿普通路徑前進，無塔受傷時 towers 回傳 null', () => {
    const enemy = makeEnemy({ id: 'e1', x: 0, y: 0, speed: 1 });
    const result = stepEnemies(makeCtx([enemy]));
    expect(result.towers).toBeNull();
    expect(result.selectedTower).toBeUndefined();
    expect(result.enemies).toHaveLength(1);
    expect(result.enemies[0].progress).toBeGreaterThan(enemy.progress);
  });

  it('中毒的敵人會扣血（DOT × deltaSec）', () => {
    const enemy = makeEnemy({
      id: 'e-poison', x: 0, y: 0, speed: 1, health: 100, maxHealth: 100,
      effects: [{ type: 'poison', value: 100, duration: 10_000, startTime: 999_000 }],
    });
    const result = stepEnemies(makeCtx([enemy]));
    expect(result.enemies[0].health).toBeLessThan(100);
  });

  it('凍結的敵人不會前進（progress 不變）', () => {
    const enemy = makeEnemy({
      id: 'e-frozen', x: 0, y: 0, speed: 1,
      effects: [{ type: 'freeze', value: 0, duration: 10_000, startTime: 999_000 }],
    });
    const result = stepEnemies(makeCtx([enemy]));
    expect(result.enemies[0].progress).toBe(enemy.progress);
  });

  it('沒有敵人時回傳空陣列且 towers 為 null', () => {
    const result = stepEnemies(makeCtx([]));
    expect(result.enemies).toEqual([]);
    expect(result.towers).toBeNull();
  });
});
