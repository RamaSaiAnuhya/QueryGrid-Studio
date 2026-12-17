import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";

export interface SidebarItem {
  label: string;
  to: string;
  icon:
    | "Import Data"
    | "Sample DataSets"
    | "settings"
    | "Recent Datasets"
    | "dashboard";
}

interface SidebarProps {
  title?: string;
  items?: SidebarItem[];
  isOpen?: boolean;
  onClose?: () => void;
}

const DEFAULT_ITEMS: SidebarItem[] = [
  { label: "Dashboard", to: "/", icon: "dashboard" },
  { label: "Import", to: "/import", icon: "Import Data" },
  { label: "Sample DataSets", to: "/sample-datasets", icon: "Sample DataSets" },
  { label: "Recent Datasets", to: "/recent", icon: "Recent Datasets" },
  { label: "Settings", to: "/settings", icon: "settings" },
];

function SidebarIcon({ icon }: { icon: SidebarItem["icon"] }) {
  switch (icon) {
    case "dashboard":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="mr-2 h-6 w-6 shrink-0"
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
      );

    case "Import Data":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 64 64"
          className="mr-2 h-6 w-6 shrink-0"
          aria-hidden="true"
        >
          <path
            d="M52 34.974v11.844c0 4.389-10.209 8.125-23 8.125S6 51.239 6 46.85V34.974"
            fill="#c3d6f9"
          />
          <path
            d="M52 34.974v11.844c0 4.389-10.209 8.125-23 8.125S6 51.239 6 46.85V34.974"
            fill="#000064"
            opacity=".3"
          />
          <path
            d="M52 21.974v12.844c0 4.389-10.209 8.125-23 8.125S6 39.239 6 34.85V21.974"
            fill="#c3d6f9"
          />
          <path
            d="M52 21.974v12.844c0 4.389-10.209 8.125-23 8.125S6 39.239 6 34.85V21.974"
            fill="#000064"
            opacity=".15"
          />
          <path
            d="M52 10v11.849c0 4.389-10.209 8.125-23 8.125S6 26.269 6 21.88V10"
            fill="#c3d6f9"
          />
          <path
            d="M52 10v11.849c0 4.389-10.209 8.125-23 8.125S6 26.269 6 21.88V10"
            fill="#000064"
            opacity=".05"
          />
          <path
            d="M52 10.031C52 14.42 41.791 18 29 18S6 14.42 6 10.031 16.243 2 29.033 2 52 5.639 52 10.031z"
            fill="#c3d6f9"
          />
          <path
            d="M33.819 53.074c-1.31-2.267 5.782-4.9 5.782-7.709 0-5.259-6.752-5.768-8.767-10.739-5.333 5.333-13.965 14.2-17.82 18.051C18.5 54.643 27.767 55.152 30.01 55z"
            fill="#000064"
            opacity=".18"
          />
          <circle cx="42" cy="46" r="16" fill="#49bcff" />
          <path
            d="M48.008 45a1 1 0 0 1-.707-.293l-5.3-5.3-5.3 5.3a1 1 0 1 1-1.416-1.407l6.008-6a1 1 0 0 1 1.414 0l6.008 6a1 1 0 0 1-.707 1.7z"
            fill="#fff"
          />
          <path
            d="M42 55a1 1 0 0 1-1-1V38a1 1 0 0 1 2 0v16a1 1 0 0 1-1 1z"
            fill="#fff"
          />
        </svg>
      );

    case "Sample DataSets":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="mr-2 h-6 w-6 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 7h5l2 2h11v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
          />
        </svg>
      );

    case "Recent Datasets":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="mr-2 h-6 w-6 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      );

    case "settings":
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="mr-2 h-6 w-6 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      );
  }
}

export function Sidebar({
  title = "Sidebar",
  items = DEFAULT_ITEMS,
  isOpen = false,
  onClose,
}: SidebarProps) {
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
      {/* Full-screen backdrop on mobile & tablet: clicking anywhere outside closes the sidebar */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-xs transition-opacity duration-300 lg:hidden ${
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      {/* Sidebar drawer on mobile & tablet, static on desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-border bg-surface text-primary transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border bg-background/50 px-4 lg:justify-center">
          <Link
            to="/"
            onClick={onClose}
            className="rounded-md px-2 py-1 font-bold uppercase tracking-wide text-primary transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            {title}
          </Link>

          {/* Close button only on mobile & tablet */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface lg:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            {/* close icon */}
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto">
          <nav aria-label="Sidebar Navigation" className="flex-1 px-2 py-4">
            {items.map((item, index) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === "/"}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center rounded-md px-4 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                    index > 0 ? "mt-2" : ""
                  } ${
                    isActive
                      ? "bg-accent/10 font-medium text-accent"
                      : "text-muted hover:bg-background hover:text-primary"
                  }`
                }
              >
                <SidebarIcon icon={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
