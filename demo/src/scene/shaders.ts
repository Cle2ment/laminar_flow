/**
 * 标量切片着色器。
 *
 * 纹理约定（RG32F）：R = 标量（K 或 m/s），G = 流固掩码（1=流体，0=固体）。
 * 色标为 256×1 RGBA8 sRGB LUT，NearestFilter 采样。
 *
 * 因 ShaderMaterial 不参与 three 的内置色彩管理链，片段着色器手工
 * 把采样到的线性色值编码回 sRGB；固体色直接按 sRGB 数值输出。
 */

export const SLICE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SLICE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uField;     // RG32F：R = 标量，G = 流固掩码
  uniform sampler2D uColormap;  // 256×1 RGBA8，sRGB
  uniform vec2 uRange;          // [最小值, 最大值]，与 manifest.ranges 一致
  uniform vec3 uSolidColor;     // 原始 sRGB 分量

  varying vec2 vUv;

  vec3 linearToSRGB(vec3 c) {
    vec3 low = c * 12.92;
    vec3 high = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(high, low, step(c, vec3(0.0031308)));
  }

  void main() {
    vec2 field = texture2D(uField, vUv).rg;

    if (field.g < 0.5) {
      gl_FragColor = vec4(uSolidColor, 1.0);
      return;
    }

    float span = max(uRange.y - uRange.x, 1e-6);
    float t = clamp((field.r - uRange.x) / span, 0.0, 1.0);
    // LUT 半像素偏移，保证 256 个色阶都能被准确命中
    float u = (t * 255.0 + 0.5) / 256.0;
    vec3 color = texture2D(uColormap, vec2(u, 0.5)).rgb;

    gl_FragColor = vec4(linearToSRGB(color), 1.0);
  }
`;
