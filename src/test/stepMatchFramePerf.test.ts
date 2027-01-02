/**
 * stepMatchFrame 壓力煙霧測試＋耗時記錄（非回歸門檻）
 *
 * 用中等規模場景（500 敵人 × 30 塔）跑 20 幀 stepMatchFrame：
 * 只斷言不拋錯、數值有限；並用 console.info 記錄每幀平均耗時（jsdom 數字僅供參考）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { useShellStore } from '@/store/shellStore';
import { usePrefsStore } from '@/store/prefsStore';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeEnemy, makeTower } from '@/test/fixtures';
import { DEFAULT_PATH, DIFFICULTY_MODIFIERS, PATHS } from '@/data/gameData';
import type { Enemy, Tower } from '@/types/game';

const ENEMY_COUNT = 500;
const TOWER_COUNT = 30;
const FRAMES = 20;

const buildScene = () => {
  const enemies: Enemy[] = [];
  for (let i = 0; i < ENEMY_COUNT; i++) {
    enemies.push(makeEnemy({
      id: `e${i}`,
      x: (i % 50) / 5,
      y: Math.floor(i / 50) / 5,
      health: 500,
      maxHealth: 500,
      speed: 0,
    }));
  }
  const towers: Tower[] = [];
  for (let i = 0; i < TOWER_COUNT; i++) {
    towers.push(makeTower({
      id: `t${i}`,
      type: 'basic',
      pos: { x: (i % 10) + 0.5, y: Math.floor(i / 10) + 0.5 },
      rotation: 0,
      lastFireTime: 0,
    }));
  }
  usePrefsStore.setState({ gameSpeed: 1 });
  useShellStore.setState({ scene: 'game' });
  useGameStore.setState({
    selectedPath: DEFAULT_PATH,
    activeMap: PATHS[DEFAULT_PATH] ?? null,
    enemies,
    towers,
    projectiles: [],
    money: 100000,
    autoUpgradeEnabled: false,
    matchModifiers: createNeutralMatchModifiers(),
    activeProtocol: null,
    scriptTowerMods: {},
    selectedTower: null,
    isGameOver: false,
    enemiesRemaining: ENEMY_COUNT,
    currentWave: 1,
    difficultyModifiers: DIFFICULTY_MODIFIERS.normal,
  });
};

describe('stepMatchFrame 壓力煙霧', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it(`${ENEMY_COUNT} 敵人 × ${TOWER_COUNT} 塔跑 ${FRAMES} 幀：不拋錯、數值有限`, () => {
    buildScene();
    const started = performance.now();
    for (let f = 0; f < FRAMES; f++) useGameStore.getState().stepMatchFrame(16);
    const msPerFrame = (performance.now() - started) / FRAMES;
    const s = useGameStore.getState();
    expect(s.enemies.length).toBeLessThanOrEqual(ENEMY_COUNT);
    expect(Number.isFinite(s.money)).toBe(true);
    expect(s.towers.every(t => Number.isFinite(t.rotation))).toBe(true);
    console.info(`[stepMatchFrame] ${ENEMY_COUNT}x${TOWER_COUNT}: ${msPerFrame.toFixed(2)} ms/frame (jsdom, reference only)`);
  });
});
