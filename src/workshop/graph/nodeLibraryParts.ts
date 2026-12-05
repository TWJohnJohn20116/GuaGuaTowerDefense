/**
 * 節點庫 · 埠與參數輔助
 *
 * 從 nodeLibrary.ts 原樣搬出：埠常數、參數建構子、下拉選項與事件表。
 * 三個節點庫檔案共用這一份，避免規格檔反過來 import 主檔造成循環。
 */
import type { GraphNodeSpec, GraphParamSpec, GraphPort } from './model';
import { GRAPH_STATE_FIELDS, GRAPH_STATUS_EFFECTS } from './model';
import type { ModScriptHook } from '@/types/modScript';

/* ---------------------------------------------------------------- 埠 */

export const FLOW_IN: GraphPort = { id: 'in', kind: 'flow', labelKey: 'studio.graph.port.in' };
export const FLOW_OUT: GraphPort = { id: 'out', kind: 'flow', labelKey: 'studio.graph.port.out' };
export const COND_IN: GraphPort = { id: 'cond', kind: 'boolean', labelKey: 'studio.graph.port.cond' };
export const NUM_VALUE: GraphPort = { id: 'value', kind: 'number', labelKey: 'studio.graph.port.value' };
export const BOOL_VALUE: GraphPort = { id: 'value', kind: 'boolean', labelKey: 'studio.graph.port.value' };

export function port(id: string, kind: GraphPort['kind'], labelKey: string): GraphPort {
  return { id, kind, labelKey };
}

/* -------------------------------------------------------------- 參數 */

export function numberParam(
  key: string,
  labelKey: string,
  value: number,
  min = -1000000,
  max = 1000000,
  step = 1,
): GraphParamSpec {
  return { key, kind: 'number', labelKey, default: value, min, max, step };
}

export function textParam(key: string, labelKey: string, value: string, placeholderKey?: string): GraphParamSpec {
  return placeholderKey
    ? { key, kind: 'text', labelKey, default: value, placeholderKey }
    : { key, kind: 'text', labelKey, default: value };
}

export function selectParam(
  key: string,
  labelKey: string,
  value: string,
  options: readonly { value: string; labelKey: string }[],
): GraphParamSpec {
  return { key, kind: 'select', labelKey, default: value, options };
}

export const COMPARE_OPTIONS = [
  { value: '>', labelKey: 'studio.graph.op.gt' },
  { value: '>=', labelKey: 'studio.graph.op.gte' },
  { value: '<', labelKey: 'studio.graph.op.lt' },
  { value: '<=', labelKey: 'studio.graph.op.lte' },
  { value: '===', labelKey: 'studio.graph.op.eq' },
  { value: '!==', labelKey: 'studio.graph.op.ne' },
] as const;

export const STATE_FIELD_OPTIONS = GRAPH_STATE_FIELDS.map((field) => ({
  value: field,
  labelKey: 'studio.graph.state.' + field,
}));

export const STATUS_OPTIONS = GRAPH_STATUS_EFFECTS.map((effect) => ({
  value: effect,
  labelKey: 'studio.graph.status.' + effect,
}));

/* ------------------------------------------------------------ 事件表 */

interface EventDefinition {
  type: string;
  hook: ModScriptHook;
}

/** 12 個 hook 一個都不能少（與 MOD_SCRIPT_HOOKS 對齊） */
export const EVENT_NODE_TYPES: readonly EventDefinition[] = [
  { type: 'event.gameStart', hook: 'onGameStart' },
  { type: 'event.waveStart', hook: 'onWaveStart' },
  { type: 'event.waveClear', hook: 'onWaveClear' },
  { type: 'event.enemyKilled', hook: 'onEnemyKilled' },
  { type: 'event.towerPlaced', hook: 'onTowerPlaced' },
  { type: 'event.tick', hook: 'onTick' },
  { type: 'event.gameOver', hook: 'onGameOver' },
  { type: 'event.victory', hook: 'onVictory' },
  { type: 'event.towerSold', hook: 'onTowerSold' },
  { type: 'event.bossSpawn', hook: 'onBossSpawn' },
  { type: 'event.moneyChanged', hook: 'onMoneyChanged' },
  { type: 'event.enemyLeaked', hook: 'onEnemyLeaked' },
  { type: 'event.towerUpgraded', hook: 'onTowerUpgraded' },
  { type: 'event.enemySpawned', hook: 'onEnemySpawned' },
  { type: 'event.skillUsed', hook: 'onSkillUsed' },
  { type: 'event.bossKilled', hook: 'onBossKilled' },
  { type: 'event.wavePrepared', hook: 'onWavePrepared' },
];

export function eventSpec(definition: EventDefinition): GraphNodeSpec {
  const suffix = definition.hook.slice(2);
  const labelKey = 'studio.graph.event.' + suffix.charAt(0).toLowerCase() + suffix.slice(1);
  return {
    type: definition.type,
    category: 'event',
    labelKey,
    descriptionKey: labelKey + '.desc',
    glyph: 'EV',
    hook: definition.hook,
    inputs: [],
    outputs: [FLOW_OUT],
    params: [],
  };
}
