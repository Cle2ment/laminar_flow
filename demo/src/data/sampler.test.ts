import { describe, expect, it } from "vitest";
import { sampleCell, sampleStaggered } from "./sampler";

describe("sampleCell", () => {
  const nx = 4;
  const ny = 3;
  // field[j, i] = j * 10 + i
  const field = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      field[j * nx + i] = j * 10 + i;
    }
  }

  it("按单元中心索引取值", () => {
    expect(sampleCell(field, nx, ny, 0, 0)).toBe(0);
    expect(sampleCell(field, nx, ny, 3, 2)).toBe(23);
    expect(sampleCell(field, nx, ny, 2.9, 1.4)).toBe(12);
  });

  it("越界与 NaN 返回 null", () => {
    expect(sampleCell(field, nx, ny, -0.01, 0)).toBeNull();
    expect(sampleCell(field, nx, ny, 0, -0.01)).toBeNull();
    expect(sampleCell(field, nx, ny, nx, 0)).toBeNull();
    expect(sampleCell(field, nx, ny, 0, ny)).toBeNull();
    expect(sampleCell(field, nx, ny, Number.NaN, 0)).toBeNull();
  });
});

describe("sampleStaggered", () => {
  const nx = 4;
  const ny = 3;
  const dx = 0.001;
  const dy = 0.002;

  const makeU = (fn: (i: number, j: number) => number): Float32Array => {
    const arr = new Float32Array(ny * (nx + 1));
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i <= nx; i += 1) {
        arr[j * (nx + 1) + i] = fn(i, j);
      }
    }
    return arr;
  };
  const makeV = (fn: (i: number, j: number) => number): Float32Array => {
    const arr = new Float32Array((ny + 1) * nx);
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        arr[j * nx + i] = fn(i, j);
      }
    }
    return arr;
  };

  it("常量场精确复现", () => {
    const uFace = makeU(() => 2);
    const vFace = makeV(() => -1);
    const sample = sampleStaggered(uFace, vFace, nx, ny, dx, dy, 1.5 * dx, 1.5 * dy);
    expect(sample).not.toBeNull();
    expect(sample?.u).toBeCloseTo(2, 10);
    expect(sample?.v).toBeCloseTo(-1, 10);
  });

  it("u 沿 x 线性、v 沿 y 线性时给出解析值", () => {
    const uFace = makeU((i) => i);
    const vFace = makeV((_, j) => j);
    const sample = sampleStaggered(uFace, vFace, nx, ny, dx, dy, 1.5 * dx, 1.5 * dy);
    expect(sample?.u).toBeCloseTo(1.5, 10);
    expect(sample?.v).toBeCloseTo(1.5, 10);
  });

  it("u 在 y 方向做双线性插值", () => {
    // u 只随 j 变化：y = 1.0 dy 位于 j=0 与 j=1 的中点旁（节点在 0.5dy 与 1.5dy）
    const uFace = makeU((_, j) => j);
    const vFace = makeV(() => 0);
    const sample = sampleStaggered(uFace, vFace, nx, ny, dx, dy, 0.5 * dx, 1.0 * dy);
    expect(sample?.u).toBeCloseTo(0.5, 10);
  });

  it("u 的最后一排节点（y = (ny-0.5)dy）可精确取到", () => {
    const uFace = makeU((_, j) => j);
    const vFace = makeV(() => 0);
    const sample = sampleStaggered(uFace, vFace, nx, ny, dx, dy, 1.5 * dx, (ny - 0.5) * dy);
    expect(sample?.u).toBeCloseTo(ny - 1, 10);
  });

  it("v 的最后一列节点（x = (nx-0.5)dx）可精确取到", () => {
    const uFace = makeU(() => 0);
    const vFace = makeV((i) => i);
    const sample = sampleStaggered(uFace, vFace, nx, ny, dx, dy, (nx - 0.5) * dx, 1.5 * dy);
    expect(sample?.v).toBeCloseTo(nx - 1, 10);
  });

  it("超出有效域返回 null", () => {
    const uFace = makeU(() => 1);
    const vFace = makeV(() => 1);
    // u 在 y < 0.5dy 处没有节点
    expect(sampleStaggered(uFace, vFace, nx, ny, dx, dy, 0.5 * dx, 0)).toBeNull();
    // v 在 x < 0.5dx 处没有节点
    expect(sampleStaggered(uFace, vFace, nx, ny, dx, dy, 0, 1.5 * dy)).toBeNull();
    expect(sampleStaggered(uFace, vFace, nx, ny, dx, dy, -dx, 1.5 * dy)).toBeNull();
    expect(sampleStaggered(uFace, vFace, nx, ny, dx, dy, 1.5 * dx, ny * dy + dy)).toBeNull();
    expect(sampleStaggered(uFace, vFace, nx, ny, dx, dy, Number.NaN, 0)).toBeNull();
  });

  it("数组长度与网格不符时抛出错误", () => {
    const uFace = new Float32Array(ny * (nx + 1) - 1);
    const vFace = makeV(() => 0);
    expect(() => sampleStaggered(uFace, vFace, nx, ny, dx, dy, dx, dy)).toThrow(/uFace 长度不符/);
  });
});
