// 遊戲迴圈：塔攻擊 orchestrator
// 一幀的塔模擬規則已搬到 src/engine/towerStep.ts（P4 第五刀，原樣搬移）；
// 本檔只負責組 ctx、依原順序套用副作用（錢塔收入 set → 自動升級 upgradeTower → 教學降速 set → 最終 set）與同步 loopFlags。
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { loopSink } from './loopEvents';
import { stepTowers } from '@/engine/towerStep';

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
      gameSpeed: state.gameSpeed,
      addDamageText: state.addDamageText,
      addImpactParticles: state.addImpactParticles,
      addShake: state.addShake,
      towerFired: loopSink.towerFired,
      towerDamaged: loopSink.towerDamaged,
      towerKilled: loopSink.towerKilled,
      tutorialWantsSlow: loopSink.tutorialWantsSlow,
    });

    // 與原實作相同的副作用順序：錢塔收入 set → 自動升級 upgradeTower → 教學降速 set → 最終 set
    if (result.income) set({ money: result.income.money, towers: result.income.towers });
    if (result.autoUpgrade) state.upgradeTower(result.autoUpgrade.tower, result.autoUpgrade.path);
    if (result.tutorialSlow) set({ gameSpeed: 1 });
    if (result.enemyInRange) loopFlags.enemyInRange = true;
    if (result.hasNewProjectilesThisFrame) loopFlags.hasNewProjectilesThisFrame = true;
    set({ towers: result.towers, enemies: result.enemies, projectiles: result.projectiles });
  };
