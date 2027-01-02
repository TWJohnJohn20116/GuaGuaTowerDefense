/**
 * 一幀的 headless 世界步進（P4 第七刀）
 *
 * 把三個整幀步驟串起來：stepEnemies → stepTowers → stepProjectileFrame。
 * 純資料進、純資料出；副作用（錢塔收入 set、自動升級 upgradeTower、教學降速、統計／特效回呼）
 * 透過 ctx 回呼或結果欄位交給 orchestrator 套用。
 *
 * 範圍：只覆蓋「敵人→塔→投射物」三段。現行主迴圈還有 spawn／updateVisualEffects／updateSkills／
 * updatePlayerSkills／runAutoBattleLogic／漏怪結算（見 useGameSceneEffects.ts），不在本函式內。
 * 套用順序（與現行 orchestrator 一致）：income → autoUpgrade → tutorialSlow → 最終寫回 world。
 */
import type { Enemy, Projectile, Tower, UpgradePath } from '@/types/game';
import type { MatchModifiers } from '@/types/matchModifiers';
import type { PlayerSkillId } from '@/data/playerSkillData';
import type { PlayerSkillState } from '@/store/gameStoreTypes';
import type { TacticalProtocol } from '@/data/tacticalProtocolData';
import type { ScriptTowerModMap } from '@/data/scriptTowerMods';
import { stepEnemies } from '@/engine/enemyStep';
import { stepTowers } from '@/engine/towerStep';
import { stepProjectileFrame } from '@/engine/projectileFrame';

/** 一幀模擬需要的世界資料（headless 引擎的世界模型；不含 UI 選擇外的特效與動畫） */
export interface MatchWorld {
  enemies: Enemy[];
  towers: Tower[];
  projectiles: Projectile[];
  money: number;
  selectedTower: Tower | null;
  selectedPath: string;
  autoUpgradeEnabled: boolean;
  playerSkillStates: Record<PlayerSkillId, PlayerSkillState>;
  matchModifiers: MatchModifiers;
  activeProtocol: TacticalProtocol | null;
  scriptTowerMods: ScriptTowerModMap;
  gameSpeed: number;
}

export interface MatchStepCtx {
  now: number;
  deltaTime: number;
  addDamageText: (x: number, y: number, value: number, isCrit?: boolean, color?: string) => void;
  addStatusText: (x: number, y: number, text: string, color?: string) => void;
  addImpactParticles: (x: number, y: number, color: string, count?: number) => void;
  addShake: (intensity: number) => void;
  towerFired: (towerType: Tower['type']) => void;
  towerDamaged: (towerId: string, damage: number) => void;
  towerKilled: (towerId: string, count: number) => void;
  tutorialWantsSlow: () => boolean;
}

export interface MatchStepResult {
  /** 下一幀世界：enemies／towers／projectiles／selectedTower 已更新，其餘欄位不變（money 不變，收入／扣款由 orchestrator 套用） */
  world: MatchWorld;
  /** 錢塔收入（orchestrator 先 set({ money, towers })） */
  income: { money: number; towers: Tower[] } | null;
  /** 自動升級（orchestrator 呼叫 upgradeTower(tower, path)） */
  autoUpgrade: { tower: Tower; path: UpgradePath } | null;
  /** 教學要求降速（orchestrator setGameSpeed(1)） */
  tutorialSlow: boolean;
  /** 是否有敵人進入任何塔射程（原 loopFlags.enemyInRange） */
  enemyInRange: boolean;
  /** 本幀是否有塔開火（原 loopFlags.hasNewProjectilesThisFrame） */
  hasNewProjectilesThisFrame: boolean;
}

export function stepMatch(world: MatchWorld, ctx: MatchStepCtx): MatchStepResult {
  // 1) 敵人
  const enemyResult = stepEnemies({
    enemies: world.enemies,
    towers: world.towers,
    selectedPath: world.selectedPath,
    selectedTower: world.selectedTower,
    now: ctx.now,
    deltaTime: ctx.deltaTime,
    addDamageText: ctx.addDamageText,
    addImpactParticles: ctx.addImpactParticles,
    addShake: ctx.addShake,
  });
  const towersAfterEnemies = enemyResult.towers ?? world.towers;
  const selectedAfterEnemies = enemyResult.towers !== null ? (enemyResult.selectedTower ?? null) : world.selectedTower;

  // 2) 塔
  const towerResult = stepTowers({
    towers: towersAfterEnemies,
    enemies: enemyResult.enemies,
    projectiles: world.projectiles,
    autoUpgradeEnabled: world.autoUpgradeEnabled,
    money: world.money,
    playerSkillStates: world.playerSkillStates,
    now: ctx.now,
    deltaTime: ctx.deltaTime,
    matchModifiers: world.matchModifiers,
    activeProtocol: world.activeProtocol,
    scriptTowerMods: world.scriptTowerMods,
    gameSpeed: world.gameSpeed,
    addDamageText: ctx.addDamageText,
    addImpactParticles: ctx.addImpactParticles,
    addShake: ctx.addShake,
    towerFired: ctx.towerFired,
    towerDamaged: ctx.towerDamaged,
    towerKilled: ctx.towerKilled,
    tutorialWantsSlow: ctx.tutorialWantsSlow,
  });

  // 3) 投射物（本幀旗標＝塔步驟算出的值，與現行 loopFlags 時序一致）
  const projectileResult = stepProjectileFrame({
    projectiles: towerResult.projectiles,
    enemies: towerResult.enemies,
    towers: towerResult.towers,
    selectedTower: selectedAfterEnemies,
    selectedPath: world.selectedPath,
    now: ctx.now,
    deltaTime: ctx.deltaTime,
    hasNewProjectilesThisFrame: towerResult.hasNewProjectilesThisFrame,
    enemyInRange: towerResult.enemyInRange,
    gameSpeed: world.gameSpeed,
    addDamageText: ctx.addDamageText,
    addStatusText: ctx.addStatusText,
    addImpactParticles: ctx.addImpactParticles,
    addShake: ctx.addShake,
    towerDamaged: ctx.towerDamaged,
    towerKilled: ctx.towerKilled,
    tutorialWantsSlow: ctx.tutorialWantsSlow,
  });

  return {
    world: {
      ...world,
      enemies: projectileResult.enemies,
      towers: projectileResult.towers,
      projectiles: projectileResult.projectiles,
      selectedTower: projectileResult.selectedTower,
    },
    income: towerResult.income,
    autoUpgrade: towerResult.autoUpgrade,
    tutorialSlow: towerResult.tutorialSlow || projectileResult.tutorialSlow,
    enemyInRange: towerResult.enemyInRange,
    hasNewProjectilesThisFrame: towerResult.hasNewProjectilesThisFrame,
  };
}
