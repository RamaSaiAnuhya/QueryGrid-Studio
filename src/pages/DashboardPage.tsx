import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Braces,
  ClipboardPaste,
  Columns3,
  Download,
  FlaskConical,
  SlidersHorizontal,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { useDataset } from "../context/useDataset";
import {
  SAMPLE_DATASETS,
  parseSampleDataset,
  type SampleDatasetDefinition,
} from "../data/sampleDatasets";
import type {
  CellValue,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";
import type { InferredColumnType } from "../lib/data/inferType";
import { calculateDatasetMetadata } from "../lib/data/columnMetadata";
import { profileDatasetQuality } from "../lib/quality";
import { attachRowIds } from "../lib/table/rowIdentity";
import {
  getDensityCellPadding,
  type DateDisplayFormat,
  type TableDensity,
} from "../lib/preferences/preferences";
import { formatCellValue } from "../lib/table/formatCellValue";
import { PageHeader } from "../components/common/PageHeader";
import { TypeTag } from "../components/common/TypeTag";
import PasteDataDialog from "../components/import/PasteDataDialog";
import {
  estimateRowCount,
  formatByteEstimate,
} from "../components/samples/sampleMeta";
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  chip,
  focusRing,
  panel,
} from "../components/ui/styles";

export interface DashboardPageProps {
  onLoadSample?: (dataset: ParsedDataset) => void;
  onParseError?: (error: ParseError) => void;
}

const TYPE_ORDER: InferredColumnType[] = [
  "string",
  "number",
  "boolean",
  "date",
  "mixed",
  "null",
];

const TYPE_BAR_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-muted/45",
  number: "bg-accent",
  boolean: "bg-success",
  date: "bg-warning",
  mixed: "bg-danger",
  null: "bg-faint/50",
};

const TYPE_DOT_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-muted/55",
  number: "bg-accent",
  boolean: "bg-success",
  date: "bg-warning",
  mixed: "bg-danger",
  null: "bg-faint/60",
};

const CAPABILITIES: Array<{
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    title: "Profile",
    description:
      "Type inference, missing-value counts and distinct counts for every column.",
    icon: Columns3,
  },
  {
    title: "Filter",
    description:
      "Quick column filters or nested AND / OR groups, saved as reusable presets.",
    icon: SlidersHorizontal,
  },
  {
    title: "Inspect",
    description:
      "Click any row to open a structured JSON inspector with path copying.",
    icon: Braces,
  },
  {
    title: "Export",
    description:
      "Download the filtered view as CSV or JSON, with visible or all columns.",
    icon: Download,
  },
];

const SAMPLE_FORMATS = [
  { ext: ".csv", note: "Delimited rows with headers" },
  { ext: ".json", note: "Arrays of objects, nested or flat" },
];

