/**
 * 速度采样：纯函数，供流线积分与探针共用。
 *
 * 网格约定（与 code/ 一致，见 CONTRACT.md）：
 * - 单元中心：x_i = (i + 0.5) * dx，y_j = (j + 0.5) * dy
 * - u_face[j, i] 位于 x = i * dx，y = (j + 0.5) * dy，形状 (ny, nx + 1)
 * - v_face[j, i] 位于 x = (i + 0.5) * dx，y = j * dy，形状 (ny + 1, nx)
 * - 二维数组按 [j, i] 平坦存放（C 顺序）
 */

/** 交错网格上的双线性速度采样结果，单位 m/s。 */
export interface VelocitySample {
  u: number;
  v: number;
}

/**
 * 按单元中心索引取标量（温度、速度模、流固掩码等）。
 *
 * `x` / `y` 以单元坐标给出（i + 小数），即米制坐标除以 dx / dy。
 * 落在 `[0, nx) × [0, ny)` 之外（含 NaN）时返回 `null`。
 */
export function sampleCell(
  field: ArrayLike<number>,
  nx: number,
  ny: number,
  x: number,
  y: number,
): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  const i = Math.floor(x);
  const j = Math.floor(y);
  if (i < 0 || j < 0 || i >= nx || j >= ny) {
    return null;
  }
  const value = field[j * nx + i];
  return value === undefined ? null : value;
}

function at(field: Float32Array, index: number, label: string): number {
  const value = field[index];
  if (value === undefined) {
    throw new RangeError(`${label} 索引越界：${index}`);
  }
  return value;
}

function bilinear(
  q00: number,
  q10: number,
  q01: number,
  q11: number,
  tx: number,
  ty: number,
): number {
  const bottom = q00 * (1 - tx) + q10 * tx;
  const top = q01 * (1 - tx) + q11 * tx;
  return bottom * (1 - ty) + top * ty;
}

/**
 * 交错网格双线性插值。
 *
 * 有效域（超出返回 `null`，不做外插）：
 * - u：x ∈ [0, L]，y ∈ [0.5 dy, (ny - 0.5) dy]
 * - v：x ∈ [0.5 dx, (nx - 0.5) dx]，y ∈ [0, H]
 *
 * 取两个分量都需要有效，否则整体返回 `null`。
 */
export function sampleStaggered(
  uFace: Float32Array,
  vFace: Float32Array,
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  x: number,
  y: number,
): VelocitySample | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  const uStride = nx + 1;
  const vStride = nx;
  if (uFace.length !== ny * uStride) {
    throw new RangeError(
      `uFace 长度不符：得到 ${uFace.length}，期望 ${ny * uStride}（${ny} × ${uStride}）`,
    );
  }
  if (vFace.length !== (ny + 1) * vStride) {
    throw new RangeError(
      `vFace 长度不符：得到 ${vFace.length}，期望 ${(ny + 1) * vStride}（${ny + 1} × ${vStride}）`,
    );
  }

  // u：x 方向节点在 i*dx，y 方向节点在 (j+0.5)*dy
  const fu = x / dx;
  if (fu < 0 || fu > nx) {
    return null;
  }
  const gvU = y / dy - 0.5;
  if (gvU < 0 || gvU > ny - 1) {
    return null;
  }
  const iu0 = Math.min(Math.floor(fu), nx - 1);
  const ju0 = Math.min(Math.floor(gvU), ny - 2);
  const txU = fu - iu0;
  const tyU = gvU - ju0;
  const u = bilinear(
    at(uFace, ju0 * uStride + iu0, "uFace"),
    at(uFace, ju0 * uStride + iu0 + 1, "uFace"),
    at(uFace, (ju0 + 1) * uStride + iu0, "uFace"),
    at(uFace, (ju0 + 1) * uStride + iu0 + 1, "uFace"),
    txU,
    tyU,
  );

  // v：x 方向节点在 (i+0.5)*dx，y 方向节点在 j*dy
  const gvV = x / dx - 0.5;
  if (gvV < 0 || gvV > nx - 1) {
    return null;
  }
  const fvV = y / dy;
  if (fvV < 0 || fvV > ny) {
    return null;
  }
  const iv0 = Math.min(Math.floor(gvV), nx - 2);
  const jv0 = Math.min(Math.floor(fvV), ny - 1);
  const txV = gvV - iv0;
  const tyV = fvV - jv0;
  const v = bilinear(
    at(vFace, jv0 * vStride + iv0, "vFace"),
    at(vFace, jv0 * vStride + iv0 + 1, "vFace"),
    at(vFace, (jv0 + 1) * vStride + iv0, "vFace"),
    at(vFace, (jv0 + 1) * vStride + iv0 + 1, "vFace"),
    txV,
    tyV,
  );

  return { u, v };
}
