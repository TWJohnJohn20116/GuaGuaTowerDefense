/**
 * stepTowers：塔單步模擬純函式（P4 第五刀）
 *
 * 鎖住：冷卻中快路徑（只轉向不發射）、冷卻結束開火、錢塔收入回傳 income、
 * enemyInRange／hasNewProjectilesThisFrame 旗標、教學降速回傳 tutorialSlow。
 */
import { describe, expect, it, vi } from 'vitest';
import { stepTowers, type TowerStepCtx } from '@/engine/towerStep';
import { createInitialPlayerSkillStates } from '@/store/gameStorePlayerSkills';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeEnemy, makeTower } from '@/test/fixtures';
import type { Enemy, Tower } from '@/types/game';

const noop = (): void => {};

const makeCtx = (over: Partial<TowerStepCtx> = {}): TowerStepCtx => ({
  towers: [],
  enemies: [],
  projectiles: [],
  autoUpgradeEnabled: false,
  money: 100,
  playerSkillStates: createInitialPlayerSkillStates(),
  now: 1_000_000,
  deltaTime: 16,
  matchModifiers: createNeutralMatchModifiers(),
  activeProtocol: null,
  scriptTowerMods: {},
  gameSpeed: 1,
  addDamageText: noop,
  addImpactParticles: noop,
  addShake: noop,
  towerFired: noop,
  towerDamaged: noop,
  towerKilled: noop,
  tutorialWantsSlow: () => false,
  ...over,
});

const nearEnemy = (): Enemy => makeEnemy({ id: 'e1', x: 5.5, y: 4.5, health: 500, maxHealth: 500, speed: 0 });
const basicTower = (over: Partial<Tower> = {}): Tower =>
  makeTower({ id: 't1', type: 'basic', pos: { x: 5.5, y: 5.5 }, rotation: 0, lastFireTime: 0, ...over });

describe('stepTowers', () => {
  it('冷卻中：只轉向不發射，不觸發 towerFired', () => {
    const tower = basicTower({ lastFireTime: 1_000_000 });
    const towerFired = vi.fn();
    const result = stepTowers(makeCtx({ towers: [tower], enemies: [nearEnemy()], towerFired }));
    expect(result.projectiles).toHaveLength(0);
    expect(result.hasNewProjectilesThisFrame).toBe(false);
    expect(towerFired).not.toHaveBeenCalled();
    expect(result.towers[0].rotation).toBeLessThan(0);
    expect(result.towers[0].target?.id).toBe('e1');
  });

  it('冷卻結束：開火產生投射物並觸發 towerFired，enemyInRange 為 true', () => {
    const tower = basicTower();
    const towerFired = vi.fn();
    const result = stepTowers(makeCtx({ towers: [tower], enemies: [nearEnemy()], towerFired }));
    expect(result.projectiles.length).toBeGreaterThan(0);
    expect(result.hasNewProjectilesThisFrame).toBe(true);
    expect(result.enemyInRange).toBe(true);
    expect(towerFired).toHaveBeenCalledWith('basic');
  });

  it('沒有敵人時 enemyInRange 為 false', () => {
    const result = stepTowers(makeCtx({ towers: [basicTower()] }));
    expect(result.enemyInRange).toBe(false);
  });

  it('錢塔：收入放進 income（money 與 moneyGenerated），不直接寫 store', () => {
    const moneyTower = makeTower({ id: 'm1', type: 'money', pos: { x: 0.5, y: 0.5 } });
    const result = stepTowers(makeCtx({ towers: [moneyTower], money: 100, deltaTime: 1000 }));
    expect(result.income).not.toBeNull();
    expect(result.income!.money).toBeCloseTo(110, 5);
    expect(result.income!.towers[0].moneyGenerated).toBeCloseTo(10, 5);
  });

  it('教學降速：gameSpeed > 1、本幀有開火且 tutorialWantsSlow 為 true → tutorialSlow 為 true', () => {
    const ctx = makeCtx({ towers: [basicTower()], enemies: [nearEnemy()], gameSpeed: 2, tutorialWantsSlow: () => true });
    const result = stepTowers(ctx);
    expect(result.hasNewProjectilesThisFrame).toBe(true);
    expect(result.tutorialSlow).toBe(true);

    const resultNoSlow = stepTowers(makeCtx({ towers: [basicTower()], enemies: [nearEnemy()], gameSpeed: 2 }));
    expect(resultNoSlow.tutorialSlow).toBe(false);
  });
});
