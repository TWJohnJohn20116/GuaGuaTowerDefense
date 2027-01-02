/**
 * MatchModifiers 的建立與中性值
 *
 * 純函式模組：只依賴型別，不 import 任何 store 的執行期程式碼。
 * - createNeutralMatchModifiers：未點任何天賦時的中性倍率（新局／重置用）
 * - createMatchModifiers：開局時把當下的天賦倍率快照成本局唯讀值
 */
import type { TalentModifiers } from './talentStore';
import type { MatchModifiers } from '@/types/matchModifiers';

/** 沒有任何天賦加成時的中性倍率（數值等於 computeTalentModifiers({}) 的投影） */
export const createNeutralMatchModifiers = (): MatchModifiers => ({
  towerDamageMult: 1,
  towerAttackSpeedMult: 1,
  towerRangeMult: 1,
  criticalChance: 0,
  criticalDamage: 1,
  bossDamageMult: 1,
});

/** 開局時把當下的天賦倍率快照成本局唯讀的 MatchModifiers */
export const createMatchModifiers = (talent: TalentModifiers): MatchModifiers => ({
  towerDamageMult: talent.towerDamageMult,
  towerAttackSpeedMult: talent.towerAttackSpeedMult,
  towerRangeMult: talent.towerRangeMult,
  criticalChance: talent.criticalChance,
  criticalDamage: talent.criticalDamage,
  bossDamageMult: talent.bossDamageMult,
});
