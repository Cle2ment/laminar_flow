/**
 * 页面骨架：左上课题信息、画布区、右侧面板容器、底部固定声明。
 *
 * 数据在挂载后通过 `loadDemoData()` 加载；失败时显示明确错误而非空白画布。
 */

import { useEffect } from "react";
import { loadDemoData } from "./data/load";
import { Scene } from "./scene/Scene";
import { useDemoStore } from "./state/store";
import { Disclaimer } from "./ui/Disclaimer";
import { Panel } from "./ui/Panel";

const CASE_TITLE = "给定流场下方形障碍物绕流的稳态对流传热";
const CASE_META = "阻塞比 1/3｜Re_B = 20｜网格 48×192";
/** 导出展示图时隐藏面板与页眉，画布铺满窗口。 */
const CLEAN = new URLSearchParams(window.location.search).has("clean");

export default function App() {
  const data = useDemoStore((state) => state.data);
  const loading = useDemoStore((state) => state.loading);
  const error = useDemoStore((state) => state.error);
  const setData = useDemoStore((state) => state.setData);
  const setError = useDemoStore((state) => state.setError);

  useEffect(() => {
    let cancelled = false;
    loadDemoData()
      .then((loaded) => {
        if (!cancelled) {
          setData(loaded);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setData, setError]);

  return (
    <div className={CLEAN ? "app app--clean" : "app"}>
      <main className="stage">
        <header className="stage-header">
          <h1 className="stage-title">{data?.manifest.case ?? CASE_TITLE}</h1>
          <p className="stage-meta">{CASE_META}</p>
          <p className="stage-hint">左键旋转｜右键平移｜滚轮缩放</p>
        </header>

        {data !== null ? (
          <Scene />
        ) : (
          <div className="stage-status" role="status">
            {error !== null ? (
              <>
                <p className="stage-status__title">数据加载失败</p>
                <p className="stage-status__detail">{error}</p>
                <p className="stage-status__hint">
                  请先运行 <code>python demo/scripts/export_data.py</code> 生成
                  <code>demo/public/data/</code>。
                </p>
              </>
            ) : (
              <p className="stage-status__title">{loading ? "正在加载数据…" : "暂无数据"}</p>
            )}
          </div>
        )}
      </main>

      <Disclaimer />

      <aside className="panel" aria-label="数据面板">
        <Panel />
      </aside>
    </div>
  );
}
