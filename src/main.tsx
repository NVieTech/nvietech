import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import DesignSystem from "./DesignSystem";
import "./styles/tokens.css";
import "./styles/global.css";

const showDesignSystem =
  new URLSearchParams(window.location.search).get("view") === "design-system";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {showDesignSystem ? <DesignSystem /> : <App />}
  </React.StrictMode>,
);
