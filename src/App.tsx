import { lazy, Suspense } from "react";
import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { btnPrimary, panel } from "./components/ui/styles";
import { Header } from "./components/layout/AppHeader";
import { DashboardPage } from "./pages/DashboardPage";
import { ImportDataPage } from "./pages/ImportDataPage";
import Sidebar from "./components/layout/Sidebar";
import { ShortcutsHelpDialog } from "./components/common/ShortcutsHelpDialog";
import { DatasetProvider } from "./context/DatasetContext";
import { useDataset } from "./context/useDataset";
import { useToast } from "./context/useToast";
import {
  isGlobalSearchShortcut,
  isShortcutsHelpShortcut,
} from "./lib/shortcuts/shortcuts";
import type { ParsedDataset } from "./lib/parsers/types";

// Secondary pages load on demand to keep the first bundle small.
const HelpPage = lazy(() => import("./pages/HelpPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const SampleDatasetsPage = lazy(() => import("./pages/SampleDatasetsPage"));
const RecentDatasetsPage = lazy(() => import("./pages/RecentDatasetsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/import": "Import & inspect",
  "/sample-datasets": "Sample datasets",
  "/recent": "Recent datasets",
  "/settings": "Settings",
  "/help": "Help",
  "/about": "About",
};

function NotFoundPage() {
  return (
    <div className={`${panel} mx-auto max-w-lg p-8 text-center`}>
      <p className="eyebrow">404 / Not found</p>
      <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-primary">
        Page not found
      </h1>
      <p className="mt-2 text-[13px] text-muted">
        The route you opened does not exist in QueryGrid Studio.
      </p>
      <div className="mt-5 flex justify-center">
        <Link to="/" className={btnPrimary}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}

function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { activeDataset, preferencesWarning, setDataset, recordImportError } =
    useDataset();
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const contentPaneRef = useRef<HTMLDivElement>(null);
  const warnedStorageRef = useRef(false);

  // Notify once if invalid saved preferences (including theme) were sanitized on load.
  useEffect(() => {
    if (warnedStorageRef.current) return;
    if (preferencesWarning) {
      warnedStorageRef.current = true;
      showToast({
        tone: "warning",
        title: "Saved settings reset",
        description: preferencesWarning,
      });
    }
  }, [preferencesWarning, showToast]);

  // Global keyboard shortcuts: ? (help) and / (focus global search).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const openModal = document.querySelector(
        '[role="dialog"], [role="alertdialog"]',
      );

      if (isShortcutsHelpShortcut(event)) {
        if (openModal && !shortcutsOpen) return;
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (isGlobalSearchShortcut(event)) {
        if (openModal) return;
        const searchInput = document.getElementById(
          "table-global-search",
        ) as HTMLInputElement | null;
        if (searchInput && searchInput.offsetParent !== null) {
          event.preventDefault();
          searchInput.focus();
          searchInput.select();
          return;
        }
        // If on the workbench with a dataset loaded (e.g. another tab), request focus.
        if (pathname === "/import" && activeDataset) {
          event.preventDefault();
          window.dispatchEvent(new CustomEvent("querygrid:focus-search"));
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeDataset, pathname, shortcutsOpen]);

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
    showToast({
      tone: "success",
      title: `Loaded ${dataset.sourceName}`,
      description: `${dataset.rowCount.toLocaleString()} rows · ${dataset.columns.length} columns`,
    });
    navigate("/import");
  };

  const handleParseError = (error: Parameters<typeof recordImportError>[0]) => {
    recordImportError(error);
    showToast({
      tone: "error",
      title: "Import failed",
      description: `${error.code}: ${error.message}`,
    });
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
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-360">
            <div key={pathname} className="page-enter">
              <Suspense fallback={null}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <DashboardPage
                        onLoadSample={handleLoadSample}
                        onParseError={handleParseError}
                      />
                    }
                  />
                  <Route path="/import" element={<ImportDataPage />} />
                  <Route
                    path="/sample-datasets"
                    element={
                      <SampleDatasetsPage
                        onLoadSample={handleLoadSample}
                        onParseError={handleParseError}
                      />
                    }
                  />
                  <Route path="/recent" element={<RecentDatasetsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/help" element={<HelpPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </div>
          </div>
        </main>
      </div>

      <ShortcutsHelpDialog
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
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
