import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FlaskConical, History, Trash2, Upload } from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { useDataset } from "../context/useDataset";
import { useToast } from "../context/useToast";
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  panel,
} from "../components/ui/styles";

function formatOpenedAt(iso: string, nowMs: number): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return "Just now";
  const diffSec = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function RecentDatasetsPage() {
  const navigate = useNavigate();
  const {
    recentDatasets,
    activeDatasetId,
    openRecentDataset,
    clearRecentDatasets,
  } = useDataset();
  const { showToast } = useToast();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (recentDatasets.length === 0) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [recentDatasets.length]);

  const handleOpen = (entryId: string) => {
    const entry = recentDatasets.find((item) => item.id === entryId);
    openRecentDataset(entryId);
    if (entry) {
      showToast({
        tone: "info",
        title: `Opened ${entry.dataset.sourceName}`,
        description: `${entry.dataset.rowCount.toLocaleString()} rows · ${entry.dataset.columns.length} columns`,
      });
    }
    navigate("/import");
  };

  const handleConfirmClear = () => {
    clearRecentDatasets();
    setConfirmClearOpen(false);
    showToast({
      tone: "success",
      title: "Session history cleared",
      description: "Your currently active dataset remains open.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace / History"
        title="Recent datasets"
        description="Pick up where you left off. Datasets you import or load during this session are listed here for instant switching."
        actions={
          recentDatasets.length > 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className={btnGhost}
            >
              <Trash2 size={15} aria-hidden="true" />
              Clear history
            </button>
          ) : undefined
        }
      />

      {recentDatasets.length === 0 ? (
        <div className={`${panel} max-w-2xl p-8 text-center`}>
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-raised text-muted">
            <History size={18} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.01em] text-primary">
            No datasets opened in this session yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-pretty text-[13px] text-muted">
            Import a CSV or JSON file, paste raw rows, or open a sample dataset
            — it will appear here so you can jump back to it anytime during this
            session.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link to="/import" className={btnPrimary}>
              <Upload size={15} aria-hidden="true" />
              Import data
            </Link>
            <Link to="/sample-datasets" className={btnSecondary}>
              <FlaskConical size={15} aria-hidden="true" />
              Browse samples
            </Link>
          </div>
        </div>
      ) : (
        <div className={`${panel} max-w-4xl overflow-hidden`}>
          <div className="hidden grid-cols-[56px_minmax(0,1fr)_90px_90px_110px_88px] items-center gap-4 border-b border-border bg-raised px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-widest text-muted sm:grid">
            <span>Format</span>
            <span>File name</span>
            <span className="text-right">Rows</span>
            <span className="text-right">Columns</span>
            <span className="text-right">Opened</span>
            <span className="text-right">Action</span>
          </div>

          <ul className="divide-y divide-border">
            {recentDatasets.map((entry) => {
              const isActive = entry.id === activeDatasetId;
              const { dataset } = entry;
              return (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-raised/60 sm:grid sm:grid-cols-[56px_minmax(0,1fr)_90px_90px_110px_88px]"
                >
                  <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-raised font-mono text-[10px] font-semibold uppercase tracking-wide text-muted">
                    {dataset.format.toUpperCase()}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className="truncate font-mono text-[12.5px] font-medium text-primary"
                        title={dataset.sourceName}
                      >
                        {dataset.sourceName}
                      </p>
                      {isActive && (
                        <span className="shrink-0 rounded-sm bg-mark px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-mark-ink">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-muted sm:hidden">
                      {dataset.rowCount.toLocaleString()} rows ·{" "}
                      {dataset.columns.length} cols ·{" "}
                      {formatOpenedAt(entry.openedAt, nowMs)}
                    </p>
                  </div>

                  <span className="hidden text-right font-mono text-[11.5px] tabular-nums text-muted sm:block">
                    {dataset.rowCount.toLocaleString()}
                  </span>
                  <span className="hidden text-right font-mono text-[11.5px] tabular-nums text-muted sm:block">
                    {dataset.columns.length}
                  </span>
                  <span className="hidden text-right font-mono text-[11.5px] text-muted sm:block">
                    {formatOpenedAt(entry.openedAt, nowMs)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleOpen(entry.id)}
                    className={`${btnSecondary} h-8 justify-self-end text-xs`}
                  >
                    {isActive ? "View" : "Open"}
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="border-t border-border bg-raised/40 px-4 py-2.5 text-[11.5px] text-muted">
            History stays in memory for this browser tab and clears on refresh —
            no file data is uploaded or written to disk.
          </p>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear session history?"
        description="Removes all entries from Recent datasets for this tab. Your currently active dataset will stay loaded."
        confirmLabel="Clear history"
        tone="danger"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={handleConfirmClear}
      />
    </div>
  );
}

export default RecentDatasetsPage;
