import { useRef, useEffect, useCallback, useMemo } from 'react';
import { drawEnemyModel } from '@/utils/enemyRenderer';
import { PREVIEW_ENEMY_RADIUS, PREVIEW_FRAME, createPreviewTransform } from './previewFrame';
import { getEnemyData } from '@/store/gameStoreUtils';
import { createFrameLoopGuard } from '@/utils/frameLoopGuard';

/**
 * 敵人 Canvas 預覽元件 - 傳入 enemyId 即可顯示獨特敵人模型
 * 用於百科全書、教學、工具提示等 UI 場景
 */
const EnemyPreview = ({
  enemyId,
  color: colorOverride,
  size = 48,
  animate = false,
}: {
  enemyId: string;
  color?: string;
  size?: number;
  animate?: boolean;
}) => {
  const enemyData = useMemo(() => getEnemyData(enemyId), [enemyId]);
  const color = colorOverride || enemyData?.color || '#ef4444';

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const timeRef = useRef(Date.now());

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // 與塔預覽共用同一組畫幅常數：內容外緣一致、小尺寸超取樣（見 previewFrame）。
    const frame = createPreviewTransform(size, window.devicePixelRatio || 1);
    canvas.width = frame.backing;
    canvas.height = frame.backing;

    ctx.setTransform(frame.scale, 0, 0, frame.scale, 0, 0);
    ctx.clearRect(0, 0, PREVIEW_FRAME, PREVIEW_FRAME);

    drawEnemyModel(ctx, frame.cx, frame.cy, PREVIEW_ENEMY_RADIUS, enemyId, color, timeRef.current);
  }, [enemyId, color, size]);

  useEffect(() => {
    if (!animate) {
      timeRef.current = Date.now();
      draw();
      return;
    }
    let running = true;
    const guard = createFrameLoopGuard({ label: 'enemy-preview' });
    const loop = () => {
      if (!running) return;
      guard.run(() => {
        timeRef.current = Date.now();
        draw();
      });
      animRef.current = requestAnimationFrame(loop);
    };
    loop();
    return () => { running = false; cancelAnimationFrame(animRef.current); };
  }, [animate, draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="pointer-events-none"
    />
  );
};

export default EnemyPreview;
