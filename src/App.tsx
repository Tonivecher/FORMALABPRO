import { useEffect } from "react";
import { PageShell } from "./components/PageShell";
import { SiteHeader } from "./components/SiteHeader";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import { V1Page } from "./components/V1Page";
import { FloatingContactDock } from "./components/ContactActions";

function App() {
  useEffect(() => {
    const previousBodyBackground = document.body.style.backgroundColor;
    const previousRootBackground = document.documentElement.style.backgroundColor;

    document.body.style.backgroundColor = "#070706";
    document.documentElement.style.backgroundColor = "#070706";

    return () => {
      document.body.style.backgroundColor = previousBodyBackground;
      document.documentElement.style.backgroundColor = previousRootBackground;
    };
  }, []);

  return (
    <SmoothScrollProvider>
      <PageShell>
        <a href="#content" className="skip-link">
          Перейти к содержимому
        </a>

        <SiteHeader />
        <V1Page />
        <FloatingContactDock />
      </PageShell>
    </SmoothScrollProvider>
  );
}

export default App;
