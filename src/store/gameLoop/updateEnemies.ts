// 遊戲迴圈：敵人更新 orchestrator
// 一幀的敵人模擬規則已搬到 src/engine/enemyStep.ts（P4 第三刀，原樣搬移）；
// 本檔只負責重設本幀旗標、呼叫 stepEnemies、把結果寫回 store。
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { stepEnemies } from '@/engine/enemyStep';

export const createUpdateEnemies =
  (get: GetState, set: SetState) =>
  (deltaTime: number, _tileSize: number) => {
    loopFlags.hasNewProjectilesThisFrame = false;
    loopFlags.enemyInRange = false;

    const { enemies, towers, selectedPath, selectedTower, addDamageText, addImpactParticles, addShake } = get();
    const result = stepEnemies({
      enemies,
      towers,
      selectedPath,
      selectedTower,
      now: Date.now(),
      deltaTime,
      addDamageText,
      addImpactParticles,
      addShake,
    });

    if (result.towers !== null) {
      set({ enemies: result.enemies, towers: result.towers, selectedTower: result.selectedTower ?? null });
    } else {
      set({ enemies: result.enemies });
    }
  };
