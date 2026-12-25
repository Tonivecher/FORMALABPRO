import { PageShell } from "./components/PageShell";
import { SiteHeader } from "./components/SiteHeader";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import { V1Page } from "./components/V1Page";
import { FloatingContactDock } from "./components/ContactActions";

function App() {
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
