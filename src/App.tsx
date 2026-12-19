import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Header, type NavItem } from "./components/layout/AppHeader";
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

  const navItems: NavItem[] = [
    { label: "Help", href: "/help", active: pathname === "/help" },
    { label: "About", href: "/about", active: pathname === "/about" },
  ];

  const handleLoadSample = (dataset: ParsedDataset) => {
    setDataset(dataset);
    navigate("/import");
  };

  return (
    <div className="flex min-h-screen flex-row bg-background text-primary transition-colors">
      <Sidebar
        title="QueryGrid Studio"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div
        ref={contentPaneRef}
        className={`flex min-w-0 flex-1 flex-col ${
          sidebarOpen ? "max-lg:pointer-events-none max-lg:select-none" : ""
        }`}
      >
        <div className="flex items-center border-b border-border bg-surface">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            className="ml-3 rounded-md p-2 text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface lg:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>

          <div className="min-w-0 flex-1">
            <Header
              dataset={activeDataset?.sourceName ?? "No Dataset Loaded"}
              items={navItems}
            />
          </div>
        </div>

        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-7xl">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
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
