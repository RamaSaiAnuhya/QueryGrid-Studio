import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";

export interface NavItem {
  label: string;
  href: string;
  active?: boolean;
}

interface HeaderProps {
  brand?: string;
  dataset?: string;
  items?: NavItem[];
}

export function Header({
  brand = "QueryGrid Studio",
  dataset = "No Dataset Loaded",
  items = [],
}: HeaderProps) {
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close mobile menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="flex h-16 w-full min-w-0 items-center justify-between gap-2 bg-surface px-3 text-primary transition-colors sm:px-6">
      {/* Left: Brand + Dataset badge */}
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="truncate text-base font-bold tracking-tight text-primary transition-colors hover:text-accent sm:text-lg"
        >
          {brand}
        </Link>

        {/* Hide dataset pill on very narrow phones to prevent crowding */}
        <span
          title={dataset}
          className="hidden max-w-45 truncate rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-muted sm:inline-flex md:max-w-60"
        >
          {dataset}
        </span>
      </div>

      {/* Right: Desktop Nav Links + Theme Toggle + Mobile Menu */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {/* Desktop secondary navigation */}
        {items.length > 0 && (
          <nav
            aria-label="Header Navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {items.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                  item.active
                    ? "bg-accent/10 text-accent"
                    : "text-muted hover:bg-background hover:text-primary"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          {isDark ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
              />
            </svg>
          )}
        </button>

        {/* Mobile overflow menu for secondary links + dataset label */}
        <div ref={menuRef} className="relative md:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="More navigation options"
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 5v.01M12 12v.01M12 19v.01"
              />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-30 mt-2 w-48 rounded-lg border border-border bg-surface p-1.5 shadow-lg">
              {/* Show dataset status inside the menu on extra-small screens */}
              <div className="border-b border-border px-3 py-2 sm:hidden">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Dataset
                </p>
                <p className="truncate text-xs font-medium text-primary">
                  {dataset}
                </p>
              </div>

              <nav aria-label="Mobile Header Navigation" className="py-1">
                {items.map((item) => (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                      item.active
                        ? "bg-accent/10 text-accent"
                        : "text-muted hover:bg-background hover:text-primary"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
