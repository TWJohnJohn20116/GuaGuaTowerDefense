/**
 * 模擬層對外的副作用介面（LoopEventSink）
 *
 * 為什麼要這層：gameLoop 原本直接 import statsStore／tutorialStore／achievementStore／
 * audioService，讓「一幀的模擬」取決於局外可變狀態與副作用實作（見藍圖 §1.2、§2）。
 * 現在模擬層只呼叫這個介面；實際接線在 src/store/gameLoopBridge.ts（composition root），
 * 由 scripts/ci/boundaries.mjs 的邊界棘輪守住（gameLoop 不得再 import 它們）。
 *
 * 預設是 no-op：單獨 import gameLoop 的模擬測試不需要任何 store／service 也能跑。
 */
import type { EnemyType, TowerType } from '@/types/game';

export interface LoopEventSink {
  /** 敵人被擊殺：音效＋成就（onEnemyKilled／onMoneyEarned）＋統計（trackEnemyKilled） */
  enemyDied(enemyType: EnemyType, isBoss: boolean, maxHealth: number, moneyGained: number): void;
  /** 塔開火（含脈衝爆發）：音效 playTowerFire */
  towerFired(towerType: TowerType): void;
  /** 塔造成傷害：統計 trackTowerDamage */
  towerDamaged(towerId: string, damage: number): void;
  /** 塔擊殺 count 隻：統計 trackTowerKill × count */
  towerKilled(towerId: string, count: number): void;
  /** 教學是否要求把速度降回 1（目前＝isActive 且當前步驟 action 為 wait_wave_end） */
  tutorialWantsSlow(): boolean;
}

const noop = (): void => {};

let current: LoopEventSink = {
  enemyDied: noop,
  towerFired: noop,
  towerDamaged: noop,
  towerKilled: noop,
  tutorialWantsSlow: () => false,
};

/** 由 composition root（gameLoopBridge）安裝；模擬層只透過 loopSink 呼叫 */
export const installLoopEventSink = (sink: LoopEventSink): void => {
  current = sink;
};

/** 穩定的門面：安裝前後都指向同一個物件，呼叫端不必重新取值 */
export const loopSink: LoopEventSink = {
  enemyDied: (enemyType, isBoss, maxHealth, moneyGained) => current.enemyDied(enemyType, isBoss, maxHealth, moneyGained),
  towerFired: (towerType) => current.towerFired(towerType),
  towerDamaged: (towerId, damage) => current.towerDamaged(towerId, damage),
  towerKilled: (towerId, count) => current.towerKilled(towerId, count),
  tutorialWantsSlow: () => current.tutorialWantsSlow(),
};
