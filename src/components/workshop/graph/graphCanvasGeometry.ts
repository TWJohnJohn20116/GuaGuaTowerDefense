/**
 * GraphCanvas 的幾何常數、內部型別與純函式
 *
 * 從 GraphCanvas.tsx 原樣搬出（行為零改動）：畫布本體只留元件與互動邏輯，
 * 幾何計算與文字裁切留在這裡，方便單獨測試與調整版面數值。
 */
import type {
  GraphEdge,
  GraphNode,
  GraphNodeCategory,
  GraphNodeSpec,
  GraphParamValue,
  GraphPortKind,
} from '@/workshop/graph/model';

/* ------------------------------------------------------------ 幾何常數 */

export const NODE_W = 176;
export const NODE_HEADER = 34;
const NODE_ROW = 20;
const PORT_TOP = NODE_HEADER + 8;
export const NODE_SUMMARY = 24;
export const PORT_HIT_RADIUS = 15;
export const PORT_VISUAL = 5.5;
export const FRAME_OFFSET = 5;
export const NODE_RADIUS = 14;
export const GRID_SIZE = 24;
export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 2;
export const ZOOM_FACTOR = 1.12;
const BEZIER_MIN = 36;
export const BOX_MIN_SIZE = 2;

/** 標題列：上緣圓角、下緣切平 */
export const HEADER_PATH =
  'M 0 ' + NODE_RADIUS +
  ' Q 0 0 ' + NODE_RADIUS + ' 0 L ' + (NODE_W - NODE_RADIUS) + ' 0' +
  ' Q ' + NODE_W + ' 0 ' + NODE_W + ' ' + NODE_RADIUS +
  ' L ' + NODE_W + ' ' + NODE_HEADER + ' L 0 ' + NODE_HEADER + ' Z';

/**
 * 語意色：--cn-signal／--cn-caution 目前只有 -text 變體（themes.css 沒定義本體），
 * 一律帶既有 token 當 fallback；主題層補上本體後會自動接上。
 */
export const COLOR_SIGNAL = 'var(--cn-signal, var(--cn-signal-text))';
export const COLOR_ALERT = 'var(--cn-alert, var(--cn-alarm-text))';
export const COLOR_CAUTION = 'var(--cn-caution, var(--cn-caution-text))';

export const PORT_COLOR: Record<GraphPortKind, string> = {
  flow: 'var(--cn-ink-2)',
  number: 'var(--cn-sky)',
  boolean: 'var(--cn-grape)',
  string: 'var(--cn-mint)',
};

export const CATEGORY_TINT: Record<GraphNodeCategory | 'unknown', string> = {
  event: 'var(--cn-coral-soft)',
  condition: 'var(--cn-grape-soft)',
  action: 'var(--cn-mint-soft)',
  flow: 'var(--cn-sky-soft)',
  value: 'var(--cn-sun-soft)',
  js: 'var(--cn-alert-soft)',
  unknown: 'var(--cn-card-2)',
};

/* ---------------------------------------------------------------- 型別 */

export interface Point { x: number; y: number }
export interface GraphView { x: number; y: number; k: number }
export interface BoxRect { x: number; y: number; w: number; h: number }

export interface PortRow {
  portId: string;
  kind: GraphPortKind;
  labelKey: string;
  /** 節點內部座標 */
  y: number;
}

export interface NodeBox {
  nodeId: string;
  /** 圖座標（已含拖曳預覽位移） */
  x: number;
  y: number;
  height: number;
  glyph: string;
  label: string;
  summary: string;
  category: GraphNodeCategory | 'unknown';
  issue: 'error' | 'warning' | null;
  disabled: boolean;
  inputs: PortRow[];
  outputs: PortRow[];
}

export interface PortAnchor {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  kind: GraphPortKind;
  x: number;
  y: number;
}

export interface EdgeShape { edge: GraphEdge; d: string }

export interface CanvasScene {
  boxes: NodeBox[];
  edges: EdgeShape[];
  anchors: PortAnchor[];
  anchorIndex: Map<string, PortAnchor>;
}

