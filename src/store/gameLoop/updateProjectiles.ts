// 遊戲迴圈：投射物更新 orchestrator
// 整幀的投射物規則已搬到 src/engine/projectileFrame.ts（P4 第六刀）；單顆投射物的規則在 src/engine/projectileStep.ts。
// 本檔只負責組 ctx、套用教學降速（setGameSpeed(1)）與寫回 store。
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { loopSink } from './loopEvents';
import { stepProjectileFrame } from '@/engine/projectileFrame';
import { usePrefsStore } from '@/store/prefsStore';

export const createUpdateProjectiles =
  (get: GetState, set: SetState) =>
  (deltaTime: number) => {
    const state = get();
    const result = stepProjectileFrame({
      projectiles: state.projectiles,
      enemies: state.enemies,
      towers: state.towers,
      selectedTower: state.selectedTower,
      selectedPath: state.selectedPath,
      now: Date.now(),
      deltaTime,
      hasNewProjectilesThisFrame: loopFlags.hasNewProjectilesThisFrame,
      enemyInRange: loopFlags.enemyInRange,
      gameSpeed: usePrefsStore.getState().gameSpeed,
      addDamageText: state.addDamageText,
      addStatusText: state.addStatusText,
      addImpactParticles: state.addImpactParticles,
      addShake: state.addShake,
      towerDamaged: loopSink.towerDamaged,
      towerKilled: loopSink.towerKilled,
      tutorialWantsSlow: loopSink.tutorialWantsSlow,
    });

    if (result.tutorialSlow) usePrefsStore.getState().setGameSpeed(1);
    set({
      projectiles: result.projectiles,
      enemies: result.enemies,
      towers: result.towers,
      selectedTower: result.selectedTower,
    });
  };
