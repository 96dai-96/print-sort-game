import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { App } from "./App";
import "./index.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("#root 要素が見つかりません。");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
    <Analytics />
  </StrictMode>
);
