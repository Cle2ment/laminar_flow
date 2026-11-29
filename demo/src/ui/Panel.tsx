/**
 * 右侧控制面板：图层开关、三个色标、结果标量、四壁热量、下游剖面与探针。
 *
 * 除色标区间外，所有显示值都来自已加载的 `DemoData`（manifest / profiles /
 * wallFlux），不写死计算结果；manifest 缺字段由 `decode.ts` 在加载阶段抛错，
 * 这里直接按必填读取。数字统一走 `formatNumber` / `formatSci`，固定小数位，
 * 避免 `toPrecision` 在不同量级下出现 3.172 与 3.1724 混用。
 */

import type { LayerKey, WallSide } from "../data/types";
import { useDemoStore } from "../state/store";
import { Legend } from "./Legend";
import { ProfileChart } from "./ProfileChart";

const CASE_FALLBACK = "给定流场下方形障碍物绕流的稳态对流传热";

/** 图层开关的中文标签，顺序与面板一致。 */
const LAYER_ITEMS: readonly { key: LayerKey; label: string }[] = [
  { key: "temperature", label: "温度场" },
  { key: "velocity", label: "速度流线" },
  { key: "wallFlux", label: "壁面热流" },
  { key: "sections", label: "下游截面" },
];

/** 四壁顺序与 `wall_heat_W_per_m` / `wall_flux.json` 的 wall 字段一致。 */
const WALL_ITEMS: readonly { key: WallSide; label: string }[] = [
  { key: "west", label: "前壁" },
  { key: "east", label: "后壁" },
  { key: "bottom", label: "下壁" },
  { key: "top", label: "上壁" },
];

/**
 * 固定小数位格式化；负号用 U+2212，并把 `-0.000` 归一为 `0.000`。
 *
 * 统一在这里处理，调用方只给小数位，不再各自用 toPrecision / toFixed 拼字符串。
 */
export function formatNumber(value: number, digits: number): string {
  if (!Number.isFinite(value)) {
    throw new Error(`无法格式化非有限数值：${value}`);
  }
  let text = value.toFixed(digits);
  if (/^-(0(\.0+)?)$/.test(text)) {
    text = text.slice(1);
  }
  return text.replace("-", "−");
}

/** 指定有效位数（速度色标要求三位有效数字）。 */
export function formatSig(value: number, significant: number): string {
  if (!Number.isFinite(value)) {
    throw new Error(`无法格式化非有限数值：${value}`);
  }
  if (value === 0) {
    return "0";
  }
  const digits = significant - 1 - Math.floor(Math.log10(Math.abs(value)));
  return formatNumber(value, Math.max(0, digits));
}

export interface SciParts {
  /** 尾数，含负号。 */
  mantissa: string;
  /** 指数，供 <sup> 渲染。 */
  exponent: string;
}

/** 科学计数法：尾数固定小数位，指数单独返回以便用上标排版。 */
export function formatSci(value: number, digits: number): SciParts {
  if (!Number.isFinite(value)) {
    throw new Error(`无法格式化非有限数值：${value}`);
  }
  if (value === 0) {
    return { mantissa: "0", exponent: "0" };
  }
  let exponent = Math.floor(Math.log10(Math.abs(value)));
  let mantissa = value / 10 ** exponent;
  // 四舍五入可能把尾数推到 10.0，此时进位到指数。
  if (Math.abs(Number(mantissa.toFixed(digits))) >= 10) {
    exponent += 1;
    mantissa = value / 10 ** exponent;
  }
  return { mantissa: formatNumber(mantissa, digits), exponent: formatNumber(exponent, 0) };
}

/** 色标的三段刻度：下限 / 中点 / 上限。 */
function legendTicks(
  range: readonly [number, number],
  format: (value: number) => string,
): string[] {
  const [min, max] = range;
  return [min, (min + max) / 2, max].map(format);
}

