/**
 * 投射物整幀更新（P4 第六刀：從 src/store/gameLoop/updateProjectiles.ts 的 orchestrator 主體搬到 engine 層）
 *
 * 負責：建立本幀 id→index 表與 spatialHash、逐顆呼叫 stepProjectile（src/engine/projectileStep.ts）、
 * 彙總塔傷害／擊殺並更新 towers、教學降速判定、更新選中塔。
 * 原樣搬移，行為零變更；差別是它住在 engine 層，透過 ctx 拿資料與回呼，不持有 GetState／SetState。
 */
import type { Enemy, Projectile, Tower } from '@/types/game';
import { buildSpatialHash } from '@/utils/spatialHash';
import { stepProjectile, type ProjStepCtx } from '@/engine/projectileStep';

export interface ProjectileFrameCtx {
  projectiles: Projectile[];
  enemies: Enemy[];
  towers: Tower[];
  selectedTower: Tower | null;
  selectedPath: string;
  now: number;
  deltaTime: number;
  /** 本幀旗標（由 orchestrator 從 loopFlags 傳入） */
  hasNewProjectilesThisFrame: boolean;
  enemyInRange: boolean;
  gameSpeed: number;
  addDamageText: (x: number, y: number, value: number, isCrit?: boolean, color?: string) => void;
  addStatusText: (x: number, y: number, text: string, color?: string) => void;
  addImpactParticles: (x: number, y: number, color: string, count?: number) => void;
  addShake: (intensity: number) => void;
  towerDamaged: (towerId: string, damage: number) => void;
  towerKilled: (towerId: string, count: number) => void;
  tutorialWantsSlow: () => boolean;
}

export interface ProjectileFrameResult {
  projectiles: Projectile[];
  enemies: Enemy[];
  towers: Tower[];
  selectedTower: Tower | null;
  /** 教學模式要求降速：orchestrator 呼叫 setGameSpeed(1) */
  tutorialSlow: boolean;
}

export function stepProjectileFrame(ctx: ProjectileFrameCtx): ProjectileFrameResult {
  const {
    projectiles, enemies, towers, selectedTower, selectedPath, now, deltaTime,
    hasNewProjectilesThisFrame, enemyInRange, gameSpeed,
    addDamageText, addStatusText, addImpactParticles, addShake,
    towerDamaged, towerKilled, tutorialWantsSlow,
  } = ctx;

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

  const projCtx: ProjStepCtx = {
    now,
    deltaTime,
    updatedEnemies,
    enemyIdxById,
    enemyHash,
    addDamage,
    checkKill,
    addDamageText,
    addStatusText,
    addImpactParticles,
    addShake,
    selectedPath,
  };

  const updatedProjectiles: Projectile[] = [];
  for (let pi = 0; pi < projectiles.length; pi++) {
    const proj = projectiles[pi];
    if (stepProjectile(proj, projCtx)) {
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
  let tutorialSlow = false;
  if (someEnemyTookDamage || hasNewProjectilesThisFrame || enemyInRange) {
    if (gameSpeed > 1 && tutorialWantsSlow()) {
      tutorialSlow = true;
    }
  }

  // 統計追蹤：透過回呼上報（orchestrator 接 loopSink → bridge → statsStore）
  towerDamageMap.forEach((damage, towerId) => {
    if (damage > 0) towerDamaged(towerId, damage);
  });
  towerKillsMap.forEach((kills, towerId) => {
    if (kills > 0) towerKilled(towerId, kills);
  });

  // 更新選中的塔（如果其狀態有改變）
  let updatedSelectedTower = selectedTower;
  if (selectedTower && (towerDamageMap.has(selectedTower.id) || towerKillsMap.has(selectedTower.id))) {
    const updatedSelected = updatedTowers.find(t => t.id === selectedTower.id);
    if (updatedSelected) {
      updatedSelectedTower = updatedSelected;
    }
  }

  // enemies 僅在本幀確有敵人受傷時才寫回新陣列；無命中時沿用原引用以省去重複 re-render。
  // 不變量：所有 updatedEnemies 的修改都先經過 addDamage(正值)，故 someEnemyTookDamage 等價於敵人陣列已變動。
  return {
    projectiles: updatedProjectiles,
    enemies: someEnemyTookDamage ? updatedEnemies : enemies,
    towers: updatedTowers,
    selectedTower: updatedSelectedTower,
    tutorialSlow,
  };
}
