import "@fontsource-variable/fraunces";
import "@fontsource-variable/plus-jakarta-sans";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyTheme, getSavedTheme } from "@/ui/ThemeSwitcher";
import { App } from "./App";
import "./index.css";

applyTheme(getSavedTheme());

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const isViteDevServer =
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") &&
  window.location.port === "5173";

if (!isViteDevServer && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline cache registration is progressive enhancement; ignore if blocked.
    });
  });
}
