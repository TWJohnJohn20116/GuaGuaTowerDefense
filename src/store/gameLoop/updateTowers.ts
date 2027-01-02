// 遊戲迴圈：塔攻擊 orchestrator
// 一幀的塔模擬規則已搬到 src/engine/towerStep.ts（P4 第五刀，原樣搬移）；
// 本檔只負責組 ctx、依原順序套用副作用（錢塔收入 set → 自動升級 upgradeTower → 教學降速 set → 最終 set）與同步 loopFlags。
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { loopSink } from './loopEvents';
import { stepTowers } from '@/engine/towerStep';
import { usePrefsStore } from '@/store/prefsStore';

export const createUpdateTowers =
  (get: GetState, set: SetState) =>
  (deltaTime: number) => {
    const state = get();
    const result = stepTowers({
      towers: state.towers,
      enemies: state.enemies,
      projectiles: state.projectiles,
      autoUpgradeEnabled: state.autoUpgradeEnabled,
      money: state.money,
      playerSkillStates: state.playerSkillStates,
      now: Date.now(),
      deltaTime,
      matchModifiers: state.matchModifiers,
      activeProtocol: state.activeProtocol,
      scriptTowerMods: state.scriptTowerMods,
      gameSpeed: usePrefsStore.getState().gameSpeed,
      addDamageText: state.addDamageText,
      addImpactParticles: state.addImpactParticles,
      addShake: state.addShake,
      towerFired: loopSink.towerFired,
      towerDamaged: loopSink.towerDamaged,
      towerKilled: loopSink.towerKilled,
      tutorialWantsSlow: loopSink.tutorialWantsSlow,
    });

    // 副作用順序：錢塔收入 set → 自動升級 upgradeTower → 教學降速 set → 最終 set
    if (result.income) set({ money: result.income.money, towers: result.income.towers });
    let finalTowers = result.towers;
    if (result.autoUpgrade) {
      const upgrade = result.autoUpgrade;
      state.upgradeTower(upgrade.tower, upgrade.path);
      // 修正既有 quirk：upgradeTower 已把升級後的 towers 寫進 store，舊版最終 set 又用升級前的
      // result.towers 蓋回去（等級被還原、只留下扣款與升級歷史）。這裡把升級後的等級欄位合併回
      // 本幀的 result.towers（其餘塔的 rotation／target／lastFireTime 等本幀更新保留）。
      const upgraded = get().towers.find(t => t.id === upgrade.tower.id);
      if (upgraded) {
        finalTowers = result.towers.map(t => t.id === upgraded.id
          ? { ...t, level: upgraded.level, upgradePath: upgraded.upgradePath, lastUpgradeTime: upgraded.lastUpgradeTime }
          : t);
      }
    }
    if (result.tutorialSlow) usePrefsStore.setState({ gameSpeed: 1 });
    if (result.enemyInRange) loopFlags.enemyInRange = true;
    if (result.hasNewProjectilesThisFrame) loopFlags.hasNewProjectilesThisFrame = true;
    set({ towers: finalTowers, enemies: result.enemies, projectiles: result.projectiles });
  };
