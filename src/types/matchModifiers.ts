/**
 * 一局戰鬥內的養成快照（MatchModifiers）
 *
 * 為什麼要快照：模擬層（gameLoop）原本每幀向 talentStore 讀取當下的天賦倍率，
 * 讓「一局」的結果取決於局外可變狀態——開局後升級天賦會即時改變本局、
 * 重播與壓測也無法重現。改為開局時一次快照、局內只讀快照，語意才穩定。
 *
 * 起始經濟類（startingMoney／startingHealth／towerCostMult／enemyRewardMult）
 * 已經由 startGame 算進 DifficultyModifiers，這裡只放戰鬥期才會用到的倍率。
 */
export interface MatchModifiers {
  /** 塔傷害倍率（天賦 towerDamageMult） */
  towerDamageMult: number;
  /** 塔攻速倍率（天賦 towerAttackSpeedMult） */
  towerAttackSpeedMult: number;
  /** 塔射程倍率（天賦 towerRangeMult） */
  towerRangeMult: number;
  /** 暴擊機率加成（0~1，與塔自帶暴擊累加） */
  criticalChance: number;
  /** 暴擊傷害倍率（額外量，套用時以 1 + 此值計） */
  criticalDamage: number;
  /** Boss／迷你 Boss 額外傷害倍率 */
  bossDamageMult: number;
}
