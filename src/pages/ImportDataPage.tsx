import React, { useRef, useState } from "react";

interface ImportDataPageProps {
  onFileUpload?: (file: File) => void;
  onPasteSubmit?: (rawData: string, format: "csv" | "json") => void;
}

const SUPPORTED_FORMATS = [
  { ext: ".CSV", label: "Comma-separated values" },
  { ext: ".JSON", label: "JSON arrays / objects" },
  { ext: ".TSV", label: "Tab-separated values" },
];

export function ImportDataPage({
  onFileUpload,
  onPasteSubmit,
}: ImportDataPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [pasteFormat, setPasteFormat] = useState<"csv" | "json">("csv");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleFile = (file: File) => {
    onFileUpload?.(file);
    setStatusMessage(
      `File selected (${file.name}) — data processing will be available in the next stage.`,
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handlePasteConfirm = () => {
    if (!pastedText.trim()) return;
    onPasteSubmit?.(pastedText.trim(), pasteFormat);
    setStatusMessage(
      `${pasteFormat.toUpperCase()} data captured — data processing will be available in the next stage.`,
    );
    setPastedText("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Import Data</h1>
        <p className="mt-1 text-sm text-muted">
          Upload a local CSV, JSON, or TSV file or paste raw data into the Stage
          1 workspace preview.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-medium text-accent"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors lg:col-span-2 ${
            isDragging
              ? "border-accent bg-accent/10"
              : "border-border bg-surface hover:border-accent/60"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,.tsv,text/csv,application/json,text/tab-separated-values"
            onChange={handleFileChange}
            className="hidden"
          />

          <p className="text-base font-semibold text-primary">
            Drag &amp; drop your dataset here
          </p>
          <p className="mt-1 text-sm text-muted">
            or{" "}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-sm font-medium text-accent underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              browse from your device
            </button>
          </p>
        </div>

        {/* Supported Formats */}
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="text-base font-semibold text-primary">
            Supported Formats
          </h2>
          <ul className="mt-4 space-y-2.5">
            {SUPPORTED_FORMATS.map((fmt) => (
              <li
                key={fmt.ext}
                className="flex items-center justify-between text-sm"
              >
                <span className="rounded-md bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent">
                  {fmt.ext}
                </span>
                <span className="text-muted">{fmt.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Paste Raw Data */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-primary">
              Paste Raw Data
            </h2>
            <p className="text-sm text-muted">
              Paste CSV rows or a JSON array below (Stage 1 placeholder).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="paste-format" className="text-xs text-muted">
              Format:
            </label>
            <select
              id="paste-format"
              value={pasteFormat}
              onChange={(e) => setPasteFormat(e.target.value as "csv" | "json")}
              className="rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-primary focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </div>
        </div>

        <textarea
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          rows={6}
          placeholder={
            pasteFormat === "csv"
              ? "id,name,revenue\n1,Widget A,4200\n2,Widget B,3150"
              : '[\n  { "id": 1, "name": "Widget A", "revenue": 4200 }\n]'
          }
          className="w-full rounded-lg border border-border bg-background p-3 font-mono text-sm text-primary placeholder:text-muted/60 focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        />

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handlePasteConfirm}
            disabled={!pastedText.trim()}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50"
          >
            Stage Data
          </button>
        </div>
      </section>
    </div>
  );
}

export default ImportDataPage;
