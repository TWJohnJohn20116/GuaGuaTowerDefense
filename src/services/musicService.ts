/**
 * BGM 背景音樂服務
 *
 * - 依 scene 自動切換曲目（menu / battle / victory / defeat）
 * - 優先播放 public/music/*.ogg；檔案不存在時 fallback 程序化 ambient
 * - 暫停遊戲時 duck 音量；讀取 gameStore musicEnabled / musicVolume
 * - 首次使用者互動後解鎖 AudioContext
 */
import type { GameScene } from '@/types/game';
import { MusicEngine } from './music/musicEngine';
import { PAUSE_DUCK, resolveMusicTrack } from './music/musicConfig';
import { onAudioPrefetchDone } from './audioCache/audioFetchService';
import { prefetchSelectedMenuAlbum, setMenuAlbumPreview, getMenuAlbumPreview } from './music/menuMusicPlayback';
import { getMenuAlbumById, isRemoteMenuAlbum } from './music/menuAlbumCatalog';
import { ensureMenuAlbumCached } from './audioCache/menuJamendoService';

const engine = new MusicEngine();

interface MusicGameSnapshot {
  musicEnabled: boolean;
  musicVolume: number;
  isPaused: boolean;
  scene: GameScene;
}

interface MusicStoreBridge {
  getGame: () => MusicGameSnapshot;
  subscribeGame: (listener: (state: MusicGameSnapshot, prev: MusicGameSnapshot) => void) => void;
  subscribeMenuMusic: (listener: () => void) => void;
}

const DEFAULT_GAME_SNAPSHOT: MusicGameSnapshot = {
  musicEnabled: false,
  musicVolume: 0,
  isPaused: false,
  scene: 'mainMenu',
};

let bridge: MusicStoreBridge = {
  getGame: () => DEFAULT_GAME_SNAPSHOT,
  subscribeGame: () => {},
  subscribeMenuMusic: () => {},
};

/** 由入口注入 store 存取器（避免 service → store 的執行期依賴與循環 import） */
export function setMusicStoreBridge(next: MusicStoreBridge): void {
  bridge = next;
}

let initialized = false;
let lastScene: GameScene | null = null;
let lastPaused = false;

function readAudioPrefs() {
  const { musicEnabled, musicVolume, isPaused, scene } = bridge.getGame();
  return { musicEnabled, musicVolume, isPaused, scene };
}

function applyPrefs(): void {
  const { musicEnabled, musicVolume, isPaused, scene } = readAudioPrefs();
  engine.setEnabled(musicEnabled);
  engine.setVolume(musicVolume);
  const duck = scene === 'game' && isPaused ? PAUSE_DUCK : 1;
  engine.setDuck(duck);
}

/** 依場景同步 BGM（App 監聽 scene / isPaused 時呼叫） */
export function syncMusic(scene?: GameScene, force = false): void {
  if (typeof window === 'undefined') return;

  const state = bridge.getGame();
  const targetScene = scene ?? state.scene;
  const isPaused = state.isPaused;

  applyPrefs();

  const track = resolveMusicTrack(targetScene);
  if (!track || !state.musicEnabled) {
    if (!state.musicEnabled) engine.stop();
    return;
  }

  const sceneChanged = lastScene !== targetScene;
  const pauseChanged = lastPaused !== isPaused;
  lastScene = targetScene;
  lastPaused = isPaused;

  if (sceneChanged || pauseChanged || force) {
    void engine.playTrack(track, force);
  }
}

/** 解鎖 BGM 並立即同步當前場景（強制重播以套用快取） */
export function unlockMusic(): void {
  engine.unlock();
  lastScene = null;
  syncMusic(undefined, true);
}

/**
 * 初始化 BGM：訂閱 store 音量變化 + 安裝首次互動解鎖
 * 在 App 掛載時呼叫一次
 */
export function initMusic(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const unlock = () => {
    unlockMusic();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true });

  bridge.subscribeGame((state, prev) => {
    const volChanged =
      state.musicEnabled !== prev.musicEnabled ||
      state.musicVolume !== prev.musicVolume;
    const pauseChanged = state.isPaused !== prev.isPaused;
    const sceneChanged = state.scene !== prev.scene;

    if (volChanged) {
      applyPrefs();
      if (state.musicEnabled && !prev.musicEnabled) {
        lastScene = null;
        syncMusic(state.scene);
      }
    }
    if (sceneChanged) syncMusic(state.scene);
    else if (pauseChanged && state.scene === 'game') applyPrefs();
  });

  onAudioPrefetchDone(() => {
    lastScene = null;
    syncMusic(undefined, true);
  });

  bridge.subscribeMenuMusic(() => {
    lastScene = null;
    void prefetchSelectedMenuAlbum().then(() => syncMusic(undefined, true));
  });
}

/** 設定頁試聽：暫時播放指定主選單專輯（不變更已選專輯） */
export async function previewMenuAlbum(albumId: string): Promise<boolean> {
  const { musicEnabled } = bridge.getGame();
  if (!musicEnabled) return false;

  const album = getMenuAlbumById(albumId);
  if (!album) return false;

  setMenuAlbumPreview(albumId);
  engine.unlock();
  applyPrefs();

  if (isRemoteMenuAlbum(album)) {
    await ensureMenuAlbumCached(albumId);
  }

  lastScene = null;
  await engine.playTrack('menu', true);
  return true;
}

/** 停止試聽並恢復目前選定的專輯 */
export function stopMenuAlbumPreview(): void {
  if (!getMenuAlbumPreview()) return;
  setMenuAlbumPreview(null);
  lastScene = null;
  syncMusic(undefined, true);
}
