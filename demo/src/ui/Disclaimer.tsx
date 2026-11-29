/**
 * 底部固定声明：二维稳态场，深度方向仅作展示性挤出。
 *
 * 文案固定，不随数据变化；`pointer-events: none` 保证不拦住画布操作。
 */

const TEXT = "二维稳态场｜深度方向为展示性挤出，未求解温度变化";

export function Disclaimer() {
  return <p className="disclaimer">{TEXT}</p>;
}
