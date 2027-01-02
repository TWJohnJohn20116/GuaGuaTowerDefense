// 波次管理：開始波次、跳過波次、生成敵人、金幣與傷害
import type { Enemy, EnemyType, GridPosition } from '@/types/game';
import { 
  PATHS, ENEMY_DATA,
  generateEndlessWaveConfig 
} from '@/data/gameData';
import { generateId, getEnemyData, inferEnemyBaseType } from './gameStoreUtils';
import type { GameStore } from './gameStoreTypes';
import { playWaveStart, playLeak, playGameOver, stopCustomBgm } from '@/services/audioService';
import {
  applyInstantGrant,
  getProtocolWaveMods,
  pickProtocolForStrategy,
  pickProtocolOffers,
  PROTOCOL_HEALTH_CAP_BONUS,
  PROTOCOL_SLOW_DURATION_MS,
  shouldOfferProtocol,
} from '@/data/tacticalProtocolData';
import { strategyOfPreset } from '@/data/autobattle/presets';
import { useTutorialStore } from './tutorialStore';
import { useShellStore } from './shellStore';
import { notifyModScripts } from '@/mod-script/dispatch';

// 延遲導入成就 Store 以避免循環依賴
const getAchievementStore = () => import('./achievementStore').then(m => m.useAchievementStore);
import { useDevStore } from './devStore';

type GetState = () => GameStore;
type SetState = (partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)) => void;

