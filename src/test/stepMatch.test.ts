/**
 * stepMatch：一幀 headless 世界步進（P4 第七刀）
 *
 * 鎖住：敵人→塔→投射物三段串接後，塔在同幀對敵人造成傷害；無敵人時不開火；
 * income／autoUpgrade／tutorialSlow 以結果欄位回傳。
 */
import { describe, expect, it } from 'vitest';
import { stepMatch, type MatchStepCtx, type MatchWorld } from '@/engine/stepMatch';
import { createInitialPlayerSkillStates } from '@/store/gameStorePlayerSkills';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeEnemy, makeTower } from '@/test/fixtures';
import { DEFAULT_PATH } from '@/data/gameData';

const noop = (): void => {};

const makeWorld = (over: Partial<MatchWorld> = {}): MatchWorld => ({
  enemies: [],
  towers: [],
  projectiles: [],
  money: 100,
  selectedTower: null,
  selectedPath: DEFAULT_PATH,
  autoUpgradeEnabled: false,
  playerSkillStates: createInitialPlayerSkillStates(),
  matchModifiers: createNeutralMatchModifiers(),
  activeProtocol: null,
  scriptTowerMods: {},
  gameSpeed: 1,
  ...over,
});

const makeCtx = (over: Partial<MatchStepCtx> = {}): MatchStepCtx => ({
  now: 1_000_000,
  deltaTime: 16,
  addDamageText: noop,
  addStatusText: noop,
  addImpactParticles: noop,
  addShake: noop,
  towerFired: noop,
  towerDamaged: noop,
  towerKilled: noop,
  tutorialWantsSlow: () => false,
  ...over,
});

describe('stepMatch', () => {
  it('塔在同幀對路徑起點的敵人造成傷害（敵人→塔→投射物串接）', () => {
    // zigzag 起點 (0,6)；stepEnemies 會把 speed 0 的敵人吸附到路徑起點
    const tower = makeTower({ id: 't1', type: 'basic', pos: { x: 0.5, y: 5.5 }, rotation: 0, lastFireTime: 0 });
    const enemy = makeEnemy({ id: 'e1', x: 0, y: 6, health: 500, maxHealth: 500, speed: 0 });
    const result = stepMatch(makeWorld({ towers: [tower], enemies: [enemy] }), makeCtx());
    expect(result.hasNewProjectilesThisFrame).toBe(true);
    expect(result.enemyInRange).toBe(true);
    expect(result.world.enemies[0].health).toBeLessThan(500);
    expect(result.income).toBeNull();
    expect(result.autoUpgrade).toBeNull();
    expect(result.tutorialSlow).toBe(false);
  });

  it('沒有敵人時不開火、旗標為 false、世界維持空', () => {
    const tower = makeTower({ id: 't1', type: 'basic', pos: { x: 0.5, y: 5.5 }, rotation: 0, lastFireTime: 0 });
    const result = stepMatch(makeWorld({ towers: [tower] }), makeCtx());
    expect(result.hasNewProjectilesThisFrame).toBe(false);
    expect(result.enemyInRange).toBe(false);
    expect(result.world.enemies).toEqual([]);
    expect(result.world.projectiles).toEqual([]);
  });

  it('教學降速：gameSpeed 2 且 tutorialWantsSlow 為 true 時回傳 tutorialSlow', () => {
    const tower = makeTower({ id: 't1', type: 'basic', pos: { x: 0.5, y: 5.5 }, rotation: 0, lastFireTime: 0 });
    const enemy = makeEnemy({ id: 'e1', x: 0, y: 6, health: 500, maxHealth: 500, speed: 0 });
    const result = stepMatch(
      makeWorld({ towers: [tower], enemies: [enemy], gameSpeed: 2 }),
      makeCtx({ tutorialWantsSlow: () => true }),
    );
    expect(result.tutorialSlow).toBe(true);
    expect(result.towerTutorialSlow).toBe(true);
    // tower 步驟已把 gameSpeed 降為 1 餵給 projectile 步驟 → 不會重複觸發
    expect(result.projectileTutorialSlow).toBe(false);
  });
});
