import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";
import "./styles/brand-story.css";
import "./styles/responsive-shell.css";
import { recordClientError } from "./lib/client-error-log";
import { installDevtoolsGuard } from "./lib/devtools-guard";
import { applyTheme, getStoredTheme } from "./lib/theme";

installDevtoolsGuard();
applyTheme(getStoredTheme());

// Keep file drops on the app's upload surfaces from navigating the WebView.
for (const eventName of ["dragover", "drop"] as const) {
  window.addEventListener(eventName, (event) => {
    if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
  });
}

window.addEventListener("error", (event) => {
  recordClientError("window-error", event.error?.stack || event.message || "未知错误");
});

window.addEventListener("unhandledrejection", (event) => {
  const reason =
    typeof event.reason === "string"
      ? event.reason
      : event.reason instanceof Error
        ? event.reason.stack || event.reason.message
        : JSON.stringify(event.reason);
  recordClientError("unhandled-rejection", reason);
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