export const createWaveActions = (get: GetState, set: SetState) => ({
  // 生成無盡模式波次
  generateEndlessWave: (waveNumber: number) => {
    return generateEndlessWaveConfig(waveNumber);
  },

  startWave: () => {
    const { currentWave, waveActive, endlessMode, maxWaves, pendingProtocolChoices } = get();
    if (waveActive) return;
    if (pendingProtocolChoices && pendingProtocolChoices.length > 0) return;
    // 唯一閘門為 maxWaves（0 = 無限）；超出 WAVE_CONFIGS 的波次由生成器動態補足
    if (!endlessMode && maxWaves > 0 && currentWave >= maxWaves) return;
    
    const newWave = currentWave + 1;
    
    // 無盡模式：生成新的波次配置
    if (endlessMode) {
      const endlessConfig = generateEndlessWaveConfig(newWave);
      set({ 
        waveActive: true, 
        currentWave: newWave,
        endlessWaveConfig: endlessConfig,
        allEnemiesSpawned: false
      });
    } else {
      set({ waveActive: true, currentWave: newWave, allEnemiesSpawned: false });
    }
    // Mod 腳本：開波前（佇列已建立、尚未派發）
    notifyModScripts('onWavePrepared', { wave: newWave });
    // Mod 腳本：開波事件
    notifyModScripts('onWaveStart', { wave: newWave });
    playWaveStart(); // 開波音
  },
  
  // 跳過當前波次（直接開始下一波）
  skipWave: () => {
    const { waveActive, allEnemiesSpawned, enemies, endlessMode, currentWave, maxWaves } = get();
    
    // 只有在所有敵人已生成且還有敵人存活時才能跳過
    if (!waveActive || !allEnemiesSpawned || enemies.length === 0) return;
    
    // 非無盡模式：檢查是否已經是最後一波（maxWaves 為唯一閘門）
    if (!endlessMode && maxWaves > 0 && currentWave >= maxWaves) return;
    
    // 直接結束當前波次，開始下一波
    const newWave = currentWave + 1;
    
    if (endlessMode) {
      const endlessConfig = generateEndlessWaveConfig(newWave);
      set({ 
        currentWave: newWave,
        endlessWaveConfig: endlessConfig,
        allEnemiesSpawned: false
      });
    } else {
      set({ currentWave: newWave, allEnemiesSpawned: false });
    }
  },
  
  // 切換自動跳過波次
  toggleAutoSkipWave: () => {
    set(state => ({ autoSkipWave: !state.autoSkipWave }));
  },

  setAutoSkipWaveEnabled: (enabled: boolean) => {
    set({ autoSkipWave: enabled });
  },
  
  // 設置所有敵人已生成狀態
  setAllEnemiesSpawned: (spawned: boolean) => {
    set({ allEnemiesSpawned: spawned });
  },

  addMoney: (amount: number) => set(state => ({ money: state.money + amount })),
  
  takeDamage: (amount: number) => {
    const dev = useDevStore.getState();
    if (dev.infiniteHealth || dev.godMode) return;

    // 聖盾結界生效中：基地免疫所有傷害
    if (get().isPlayerSkillActive?.('aegisBarrier')) return;

    const { health, activeProtocol } = get();
    const leakMult = getProtocolWaveMods(activeProtocol).leakDamageMult;
    const dealt = Math.max(0, Math.round(amount * leakMult));
    if (dealt <= 0) {
      playLeak();
      return;
    }
    const newHealth = health - dealt;
    // 臨時局（工坊內嵌試玩）：留在工坊、不切結算場景，也不寫成就
    const inPlaytest = get().isPlaytest;

    if (newHealth <= 0) {
      // 切換到獨立的「遊戲結束」介面場景（非彈窗）
      set({ health: 0, isGameOver: true, isPlaying: false, isPaused: false });
      // 非試玩才切到「遊戲結束」場景（shellStore）
      if (!inPlaytest) useShellStore.setState({ scene: 'gameOver' });
      // 腳本事件不受試玩隔離：試玩的目的就是驗規則，
      // 失敗規則若在試玩時不觸發，作者永遠測不到（場景切換仍然隔離）
      notifyModScripts('onGameOver');
      playGameOver(); // 失敗音
      stopCustomBgm();
    } else {
      set({ health: newHealth });
      playLeak(); // 漏怪扣血音
    }

    // 追蹤成就（臨時局不寫進度）
    if (!inPlaytest) {
      getAchievementStore().then(store => {
        store.getState().onDamageTaken(dealt);
      });
    }
  },

  offerProtocolIfNeeded: () => {
    const state = get();
    if (state.pendingProtocolChoices && state.pendingProtocolChoices.length > 0) return;
    const tutorialActive = useTutorialStore.getState().isActive;
    if (!shouldOfferProtocol(state.currentWave, tutorialActive, {
      maxWaves: state.maxWaves,
      endlessMode: state.endlessMode,
    })) return;

    const offers = pickProtocolOffers(
      state.currentWave,
      state.selectedPath,
      state.protocolHistory.slice(-6),
    );
    set({ pendingProtocolChoices: offers });

    if (state.autoBattleEnabled) {
      // 自動戰鬥只負責「選哪個協議」，選擇理由記在決策紀錄裡，不再另寫一份日誌
      const picked = pickProtocolForStrategy(offers, strategyOfPreset(state.autoBattlePresetId));
      get().chooseProtocol(picked.id);
    }
  },

  chooseProtocol: (id: string) => {
    const { pendingProtocolChoices } = get();
    if (!pendingProtocolChoices || pendingProtocolChoices.length === 0) return false;
    const picked = pendingProtocolChoices.find((p) => p.id === id);
    if (!picked) return false;

    const grant = applyInstantGrant(picked);
    const startingHealth = get().difficultyModifiers.startingHealth;
    const healthCap = startingHealth + PROTOCOL_HEALTH_CAP_BONUS;

    set((state) => ({
      pendingProtocolChoices: null,
      activeProtocol: picked.duration === 'nextWave' ? picked : state.activeProtocol,
      protocolHistory: [...state.protocolHistory, picked.id],
      money: state.money + grant.money,
      health: Math.min(healthCap, state.health + grant.health),
      protocolNextTowerDiscount: grant.nextTowerDiscount > 0
        ? grant.nextTowerDiscount
        : state.protocolNextTowerDiscount,
    }));

    import('./achievementStore').then((m) => {
      m.useAchievementStore.getState().onProtocolChosen(picked.id);
    });

    if (grant.money > 0) {
      get().addMoneyText(7, 4, grant.money, true);
    }

    get().startWave();
    return true;
  },

  spawnEnemy: (type: string, hpScale = 1) => {
    const { enemies, selectedPath, difficultyModifiers, activeProtocol, currentWave } = get();
    const path = PATHS[selectedPath];
    // 自訂敵人：用 mod id 解析資料，type 映回內建基底（沿用引擎能力分支）
    const requestedType = type;
    const enemyData = getEnemyData(requestedType);
    const isBuiltin = Boolean(ENEMY_DATA[requestedType as EnemyType]);
    const enemyType: EnemyType = isBuiltin
      ? (requestedType as EnemyType)
      : inferEnemyBaseType(enemyData);
    
    // 應用難度修飾器；波次血量倍率（hpScale）疊在難度之後，兩者相乘才是實際血量
    const waveScale = Number.isFinite(hpScale) && hpScale > 0 ? hpScale : 1;
    const modifiedHealth = Math.round(enemyData.health * difficultyModifiers.enemyHealthMult * waveScale);
    const modifiedSpeed = enemyData.speed * difficultyModifiers.enemySpeedMult;
    const modifiedReward = Math.round(enemyData.reward * difficultyModifiers.enemyRewardMult);

    // 進階地圖：從起始路段生成
    const isAdvanced = path.category === 'advanced' && path.segments && path.startSegmentId;
    let startPos: GridPosition;
    let segmentId: string | undefined;
    let segWpIndex: number | undefined;
    
    if (isAdvanced) {
      const startSeg = path.segments!.find(s => s.id === path.startSegmentId);
      startPos = startSeg ? startSeg.waypoints[0] : path.waypoints[0];
      segmentId = path.startSegmentId;
      segWpIndex = 0;
    } else {
      startPos = path.waypoints[0];
    }

    const protocolMods = getProtocolWaveMods(activeProtocol);
    const protocolHealth = Math.max(1, Math.round(modifiedHealth * protocolMods.enemyHealthMult));
    const protocolReward = Math.round(modifiedReward * protocolMods.enemyRewardMult);
    const protocolEffects = protocolMods.enemySlow > 0
      ? [{
          type: 'slow' as const,
          duration: PROTOCOL_SLOW_DURATION_MS,
          startTime: Date.now(),
          value: protocolMods.enemySlow,
        }]
      : [];

    // 護盾敵人：初始護盾（隨難度血量倍率與弱點掃描縮放）
    const shieldAmount = enemyData.shieldAmount
      ? Math.max(1, Math.round(enemyData.shieldAmount * difficultyModifiers.enemyHealthMult * protocolMods.enemyHealthMult))
      : undefined;

    const newEnemy: Enemy = {
      id: generateId(),
      type: enemyType,
      x: startPos.col,
      y: startPos.row,
      health: protocolHealth,
      maxHealth: protocolHealth,
      speed: modifiedSpeed,
      pathIndex: 0,
      progress: 0,
      effects: protocolEffects,
      reward: protocolReward,
      size: enemyData.size,
      spawnTime: Date.now(),
      ...(isBuiltin ? {} : { originType: requestedType }),
      currentSegmentId: segmentId,
      segmentWaypointIndex: segWpIndex,
      ...(shieldAmount ? { shield: shieldAmount, maxShield: shieldAmount } : {}),
    };

    set({ enemies: [...enemies, newEnemy] });
    notifyModScripts('onEnemySpawned', { enemyType: requestedType, wave: currentWave });

    // Mod 腳本：Boss／精英生成事件
    if (enemyType === 'boss' || enemyType === 'miniboss') {
      notifyModScripts('onBossSpawn', { enemyType, wave: currentWave });
    }
  },
});
