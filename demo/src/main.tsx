import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("index.html 中缺少 #root 挂载点");
}

// 不使用 StrictMode：它会在开发环境把组件树挂载两次，drei 的 <Html>
// 在卸载内部 React root 时与渲染同步发生，React 19 会报
// “Attempted to synchronously unmount a root while React was already rendering”。
// 演示没有依赖双调用发现的副作用问题，生产构建本也不双挂载。
createRoot(container).render(<App />);
