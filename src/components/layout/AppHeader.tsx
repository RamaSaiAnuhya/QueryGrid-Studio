import { Keyboard, Menu, Moon, Sun } from "lucide-react";
import { useDataset } from "../../context/useDataset";
import { focusRing } from "../ui/styles";

export interface NavItem {
  label: string;
  href: string;
  active?: boolean;
}

interface HeaderProps {
  title: string;
  dataset?: string;
  onOpenSidebar: () => void;
  onOpenShortcuts?: () => void;
}

export function Header({
  title,
  dataset,
  onOpenSidebar,
  onOpenShortcuts,
}: HeaderProps) {
  const { isDark, toggleTheme } = useDataset();
  const hasDataset = Boolean(dataset);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/90 px-3 backdrop-blur-md sm:px-5">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label="Open navigation"
        aria-controls="app-sidebar"
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary lg:hidden ${focusRing}`}
      >
        <Menu size={18} aria-hidden="true" />
      </button>

      <div className="flex min-w-0 items-center gap-2">
        <span className="hidden font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint sm:inline">
          QueryGrid
        </span>
        <span aria-hidden="true" className="hidden text-faint sm:inline">
          /
        </span>
        <span className="truncate text-[13px] font-medium text-primary">
          {title}
        </span>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span
          title={
            hasDataset ? `Active dataset: ${dataset}` : "No dataset loaded"
          }
          className="inline-flex max-w-[38vw] items-center gap-1.5 rounded-full border border-border bg-raised px-2.5 py-1 font-mono text-[10.5px] text-muted sm:max-w-70"
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              hasDataset ? "bg-success" : "bg-faint/60"
            }`}
          />
          <span className="truncate">{dataset ?? "No dataset"}</span>
        </span>

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
            className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary sm:inline-flex ${focusRing}`}
          >
            <Keyboard size={16} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary ${focusRing}`}
        >
          {isDark ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}

export default Header;
