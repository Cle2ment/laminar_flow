/**
 * 下游截面温度剖面（SVG）：横轴 T [K]，纵轴 y [mm]。
 *
 * 纯展示组件：数值域、刻度与文本格式都由 Panel 传入并复用同一套
 * `formatNumber`，这里不重复做数值格式化。
 */

import { useId } from "react";
import type { Profile } from "../data/types";

/** 视口尺寸与绘图区边距（单位：px）。 */
const VIEW_W = 288;
const VIEW_H = 156;
const PAD_LEFT = 32;
const PAD_RIGHT = 6;
const PAD_TOP = 10;
const PAD_BOTTOM = 30;
const PLOT_W = VIEW_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = VIEW_H - PAD_TOP - PAD_BOTTOM;
const AXIS_BOTTOM = PAD_TOP + PLOT_H;

/** 未选中任何截面时，三条曲线统一用中灰，避免默认视图过浅。 */
const COLOR_IDLE = "#6B7280";
const COLOR_DIM = "#9CA3AF";
const COLOR_ACTIVE = "#1F2937";

export interface ProfileChartProps {
  profiles: Profile[];
  activeSection: number | null;
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  xTicks: readonly number[];
  yTicks: readonly number[];
  formatX: (value: number) => string;
  formatY: (value: number) => string;
  xLabel: string;
  yLabel: string;
}

/** 线性映射，`outMax < outMin` 时得到反向轴（SVG 的 y 轴）。 */
function mapTo(
  value: number,
  [min, max]: readonly [number, number],
  outMin: number,
  outMax: number,
): number {
  if (max === min) {
    return outMin;
  }
  return outMin + ((value - min) / (max - min)) * (outMax - outMin);
}

/** 剖面折线路径；`profile.y` 为米，绘制时换算成毫米。 */
function pathData(
  profile: Profile,
  xOf: (temperature: number) => number,
  yOf: (millimetres: number) => number,
): string {
  const parts: string[] = [];
  for (let k = 0; k < profile.T.length; k += 1) {
    const temperature = profile.T[k];
    const y = profile.y[k];
    if (temperature === undefined || y === undefined) {
      throw new Error(`profiles（x = ${profile.x} m）第 ${k} 个采样点缺失 T 或 y`);
    }
    parts.push(`${k === 0 ? "M" : "L"}${xOf(temperature).toFixed(2)},${yOf(y * 1000).toFixed(2)}`);
  }
  return parts.join(" ");
}

export function ProfileChart({
  profiles,
  activeSection,
  xDomain,
  yDomain,
  xTicks,
  yTicks,
  formatX,
  formatY,
  xLabel,
  yLabel,
}: ProfileChartProps) {
  const clipId = useId().replace(/:/g, "");
  const xOf = (value: number) => mapTo(value, xDomain, PAD_LEFT, PAD_LEFT + PLOT_W);
  const yOf = (value: number) => mapTo(value, yDomain, AXIS_BOTTOM, PAD_TOP);

  const description = `下游截面温度剖面，横轴 ${xLabel} ${formatX(xDomain[0])} 至 ${formatX(
    xDomain[1],
  )}，纵轴 ${yLabel} ${formatY(yDomain[0])} 至 ${formatY(yDomain[1])}`;

  return (
    <svg
      className="profile-chart"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={description}
    >
      <title>下游截面温度剖面</title>
      <defs>
        <clipPath id={clipId}>
          <rect x={PAD_LEFT} y={PAD_TOP} width={PLOT_W} height={PLOT_H} />
        </clipPath>
      </defs>

      <line
        className="profile-chart__axis"
        x1={PAD_LEFT}
        y1={PAD_TOP}
        x2={PAD_LEFT}
        y2={AXIS_BOTTOM}
      />
      <line
        className="profile-chart__axis"
        x1={PAD_LEFT}
        y1={AXIS_BOTTOM}
        x2={PAD_LEFT + PLOT_W}
        y2={AXIS_BOTTOM}
      />

      {yTicks.map((tick) => {
        const py = yOf(tick);
        return (
          <g key={`y-${tick}`}>
            <line
              className="profile-chart__tick"
              x1={PAD_LEFT - 3}
              y1={py}
              x2={PAD_LEFT}
              y2={py}
            />
            <text x={PAD_LEFT - 5} y={py} textAnchor="end" dominantBaseline="middle">
              {formatY(tick)}
            </text>
          </g>
        );
      })}

      {xTicks.map((tick, index) => {
        const px = xOf(tick);
        const anchor = index === 0 ? "start" : index === xTicks.length - 1 ? "end" : "middle";
        return (
          <g key={`x-${tick}`}>
            <line
              className="profile-chart__tick"
              x1={px}
              y1={AXIS_BOTTOM}
              x2={px}
              y2={AXIS_BOTTOM + 3}
            />
            <text x={px} y={AXIS_BOTTOM + 12} textAnchor={anchor}>
              {formatX(tick)}
            </text>
          </g>
        );
      })}

      <g clipPath={`url(#${clipId})`}>
        {profiles.map((profile, index) => {
          const active = activeSection === index;
          const stroke = active ? COLOR_ACTIVE : activeSection === null ? COLOR_IDLE : COLOR_DIM;
          return (
            <path
              key={profile.x}
              d={pathData(profile, xOf, yOf)}
              fill="none"
              stroke={stroke}
              strokeWidth={active ? 1.8 : 1}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        })}
      </g>

      <text className="profile-chart__label" x={PAD_LEFT + PLOT_W} y={VIEW_H - 5} textAnchor="end">
        {xLabel}
      </text>
      <text
        className="profile-chart__label"
        transform={`translate(9 ${PAD_TOP + PLOT_H / 2}) rotate(-90)`}
        textAnchor="middle"
      >
        {yLabel}
      </text>
    </svg>
  );
}