export interface PreviewShift { ids: Set<string>; dx: number; dy: number }

export interface LinkSource {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  kind: GraphPortKind;
}

export interface LinkDrag {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dir: 'in' | 'out';
  kind: GraphPortKind;
  hoverKey: string | null;
  hoverOk: boolean;
}

export type DragState =
  | { mode: 'pan'; startX: number; startY: number; originX: number; originY: number }
  | { mode: 'move'; idSet: Set<string>; primaryId: string; startX: number; startY: number; dx: number; dy: number }
  | { mode: 'box'; startX: number; startY: number; additive: boolean; rect: BoxRect }
  | { mode: 'connect'; source: LinkSource; start: Point; target: PortAnchor | null };

/* -------------------------------------------------------------- 純函式 */

export function portKey(nodeId: string, dir: 'in' | 'out', portId: string): string {
  return nodeId + '|' + dir + '|' + portId;
}

export function rowY(index: number): number {
  return PORT_TOP + index * NODE_ROW + NODE_ROW / 2;
}

export function r1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function nodeHeight(inputCount: number, outputCount: number): number {
  const rows = Math.max(inputCount, outputCount, 1);
  return PORT_TOP + rows * NODE_ROW + NODE_SUMMARY;
}

export function clipText(value: string, max: number): string {
  return value.length <= max ? value : value.slice(0, max - 1) + '\u2026';
}

function formatNumber(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '0';
}

function formatParamValue(value: GraphParamValue): string {
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  return value;
}

/** 參數摘要：只用資料（數字／符號／鍵名），不放任何 UI 文案 */
export function paramSummary(node: GraphNode, spec: GraphNodeSpec | null): string {
  if (spec === null) return '';
  const parts: string[] = [];
  for (const param of spec.params) {
    const value = node.params[param.key];
    if (value === undefined) continue;
    if (param.key === 'op' && typeof value === 'string') {
      parts.push(value);
    } else if (typeof value === 'string' && value.length === 0) {
      continue;
    } else {
      parts.push(param.key + '=' + formatParamValue(value));
    }
    if (parts.length >= 3) break;
  }
  if (spec.unanalyzable) parts.push('js');
  return clipText(parts.join(' \u00b7 '), 30);
}

/** 連線曲線：M x1 y1 C x1+dx y1, x2-dx y2, x2 y2（出發埠在右、目標埠在左） */
export function bezierPath(from: Point, to: Point): string {
  const dx = Math.max(BEZIER_MIN, Math.abs(to.x - from.x) * 0.5);
  return 'M ' + r1(from.x) + ' ' + r1(from.y) + ' C ' + r1(from.x + dx) + ' ' + r1(from.y) +
    ', ' + r1(to.x - dx) + ' ' + r1(to.y) + ', ' + r1(to.x) + ' ' + r1(to.y);
}

export function linkPath(link: LinkDrag): string {
  const forward = link.dir === 'out';
  const ax = forward ? link.x1 : link.x2;
  const ay = forward ? link.y1 : link.y2;
  const bx = forward ? link.x2 : link.x1;
  const by = forward ? link.y2 : link.y1;
  const dx = Math.max(BEZIER_MIN, Math.abs(bx - ax) * 0.5);
  return 'M ' + r1(ax) + ' ' + r1(ay) + ' C ' + r1(ax + dx) + ' ' + r1(ay) +
    ', ' + r1(bx - dx) + ' ' + r1(by) + ', ' + r1(bx) + ' ' + r1(by);
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): BoxRect {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

export function rectsIntersect(a: BoxRect, b: BoxRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function readIssue(value: 'error' | 'warning' | undefined): 'error' | 'warning' | null {
  if (value === 'error') return 'error';
  if (value === 'warning') return 'warning';
  return null;
}

export function unionIds(base: readonly string[], extra: readonly string[]): string[] {
  const out = base.slice();
  for (const id of extra) {
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}
