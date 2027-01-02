import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { useGameStore } from '@/store/gameStore';
import { usePrefsStore } from '@/store/prefsStore';
import { setAudioPrefsProvider, setSfxGateProvider } from '@/services/audioService';
import { setAudioDownloadStoreProvider } from '@/services/audioCache/audioFetchService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { setWaveSetModSource } from '@/utils/waveSets';
import { useModStore } from '@/store/modStore';
import { setSettingsExportBridge } from '@/services/settingsExportService';
import { DEFAULT_HUD_LAYOUT, canPlaySfx, useSettingsStore } from '@/store/settingsStore';
import { DEFAULT_KEY_BINDINGS } from '@/store/gameStoreUtils';
import { useLanguageStore } from '@/i18n';
import { setMusicStoreBridge } from '@/services/musicService';
import { setMenuMusicProvider } from '@/services/music/menuMusicPlayback';
import { useMenuMusicStore } from '@/store/menuMusicStore';
import { applyTheme } from '@/services/themeService';
import './styles/index.css';

// 音效服務不直接依賴 store（避免循環 import），由入口把手上的 store 注入進去
setAudioPrefsProvider(() => {
  const { soundEnabled, soundVolume } = usePrefsStore.getState();
  return { soundEnabled, soundVolume };
});
setSfxGateProvider(canPlaySfx);
setMenuMusicProvider(() => {
  const { selectedAlbumId, shuffle } = useMenuMusicStore.getState();
  return { selectedAlbumId, shuffle };
});
setMusicStoreBridge({
  getGame: () => {
    const game = useGameStore.getState();
    const prefs = usePrefsStore.getState();
    return { musicEnabled: prefs.musicEnabled, musicVolume: prefs.musicVolume, isPaused: game.isPaused, scene: game.scene };
  },
  subscribeGame: (listener) => {
    // 音樂偏好（prefsStore）與遊戲狀態（gameStore）是兩個 store：任一變動都轉成 MusicGameSnapshot 通知
    const unsubGame = useGameStore.subscribe((state, prev) => {
      const prefs = usePrefsStore.getState();
      listener(
        { musicEnabled: prefs.musicEnabled, musicVolume: prefs.musicVolume, isPaused: state.isPaused, scene: state.scene },
        { musicEnabled: prefs.musicEnabled, musicVolume: prefs.musicVolume, isPaused: prev.isPaused, scene: prev.scene },
      );
    });
    const unsubPrefs = usePrefsStore.subscribe((state, prev) => {
      if (state.musicEnabled === prev.musicEnabled && state.musicVolume === prev.musicVolume) return;
      const game = useGameStore.getState();
      listener(
        { musicEnabled: state.musicEnabled, musicVolume: state.musicVolume, isPaused: game.isPaused, scene: game.scene },
        { musicEnabled: prev.musicEnabled, musicVolume: prev.musicVolume, isPaused: game.isPaused, scene: game.scene },
      );
    });
    return () => { unsubGame(); unsubPrefs(); };
  },
  subscribeMenuMusic: (listener) =>
    useMenuMusicStore.subscribe((state, prev) => {
      if (state.selectedAlbumId !== prev.selectedAlbumId || state.shuffle !== prev.shuffle) listener();
    }),
});

setAudioDownloadStoreProvider(() => useAudioDownloadStore.getState());
setWaveSetModSource({
  getEnabledWaves: () => useModStore.getState().getEnabledWaves(),
  findModName: (modId) => useModStore.getState().mods.find((item) => item.metadata.id === modId)?.metadata.name,
});
setSettingsExportBridge({
  getSettings: () => useSettingsStore.getState(),
  setSettingsAll: (partial) => useSettingsStore.getState().setAll(partial),
  getGame: () => useGameStore.getState(),
  setGameState: (partial) => useGameStore.setState(partial),
  getPrefs: () => usePrefsStore.getState(),
  setPrefsState: (partial) => usePrefsStore.setState(partial),
  getLanguage: () => useLanguageStore.getState().language,
  setLanguage: (language) => useLanguageStore.getState().setLanguage(language),
  getDefaultHudLayout: () => DEFAULT_HUD_LAYOUT,
  getDefaultKeyBindings: () => DEFAULT_KEY_BINDINGS,
});

// 主題必須在第一次繪製前套用（存檔已同步還原），否則深色主題會先閃一下亮色
applyTheme(useSettingsStore.getState().themeId);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
