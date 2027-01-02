/**
 * shellStore：場景路由與 overlay 狀態（P3 第二刀）
 *
 * 鎖住：setScene 歷史堆疊與去重、結算場景特例、臨時局（isPlaytest）守衛、
 * goBackScene 的 pop／空歷史回 mainMenu／resumePauseOnGameReturn 恢復暫停、
 * openEncyclopedia 的 deep link 與歷史、openPauseEncyclopedia／closePauseEncyclopedia。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { useShellStore } from '@/store/shellStore';
import { useGameStore } from '@/store/gameStore';

const resetStores = () => {
  useShellStore.setState({
    scene: 'mainMenu',
    sceneHistory: [],
    encyclopediaDeepLink: null,
    pauseEncyclopediaFocus: null,
    resumePauseOnGameReturn: false,
  });
  useGameStore.setState({ isPlaytest: false, isPaused: false, isPlaying: false });
};

describe('shellStore 場景路由', () => {
  beforeEach(resetStores);

  it('setScene 推入歷史堆疊且不重複入棧', () => {
    const s = useShellStore.getState();
    s.setScene('settings');
    s.setScene('settings');
    s.setScene('shop');
    expect(useShellStore.getState().scene).toBe('shop');
    expect(useShellStore.getState().sceneHistory).toEqual(['mainMenu', 'settings']);
  });

  it('從結算場景前往其他場景時保留返回路徑', () => {
    useShellStore.setState({ scene: 'gameOver', sceneHistory: [] });
    useShellStore.getState().setScene('shop');
    expect(useShellStore.getState().sceneHistory).toEqual(['gameOver']);
  });

  it('從結算場景回到 game 時清空歷史', () => {
    useShellStore.setState({ scene: 'victory', sceneHistory: ['shop'] });
    useShellStore.getState().setScene('game');
    expect(useShellStore.getState().scene).toBe('game');
    expect(useShellStore.getState().sceneHistory).toEqual([]);
  });

  it('臨時局（isPlaytest）禁止切到 game／gameOver／victory，其他場景可切', () => {
    useGameStore.setState({ isPlaytest: true });
    useShellStore.getState().setScene('game');
    expect(useShellStore.getState().scene).toBe('mainMenu');
    useShellStore.getState().setScene('settings');
    expect(useShellStore.getState().scene).toBe('settings');
  });

  it('goBackScene：空歷史回 mainMenu；有歷史時 pop', () => {
    useShellStore.setState({ scene: 'settings', sceneHistory: ['mainMenu', 'shop'] });
    useShellStore.getState().goBackScene();
    expect(useShellStore.getState().scene).toBe('shop');
    expect(useShellStore.getState().sceneHistory).toEqual(['mainMenu']);
    useShellStore.getState().goBackScene();
    expect(useShellStore.getState().scene).toBe('mainMenu');
    useShellStore.getState().goBackScene();
    expect(useShellStore.getState().scene).toBe('mainMenu');
    expect(useShellStore.getState().sceneHistory).toEqual([]);
  });

  it('goBackScene 回到 game 且 resumePauseOnGameReturn 為 true 時恢復暫停', () => {
    useShellStore.setState({ scene: 'encyclopedia', sceneHistory: ['game'], resumePauseOnGameReturn: true });
    useShellStore.getState().goBackScene();
    expect(useShellStore.getState().scene).toBe('game');
    expect(useGameStore.getState().isPaused).toBe(true);
    expect(useShellStore.getState().resumePauseOnGameReturn).toBe(false);
  });

  it('openEncyclopedia 從暫停中的 game 出發時記錄要恢復暫停', () => {
    useGameStore.setState({ isPlaying: true, isPaused: true });
    useShellStore.setState({ scene: 'game', sceneHistory: [] });
    useShellStore.getState().openEncyclopedia({ tab: 'enemies', itemId: 'e1' });
    expect(useShellStore.getState().scene).toBe('encyclopedia');
    expect(useShellStore.getState().encyclopediaDeepLink).toEqual({ tab: 'enemies', itemId: 'e1' });
    expect(useShellStore.getState().resumePauseOnGameReturn).toBe(true);
    expect(useShellStore.getState().sceneHistory).toEqual(['game']);
  });

  it('已在 encyclopedia 時 openEncyclopedia 只更新 deepLink，不推歷史', () => {
    useShellStore.setState({ scene: 'encyclopedia', sceneHistory: ['game'] });
    useShellStore.getState().openEncyclopedia({ tab: 'towers', itemId: 't1' });
    expect(useShellStore.getState().sceneHistory).toEqual(['game']);
    expect(useShellStore.getState().encyclopediaDeepLink).toEqual({ tab: 'towers', itemId: 't1' });
  });

  it('openPauseEncyclopedia／closePauseEncyclopedia 設定與清除 pauseEncyclopediaFocus', () => {
    useShellStore.getState().openPauseEncyclopedia({ tab: 'enemies', itemId: 'e1' });
    expect(useShellStore.getState().pauseEncyclopediaFocus).toEqual({ tab: 'enemies', itemId: 'e1' });
    useShellStore.getState().closePauseEncyclopedia();
    expect(useShellStore.getState().pauseEncyclopediaFocus).toBeNull();
  });
});
