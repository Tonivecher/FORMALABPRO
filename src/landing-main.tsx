import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { LandingPageView } from "./components/LandingPageView";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import { getLandingPageBySlug } from "./data/landingPages";
import "./index.css";

const rootEl = document.getElementById("root")!;
const slug = rootEl.dataset.pageSlug ?? "mebel-po-chertezham";
const page = getLandingPageBySlug(slug);

createRoot(rootEl).render(
  <StrictMode>
    <SmoothScrollProvider>
      <LandingPageView page={page} />
    </SmoothScrollProvider>
  </StrictMode>,
);
