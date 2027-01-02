/**
 * 敵人擊殺結算（P4 第四刀：從 src/store/gameLoop/removeEnemy.ts 抽出的純函式）
 *
 * 只算「殺了這隻敵人，金錢／分數變成多少、剩哪些敵人」，不寫 store、不播音效；
 * 寫回 store 與對外副作用（死亡動畫、金錢文字、loopSink）留在 orchestrator。
 */
import type { Enemy, Tower } from '@/types/game';
import { collectMoneyAuras, getKillBountyBonus } from '@/data/moneyAura';

export interface EnemyKillResult {
  enemy: Enemy;
  enemies: Enemy[];
  money: number;
  score: number;
  /** 金錢光環加成的額外賞金（0 表示沒有） */
  bounty: number;
  /** 實際入帳金額：enemy.reward + bounty */
  gained: number;
  isBoss: boolean;
}

/** 找不到敵人時回傳 null（呼叫端直接 return，不寫 store） */
export function resolveEnemyKill(
  enemies: Enemy[],
  towers: Tower[],
  money: number,
  score: number,
  id: string,
): EnemyKillResult | null {
  const enemy = enemies.find(e => e.id === id);
  if (!enemy) return null;

  const bounty = getKillBountyBonus(
    enemy.x,
    enemy.y,
    enemy.reward,
    collectMoneyAuras(towers),
  );
  const gained = enemy.reward + bounty;

  return {
    enemy,
    enemies: enemies.filter(e => e.id !== id),
    money: money + gained,
    score: score + enemy.reward,
    bounty,
    gained,
    isBoss: enemy.type === 'boss' || enemy.type === 'miniboss',
  };
}
