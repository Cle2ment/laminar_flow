/**
 * 常规构建的占位实现：数据从 `public/data/` 通过 fetch 读取。
 *
 * `npm run build:single` 时，Vite 会把 `@embedded` 别名指向
 * `.generated/embedded.ts`，那里是真正内嵌的数据。
 */

import type { EmbeddedBundle } from "./embedded.types";

export const EMBEDDED = null as EmbeddedBundle | null;
