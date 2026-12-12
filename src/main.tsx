import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initPwa } from "./pwa";
import { App } from "./ui/App";
import "@fontsource/fredoka/latin-500.css";
import "@fontsource/fredoka/latin-700.css";
import "./ui/styles.css";

initPwa();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
