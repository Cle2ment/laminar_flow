/**
 * 色标条：把 `colormap_*.rgba`（256×4 sRGB LUT）采样成 CSS 渐变。
 *
 * 渐变只来自真实 LUT 字节，不手写近似色；16 段采样足以让 cividis / inferno
 * 在 288 px 宽度内保持平滑，同时避免内联 256 个色标。
 */

/** 采样段数：含首尾，共 16 个色标。 */
const STOPS = 16;

/** 单个 LUT 的字节长度（256 色 × RGBA）。 */
const LUT_BYTES = 256 * 4;

/**
 * 由 LUT 生成 `linear-gradient(90deg, …)`：左端对应色标下限，右端对应上限。
 *
 * 字节缺失即抛错，与 `decode.ts` 的策略一致，不做静默补色。
 */
export function lutGradient(lut: Uint8Array): string {
  if (lut.length !== LUT_BYTES) {
    throw new Error(`色标 LUT 长度不符：得到 ${lut.length} 字节，期望 ${LUT_BYTES}（256 × RGBA）`);
  }

  const stops: string[] = [];
  for (let index = 0; index < STOPS; index += 1) {
    const position = index / (STOPS - 1);
    const offset = Math.round(position * 255) * 4;
    const r = lut[offset];
    const g = lut[offset + 1];
    const b = lut[offset + 2];
    const a = lut[offset + 3];
    if (r === undefined || g === undefined || b === undefined || a === undefined) {
      throw new Error(`色标 LUT 在偏移 ${offset} 处缺少 RGBA 分量`);
    }
    const color =
      a === 255
        ? `rgb(${r} ${g} ${b})`
        : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
    stops.push(`${color} ${(position * 100).toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

export interface LegendProps {
  /** 变量名，如「温度」。 */
  title: string;
  /** 单位，标在标题行右侧，如 `K` / `m/s` / `W/m²`。 */
  unit: string;
  /** 256×4 sRGB 字节。 */
  lut: Uint8Array;
  /** 刻度文本，由 Panel 统一格式化后传入。 */
  ticks: string[];
  /** 供读屏使用的完整描述（含范围与单位）。 */
  ariaLabel: string;
  /** 图例下方的补充说明，如 inferno 的用途。 */
  note?: string;
}

export function Legend({ title, unit, lut, ticks, ariaLabel, note }: LegendProps) {
  return (
    <div className="legend">
      <div className="legend__head">
        <span className="legend__title">{title}</span>
        <span className="legend__unit">{unit}</span>
      </div>
      <div
        className="legend__bar"
        style={{ backgroundImage: lutGradient(lut) }}
        role="img"
        aria-label={ariaLabel}
      />
      <div className="legend__ticks" aria-hidden="true">
        {ticks.map((tick, index) => (
          <span key={index}>{tick}</span>
        ))}
      </div>
      {note === undefined ? null : <p className="legend__note">{note}</p>}
    </div>
  );
}