export function Panel() {
  const data = useDemoStore((state) => state.data);
  const layers = useDemoStore((state) => state.layers);
  const toggleLayer = useDemoStore((state) => state.toggleLayer);
  const probe = useDemoStore((state) => state.probe);
  const activeSection = useDemoStore((state) => state.activeSection);
  const setActiveSection = useDemoStore((state) => state.setActiveSection);
  const loading = useDemoStore((state) => state.loading);
  const error = useDemoStore((state) => state.error);

  if (data === null) {
    return (
      <>
        <header className="panel__head">
          <p className="panel__title">{CASE_FALLBACK}</p>
        </header>
        <p className="panel__status" role="status">
          {error !== null ? "数据加载失败，数值面板不可用。" : loading ? "正在加载数据…" : "数据未加载"}
        </p>
      </>
    );
  }

  const { manifest, profiles, wallFlux } = data;
  const { grid, obstacle, ranges, scalars } = manifest;
  const { nx, ny, H } = grid;

  // 阻塞比 β = 障碍物高度 / 通道高度，与课题条件 1/3 一致；Re_B 为给定算例参数，
  // manifest 中不存 Reynolds 数，按课题条件固定为 20。
  const beta = (obstacle.y1 - obstacle.y0) / H;
  const betaText = Math.abs(beta - 1 / 3) < 1e-9 ? "1/3" : formatNumber(beta, 3);

  const tTicks = legendTicks(ranges.T_K, (value) => formatNumber(value, 0));
  const speedTicks = legendTicks(ranges.speed_m_per_s, (value) => formatSig(value, 3));
  // 壁面热流上限 185.3 W/m²：色标保留一位小数，下限 0 不写成 0.0。
  const q2Ticks = legendTicks(ranges.q2_W_per_m2, (value) =>
    value === 0 ? formatNumber(0, 0) : formatNumber(value, 1),
  );

  const wallValues = WALL_ITEMS.map(({ key, label }) => {
    const value = wallFlux.totals[key];
    if (value === undefined) {
      throw new Error(`wall_flux.json 的 totals 缺少 \`${key}\`，无法显示四壁热量`);
    }
    return { key, label, value };
  });
  const wallSum = wallValues.reduce((sum, item) => sum + item.value, 0);

  const residual = formatSci(scalars.energy_residual_relative, 2);

  const yDomain: [number, number] = [0, H * 1000];
  const yTicks = [0, H * 500, H * 1000];
  const xTicks = [ranges.T_K[0], (ranges.T_K[0] + ranges.T_K[1]) / 2, ranges.T_K[1]];

  return (
    <>
      <header className="panel__head">
        <p className="panel__title">{manifest.case}</p>
        <p className="panel__meta">
          二维稳态能量方程｜{ny}×{nx}｜β = {betaText}｜Re<sub>B</sub> = 20
        </p>
      </header>

      <section className="panel-section" aria-label="图层">
        <h2 className="panel-section__title">图层</h2>
        <div className="layers" role="group" aria-label="图层显示开关">
          {LAYER_ITEMS.map(({ key, label }) => (
            <label key={key} className="layer">
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={() => toggleLayer(key)}
                aria-label={`显示${label}图层`}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="panel-section" aria-label="色标">
        <h2 className="panel-section__title">色标</h2>
        <Legend
          title="温度"
          unit="K"
          lut={data.cividis}
          ticks={tTicks}
          ariaLabel={`温度色标，${formatNumber(ranges.T_K[0], 0)} 至 ${formatNumber(ranges.T_K[1], 0)} K`}
        />
        <Legend
          title="速度"
          unit="m/s"
          lut={data.cividis}
          ticks={speedTicks}
          ariaLabel={`速度色标，${formatSig(ranges.speed_m_per_s[0], 3)} 至 ${formatSig(
            ranges.speed_m_per_s[1],
            3,
          )} m/s`}
        />
        <Legend
          title="壁面热流"
          unit="W/m²"
          lut={data.inferno}
          ticks={q2Ticks}
          ariaLabel={`壁面热流色标（inferno），${formatNumber(
            ranges.q2_W_per_m2[0],
            0,
          )} 至 ${formatNumber(ranges.q2_W_per_m2[1], 1)} W/m²`}
          note="inferno 仅用于区分变量，温度与速度使用 cividis"
        />
      </section>

      <section className="panel-section" aria-label="结果标量">
        <h2 className="panel-section__title">结果标量</h2>
        <table className="panel-table">
          <tbody>
            <tr>
              <th scope="row">
                <span className="sym">Q′</span>
              </th>
              <td>
                <span className="num">{formatNumber(scalars.Q_total_W_per_m, 4)}</span>{" "}
                <span className="unit">W/m</span>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span className="sym">h̄</span>
              </th>
              <td>
                <span className="num">{formatNumber(scalars.h_bar_W_per_m2K, 3)}</span>{" "}
                <span className="unit">W/(m²·K)</span>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span className="sym">Nu</span>
                <sub>B</sub>
              </th>
              <td>
                <span className="num">{formatNumber(scalars.Nu_B, 3)}</span>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span className="sym">Pe</span>
                <sub>max</sub>
              </th>
              <td>
                <span className="num">{formatNumber(scalars.Pe_max, 3)}</span>
              </td>
            </tr>
            <tr>
              <th scope="row">能量相对残差</th>
              <td>
                <span className="num">
                  {residual.mantissa}×10<sup>{residual.exponent}</sup>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="panel-section" aria-label="四壁热量">
        <h2 className="panel-section__title">四壁热量</h2>
        <table className="panel-table">
          <tbody>
            {wallValues.map(({ key, label, value }) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>
                  <span className="num">{formatNumber(value, 3)}</span>{" "}
                  <span className="unit">W/m</span>
                </td>
              </tr>
            ))}
            <tr
              className="panel-table__sum"
              title="合计与 Q_total 取未取整的原值，可能与逐行三位小数之和相差 0.001"
            >
              <th scope="row">
                合计 / <span className="sym">Q</span>
                <sub>total</sub>
              </th>
              <td>
                <span className="num">{formatNumber(wallSum, 3)}</span>
                <span className="unit"> / </span>
                <span className="num">{formatNumber(scalars.Q_total_W_per_m, 3)}</span>{" "}
                <span className="unit">W/m</span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="panel-section" aria-label="下游截面">
        <h2 className="panel-section__title">下游截面</h2>
        <div className="section-picker" role="group" aria-label="选择下游截面">
          {profiles.map((profile, index) => {
            const millimetres = formatNumber(profile.x * 1000, 0);
            return (
              <button
                key={profile.x}
                type="button"
                className="section-picker__btn"
                aria-pressed={activeSection === index}
                aria-label={`选中 x = ${millimetres} mm 的温度剖面`}
                onClick={() => setActiveSection(activeSection === index ? null : index)}
              >
                x = {millimetres} mm
              </button>
            );
          })}
        </div>
        <ProfileChart
          profiles={profiles}
          activeSection={activeSection}
          xDomain={ranges.T_K}
          yDomain={yDomain}
          xTicks={xTicks}
          yTicks={yTicks}
          formatX={(value) => formatNumber(value, 0)}
          formatY={(value) => formatNumber(value, 0)}
          xLabel="T [K]"
          yLabel="y [mm]"
        />
      </section>

      <section className="panel-section" aria-label="探针">
        <h2 className="panel-section__title">探针</h2>
        {probe === null ? (
          <p className="probe__empty">点击温度场取点</p>
        ) : (
          <>
            <dl className="readout">
              <div>
                <dt>x</dt>
                <dd>
                  <span className="num">{formatNumber(probe.x * 1000, 1)}</span>{" "}
                  <span className="unit">mm</span>
                </dd>
              </div>
              <div>
                <dt>y</dt>
                <dd>
                  <span className="num">{formatNumber(probe.y * 1000, 1)}</span>{" "}
                  <span className="unit">mm</span>
                </dd>
              </div>
              {probe.solid ? null : (
                <div>
                  <dt>T</dt>
                  <dd>
                    <span className="num">{formatNumber(probe.T, 2)}</span>{" "}
                    <span className="unit">K</span>
                  </dd>
                </div>
              )}
            </dl>
            {probe.solid ? <p className="probe__note">固体单元，无温度未知量</p> : null}
          </>
        )}
      </section>

      <footer className="panel-source">
        <p>数据：code/outputs（本项目实际计算）</p>
        <p>深度方向为展示性挤出，无深度温度数据</p>
      </footer>
    </>
  );
}
