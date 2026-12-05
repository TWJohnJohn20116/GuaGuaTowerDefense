/**
 * 融合系統：雙塔合體
 *
 * 從 gameStoreActions.ts 原樣搬出（行為零改動）；只透過 get()/set() 與其他 action 互動。
 */
import type { Tower } from '@/types/game';
import { getTowerData, generateId } from './gameStoreUtils';
import { TOWER_SKILLS } from '@/data/skillData';
import { getFusionRecipe, isFusionTower, computeFusionCost } from '@/data/fusionRecipes';
import { defaultTargetPriority } from '@/data/towerTargeting';
import { playBuild } from '@/services/audioService';
import { useDevStore } from './devStore';
import type { GetState, SetState } from './gameStoreActionDeps';

const getAchievementStore = () => import('./achievementStore').then(m => m.useAchievementStore);
const getStatsStore = () => import('./statsStore').then(m => m.useStatsStore);

export const createFusionActions = (get: GetState, set: SetState) => ({
  // ===== 融合系統：雙塔合體 =====
  enterFusionMode: (towerId: string) => {
    const { towers } = get();
    const source = towers.find(t => t.id === towerId);
    // 融合塔本身不能作為來源再次合體
    if (!source || isFusionTower(source.type)) return;
    set({ fusionMode: true, fusionSourceId: towerId, selectedTower: source, fusionFundsShort: null });
  },

  cancelFusion: () => {
    set({ fusionMode: false, fusionSourceId: null, fusionFundsShort: null });
  },

  fuseTowers: (sourceId: string, targetId: string) => {
    const { towers, money, fusionAnimations, difficultyModifiers } = get();
    if (sourceId === targetId) return false;

    const source = towers.find(t => t.id === sourceId);
    const target = towers.find(t => t.id === targetId);
    if (!source || !target) return false;
    // 融合塔不能作為來源再次合體；兩座來源也不能是融合塔
    if (isFusionTower(source.type) || isFusionTower(target.type)) return false;

    const recipe = getFusionRecipe(source.type, target.type);
    if (!recipe) return false;

    const dev = useDevStore.getState();
    // 融合費用：兩座來源塔的基礎成本各取 25%（受難度費用倍率影響）
    const sourceData = getTowerData(source.type);
    const targetData = getTowerData(target.type);
    const fusionCost = computeFusionCost(
      sourceData?.cost || 0,
      targetData?.cost || 0,
      difficultyModifiers.towerCostMult,
    );
    if (!dev.infiniteMoney && money < fusionCost) {
      set({ fusionFundsShort: fusionCost });
      return false;
    }

    const resultData = getTowerData(recipe.result);
    if (!resultData) return false;

    const skillType = TOWER_SKILLS[recipe.result];

    // 合體產物放置在 source 的格位，target 的格位清空
    const pos = source.pos;
    const newTower: Tower = {
      id: generateId(),
      type: recipe.result,
      pos,
      radius: source.radius,
      level: 1,
      upgradePath: null,
      rotation: 0,
      target: null,
      lastFireTime: 0,
      kills: 0,
      totalDamage: 0,
      targetPriority: defaultTargetPriority(recipe.result),
      placedAt: Date.now(),
      health: 100,
      maxHealth: 100,
      fusedFrom: [source.type, target.type],
      skill: skillType ? {
        skillId: skillType,
        lastUsedTime: 0,
        isActive: false,
        activeUntil: 0,
      } : undefined,
    };

    const newTowers = towers
      .filter(t => t.id !== sourceId && t.id !== targetId)
      .concat(newTower);

    // 合體產物站在 source 的位置；target 直接從 towers 移除，沒有格子要清
    const newAnimations = [...fusionAnimations, {
      id: generateId(),
      pos,
      resultType: recipe.result,
      startTime: Date.now(),
      colorA: sourceData?.color || '#888',
      colorB: targetData?.color || '#888',
    }];

    set({
      towers: newTowers,
      money: dev.infiniteMoney ? money : money - fusionCost,
      selectedTower: newTower,
      fusionMode: false,
      fusionSourceId: null,
      fusionFundsShort: null,
      fusionAnimations: newAnimations,
    });

    // 浮動金錢文字（融合費用）
    get().addMoneyText(pos.x, pos.y, fusionCost, false);
    playBuild();

    // 追蹤統計與成就
    getStatsStore().then(store => {
      store.getState().trackTowerPlaced(newTower.id, recipe.result, fusionCost);
    });
    getAchievementStore().then(store => {
      store.getState().onTowerFused();
    });

    return true;
  },
});
