import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { useGameStore } from '@/store/gameStore';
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
  const { soundEnabled, soundVolume } = useGameStore.getState();
  return { soundEnabled, soundVolume };
});
setSfxGateProvider(canPlaySfx);
setMenuMusicProvider(() => {
  const { selectedAlbumId, shuffle } = useMenuMusicStore.getState();
  return { selectedAlbumId, shuffle };
});
setMusicStoreBridge({
  getGame: () => {
    const { musicEnabled, musicVolume, isPaused, scene } = useGameStore.getState();
    return { musicEnabled, musicVolume, isPaused, scene };
  },
  subscribeGame: (listener) =>
    useGameStore.subscribe((state, prev) => {
      listener(
        { musicEnabled: state.musicEnabled, musicVolume: state.musicVolume, isPaused: state.isPaused, scene: state.scene },
        { musicEnabled: prev.musicEnabled, musicVolume: prev.musicVolume, isPaused: prev.isPaused, scene: prev.scene },
      );
    }),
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
