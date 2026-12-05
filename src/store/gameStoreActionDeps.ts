import type { GameStore } from './gameStoreTypes';

/** gameStore 的 action slice 共用簽名：延遲取狀態、局部更新 */
export type GetState = () => GameStore;
export type SetState = (
  partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>),
) => void;
