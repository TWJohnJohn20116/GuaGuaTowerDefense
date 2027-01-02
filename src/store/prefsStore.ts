/**
 * 玩家偏好 store（P3 第一刀：從 useGameStore 抽出的持久化偏好）
 *
 * 生命週期與世界狀態不同：偏好跨局、跨場景持久化；局內世界狀態只活一局。
 * 這裡沿用原本的 persist key 'guagua-game-prefs' 與 partialize 形狀，舊存檔直接相容。
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { KeyAction, KeyBindings } from '@/types/game';
import { DEFAULT_KEY_BINDINGS, getSavedGameSpeed, saveGameSpeed } from './gameStoreUtils';
import { saveEnvelopeStorage } from './saveEnvelope';

export interface PrefsState {
  soundEnabled: boolean;
  musicEnabled: boolean;
  soundVolume: number;
  musicVolume: number;
  gameSpeed: number;
  keyBindings: KeyBindings;
  setGameSpeed: (speed: number) => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  setSoundVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  setKeyBinding: (action: KeyAction, key: string) => void;
  resetKeyBindings: () => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      soundEnabled: true,
      musicEnabled: true,
      soundVolume: 0.7,
      musicVolume: 0.5,
      gameSpeed: getSavedGameSpeed(),
      keyBindings: { ...DEFAULT_KEY_BINDINGS },

      setGameSpeed: (speed) => {
        saveGameSpeed(speed);
        set({ gameSpeed: speed });
      },
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      toggleMusic: () => set((state) => ({ musicEnabled: !state.musicEnabled })),
      setSoundVolume: (volume) => set({ soundVolume: volume }),
      setMusicVolume: (volume) => set({ musicVolume: volume }),
      setKeyBinding: (action, key) => set((state) => ({
        keyBindings: { ...state.keyBindings, [action]: key },
      })),
      resetKeyBindings: () => {
        set({ keyBindings: DEFAULT_KEY_BINDINGS });
      },
    }),
    {
      name: 'guagua-game-prefs',
      storage: createJSONStorage(() => saveEnvelopeStorage),
      partialize: (state) => ({
        soundEnabled: state.soundEnabled,
        musicEnabled: state.musicEnabled,
        soundVolume: state.soundVolume,
        musicVolume: state.musicVolume,
        keyBindings: state.keyBindings,
        gameSpeed: state.gameSpeed,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<PrefsState>;
        const legacySpeed = getSavedGameSpeed();
        return {
          ...currentState,
          soundEnabled: persisted.soundEnabled ?? currentState.soundEnabled,
          musicEnabled: persisted.musicEnabled ?? currentState.musicEnabled,
          soundVolume: persisted.soundVolume ?? currentState.soundVolume,
          musicVolume: persisted.musicVolume ?? currentState.musicVolume,
          gameSpeed: persisted.gameSpeed ?? legacySpeed,
          keyBindings: {
            ...DEFAULT_KEY_BINDINGS,
            ...(persisted.keyBindings ?? {}),
          },
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state?.gameSpeed != null) {
          saveGameSpeed(state.gameSpeed);
        }
        void import('@/services/musicService').then((m) => {
          m.syncMusic(undefined, true);
        }).catch(() => {
          // 音樂服務載入失敗（含測試環境已拆卸）時靜默忽略，不讓 rehydrate 失敗
        });
      },
    },
  ),
);
