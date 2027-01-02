/**
 * stepMatchFrame 壓力煙霧測試＋耗時記錄（非回歸門檻）
 *
 * 用中等與較大規模場景跑 stepMatchFrame：
 * 只斷言不拋錯、數值有限；並用 console.info 記錄每幀耗時的 avg／p95／max（jsdom 數字僅供參考）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { useShellStore } from '@/store/shellStore';
import { usePrefsStore } from '@/store/prefsStore';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeEnemy, makeTower } from '@/test/fixtures';
import { DEFAULT_PATH, DIFFICULTY_MODIFIERS, PATHS } from '@/data/gameData';
import type { Enemy, Tower } from '@/types/game';

const buildScene = (enemyCount: number, towerCount: number) => {
  const enemies: Enemy[] = [];
  for (let i = 0; i < enemyCount; i++) {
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
  for (let i = 0; i < towerCount; i++) {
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
    enemiesRemaining: enemyCount,
    currentWave: 1,
    difficultyModifiers: DIFFICULTY_MODIFIERS.normal,
  });
};

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];

const measure = (enemyCount: number, towerCount: number, frames: number) => {
  buildScene(enemyCount, towerCount);
  const frameMs: number[] = [];
  for (let f = 0; f < frames; f++) {
    const started = performance.now();
    useGameStore.getState().stepMatchFrame(16);
    frameMs.push(performance.now() - started);
  }
  const sorted = [...frameMs].sort((a, b) => a - b);
  const avg = frameMs.reduce((sum, ms) => sum + ms, 0) / frames;
  const s = useGameStore.getState();
  expect(s.enemies.length).toBeLessThanOrEqual(enemyCount);
  expect(Number.isFinite(s.money)).toBe(true);
  expect(s.towers.every(t => Number.isFinite(t.rotation))).toBe(true);
  console.info(`[stepMatchFrame] ${enemyCount}x${towerCount}: avg ${avg.toFixed(2)} · p95 ${percentile(sorted, 0.95).toFixed(2)} · max ${sorted[sorted.length - 1].toFixed(2)} ms/frame (jsdom, reference only)`);
};

describe('stepMatchFrame 壓力煙霧', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('500 敵人 × 30 塔 × 20 幀：不拋錯、數值有限', () => {
    measure(500, 30, 20);
  });

  it('2000 敵人 × 50 塔 × 15 幀：不拋錯、數值有限', () => {
    measure(2000, 50, 15);
  });
});
