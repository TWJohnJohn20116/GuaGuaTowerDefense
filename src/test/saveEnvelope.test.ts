/**
 * saveEnvelopeStorage：單一版本化存檔信封（P3 第三刀）
 *
 * 鎖住：setItem 寫進 guagua-save 的 sections、getItem 讀回、removeItem 只刪該 section、
 * schemaVersion 不符視為壞檔（getItem 回 null、下次寫入重建）。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { saveEnvelopeStorage } from '@/store/saveEnvelope';

describe('saveEnvelopeStorage（單一版本化存檔信封）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('setItem 把各 store 的 persisted 值寫進 guagua-save 的 sections，getItem 讀回相同 JSON', () => {
    saveEnvelopeStorage.setItem('store-a', JSON.stringify({ state: { x: 1 }, version: 0 }));
    saveEnvelopeStorage.setItem('store-b', JSON.stringify({ state: { y: 2 }, version: 3 }));
    const raw = localStorage.getItem('guagua-save');
    expect(raw).not.toBeNull();
    const env = JSON.parse(raw!);
    expect(env.schemaVersion).toBe(1);
    expect(env.sections['store-a'].state.x).toBe(1);
    expect(env.sections['store-b'].version).toBe(3);
    expect(saveEnvelopeStorage.getItem('store-a')).toBe(JSON.stringify({ state: { x: 1 }, version: 0 }));
  });

  it('removeItem 只刪除該 section，其他 store 不受影響', () => {
    saveEnvelopeStorage.setItem('a', JSON.stringify({ state: 1 }));
    saveEnvelopeStorage.setItem('b', JSON.stringify({ state: 2 }));
    saveEnvelopeStorage.removeItem('a');
    expect(saveEnvelopeStorage.getItem('a')).toBeNull();
    expect(saveEnvelopeStorage.getItem('b')).toBe(JSON.stringify({ state: 2 }));
  });

  it('schemaVersion 不符的信封視為壞檔：getItem 回 null、下次寫入重建', () => {
    localStorage.setItem('guagua-save', JSON.stringify({ schemaVersion: 999, sections: { a: { state: 1 } } }));
    expect(saveEnvelopeStorage.getItem('a')).toBeNull();
    saveEnvelopeStorage.setItem('b', JSON.stringify({ state: 2 }));
    const env = JSON.parse(localStorage.getItem('guagua-save')!);
    expect(env.schemaVersion).toBe(1);
    expect(env.sections.a).toBeUndefined();
    expect(env.sections.b.state).toBe(2);
  });
});
