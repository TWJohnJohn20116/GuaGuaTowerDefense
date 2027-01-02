/**
 * 單一版本化存檔信封（P3 第三刀）
 *
 * 13 個 persist store 的資料集中到 localStorage 的 'guagua-save' 一個 key：
 *   { schemaVersion: 1, sections: { [storePersistName]: <該 store 的 persisted state> } }
 * 各 store 仍用自己的 persist name 當 section key；saveEnvelopeStorage 與 zustand StateStorage 介面相容。
 * 舊的分散 key（guagua-settings…）不再讀取——使用者已授權破存檔（藍圖 §2.4）。
 */
const SAVE_ENVELOPE_KEY = 'guagua-save';
const SAVE_SCHEMA_VERSION = 1;

interface SaveEnvelope {
  schemaVersion: number;
  sections: Record<string, unknown>;
}

function readEnvelope(): SaveEnvelope {
  try {
    const raw = localStorage.getItem(SAVE_ENVELOPE_KEY);
    if (!raw) return { schemaVersion: SAVE_SCHEMA_VERSION, sections: {} };
    const parsed = JSON.parse(raw) as Partial<SaveEnvelope> | null;
    if (
      !parsed ||
      parsed.schemaVersion !== SAVE_SCHEMA_VERSION ||
      typeof parsed.sections !== 'object' ||
      parsed.sections === null
    ) {
      // 版本不符或壞檔：丟棄舊信封，重新開始（使用者已授權破存檔）
      return { schemaVersion: SAVE_SCHEMA_VERSION, sections: {} };
    }
    return { schemaVersion: SAVE_SCHEMA_VERSION, sections: { ...parsed.sections } };
  } catch {
    return { schemaVersion: SAVE_SCHEMA_VERSION, sections: {} };
  }
}

function writeEnvelope(env: SaveEnvelope): void {
  try {
    localStorage.setItem(SAVE_ENVELOPE_KEY, JSON.stringify(env));
  } catch {
    // 私密模式／配額滿：寫入失敗不影響遊戲
  }
}

/** 與 zustand persist 的 StateStorage 相容：每個 store 以 name 當 section key，值為 JSON 字串 */
export const saveEnvelopeStorage = {
  getItem: (name: string): string | null => {
    const env = readEnvelope();
    if (!(name in env.sections)) return null;
    try {
      return JSON.stringify(env.sections[name]);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      return;
    }
    const env = readEnvelope();
    env.sections[name] = parsed;
    writeEnvelope(env);
  },
  removeItem: (name: string): void => {
    const env = readEnvelope();
    if (!(name in env.sections)) return;
    delete env.sections[name];
    writeEnvelope(env);
  },
};
