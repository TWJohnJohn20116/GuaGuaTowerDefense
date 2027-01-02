/**
 * gameLoop 事件匯流排的組裝點（composition root）
 *
 * 模擬層（src/store/gameLoop/**）只依賴 loopEvents.ts 的 LoopEventSink 介面，
 * 不 import 任何 store 或 service（scripts/ci/boundaries.mjs 會擋）。
 * 這個 bridge 是唯一知道「事件 → 實作」的地方：音效、統計、成就、教學。
 * gameStore.ts 匯入本檔一次即完成安裝；預設 no-op 在單獨測試模擬層時仍可用。
 */
import type { EnemyType, TowerType } from '@/types/game';
import { useAchievementStore } from './achievementStore';
import { useStatsStore } from './statsStore';
import { useTutorialStore, INTERACTIVE_TUTORIAL_STEPS } from './tutorialStore';
import { playEnemyDeath, playTowerFire } from '@/services/audioService';
import { installLoopEventSink } from './gameLoop/loopEvents';

installLoopEventSink({
  enemyDied: (enemyType: EnemyType, isBoss: boolean, maxHealth: number, moneyGained: number) => {
    playEnemyDeath(); // 擊殺音（自帶節流）
    // 追蹤成就（同步調用，避免 dynamic import 的 microtask 開銷）
    const achStore = useAchievementStore.getState();
    achStore.onEnemyKilled(enemyType, isBoss, maxHealth);
    achStore.onMoneyEarned(moneyGained);
    // 追蹤統計
    useStatsStore.getState().trackEnemyKilled(enemyType);
  },
  towerFired: (towerType: TowerType) => {
    playTowerFire(towerType); // 依塔種對應射擊音（自帶節流）
  },
  towerDamaged: (towerId: string, damage: number) => {
    useStatsStore.getState().trackTowerDamage(towerId, damage);
  },
  towerKilled: (towerId: string, count: number) => {
    const statsStore = useStatsStore.getState();
    for (let i = 0; i < count; i++) statsStore.trackTowerKill(towerId);
  },
  tutorialWantsSlow: () => {
    const tutorialState = useTutorialStore.getState();
    if (!tutorialState.isActive) return false;
    const step = INTERACTIVE_TUTORIAL_STEPS[tutorialState.currentStepIndex];
    return step?.action === 'wait_wave_end';
  },
});
