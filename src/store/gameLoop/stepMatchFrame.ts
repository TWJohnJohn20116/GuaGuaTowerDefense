/**
 * 一幀世界步進的 store orchestrator（P4 第八刀：把 updateEnemies → updateTowers → updateProjectiles 三段接上 stepMatch）
 *
 * 與現行三個 orchestrator 的行為等價，時序：重設 loopFlags → stepMatch → income set → autoUpgrade →
 * tower 教學降速 set({gameSpeed:1}) → 寫回 world → projectile 教學降速 setGameSpeed(1)。
 * 保留舊 action（updateEnemies／updateTowers／updateProjectiles）供測試與工坊直接呼叫。
 */
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { loopSink } from './loopEvents';
import { stepMatch } from '@/engine/stepMatch';
import { usePrefsStore } from '@/store/prefsStore';

export const createStepMatchFrame =
  (get: GetState, set: SetState) =>
  (deltaTime: number) => {
    loopFlags.hasNewProjectilesThisFrame = false;
    loopFlags.enemyInRange = false;

    const state = get();
    const result = stepMatch(
      {
        enemies: state.enemies,
        towers: state.towers,
        projectiles: state.projectiles,
        money: state.money,
        selectedTower: state.selectedTower,
        selectedPath: state.selectedPath,
        autoUpgradeEnabled: state.autoUpgradeEnabled,
        playerSkillStates: state.playerSkillStates,
        matchModifiers: state.matchModifiers,
        activeProtocol: state.activeProtocol,
        scriptTowerMods: state.scriptTowerMods,
        gameSpeed: usePrefsStore.getState().gameSpeed,
      },
      {
        now: Date.now(),
        deltaTime,
        addDamageText: state.addDamageText,
        addStatusText: state.addStatusText,
        addImpactParticles: state.addImpactParticles,
        addShake: state.addShake,
        towerFired: loopSink.towerFired,
        towerDamaged: loopSink.towerDamaged,
        towerKilled: loopSink.towerKilled,
        tutorialWantsSlow: loopSink.tutorialWantsSlow,
      },
    );

    // 副作用套用順序與現行三個 orchestrator 一致
    if (result.income) set({ money: result.income.money, towers: result.income.towers });

    let finalTowers = result.world.towers;
    let finalSelected = result.world.selectedTower;
    if (result.autoUpgrade) {
      const upgrade = result.autoUpgrade;
      state.upgradeTower(upgrade.tower, upgrade.path);
      // 與 updateTowers orchestrator 相同：把升級後的等級欄位合併回本幀結果
      const upgraded = get().towers.find(t => t.id === upgrade.tower.id);
      if (upgraded) {
        finalTowers = result.world.towers.map(t => t.id === upgraded.id
          ? { ...t, level: upgraded.level, upgradePath: upgraded.upgradePath, lastUpgradeTime: upgraded.lastUpgradeTime }
          : t);
        // upgradeTower 會把 selectedTower 設成升級後的塔；保留這個指向
        if (get().selectedTower?.id === upgraded.id) finalSelected = get().selectedTower;
      }
    }

    if (result.towerTutorialSlow) usePrefsStore.setState({ gameSpeed: 1 });
    if (result.enemyInRange) loopFlags.enemyInRange = true;
    if (result.hasNewProjectilesThisFrame) loopFlags.hasNewProjectilesThisFrame = true;

    set({
      towers: finalTowers,
      enemies: result.world.enemies,
      projectiles: result.world.projectiles,
      selectedTower: finalSelected,
    });

    if (result.projectileTutorialSlow) usePrefsStore.getState().setGameSpeed(1);
  };
