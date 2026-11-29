/**
 * 覆盖层显隐过渡的纯计算部分（不依赖 three / React，便于测试）。
 *
 * 只做线性插值：`FADE_MS` 内把系数从 0 推到 1（或反之），没有缓动弹跳。
 */

/** 过渡时长，ms。 */
export const FADE_MS = 150;

/**
 * 线性推进透明度系数。
 *
 * @param alpha 当前系数，0 = 全透明，1 = 完全显示
 * @param target 目标系数
 * @param delta 帧间隔，s；非正或非有限值时直接跳到目标
 */
export function stepFade(alpha: number, target: number, delta: number): number {
  if (!(delta > 0) || !Number.isFinite(delta)) {
    return target;
  }
  const step = (Math.min(delta, 0.5) * 1000) / FADE_MS;
  if (alpha < target) {
    return Math.min(target, alpha + step);
  }
  if (alpha > target) {
    return Math.max(target, alpha - step);
  }
  return alpha;
}
