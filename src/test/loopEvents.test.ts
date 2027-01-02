/**
 * LoopEventSink 事件匯流排（P2）
 *
 * 鎖住三件事：
 *   1. 未安裝時是 no-op（模擬層可單獨測試，不需要任何 store／service）
 *   2. installLoopEventSink 之後，loopSink 的呼叫會帶著原參數轉發到實作
 *   3. gameStore 匯入 gameLoopBridge 後，tutorialWantsSlow 真的反映 tutorialStore 的狀態
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installLoopEventSink, loopSink } from '@/store/gameLoop/loopEvents';

const noopSink = () => {
  installLoopEventSink({
    enemyDied: () => {},
    towerFired: () => {},
    towerDamaged: () => {},
    towerKilled: () => {},
    tutorialWantsSlow: () => false,
  });
};

describe('loopSink 介面', () => {
  beforeEach(noopSink);
  afterEach(noopSink);

  it('預設是 no-op：呼叫不拋錯，tutorialWantsSlow 為 false', () => {
    expect(() => {
      loopSink.enemyDied('normal', false, 100, 10);
      loopSink.towerFired('basic');
      loopSink.towerDamaged('t1', 5);
      loopSink.towerKilled('t1', 2);
    }).not.toThrow();
    expect(loopSink.tutorialWantsSlow()).toBe(false);
  });

  it('install 之後帶原參數轉發到實作', () => {
    const spy = {
      enemyDied: vi.fn(),
      towerFired: vi.fn(),
      towerDamaged: vi.fn(),
      towerKilled: vi.fn(),
      tutorialWantsSlow: vi.fn(() => true),
    };
    installLoopEventSink(spy);

    loopSink.enemyDied('boss', true, 999, 42);
    loopSink.towerFired('sniper');
    loopSink.towerDamaged('t2', 12.5);
    loopSink.towerKilled('t2', 3);

    expect(spy.enemyDied).toHaveBeenCalledWith('boss', true, 999, 42);
    expect(spy.towerFired).toHaveBeenCalledWith('sniper');
    expect(spy.towerDamaged).toHaveBeenCalledWith('t2', 12.5);
    expect(spy.towerKilled).toHaveBeenCalledWith('t2', 3);
    expect(loopSink.tutorialWantsSlow()).toBe(true);
  });
});

describe('gameLoopBridge 接線', () => {
  it('tutorialWantsSlow 反映 tutorialStore：isActive 且當前步驟為 wait_wave_end', async () => {
    // 先 import gameStore 觸發 gameLoopBridge 的安裝（原本的 no-op 已被取代）
    const { useGameStore } = await import('@/store/gameStore');
    const { useTutorialStore, INTERACTIVE_TUTORIAL_STEPS } = await import('@/store/tutorialStore');
    expect(useGameStore.getState()).toBeDefined();

    const saved = useTutorialStore.getState();
    const waitIdx = INTERACTIVE_TUTORIAL_STEPS.findIndex((s) => s.action === 'wait_wave_end');
    expect(waitIdx).toBeGreaterThanOrEqual(0);

    try {
      useTutorialStore.setState({ isActive: true, currentStepIndex: waitIdx });
      expect(loopSink.tutorialWantsSlow()).toBe(true);

      useTutorialStore.setState({ isActive: false });
      expect(loopSink.tutorialWantsSlow()).toBe(false);

      useTutorialStore.setState({ isActive: true, currentStepIndex: 0 });
      expect(loopSink.tutorialWantsSlow()).toBe(INTERACTIVE_TUTORIAL_STEPS[0]?.action === 'wait_wave_end');
    } finally {
      useTutorialStore.setState({ isActive: saved.isActive, currentStepIndex: saved.currentStepIndex });
    }
  });
});
