// 遊戲迴圈：擊殺敵人結算（金錢/分數/成就/統計 + 死亡動畫）
import type { GetState, SetState } from './shared';
import { loopSink } from './loopEvents';
import { collectMoneyAuras, getKillBountyBonus } from '@/data/moneyAura';

export const createRemoveEnemy =
  (get: GetState, set: SetState) =>
  (id: string) => {
    const { enemies, money, score, addDeathAnimation, towers } = get();
    const enemy = enemies.find(e => e.id === id);
    if (!enemy) return;

    const bounty = getKillBountyBonus(
      enemy.x,
      enemy.y,
      enemy.reward,
      collectMoneyAuras(towers),
    );
    const gained = enemy.reward + bounty;

    set({
      enemies: enemies.filter(e => e.id !== id),
      money: money + gained,
      score: score + enemy.reward,
    });

    // 觸發死亡動畫
    if (addDeathAnimation) addDeathAnimation(enemy);
    if (bounty > 0) get().addMoneyText(enemy.x, enemy.y, bounty, true);

    // 對外副作用（擊殺音／成就／統計）統一走 LoopEventSink，實際接線在 gameLoopBridge；
    // 模擬層不再直接 import 那些 store／service（見 scripts/ci/boundaries.mjs）。
    const isBoss = enemy.type === 'boss' || enemy.type === 'miniboss';
    loopSink.enemyDied(enemy.type, isBoss, enemy.maxHealth, gained);
  };