function MetricCell({
  label,
  value,
  hint,
  tone = "text-primary",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <p className="eyebrow">{label}</p>
      <p
        className={`mt-1.5 font-mono text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${tone}`}
      >
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-[11.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

function PreviewCell({
  value,
  inferredType,
  dateFormat,
  density,
}: {
  value: CellValue | undefined;
  inferredType?: InferredColumnType;
  dateFormat?: DateDisplayFormat;
  density: TableDensity;
}) {
  const formatted = formatCellValue(value, { inferredType, dateFormat });
  const tone =
    formatted.kind === "number"
      ? "text-right text-primary tabular-nums"
      : formatted.kind === "boolean"
        ? "text-success"
        : formatted.kind === "date"
          ? "text-warning"
          : formatted.isMissing
            ? "italic text-faint"
            : "text-primary";

  return (
    <td
      title={formatted.title}
      className={`max-w-60 truncate whitespace-nowrap font-mono ${getDensityCellPadding(density)} ${tone}`}
    >
      {formatted.text}
    </td>
  );
}

function EmptyWorkbench({ onLoadSample, onParseError }: DashboardPageProps) {
  const { preferences } = useDataset();
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [sampleError, setSampleError] = useState<ParseError | null>(null);
  const resolvedDelimiter =
    preferences.defaultDelimiter === "auto"
      ? undefined
      : preferences.defaultDelimiter;

  const handleSample = (sample: SampleDatasetDefinition) => {
    setSampleError(null);
    const result = parseSampleDataset(sample);
    if (!result.success) {
      setSampleError(result.error);
      onParseError?.(result.error);
      return;
    }
    onLoadSample?.(result.data);
  };

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-2xl border border-border bg-surface">
        <div
          aria-hidden="true"
          className="paper-grid pointer-events-none absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(115deg, transparent 38%, rgba(0,0,0,0.55) 78%, rgba(0,0,0,0.9) 100%)",
            WebkitMaskImage:
              "linear-gradient(115deg, transparent 38%, rgba(0,0,0,0.55) 78%, rgba(0,0,0,0.9) 100%)",
          }}
        />
        <div className="relative grid gap-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:items-end">
          <div>
            <p className="eyebrow">QueryGrid Studio / Workbench</p>
            <h1 className="mt-4 max-w-[15ch] text-balance text-[34px] font-semibold leading-[1.02] tracking-[-0.035em] text-primary sm:text-[48px] lg:text-[54px]">
              Put your data{" "}
              <span className="text-mark-highlight whitespace-nowrap">
                on the table
              </span>
              .
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-[15px] leading-relaxed text-muted">
              A local workbench for CSV and JSON. Import a file, paste raw rows,
              or open a sample — then profile, filter, inspect and export
              without leaving this tab.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <Link to="/import" className={btnPrimary}>
                <Upload size={15} aria-hidden="true" />
                Import a file
              </Link>
              <button
                type="button"
                onClick={() => setIsPasteOpen(true)}
                className={btnSecondary}
              >
                <ClipboardPaste size={15} aria-hidden="true" />
                Paste data
              </button>
              <Link to="/sample-datasets" className={`${btnGhost} px-3`}>
                Browse samples
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="hidden border-l border-border/80 pl-6 lg:block">
            <p className="eyebrow">Accepts</p>
            <ul className="mt-3 space-y-2.5">
              {SAMPLE_FORMATS.map((format) => (
                <li key={format.ext}>
                  <p className="font-mono text-[13px] font-medium text-primary">
                    {format.ext}
                  </p>
                  <p className="text-[12px] leading-snug text-muted">
                    {format.note}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-border pt-4">
              <p className="eyebrow">Runs in</p>
              <p className="mt-2 font-mono text-[12px] text-primary">
                your browser
                <span className="text-muted"> — files are never uploaded</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Sample datasets" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Or start immediately</p>
            <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-primary">
              Open a sample dataset
            </h2>
          </div>
          <Link
            to="/sample-datasets"
            className={`inline-flex shrink-0 items-center gap-1 rounded text-[12.5px] font-medium text-accent hover:underline ${focusRing}`}
          >
            All samples
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>

        {sampleError ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
          >
            Could not load sample ({sampleError.code}): {sampleError.message}
          </p>
        ) : null}

        <div className={`${panel} divide-y divide-border overflow-hidden`}>
          {SAMPLE_DATASETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSample(sample)}
              className={`group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-raised ${focusRing}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-raised font-mono text-[9.5px] font-semibold uppercase tracking-wide text-muted transition-colors group-hover:border-border-strong group-hover:text-primary">
                {sample.format}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-[14px] font-semibold text-primary transition-colors group-hover:text-accent">
                    {sample.name}
                  </span>
                  <span className="font-mono text-[10.5px] text-faint">
                    {sample.fileName}
                  </span>
                </span>
                <span className="mt-0.5 line-clamp-1 block text-[12.5px] text-muted">
                  {sample.description}
                </span>
              </span>
              <span className="hidden shrink-0 font-mono text-[11px] text-muted sm:block">
                {estimateRowCount(sample)} rows ·{" "}
                {formatByteEstimate(sample.rawContent)}
              </span>
              <ArrowRight
                size={15}
                aria-hidden="true"
                className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
              />
            </button>
          ))}
        </div>
      </section>

      <section
        aria-label="Capabilities"
        className="grid gap-x-8 gap-y-6 border-t border-border pt-6 sm:grid-cols-2 lg:grid-cols-4"
      >
        {CAPABILITIES.map((capability) => {
          const Icon = capability.icon;
          return (
            <div key={capability.title}>
              <Icon size={16} aria-hidden="true" className="text-accent" />
              <h3 className="mt-2.5 text-[13.5px] font-semibold text-primary">
                {capability.title}
              </h3>
              <p className="mt-1 text-pretty text-[12.5px] leading-relaxed text-muted">
                {capability.description}
              </p>
            </div>
          );
        })}
      </section>

      <PasteDataDialog
        isOpen={isPasteOpen}
        defaultDelimiter={resolvedDelimiter}
        onClose={() => setIsPasteOpen(false)}
        onDatasetParsed={(dataset) => {
          onLoadSample?.(dataset);
        }}
        onParseError={onParseError}
      />
    </div>
  );
}

function LoadedWorkbench({
  dataset,
  onLoadSample,
  onParseError,
}: {
  dataset: ParsedDataset;
  onLoadSample?: (dataset: ParsedDataset) => void;
  onParseError?: (error: ParseError) => void;
}) {
  const { qualityOptions, preferences } = useDataset();
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const previewLimit = preferences.maxPreviewRows;
  const resolvedDelimiter =
    preferences.defaultDelimiter === "auto"
      ? undefined
      : preferences.defaultDelimiter;

  const metadataByColumn = useMemo(
    () => calculateDatasetMetadata(dataset),
    [dataset],
  );

  const qualityReport = useMemo(
    () => profileDatasetQuality(attachRowIds(dataset.rows), qualityOptions),
    [dataset, qualityOptions],
  );

  const previewRows = useMemo(
    () => dataset.rows.slice(0, previewLimit),
    [dataset, previewLimit],
  );

  const totalMissing = useMemo(
    () =>
      dataset.columns.reduce(
        (sum, column) => sum + (metadataByColumn[column]?.missingCount ?? 0),
        0,
      ),
    [dataset.columns, metadataByColumn],
  );

  const totalCells = dataset.rows.length * dataset.columns.length;
  const missingRate = totalCells > 0 ? (totalMissing / totalCells) * 100 : 0;

  const typeCounts = useMemo(() => {
    const counts: Record<InferredColumnType, number> = {
      string: 0,
      number: 0,
      boolean: 0,
      date: 0,
      mixed: 0,
      null: 0,
    };
    for (const column of dataset.columns) {
      const type = metadataByColumn[column]?.inferredType ?? "string";
      counts[type] += 1;
    }
    return counts;
  }, [dataset.columns, metadataByColumn]);

  const scoreTone =
    qualityReport.score >= 80
      ? "bg-success"
      : qualityReport.score >= 50
        ? "bg-warning"
        : "bg-danger";

  const severityCounts = useMemo(
    () =>
      qualityReport.findings.reduce<Record<string, number>>(
        (acc, finding) => {
          acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
          return acc;
        },
        { error: 0, warning: 0, info: 0 },
      ),
    [qualityReport],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workbench / Overview"
        title={<span className="wrap-break-word">{dataset.sourceName}</span>}
        description={
          <>
            Active dataset · {dataset.format.toUpperCase()} ·{" "}
            {dataset.rowCount.toLocaleString()} rows · {dataset.columns.length}{" "}
            columns
            {dataset.warnings.length > 0
              ? ` · ${dataset.warnings.length} parser warning${dataset.warnings.length === 1 ? "" : "s"}`
              : ""}
          </>
        }
        actions={
          <>
            <Link to="/import" className={btnPrimary}>
              Open workbench
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setIsPasteOpen(true)}
              className={btnSecondary}
            >
              <ClipboardPaste size={15} aria-hidden="true" />
              Paste data
            </button>
            <Link to="/sample-datasets" className={btnGhost}>
              <FlaskConical size={15} aria-hidden="true" />
              Samples
            </Link>
          </>
        }
      />

      <section
        aria-label="Dataset overview"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 xl:grid-cols-5"
      >
        <MetricCell
          label="Records"
          value={dataset.rowCount.toLocaleString()}
          hint="rows imported"
        />
        <MetricCell
          label="Columns"
          value={String(dataset.columns.length)}
          hint="fields in schema"
        />
        <MetricCell
          label="Missing cells"
          value={totalMissing.toLocaleString()}
          hint={`${missingRate.toFixed(1)}% of all cells`}
        />
        <MetricCell
          label="Duplicate rows"
          value={qualityReport.duplicateRowCount.toLocaleString()}
          hint={`${qualityReport.duplicateGroups.length} exact ${qualityReport.duplicateGroups.length === 1 ? "group" : "groups"}`}
        />
        <MetricCell
          label="Health score"
          value={`${qualityReport.score}`}
          hint={`${qualityReport.findings.length} ${qualityReport.findings.length === 1 ? "finding" : "findings"} under active policy`}
          tone={
            qualityReport.score >= 80
              ? "text-success"
              : qualityReport.score >= 50
                ? "text-warning"
                : "text-danger"
          }
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section
          aria-label="Column profile"
          className={`${panel} overflow-hidden`}
        >
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <p className="eyebrow">Schema</p>
              <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
                Column profile
              </h2>
            </div>
            <span className={chip}>{dataset.columns.length} columns</span>
          </header>

          <div className="scroll-slim overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left text-[12px]">
              <thead className="bg-raised">
                <tr className="border-b border-border">
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
                  >
                    Column
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
                  >
                    Missing
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
                  >
                    Distinct
                  </th>
                </tr>
              </thead>
              <tbody>
                {dataset.columns.map((column) => {
                  const meta = metadataByColumn[column];
                  const type = meta?.inferredType ?? "string";
                  const missingRateColumn =
                    meta && meta.totalRows > 0
                      ? (meta.missingCount / meta.totalRows) * 100
                      : 0;
                  return (
                    <tr
                      key={column}
                      className="border-b border-border/70 last:border-0"
                    >
                      <td className="whitespace-nowrap px-4 py-2 font-mono text-[12px] font-medium text-primary">
                        {column}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <TypeTag type={type} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <span className="inline-flex items-center justify-end gap-2">
                          <span className="font-mono text-[11.5px] tabular-nums text-muted">
                            {meta ? meta.missingCount : "—"}
                          </span>
                          {meta && meta.missingCount > 0 && (
                            <span
                              aria-hidden="true"
                              className="h-1 w-10 overflow-hidden rounded-full bg-raised"
                            >
                              <span
                                className="block h-full rounded-full bg-warning"
                                style={{
                                  width: `${Math.max(2, Math.min(100, missingRateColumn))}%`,
                                }}
                              />
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-[11.5px] tabular-nums text-muted">
                        {meta ? meta.distinctCount : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section aria-label="Quality summary" className={`${panel} p-4`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Data quality</p>
                <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
                  Health score
                </h2>
              </div>
              <p className="font-mono text-[26px] font-semibold leading-none tabular-nums text-primary">
                {qualityReport.score}
                <span className="text-[12px] font-normal text-faint">/100</span>
              </p>
            </div>

            <div
              className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-raised"
              role="img"
              aria-label={`Quality score ${qualityReport.score} out of 100`}
            >
              <div
                className={`h-full rounded-full ${scoreTone}`}
                style={{
                  width:
                    qualityReport.score > 0
                      ? `${Math.max(2, Math.min(100, qualityReport.score))}%`
                      : "0%",
                }}
              />
            </div>

            <p className="mt-3 font-mono text-[11px] text-muted">
              {severityCounts.error} error · {severityCounts.warning} warning ·{" "}
              {severityCounts.info} info
            </p>

            {qualityReport.findings.length > 0 ? (
              <ul className="mt-3 space-y-2 border-t border-border pt-3">
                {qualityReport.findings.slice(0, 3).map((finding) => (
                  <li
                    key={finding.id}
                    className="flex items-start gap-2 text-[12px]"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[1px] ${
                        finding.severity === "error"
                          ? "bg-danger"
                          : finding.severity === "warning"
                            ? "bg-warning"
                            : "bg-info"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-primary">
                        {finding.title}
                      </span>
                      <span className="font-mono text-[10.5px] text-muted">
                        {finding.affectedRowCount} row
                        {finding.affectedRowCount === 1 ? "" : "s"}
                        {finding.column ? ` · ${finding.column}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 border-t border-border pt-3 text-[12px] text-muted">
                No quality issues detected under the active policy.
              </p>
            )}

            <Link
              to="/import"
              className={`mt-3 inline-flex items-center gap-1 rounded text-[12px] font-medium text-accent hover:underline ${focusRing}`}
            >
              Review in workbench
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </section>

          <section aria-label="Type distribution" className={`${panel} p-4`}>
            <p className="eyebrow">Schema</p>
            <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
              Column type mix
            </h2>

            <div
              className="mt-3 flex h-2 w-full gap-px overflow-hidden rounded-full bg-raised"
              role="img"
              aria-label="Distribution of inferred column types"
            >
              {TYPE_ORDER.filter((type) => typeCounts[type] > 0).map((type) => (
                <div
                  key={type}
                  title={`${typeCounts[type]} ${type}`}
                  className={`h-full ${TYPE_BAR_CLASSES[type]}`}
                  style={{
                    width: `${(typeCounts[type] / dataset.columns.length) * 100}%`,
                  }}
                />
              ))}
            </div>

            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {TYPE_ORDER.filter((type) => typeCounts[type] > 0).map((type) => (
                <li
                  key={type}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted"
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-[1px] ${TYPE_DOT_CLASSES[type]}`}
                  />
                  {typeCounts[type]} {type}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section aria-label="Preview rows" className={`${panel} overflow-hidden`}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            <p className="eyebrow">Preview</p>
            <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
              First {Math.min(previewLimit, dataset.rows.length)} of{" "}
              {dataset.rowCount.toLocaleString()} rows
            </h2>
          </div>
          <Link
            to="/import"
            className={`inline-flex items-center gap-1 rounded text-[12.5px] font-medium text-accent hover:underline ${focusRing}`}
          >
            Open full table
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </header>

        <div className="scroll-slim overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-left">
            <thead className="bg-raised">
              <tr className="border-b border-border">
                {dataset.columns.map((column) => {
                  const type = metadataByColumn[column]?.inferredType;
                  return (
                    <th
                      key={column}
                      scope="col"
                      className={`whitespace-nowrap px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted ${
                        type === "number" ? "text-right" : "text-left"
                      }`}
                    >
                      {column}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {previewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, dataset.columns.length)}
                    className="px-4 py-8 text-center text-[12.5px] text-muted"
                  >
                    This dataset has 0 rows to preview.
                  </td>
                </tr>
              ) : (
                previewRows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className="border-b border-border/70 last:border-0"
                  >
                    {dataset.columns.map((column) => (
                      <PreviewCell
                        key={column}
                        value={row[column]}
                        inferredType={metadataByColumn[column]?.inferredType}
                        dateFormat={preferences.dateDisplayFormat}
                        density={preferences.tableDensity}
                      />
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PasteDataDialog
        isOpen={isPasteOpen}
        defaultDelimiter={resolvedDelimiter}
        onClose={() => setIsPasteOpen(false)}
        onDatasetParsed={(nextDataset) => {
          onLoadSample?.(nextDataset);
        }}
        onParseError={onParseError}
      />
    </div>
  );
}

export function DashboardPage({
  onLoadSample,
  onParseError,
}: DashboardPageProps) {
  const { activeDataset } = useDataset();

  if (activeDataset) {
    return (
      <LoadedWorkbench
        dataset={activeDataset}
        onLoadSample={onLoadSample}
        onParseError={onParseError}
      />
    );
  }

  return (
    <EmptyWorkbench onLoadSample={onLoadSample} onParseError={onParseError} />
  );
}

export default DashboardPage;
