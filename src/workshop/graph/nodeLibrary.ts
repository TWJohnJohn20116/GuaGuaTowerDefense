/**
 * 固定節點庫：事件 / 條件 / 動作 / 流程 / 數值 / JS。
 *
 * 這一支是「節點能長成什麼樣」的唯一真相：畫布、檢視器、驗證器、codegen
 * 都從這裡讀埠與參數規格，不在各自的檔案裡另外列一份。
 * 節點 type 一旦發布就不可改名（存檔與 .ggmod 都靠它）。
 */
import type { GraphNodeSpec, GraphParamValue } from './model';
import type { ModScriptHook } from '@/types/modScript';
import { FLOW_IN, FLOW_OUT, COND_IN, NUM_VALUE, BOOL_VALUE, port, numberParam, textParam, selectParam, COMPARE_OPTIONS, STATE_FIELD_OPTIONS, STATUS_OPTIONS, EVENT_NODE_TYPES, eventSpec } from './nodeLibraryParts';
import { AND_SPEC, OR_SPEC, NOT_SPEC, LOGIC_EXTRA_SPECS, SCORE_COND_SPECS, SNAPSHOT_COND_SPECS, STATE_COND_SPECS, FLOW_EXTRA_SPECS, ONCE_SPEC, TOWER_ACTION_SPECS, TEXT_SPECS, CLEAR_VAR_SPEC, MATH_EXTRA_SPECS, STATE_VALUE_SPECS, JS_SPEC } from './nodeLibraryExtraSpecs';

/* ------------------------------------------------------------ 節點庫 */

const CHANCE: GraphNodeSpec = {
  type: 'cond.chance',
  category: 'condition',
  labelKey: 'studio.graph.node.condChance',
  descriptionKey: 'studio.graph.node.condChance.desc',
  glyph: 'CH',
  inputs: [],
  outputs: [BOOL_VALUE],
  params: [numberParam('probability', 'studio.graph.param.probability', 0.25, 0, 1, 0.05)],
};

const COMPARE: GraphNodeSpec = {
  type: 'cond.compare',
  category: 'condition',
  labelKey: 'studio.graph.node.condCompare',
  descriptionKey: 'studio.graph.node.condCompare.desc',
  glyph: 'CP',
  inputs: [port('a', 'number', 'studio.graph.port.a'), port('b', 'number', 'studio.graph.port.b')],
  outputs: [BOOL_VALUE],
  params: [selectParam('op', 'studio.graph.param.op', '>', COMPARE_OPTIONS)],
};

const ENEMY_COUNT: GraphNodeSpec = {
  type: 'cond.enemyCount',
  category: 'condition',
  labelKey: 'studio.graph.node.condEnemyCount',
  descriptionKey: 'studio.graph.node.condEnemyCount.desc',
  glyph: 'EC',
  inputs: [],
  outputs: [BOOL_VALUE],
  params: [
    selectParam('op', 'studio.graph.param.op', '>=', COMPARE_OPTIONS),
    numberParam('count', 'studio.graph.param.count', 10, 0, 999),
  ],
};

const MONEY_COND: GraphNodeSpec = {
  type: 'cond.money',
  category: 'condition',
  labelKey: 'studio.graph.node.condMoney',
  descriptionKey: 'studio.graph.node.condMoney.desc',
  glyph: 'MC',
  inputs: [],
  outputs: [BOOL_VALUE],
  params: [
    selectParam('op', 'studio.graph.param.op', '>=', COMPARE_OPTIONS),
    numberParam('amount', 'studio.graph.param.amount', 100, 0, 99999),
  ],
};

