import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Header } from "./components/layout/AppHeader";
import { HelpPage } from "./pages/HelpPage";
import { AboutPage } from "./pages/AboutPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ImportDataPage } from "./pages/ImportDataPage";
import { SampleDatasetsPage } from "./pages/SampleDatasetsPage";
import { RecentDatasetsPage } from "./pages/RecentDatasetsPage";
import { SettingsPage } from "./pages/SettingsPage";
import Sidebar from "./components/layout/Sidebar";
import { DatasetProvider } from "./context/DatasetContext";
import { useDataset } from "./context/useDataset";
import type { ParsedDataset } from "./lib/parsers/types";

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/import": "Import & inspect",
  "/sample-datasets": "Sample datasets",
  "/recent": "Recent datasets",
  "/settings": "Settings",
  "/help": "Help",
  "/about": "About",
};

function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { activeDataset, setDataset, recordImportError } = useDataset();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const contentPaneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = contentPaneRef.current as
      (HTMLDivElement & { inert?: boolean }) | null;
    if (!el) return;

    const updateInert = () => {
      const isMobileOrTablet = window.matchMedia("(max-width: 1023px)").matches;
      el.inert = Boolean(sidebarOpen && isMobileOrTablet);
    };

    updateInert();
    window.addEventListener("resize", updateInert);
    return () => {
      window.removeEventListener("resize", updateInert);
      el.inert = false;
    };
  }, [sidebarOpen]);

  const handleLoadSample = (dataset: ParsedDataset) => {
    setDataset(dataset);
    navigate("/import");
  };

  const pageTitle = PAGE_TITLES[pathname] ?? "QueryGrid Studio";

  return (
    <div className="flex min-h-screen bg-background text-primary">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div
        ref={contentPaneRef}
        className={`flex min-w-0 flex-1 flex-col ${
          sidebarOpen ? "max-lg:pointer-events-none max-lg:select-none" : ""
        }`}
      >
        <Header
          title={pageTitle}
          dataset={activeDataset?.sourceName}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-360">
            <div key={pathname} className="page-enter">
              <Routes>
                <Route
                  path="/"
                  element={
                    <DashboardPage
                      onLoadSample={handleLoadSample}
                      onParseError={recordImportError}
                    />
                  }
                />
                <Route path="/import" element={<ImportDataPage />} />
                <Route
                  path="/sample-datasets"
                  element={
                    <SampleDatasetsPage
                      onLoadSample={handleLoadSample}
                      onParseError={recordImportError}
                    />
                  }
                />
                <Route path="/recent" element={<RecentDatasetsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/help" element={<HelpPage />} />
                <Route path="/about" element={<AboutPage />} />
              </Routes>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <DatasetProvider>
        <Layout />
      </DatasetProvider>
    </BrowserRouter>
  );
}
