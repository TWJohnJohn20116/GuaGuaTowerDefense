/**
 * 自動升級（updateTowers orchestrator）：升級後的等級必須保留（round 13 修正 quirk）
 *
 * 背景：舊版 updateTowers 先呼叫 upgradeTower（store.towers 換成升級後），最後又用升級前的
 * towers 算出 updatedTowers 蓋回 → 同幀升級被還原，只留下扣款與升級歷史。
 * 這裡鎖住修正後的行為：升級保留、扣款正確。
 */
import { describe, expect, it } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { usePrefsStore } from '@/store/prefsStore';
import { createNeutralMatchModifiers } from '@/store/matchModifiers';
import { makeTower } from '@/test/fixtures';

describe('updateTowers 自動升級', () => {
  it('autoUpgradeEnabled：同幀升級後等級保留，金錢扣除升級費', () => {
    const tower = makeTower({ id: 't1', type: 'basic', pos: { x: 5.5, y: 5.5 }, level: 2, upgradePath: 'A', lastFireTime: 0 });
    usePrefsStore.setState({ gameSpeed: 1 });
    useGameStore.setState({
      towers: [tower],
      enemies: [],
      projectiles: [],
      money: 1_000_000,
      autoUpgradeEnabled: true,
      matchModifiers: createNeutralMatchModifiers(),
      activeProtocol: null,
      scriptTowerMods: {},
      selectedTower: null,
    });

    useGameStore.getState().updateTowers(16);

    const after = useGameStore.getState();
    expect(after.towers[0].level).toBe(3);
    expect(after.towers[0].upgradePath).toBe('A');
    expect(after.money).toBeLessThan(1_000_000);
  });
});
