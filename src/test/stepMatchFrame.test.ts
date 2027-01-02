/**
 * stepMatchFrame（P4 第八刀）：與舊三段 action 等價
 *
 * 同一初始狀態跑一幀，分別用 updateEnemies→updateTowers→updateProjectiles 與 stepMatchFrame，
 * 比較敵人／塔／金錢／投射物的結果必須一致；並確認這一幀真的有命中（不是空跑）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { useShellStore } from '@/store/shellStore';
import { usePrefsStore } from '@/store/prefsStore';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeEnemy, makeTower } from '@/test/fixtures';
import { DEFAULT_PATH, DIFFICULTY_MODIFIERS, PATHS } from '@/data/gameData';

const FRAME_MS = 16;

const setup = () => {
  usePrefsStore.setState({ gameSpeed: 1 });
  useShellStore.setState({ scene: 'game' });
  useGameStore.setState({
    selectedPath: DEFAULT_PATH,
    activeMap: PATHS[DEFAULT_PATH] ?? null,
    // zigzag 起點 (0,6)；塔放在 (0.5,5.5) 讓 basic 塔的射程（4）覆蓋到
    towers: [makeTower({ id: 't1', type: 'basic', pos: { x: 0.5, y: 5.5 }, rotation: 0, lastFireTime: 0 })],
    enemies: [makeEnemy({ id: 'e1', x: 0, y: 6, health: 500, maxHealth: 500, speed: 0 })],
    projectiles: [],
    money: 100,
    autoUpgradeEnabled: false,
    matchModifiers: createNeutralMatchModifiers(),
    activeProtocol: null,
    scriptTowerMods: {},
    selectedTower: null,
    isGameOver: false,
    enemiesRemaining: 1,
    currentWave: 1,
    difficultyModifiers: DIFFICULTY_MODIFIERS.normal,
  });
};

const snapshot = () => {
  const s = useGameStore.getState();
  return {
    enemies: s.enemies.map(e => ({ id: e.id, health: e.health, x: e.x, y: e.y, progress: e.progress, pathIndex: e.pathIndex })),
    towers: s.towers.map(t => ({ id: t.id, level: t.level, kills: t.kills, totalDamage: t.totalDamage, rotation: t.rotation })),
    money: s.money,
    projectiles: s.projectiles.map(p => ({ targetId: p.targetId, damage: p.damage, isCrit: p.isCrit })),
  };
};

describe('stepMatchFrame 與舊三段 action 等價', () => {
  beforeEach(() => {
    // basic 塔自帶 10% 暴擊；固定亂數（0.999 不暴擊）讓兩邊結果可比較
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('同一初始狀態跑一幀：敵人／塔／金錢／投射物與 updateEnemies→updateTowers→updateProjectiles 一致', () => {
    setup();
    const st = useGameStore.getState();
    st.updateEnemies(FRAME_MS, 50);
    st.updateTowers(FRAME_MS);
    st.updateProjectiles(FRAME_MS);
    const legacy = snapshot();

    setup();
    useGameStore.getState().stepMatchFrame(FRAME_MS);
    const next = snapshot();

    expect(next.enemies).toEqual(legacy.enemies);
    expect(next.towers).toEqual(legacy.towers);
    expect(next.money).toBeCloseTo(legacy.money, 6);
    expect(next.projectiles).toEqual(legacy.projectiles);
  });

  it('stepMatchFrame 這一幀真的有命中：敵人扣血', () => {
    setup();
    useGameStore.getState().stepMatchFrame(FRAME_MS);
    expect(useGameStore.getState().enemies[0].health).toBeLessThan(500);
  });
});