const ACTION_SPECS: readonly GraphNodeSpec[] = [
  {
    type: 'action.addMoney',
    category: 'action',
    labelKey: 'studio.graph.node.addMoney',
    descriptionKey: 'studio.graph.node.addMoney.desc',
    glyph: '$$',
    inputs: [FLOW_IN, port('amount', 'number', 'studio.graph.param.amount')],
    outputs: [FLOW_OUT],
    params: [numberParam('amount', 'studio.graph.param.amount', 25, -99999, 99999)],
    permissions: ['economy'],
  },
  {
    type: 'action.damageBase',
    category: 'action',
    labelKey: 'studio.graph.node.damageBase',
    descriptionKey: 'studio.graph.node.damageBase.desc',
    glyph: 'DB',
    inputs: [FLOW_IN, port('amount', 'number', 'studio.graph.param.amount')],
    outputs: [FLOW_OUT],
    params: [numberParam('amount', 'studio.graph.param.amount', 1, 0, 9999)],
    permissions: ['base.health'],
  },
  {
    type: 'action.healBase',
    category: 'action',
    labelKey: 'studio.graph.node.healBase',
    descriptionKey: 'studio.graph.node.healBase.desc',
    glyph: 'HB',
    inputs: [FLOW_IN, port('amount', 'number', 'studio.graph.param.amount')],
    outputs: [FLOW_OUT],
    params: [numberParam('amount', 'studio.graph.param.amount', 1, 0, 9999)],
    permissions: ['base.health'],
  },
  {
    type: 'action.spawnEnemy',
    category: 'action',
    labelKey: 'studio.graph.node.spawnEnemy',
    descriptionKey: 'studio.graph.node.spawnEnemy.desc',
    glyph: 'EN',
    inputs: [FLOW_IN],
    outputs: [FLOW_OUT],
    params: [
      textParam('enemyType', 'studio.graph.param.enemyType', 'grunt', 'studio.graph.param.enemyType.hint'),
      numberParam('count', 'studio.graph.param.count', 3, 1, 50),
      numberParam('intervalMs', 'studio.graph.param.intervalMs', 200, 0, 10000, 50),
    ],
    permissions: ['enemy.spawn'],
  },
  {
    type: 'action.applyStatus',
    category: 'action',
    labelKey: 'studio.graph.node.applyStatus',
    descriptionKey: 'studio.graph.node.applyStatus.desc',
    glyph: 'ST',
    inputs: [FLOW_IN],
    outputs: [FLOW_OUT],
    params: [
      selectParam('effect', 'studio.graph.param.effect', 'slow', STATUS_OPTIONS),
      numberParam('durationMs', 'studio.graph.param.durationMs', 2000, 100, 60000, 100),
      numberParam('value', 'studio.graph.param.value', 0.35, 0, 100, 0.05),
      textParam('enemyType', 'studio.graph.param.targetEnemyType', '', 'studio.graph.param.enemyType.hint'),
    ],
    permissions: ['enemy.modify'],
  },
  {
    type: 'action.log',
    category: 'action',
    labelKey: 'studio.graph.node.log',
    descriptionKey: 'studio.graph.node.log.desc',
    glyph: 'LG',
    inputs: [FLOW_IN, port('message', 'string', 'studio.graph.param.message')],
    outputs: [FLOW_OUT],
    params: [textParam('message', 'studio.graph.param.message', '', 'studio.graph.param.message.hint')],
    permissions: ['log'],
  },
  {
    type: 'action.setVar',
    category: 'action',
    labelKey: 'studio.graph.node.setVar',
    descriptionKey: 'studio.graph.node.setVar.desc',
    glyph: 'SV',
    inputs: [FLOW_IN, port('value', 'number', 'studio.graph.param.value')],
    outputs: [FLOW_OUT],
    params: [
      textParam('key', 'studio.graph.param.storeKey', 'counter', 'studio.graph.param.storeKey.hint'),
      numberParam('value', 'studio.graph.param.value', 0, -999999, 999999),
    ],
    permissions: ['storage'],
  },
  {
    type: 'action.addVar',
    category: 'action',
    labelKey: 'studio.graph.node.addVar',
    descriptionKey: 'studio.graph.node.addVar.desc',
    glyph: 'AV',
    inputs: [FLOW_IN, port('delta', 'number', 'studio.graph.param.delta')],
    outputs: [FLOW_OUT],
    params: [
      textParam('key', 'studio.graph.param.storeKey', 'counter', 'studio.graph.param.storeKey.hint'),
      numberParam('delta', 'studio.graph.param.delta', 1, -999999, 999999),
    ],
    permissions: ['storage'],
  },
];

const FLOW_SPECS: readonly GraphNodeSpec[] = [
  {
    type: 'flow.if',
    category: 'flow',
    labelKey: 'studio.graph.node.if',
    descriptionKey: 'studio.graph.node.if.desc',
    glyph: 'IF',
    inputs: [FLOW_IN, COND_IN],
    outputs: [
      port('then', 'flow', 'studio.graph.port.then'),
      port('else', 'flow', 'studio.graph.port.else'),
    ],
    params: [],
  },
  {
    type: 'flow.sequence',
    category: 'flow',
    labelKey: 'studio.graph.node.sequence',
    descriptionKey: 'studio.graph.node.sequence.desc',
    glyph: 'SQ',
    inputs: [FLOW_IN],
    outputs: [
      port('first', 'flow', 'studio.graph.port.first'),
      port('second', 'flow', 'studio.graph.port.second'),
      port('third', 'flow', 'studio.graph.port.third'),
    ],
    params: [],
  },
  {
    type: 'flow.throttle',
    category: 'flow',
    labelKey: 'studio.graph.node.throttle',
    descriptionKey: 'studio.graph.node.throttle.desc',
    glyph: 'TH',
    inputs: [FLOW_IN],
    outputs: [FLOW_OUT],
    params: [numberParam('intervalMs', 'studio.graph.param.intervalMs', 500, 0, 60000, 50)],
    permissions: ['storage'],
  },
  {
    type: 'flow.loop',
    category: 'flow',
    labelKey: 'studio.graph.node.loop',
    descriptionKey: 'studio.graph.node.loop.desc',
    glyph: 'LP',
    inputs: [FLOW_IN],
    outputs: [port('body', 'flow', 'studio.graph.port.body')],
    params: [numberParam('count', 'studio.graph.param.times', 3, 1, 50)],
  },
];

