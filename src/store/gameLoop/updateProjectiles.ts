// 遊戲迴圈：投射物更新 orchestrator
// 一顆投射物的完整規則已搬到 src/engine/projectileStep.ts（P4 第一刀，原樣搬移）；
// 本檔只負責建立本幀上下文、呼叫 stepProjectile、彙總統計與寫回 store。
import type { Projectile } from '@/types/game';
import { buildSpatialHash } from '@/utils/spatialHash';
import type { GetState, SetState } from './shared';
import { loopFlags } from './shared';
import { loopSink } from './loopEvents';
import { stepProjectile, type ProjStepCtx } from '@/engine/projectileStep';
export const createUpdateProjectiles =
  (get: GetState, set: SetState) =>
  (deltaTime: number) => {
    const { projectiles, enemies, towers } = get();
    const now = Date.now();
    const updatedEnemies = [...enemies];

    // 性能優化：預建 id -> index 表，取代 updatedEnemies.find(e => e.id === ...)
    // 由於本函式只會 mutate 索引位置而不會 splice，索引在整個過程中保持有效。
    const enemyIdxById = new Map<string, number>();
    for (let i = 0; i < updatedEnemies.length; i++) {
      enemyIdxById.set(updatedEnemies[i].id, i);
    }

    // Spatial Hash：用於 chain、piercing、splash 等範圍查詢加速
    // 注意：風塔擊退會改變 enemy.x/y，hash 中位置會略過時，但屬於低頻邊緣情況
    const enemyHash = buildSpatialHash(updatedEnemies);

    // 追蹤塔傷害和擊殺統計
    const towerDamageMap = new Map<string, number>();
    const towerKillsMap = new Map<string, number>();

    // 用於記錄本幀是否有任何敵人受到任何傷害（包含直接命中、範圍、連鎖等）
    let someEnemyTookDamage = false;

    const addDamage = (towerId: string, damage: number) => {
      if (damage > 0) someEnemyTookDamage = true;
      towerDamageMap.set(towerId, (towerDamageMap.get(towerId) || 0) + damage);
    };

    const addKill = (towerId: string) => {
      towerKillsMap.set(towerId, (towerKillsMap.get(towerId) || 0) + 1);
    };

    const checkKill = (towerId: string, oldHealth: number, newHealth: number) => {
      if (oldHealth > 0 && newHealth <= 0) {
        addKill(towerId);
      }
    };

    // 純函式 stepProjectile 只拿到資料與回呼，不再拿到 GetState（P4 第二刀）
    const stateForCtx = get();
    const ctx: ProjStepCtx = {
      now,
      deltaTime,
      updatedEnemies,
      enemyIdxById,
      enemyHash,
      addDamage,
      checkKill,
      addDamageText: stateForCtx.addDamageText,
      addStatusText: stateForCtx.addStatusText,
      addImpactParticles: stateForCtx.addImpactParticles,
      addShake: stateForCtx.addShake,
      selectedPath: stateForCtx.selectedPath,
    };

    const updatedProjectiles: Projectile[] = [];
    for (let pi = 0; pi < projectiles.length; pi++) {
      const proj = projectiles[pi];
      if (stepProjectile(proj, ctx)) {
        updatedProjectiles.push(proj);
      }
    }

    // 更新塔統計：本幀無任何傷害/擊殺時，towers 維持原陣列引用
    const towersChanged = towerDamageMap.size > 0 || towerKillsMap.size > 0;
    const updatedTowers = !towersChanged
      ? towers
      : towers.map(tower => {
          const damageDealt = towerDamageMap.get(tower.id) || 0;
          const killsGained = towerKillsMap.get(tower.id) || 0;
          if (damageDealt > 0 || killsGained > 0) {
            return {
              ...tower,
              totalDamage: tower.totalDamage + damageDealt,
              kills: tower.kills + killsGained,
            };
          }
          return tower;
        });

    // 教學模式：只要有敵人受到傷害就降速為 1 倍（判定交給 gameLoopBridge）
    if (someEnemyTookDamage || loopFlags.hasNewProjectilesThisFrame || loopFlags.enemyInRange) {
      const state = get();
      if (state.gameSpeed > 1 && loopSink.tutorialWantsSlow()) {
        state.setGameSpeed(1);
      }
    }

    // 統計追蹤：透過 LoopEventSink 上報，bridge 再呼叫 statsStore
    towerDamageMap.forEach((damage, towerId) => {
      if (damage > 0) loopSink.towerDamaged(towerId, damage);
    });
    towerKillsMap.forEach((kills, towerId) => {
      if (kills > 0) loopSink.towerKilled(towerId, kills);
    });

    // 不再每幀同步更新 grid 中的 tower 狀態，以節省效能
    // （僅當升級、放置、出售時才更新 grid）

    // 更新選中的塔（如果其狀態有改變）
    const { selectedTower } = get();
    let updatedSelectedTower = selectedTower;
    if (selectedTower && (towerDamageMap.has(selectedTower.id) || towerKillsMap.has(selectedTower.id))) {
      const updatedSelected = updatedTowers.find(t => t.id === selectedTower.id);
      if (updatedSelected) {
        updatedSelectedTower = updatedSelected;
      }
    }

    // enemies 僅在本幀確有敵人受傷時才寫回新陣列；無命中時沿用原引用以省去重複 re-render。
    // 不變量：所有 updatedEnemies 的修改都先經過 addDamage(正值)，故 someEnemyTookDamage 等價於敵人陣列已變動。
    set({
      projectiles: updatedProjectiles,
      enemies: someEnemyTookDamage ? updatedEnemies : enemies,
      towers: updatedTowers,
      selectedTower: updatedSelectedTower,
    });
  };
