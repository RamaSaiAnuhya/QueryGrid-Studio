import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "../components/common/PageHeader";
import { focusRing, panel } from "../components/ui/styles";

const QUICK_START = [
  {
    title: "Bring data in",
    detail:
      "Drop a .csv or .json file up to 10 MB, paste raw rows, or open a sample dataset. Files are read and parsed in this browser tab.",
  },
  {
    title: "Explore the workbench",
    detail:
      "The Data tab holds search, column filters, advanced AND / OR groups, sorting and pagination. Schema, Statistics and Quality tabs sit beside it.",
  },
  {
    title: "Inspect and export",
    detail:
      "Click any row (or press Enter on a focused row) to open the JSON inspector. Export the current view as CSV or JSON — filtered rows only, with visible or all columns.",
  },
];

const FAQS = [
  {
    question: "Which files can I import?",
    answer:
      "CSV and JSON, up to 10 MB. Uploads are validated before parsing: a .json file must start with { or [, a .csv file must not look like JSON, and both are parsed through the same pipeline as pasted data.",
  },
  {
    question: "Where is my data processed?",
    answer:
      "Entirely in your browser. Imported files and recent dataset history stay in memory for this tab and never leave this device. Workspace preferences (including theme) and filter presets are saved in localStorage.",
  },
  {
    question: "How do advanced filters combine?",
    answer:
      "Filters are a tree of groups. Each group joins its conditions with AND (all must match) or OR (any may match) — click the AND / OR chip to switch. Groups can be nested, disabled with the checkbox, and saved as reusable presets that adapt to the current column set.",
  },
  {
    question: "What ends up in an export?",
    answer:
      "The rows currently visible after quality, advanced, column and search filters. Use the scope control beside the export buttons to choose visible columns only or every column in the dataset.",
  },
  {
    question: "How is the data quality score calculated?",
    answer:
      "It profiles missing values, exact duplicates, mixed types, date validity, suspicious whitespace and inconsistent category casing. The date policy and whitespace / casing checks can be adjusted at the top of the Quality tab.",
  },
  {
    question: "Can I hide columns without deleting them?",
    answer:
      "Yes. Toggle any column in the Schema tab. At least one column always stays visible; global search scans visible columns, while column/advanced filters, statistics, and exports keep using the full dataset schema.",
  },
];

export function HelpPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Reference / Help"
        title="Help & documentation"
        description="How QueryGrid Studio moves data from a raw file to a filtered, inspected, exported table."
      />

      <section aria-label="Quick start" className="max-w-4xl space-y-3">
        <p className="eyebrow">Quick start</p>
        <ol className={`${panel} divide-y divide-border overflow-hidden`}>
          {QUICK_START.map((step, index) => (
            <li key={step.title} className="flex gap-4 px-4 py-4 sm:px-5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-raised font-mono text-[11px] font-medium text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-semibold text-primary">
                  {step.title}
                </h2>
                <p className="mt-1 text-pretty text-[13px] leading-relaxed text-muted">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-label="Frequently asked questions"
        className="max-w-4xl space-y-3"
      >
        <p className="eyebrow">Frequently asked</p>
        <div className={`${panel} divide-y divide-border overflow-hidden`}>
          {FAQS.map((faq) => (
            <details key={faq.question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-[13.5px] font-medium text-primary transition-colors marker:hidden hover:bg-raised/60 sm:px-5">
                {faq.question}
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className="shrink-0 text-faint transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="max-w-3xl px-4 pb-4 text-pretty text-[13px] leading-relaxed text-muted sm:px-5">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section
        aria-label="Good to know"
        className="max-w-4xl border-t border-border pt-6"
      >
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
          <div>
            <p className="eyebrow">Shortcuts</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                /
              </kbd>{" "}
              focuses search,{" "}
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                ?
              </kbd>{" "}
              opens shortcut help,{" "}
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                Ctrl / ⌘ + Enter
              </kbd>{" "}
              submits pasted data, and{" "}
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                Esc
              </kbd>{" "}
              closes active drawers and dialogs.
            </p>
          </div>
          <div>
            <p className="eyebrow">Keyboard</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              Tabs, checkboxes, rows and dialogs all take focus; use{" "}
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                Tab
              </kbd>{" "}
              and{" "}
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-primary">
                Enter
              </kbd>
              .
            </p>
          </div>
          <div>
            <p className="eyebrow">Still curious</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              <Link
                to="/about"
                className={`rounded font-medium text-accent hover:underline ${focusRing}`}
              >
                About QueryGrid Studio
              </Link>{" "}
              covers how the app is put together.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HelpPage;
