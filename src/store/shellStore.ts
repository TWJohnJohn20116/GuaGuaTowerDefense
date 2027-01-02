/**
 * 場景路由與 overlay store（P3 第二刀：從 useGameStore 抽出的 shell 狀態）
 *
 * 持有 scene／sceneHistory／encyclopediaDeepLink／pauseEncyclopediaFocus／resumePauseOnGameReturn
 * 與 6 個 action（setScene／goBackScene／openEncyclopedia／openSettingsFromPause／openPauseEncyclopedia／closePauseEncyclopedia）。
 * 不持久化。action 內需要讀寫 gameStore 的 isPlaytest／isPlaying／isPaused，採呼叫時才取用；
 * 兩邊在模組初始化時都不互相呼叫，避免循環 import 的 TDZ。
 */
import { create } from 'zustand';
import type { GameScene } from '@/types/game';
import type { EncyclopediaDeepLink } from './gameStoreTypes';
import { useGameStore } from './gameStore';

export interface ShellState {
  scene: GameScene;
  // 場景歷史堆疊：用於 BackButton 智能返回（最舊在 0，最新在尾部）
  sceneHistory: GameScene[];
  /** 百科深層連結（打開後由百科頁消費） */
  encyclopediaDeepLink: EncyclopediaDeepLink | null;
  /** 暫停介面內嵌圖鑑（不跳轉場景） */
  pauseEncyclopediaFocus: EncyclopediaDeepLink | null;
  /** 從暫停中的本局跳轉百科後，返回 game 時恢復暫停疊層 */
  resumePauseOnGameReturn: boolean;
  setScene: (scene: GameScene) => void;
  goBackScene: () => void;
  openEncyclopedia: (link: EncyclopediaDeepLink) => void;
  openSettingsFromPause: () => void;
  openPauseEncyclopedia: (link: EncyclopediaDeepLink) => void;
  closePauseEncyclopedia: () => void;
}

export const useShellStore = create<ShellState>()((set, get) => ({
  scene: 'mainMenu',
  sceneHistory: [],
  encyclopediaDeepLink: null,
  pauseEncyclopediaFocus: null,
  resumePauseOnGameReturn: false,

  // 場景切換：自動將當前場景推入歷史堆疊，提供 BackButton 智能返回
  setScene: (scene) => {
    const state = get();
    if (state.scene === scene) return; // 同一場景不重複入棧
    // 臨時局：不讓內嵌試玩被勝利／結算跳轉切離工坊（不 set、不入 history）
    if (useGameStore.getState().isPlaytest && (scene === 'game' || scene === 'gameOver' || scene === 'victory')) return;

    const isResultScene = (s: GameScene) => s === 'gameOver' || s === 'victory' || s === 'game';

    if (isResultScene(state.scene)) {
      // 從結算頁前往其他場景（如成就館）時保留返回路徑
      if (scene !== 'game' && scene !== 'gameOver' && scene !== 'victory') {
        set({ scene, sceneHistory: [state.scene] });
        return;
      }
      set({ scene, sceneHistory: [] });
      return;
    }

    // 將當前場景推入歷史堆疊（限制最大深度避免記憶體洩漏）
    const nextHistory = [...state.sceneHistory, state.scene].slice(-15);
    set({ scene, sceneHistory: nextHistory });
  },

  openEncyclopedia: (link) => {
    const state = get();
    const game = useGameStore.getState();
    const fromPausedGame = state.scene === 'game' && game.isPlaying && game.isPaused;

    if (state.scene === 'encyclopedia') {
      set({ encyclopediaDeepLink: link });
      return;
    }
    const nextHistory = [...state.sceneHistory, state.scene].slice(-15);
    set({
      scene: 'encyclopedia',
      sceneHistory: nextHistory,
      encyclopediaDeepLink: link,
      resumePauseOnGameReturn: fromPausedGame,
      pauseEncyclopediaFocus: null,
    });
  },

  openSettingsFromPause: () => {
    const state = get();
    const game = useGameStore.getState();
    const fromPausedGame = state.scene === 'game' && game.isPlaying && game.isPaused;
    if (state.scene === 'settings') return;
    const nextHistory = [...state.sceneHistory, state.scene].slice(-15);
    set({
      scene: 'settings',
      sceneHistory: nextHistory,
      resumePauseOnGameReturn: fromPausedGame,
      pauseEncyclopediaFocus: null,
    });
  },

  openPauseEncyclopedia: (link) => {
    set({ pauseEncyclopediaFocus: link });
  },

  closePauseEncyclopedia: () => {
    set({ pauseEncyclopediaFocus: null });
  },

  // 返回上一個場景（pop history）
  goBackScene: () => {
    const state = get();
    const { sceneHistory } = state;
    if (sceneHistory.length === 0) {
      set({ scene: 'mainMenu', sceneHistory: [], resumePauseOnGameReturn: false });
      return;
    }
    const target = sceneHistory[sceneHistory.length - 1];
    const shouldResumePause = target === 'game' && state.resumePauseOnGameReturn;
    set({
      scene: target,
      sceneHistory: sceneHistory.slice(0, -1),
      resumePauseOnGameReturn: false,
    });
    if (shouldResumePause) useGameStore.setState({ isPaused: true });
  },
}));
