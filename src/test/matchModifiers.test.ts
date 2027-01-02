/**
 * MatchModifiers：開局快照（P1）
 *
 * 鎖住三件事：
 *   1. createMatchModifiers 完整映射天賦的戰鬥期倍率；中性值等於未點天賦
 *   2. createEmptyMatchState（開局／重開共用）把快照歸零成中性
 *   3. updateTowers 只讀 store 內的 matchModifiers 快照，不再即時讀 talentStore
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { useShellStore } from '@/store/shellStore';
import { computeTalentModifiers, useTalentStore, type TalentModifiers } from '@/store/talentStore';
import { createMatchModifiers, createNeutralMatchModifiers } from '@/store/matchModifiers';
import { createEmptyMatchState } from '@/store/matchState';
import { DEFAULT_PATH, DIFFICULTY_MODIFIERS, PATHS } from '@/data/gameData';
import { makeEnemy, makeTower } from '@/test/fixtures';
import type { MatchModifiers } from '@/types/matchModifiers';

const FRAME_MS = 16;

const setup = (matchModifiers: MatchModifiers) => {
  useShellStore.setState({ scene: 'game' });
  useGameStore.setState({
    selectedPath: DEFAULT_PATH,
    activeMap: PATHS[DEFAULT_PATH] ?? null,
    towers: [makeTower({ id: 't-snapshot', type: 'basic', pos: { x: 5.5, y: 5.5 }, rotation: 0, lastFireTime: 0 })],
    enemies: [makeEnemy({ id: 'e1', x: 5.5, y: 4.5, health: 500, maxHealth: 500, speed: 0 })],
    projectiles: [],
    enemiesRemaining: 1,
    money: 1000,
    currentWave: 1,
    difficultyModifiers: DIFFICULTY_MODIFIERS.normal,
    activeProtocol: null,
    isGameOver: false,
    matchModifiers,
  });
};

const fireDamage = (matchModifiers: MatchModifiers): number => {
  setup(matchModifiers);
  useGameStore.getState().updateTowers(FRAME_MS);
  const shots = useGameStore.getState().projectiles;
  expect(shots.length).toBeGreaterThan(0);
  return shots[0].damage;
};

describe('MatchModifiers 開局快照', () => {
  let savedRanks: Record<string, number>;

  beforeEach(() => {
    savedRanks = { ...useTalentStore.getState().ranks };
    // basic 塔自帶 10% 暴擊；固定亂數使傷害斷言確定（0.999 不暴擊）
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
  });

  afterEach(() => {
    useTalentStore.setState({ ranks: savedRanks });
    vi.restoreAllMocks();
  });

  it('createMatchModifiers 只取戰鬥期倍率，且完整映射', () => {
    const talent: TalentModifiers = {
      startingMoneyMult: 1.1,
      startingMoneyFlat: 50,
      startingHealthFlat: 3,
      towerCostMult: 0.9,
      towerDamageMult: 1.2,
      enemyRewardMult: 1.05,
      metaCoinMult: 1.5,
      towerAttackSpeedMult: 1.15,
      towerRangeMult: 1.08,
      criticalChance: 0.1,
      criticalDamage: 1.3,
      bossDamageMult: 1.25,
    };
    expect(createMatchModifiers(talent)).toEqual({
      towerDamageMult: 1.2,
      towerAttackSpeedMult: 1.15,
      towerRangeMult: 1.08,
      criticalChance: 0.1,
      criticalDamage: 1.3,
      bossDamageMult: 1.25,
    });
  });

  it('中性快照等於未點天賦的 computeTalentModifiers({})', () => {
    const fresh = computeTalentModifiers({});
    expect(createNeutralMatchModifiers()).toEqual({
      towerDamageMult: fresh.towerDamageMult,
      towerAttackSpeedMult: fresh.towerAttackSpeedMult,
      towerRangeMult: fresh.towerRangeMult,
      criticalChance: fresh.criticalChance,
      criticalDamage: fresh.criticalDamage,
      bossDamageMult: fresh.bossDamageMult,
    });
  });

  it('createEmptyMatchState（開局／重開共用）把快照歸零成中性', () => {
    expect(createEmptyMatchState().matchModifiers).toEqual(createNeutralMatchModifiers());
  });

  it('updateTowers 的傷害倍率來自 matchModifiers 快照', () => {
    const base = fireDamage(createNeutralMatchModifiers());
    const doubled = fireDamage({ ...createNeutralMatchModifiers(), towerDamageMult: 2 });
    expect(base).toBeGreaterThan(0);
    expect(doubled).toBeCloseTo(base * 2, 6);
  });

  it('updateTowers 不讀 talentStore 的即時值：天賦再高，快照中性時傷害仍等於基準', () => {
    const base = fireDamage(createNeutralMatchModifiers());
    // 把局外天賦拉到明顯有加成（offense_damage 每階 +3%）
    useTalentStore.setState({ ranks: { ...savedRanks, offense_damage: 10 } });
    expect(useTalentStore.getState().getModifiers().towerDamageMult).toBeGreaterThan(1);

    const withLiveTalent = fireDamage(createNeutralMatchModifiers());
    expect(withLiveTalent).toBeCloseTo(base, 6);
  });
});
