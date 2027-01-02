// 遊戲迴圈：擊殺敵人結算 orchestrator
// 結算規則（賞金光環、金錢／分數）已搬到 src/engine/enemyKill.ts（P4 第四刀，純函式）；
// 本檔只負責寫回 store 與觸發對外副作用（死亡動畫、金錢文字、loopSink）。
import type { GetState, SetState } from './shared';
import { loopSink } from './loopEvents';
import { resolveEnemyKill } from '@/engine/enemyKill';

export const createRemoveEnemy =
  (get: GetState, set: SetState) =>
  (id: string) => {
    const { enemies, money, score, addDeathAnimation, towers, addMoneyText } = get();
    const result = resolveEnemyKill(enemies, towers, money, score, id);
    if (!result) return;

    set({
      enemies: result.enemies,
      money: result.money,
      score: result.score,
    });

    // 觸發死亡動畫
    if (addDeathAnimation) addDeathAnimation(result.enemy);
    if (result.bounty > 0) addMoneyText(result.enemy.x, result.enemy.y, result.bounty, true);

    // 對外副作用（擊殺音／成就／統計）統一走 LoopEventSink，實際接線在 gameLoopBridge；
    // 模擬層不再直接 import 那些 store／service（見 scripts/ci/boundaries.mjs）。
    loopSink.enemyDied(result.enemy.type, result.isBoss, result.enemy.maxHealth, result.gained);
  };
