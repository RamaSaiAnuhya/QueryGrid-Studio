import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  ArrowUpRight,
  CircleHelp,
  Database,
  FlaskConical,
  History,
  Info,
  LayoutGrid,
  Moon,
  Settings2,
  Sun,
  Table2,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandMark } from "../common/BrandMark";
import { focusRing } from "../ui/styles";
import { useDataset } from "../../context/useDataset";
import { useTheme } from "../../context/useTheme";

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavEntry {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

const WORKSPACE_ITEMS: NavEntry[] = [
  { label: "Dashboard", to: "/", icon: LayoutGrid, end: true },
  { label: "Import & inspect", to: "/import", icon: Table2 },
  { label: "Sample datasets", to: "/sample-datasets", icon: FlaskConical },
  { label: "Recent datasets", to: "/recent", icon: History },
];

const REFERENCE_ITEMS: NavEntry[] = [
  { label: "Settings", to: "/settings", icon: Settings2 },
  { label: "Help", to: "/help", icon: CircleHelp },
  { label: "About", to: "/about", icon: Info },
];

function NavSection({
  label,
  items,
  onNavigate,
}: {
  label: string;
  items: NavEntry[];
  onNavigate?: () => void;
}) {
  return (
    <div>
      <p className="eyebrow px-2.5 pb-2">{label}</p>
      <ul className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors ${focusRing} ${
                    isActive
                      ? "bg-mark font-semibold text-mark-ink"
                      : "font-medium text-muted hover:bg-raised hover:text-primary"
                  }`
                }
              >
                <Icon
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span className="truncate">{item.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { activeDataset } = useDataset();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    if (!isOpen || !onClose) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden ${
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        id="app-sidebar"
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-66 shrink-0 flex-col border-r border-border bg-surface text-primary transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 px-4">
          <Link
            to="/"
            onClick={onClose}
            className={`flex min-w-0 items-center gap-2.5 rounded-lg py-1 pr-2 ${focusRing}`}
          >
            <BrandMark />
            <span className="flex min-w-0 flex-col leading-none">
              <span className="truncate text-[15px] font-semibold tracking-[-0.015em] text-primary">
                QueryGrid
              </span>
              <span className="mt-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-muted">
                Studio
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary lg:hidden ${focusRing}`}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Primary"
          className="scroll-slim flex-1 overflow-y-auto px-3 py-5"
        >
          <NavSection
            label="Workspace"
            items={WORKSPACE_ITEMS}
            onNavigate={onClose}
          />
          <div className="mt-7">
            <NavSection
              label="Reference"
              items={REFERENCE_ITEMS}
              onNavigate={onClose}
            />
          </div>
        </nav>

        <div className="border-t border-border p-3">
          <div className="rounded-lg border border-border bg-raised/70 p-3">
            <p className="eyebrow flex items-center gap-1.5">
              <Database size={12} aria-hidden="true" />
              Active dataset
            </p>

            {activeDataset ? (
              <>
                <p
                  className="mt-2 truncate font-mono text-[12px] font-medium text-primary"
                  title={activeDataset.sourceName}
                >
                  {activeDataset.sourceName}
                </p>
                <p className="mt-0.5 font-mono text-[10.5px] text-muted">
                  {activeDataset.rowCount.toLocaleString()} rows ·{" "}
                  {activeDataset.columns.length} cols ·{" "}
                  {activeDataset.format.toUpperCase()}
                </p>
                <Link
                  to="/import"
                  onClick={onClose}
                  className={`mt-2 inline-flex items-center gap-1 rounded text-[12px] font-medium text-accent hover:underline ${focusRing}`}
                >
                  Open workbench
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <p className="mt-2 text-[12px] text-muted">
                  Nothing loaded yet.
                </p>
                <Link
                  to="/import"
                  onClick={onClose}
                  className={`mt-2 inline-flex items-center gap-1 rounded text-[12px] font-medium text-accent hover:underline ${focusRing}`}
                >
                  <Upload size={13} aria-hidden="true" />
                  Import data
                </Link>
              </>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 px-1">
            <span className="eyebrow">Theme</span>
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex rounded-md border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => isDark && toggleTheme()}
                aria-pressed={!isDark}
                className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors ${focusRing} ${
                  !isDark
                    ? "bg-primary text-background"
                    : "text-muted hover:text-primary"
                }`}
              >
                <Sun size={12} aria-hidden="true" />
                Light
              </button>
              <button
                type="button"
                onClick={() => !isDark && toggleTheme()}
                aria-pressed={isDark}
                className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors ${focusRing} ${
                  isDark
                    ? "bg-primary text-background"
                    : "text-muted hover:text-primary"
                }`}
              >
                <Moon size={12} aria-hidden="true" />
                Dark
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
