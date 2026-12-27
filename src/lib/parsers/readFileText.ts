export interface FileReaderLike {
  result: string | ArrayBuffer | null;
  onload: ((ev: ProgressEvent<FileReader>) => unknown) | null;
  onerror: ((ev: ProgressEvent<FileReader>) => unknown) | null;
  onabort: ((ev: ProgressEvent<FileReader>) => unknown) | null;
  readAsText: (blob: Blob) => void;
  abort: () => void;
}

export type ReadFileTextOutcome =
  { cancelled: true } | { cancelled: false; text: string };

/**
 * Reads a Blob/File as UTF-8 text via FileReader with real AbortSignal
 * interruption and leading UTF-8 BOM stripping.
 */
export function readFileText(
  file: Blob,
  signal?: AbortSignal,
  readerFactory: () => FileReaderLike = () => new FileReader(),
): Promise<ReadFileTextOutcome> {
  if (signal?.aborted) {
    return Promise.resolve({ cancelled: true });
  }

  return new Promise<ReadFileTextOutcome>((resolve, reject) => {
    const reader = readerFactory();
    let settled = false;

    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
      if (signal) {
        signal.removeEventListener("abort", handleAbort);
      }
    };

    const finishCancelled = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ cancelled: true });
    };

    const handleAbort = () => {
      if (settled) return;
      try {
        reader.abort();
      } catch {
        // Ignore reader state errors if abort fires as read completes.
      }
      finishCancelled();
    };

    reader.onload = () => {
      if (settled) return;
      if (signal?.aborted) {
        finishCancelled();
        return;
      }
      settled = true;
      cleanup();
      const raw = typeof reader.result === "string" ? reader.result : "";
      resolve({ cancelled: false, text: raw.replace(/^\uFEFF/, "") });
    };

    reader.onabort = () => {
      finishCancelled();
    };

    reader.onerror = () => {
      if (settled) return;
      if (signal?.aborted) {
        finishCancelled();
        return;
      }
      settled = true;
      cleanup();
      reject(new Error("Could not read the file from disk. Please try again."));
    };

    if (signal) {
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    try {
      reader.readAsText(file);
    } catch {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Could not read the file from disk. Please try again."));
    }
  });
}
