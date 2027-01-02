/**
 * resolveEnemyKill：擊殺結算純函式（P4 第四刀）
 *
 * 鎖住：找不到敵人回傳 null、金錢／分數入帳、敵人被移除、金錢光環內外賞金、boss 判定。
 */
import { describe, expect, it } from 'vitest';
import { resolveEnemyKill } from '@/engine/enemyKill';
import { makeEnemy, makeTower } from '@/test/fixtures';

describe('resolveEnemyKill', () => {
  it('找不到敵人時回傳 null', () => {
    const result = resolveEnemyKill([makeEnemy({ id: 'e1' })], [], 100, 0, 'missing');
    expect(result).toBeNull();
  });

  it('無光環：入帳 enemy.reward，分數同步增加，敵人被移除', () => {
    const enemy = makeEnemy({ id: 'e1', type: 'normal', reward: 10, x: 0, y: 0 });
    const other = makeEnemy({ id: 'e2' });
    const result = resolveEnemyKill([enemy, other], [], 100, 5, 'e1');
    expect(result).not.toBeNull();
    expect(result!.enemy.id).toBe('e1');
    expect(result!.enemies.map(e => e.id)).toEqual(['e2']);
    expect(result!.bounty).toBe(0);
    expect(result!.gained).toBe(10);
    expect(result!.money).toBe(110);
    expect(result!.score).toBe(15);
    expect(result!.isBoss).toBe(false);
  });

  it('金錢光環內：額外賞金 = max(1, round(reward × 0.3))，圈外為 0', () => {
    const moneyTower = makeTower({ id: 'm1', type: 'money', pos: { x: 5, y: 5 }, level: 1 });
    const inside = makeEnemy({ id: 'in', reward: 100, x: 5, y: 6 });
    const outside = makeEnemy({ id: 'out', reward: 100, x: 0, y: 0 });

    const rIn = resolveEnemyKill([inside], [moneyTower], 0, 0, 'in');
    expect(rIn!.bounty).toBe(30);
    expect(rIn!.gained).toBe(130);
    expect(rIn!.money).toBe(130);

    const rOut = resolveEnemyKill([outside], [moneyTower], 0, 0, 'out');
    expect(rOut!.bounty).toBe(0);
    expect(rOut!.gained).toBe(100);
  });

  it('boss 與 miniboss 標記 isBoss，其餘不標', () => {
    const boss = resolveEnemyKill([makeEnemy({ id: 'b', type: 'boss' })], [], 0, 0, 'b');
    const mini = resolveEnemyKill([makeEnemy({ id: 'm', type: 'miniboss' })], [], 0, 0, 'm');
    const normal = resolveEnemyKill([makeEnemy({ id: 'n', type: 'normal' })], [], 0, 0, 'n');
    expect(boss!.isBoss).toBe(true);
    expect(mini!.isBoss).toBe(true);
    expect(normal!.isBoss).toBe(false);
  });
});