const VALUE_SPECS: readonly GraphNodeSpec[] = [
  {
    type: 'num.literal',
    category: 'value',
    labelKey: 'studio.graph.node.literal',
    descriptionKey: 'studio.graph.node.literal.desc',
    glyph: '#',
    inputs: [],
    outputs: [NUM_VALUE],
    params: [numberParam('value', 'studio.graph.param.value', 1, -999999, 999999, 1)],
  },
  {
    type: 'num.add',
    category: 'value',
    labelKey: 'studio.graph.node.add',
    descriptionKey: 'studio.graph.node.add.desc',
    glyph: '+',
    inputs: [port('a', 'number', 'studio.graph.port.a'), port('b', 'number', 'studio.graph.port.b')],
    outputs: [NUM_VALUE],
    params: [],
  },
  {
    type: 'num.sub',
    category: 'value',
    labelKey: 'studio.graph.node.sub',
    descriptionKey: 'studio.graph.node.sub.desc',
    glyph: '-',
    inputs: [port('a', 'number', 'studio.graph.port.a'), port('b', 'number', 'studio.graph.port.b')],
    outputs: [NUM_VALUE],
    params: [],
  },
  {
    type: 'num.mul',
    category: 'value',
    labelKey: 'studio.graph.node.mul',
    descriptionKey: 'studio.graph.node.mul.desc',
    glyph: '*',
    inputs: [port('a', 'number', 'studio.graph.port.a'), port('b', 'number', 'studio.graph.port.b')],
    outputs: [NUM_VALUE],
    params: [],
  },
  {
    type: 'num.div',
    category: 'value',
    labelKey: 'studio.graph.node.div',
    descriptionKey: 'studio.graph.node.div.desc',
    glyph: '/',
    inputs: [port('a', 'number', 'studio.graph.port.a'), port('b', 'number', 'studio.graph.port.b')],
    outputs: [NUM_VALUE],
    params: [],
  },
  {
    type: 'num.state',
    category: 'value',
    labelKey: 'studio.graph.node.stateField',
    descriptionKey: 'studio.graph.node.stateField.desc',
    glyph: 'SF',
    inputs: [],
    outputs: [NUM_VALUE],
    params: [selectParam('field', 'studio.graph.param.field', 'wave', STATE_FIELD_OPTIONS)],
    permissions: ['state.read'],
  },
  {
    type: 'num.var',
    category: 'value',
    labelKey: 'studio.graph.node.storeVar',
    descriptionKey: 'studio.graph.node.storeVar.desc',
    glyph: 'VR',
    inputs: [],
    outputs: [NUM_VALUE],
    params: [textParam('key', 'studio.graph.param.storeKey', 'counter', 'studio.graph.param.storeKey.hint')],
    permissions: ['storage', 'state.read'],
  },
  {
    type: 'num.random',
    category: 'value',
    labelKey: 'studio.graph.node.random',
    descriptionKey: 'studio.graph.node.random.desc',
    glyph: 'RN',
    inputs: [],
    outputs: [NUM_VALUE],
    params: [
      numberParam('min', 'studio.graph.param.min', 0, 0, 999999),
      numberParam('max', 'studio.graph.param.max', 10, 0, 999999),
    ],
  },
];

/** 完整節點庫（順序＝檢視器面板的分類順序） */
const NODE_LIBRARY: readonly GraphNodeSpec[] = [
  ...EVENT_NODE_TYPES.map(eventSpec),
  CHANCE,
  COMPARE,
  ENEMY_COUNT,
  MONEY_COND,
  AND_SPEC,
  OR_SPEC,
  NOT_SPEC,
  ...LOGIC_EXTRA_SPECS,
  ...STATE_COND_SPECS,
  ...SNAPSHOT_COND_SPECS,
  ...SCORE_COND_SPECS,
  ...ACTION_SPECS,
  ...TOWER_ACTION_SPECS,
  CLEAR_VAR_SPEC,
  ...FLOW_SPECS,
  ...FLOW_EXTRA_SPECS,
  ONCE_SPEC,
  ...VALUE_SPECS,
  ...STATE_VALUE_SPECS,
  ...MATH_EXTRA_SPECS,
  ...TEXT_SPECS,
  JS_SPEC,
];

const SPEC_BY_TYPE = new Map<string, GraphNodeSpec>(NODE_LIBRARY.map((spec) => [spec.type, spec]));

export function nodeSpec(type: string): GraphNodeSpec | null {
  return SPEC_BY_TYPE.get(type) ?? null;
}

export function nodeSpecsByCategory(category: GraphNodeSpec['category']): GraphNodeSpec[] {
  return NODE_LIBRARY.filter((spec) => spec.category === category);
}

export function eventSpecByHook(hook: ModScriptHook): GraphNodeSpec | null {
  for (const spec of NODE_LIBRARY) {
    if (spec.hook === hook) return spec;
  }
  return null;
}

/** 依規格產生預設參數 */
export function defaultParams(spec: GraphNodeSpec): Record<string, GraphParamValue> {
  const params: Record<string, GraphParamValue> = {};
  for (const param of spec.params) {
    params[param.key] = param.default;
  }
  return params;
}
