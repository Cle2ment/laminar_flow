import { describe, expect, it } from "vitest";
import { FADE_MS, stepFade } from "./fade";

describe("stepFade", () => {
  it("在 FADE_MS 内线性走完 0 → 1", () => {
    const frame = 16 / 1000;
    let alpha = 0;
    let frames = 0;
    while (alpha < 1 && frames < 100) {
      alpha = stepFade(alpha, 1, frame);
      frames += 1;
    }
    expect(alpha).toBe(1);
    // 150 ms / 16 ms ≈ 10 帧，允许一帧误差
    expect(frames).toBeGreaterThanOrEqual(9);
    expect(frames).toBeLessThanOrEqual(11);
  });

  it("回程同样单调收敛到 0", () => {
    const frame = 16 / 1000;
    let alpha = 1;
    let previous = alpha;
    while (alpha > 0) {
      alpha = stepFade(alpha, 0, frame);
      expect(alpha).toBeLessThanOrEqual(previous);
      previous = alpha;
    }
    expect(alpha).toBe(0);
  });

  it("单帧不会越过目标值", () => {
    expect(stepFade(0.9, 1, 1)).toBe(1);
    expect(stepFade(0.1, 0, 1)).toBe(0);
    expect(stepFade(0.5, 0.5, 0.016)).toBe(0.5);
  });

  it("异常帧间隔直接落到目标值", () => {
    expect(stepFade(0.2, 1, 0)).toBe(1);
    expect(stepFade(0.2, 1, Number.NaN)).toBe(1);
    expect(stepFade(0.2, 1, -1)).toBe(1);
  });

  it("过渡时长为 150 ms", () => {
    expect(FADE_MS).toBe(150);
  });
});
