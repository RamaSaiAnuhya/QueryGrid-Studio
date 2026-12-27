import { parseCsv } from "./csvParser";
import { parseJson } from "./jsonParser";
import {
  createParseError,
  type ParsedDataset,
  type ParseResult,
  type SupportedFormat,
} from "./types";
import type { ParseWorkerRequest, ParseWorkerResponse } from "./parseWorker";

/** Offload file parsing to a Web Worker at or above this byte size (256 KB). */
export const WORKER_PARSE_THRESHOLD_BYTES = 256 * 1024;

export interface ParseWorkerInput {
  format: SupportedFormat;
  text: string;
  sourceName: string;
  delimiter?: "," | "\t" | ";";
  nestedMode?: "stringify" | "reject";
  /** Byte size of the source payload; defaults to text length when omitted. */
  byteLength?: number;
}

export interface ParseWorkerLike {
  postMessage: (message: ParseWorkerRequest) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<ParseWorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export interface ParseWithWorkerOptions {
  signal?: AbortSignal;
  onPhase?: (phase: "parsing") => void;
  thresholdBytes?: number;
  /** Optional custom factory for deterministic unit tests. */
  workerFactory?: () => ParseWorkerLike;
}

export type ParseWithWorkerOutcome =
  | { cancelled: true }
  | {
      cancelled: false;
      usedWorker: boolean;
      result: ParseResult<ParsedDataset>;
    };

let nextRequestId = 1;

export function shouldUseParseWorker(
  byteLength: number,
  workerAvailable: boolean = typeof Worker !== "undefined",
  thresholdBytes: number = WORKER_PARSE_THRESHOLD_BYTES,
): boolean {
  return workerAvailable && byteLength >= thresholdBytes;
}

function parseOnMainThread(
  input: ParseWorkerInput,
): ParseResult<ParsedDataset> {
  return input.format === "json"
    ? parseJson(input.text, {
        sourceName: input.sourceName,
        nestedMode: input.nestedMode,
      })
    : parseCsv(input.text, {
        sourceName: input.sourceName,
        format: "csv",
        delimiter: input.delimiter,
      });
}

function defaultWorkerFactory(): ParseWorkerLike {
  return new Worker(new URL("./parseWorker.ts", import.meta.url), {
    type: "module",
  }) as unknown as ParseWorkerLike;
}

/**
 * Parses CSV/JSON in a dedicated Web Worker for larger inputs with cancellation
 * support, falling back cleanly to the main thread for small payloads or environments
 * without Web Worker support.
 */
export function parseWithWorker(
  input: ParseWorkerInput,
  options: ParseWithWorkerOptions = {},
): Promise<ParseWithWorkerOutcome> {
  const {
    signal,
    onPhase,
    thresholdBytes = WORKER_PARSE_THRESHOLD_BYTES,
    workerFactory,
  } = options;

  if (signal?.aborted) {
    return Promise.resolve({ cancelled: true });
  }

  const payloadBytes = input.byteLength ?? input.text.length;
  const workerAvailable =
    Boolean(workerFactory) || typeof Worker !== "undefined";

  if (!shouldUseParseWorker(payloadBytes, workerAvailable, thresholdBytes)) {
    onPhase?.("parsing");
    return Promise.resolve({
      cancelled: false,
      usedWorker: false,
      result: parseOnMainThread(input),
    });
  }

  let worker: ParseWorkerLike;
  try {
    worker = (workerFactory ?? defaultWorkerFactory)();
  } catch {
    onPhase?.("parsing");
    return Promise.resolve({
      cancelled: false,
      usedWorker: false,
      result: parseOnMainThread(input),
    });
  }

  const requestId = nextRequestId++;

  return new Promise<ParseWithWorkerOutcome>((resolve) => {
    let settled = false;

    const cleanup = () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      if (signal) {
        signal.removeEventListener("abort", handleAbort);
      }
    };

    const finish = (outcome: ParseWithWorkerOutcome) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(outcome);
    };

    const handleAbort = () => {
      finish({ cancelled: true });
    };

    if (signal) {
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    worker.onmessage = (event: MessageEvent<ParseWorkerResponse>) => {
      const data = event.data;
      if (!data || data.id !== requestId) return;

      if (data.type === "phase") {
        onPhase?.(data.phase);
        return;
      }

      if (data.type === "result") {
        finish({
          cancelled: false,
          usedWorker: true,
          result: data.result,
        });
        return;
      }

      if (data.type === "error") {
        finish({
          cancelled: false,
          usedWorker: true,
          result: createParseError("MALFORMED_SYNTAX", data.message),
        });
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      const message =
        event.message || "Web Worker encountered an error while parsing.";
      finish({
        cancelled: false,
        usedWorker: true,
        result: createParseError("MALFORMED_SYNTAX", message),
      });
    };

    const message: ParseWorkerRequest = {
      id: requestId,
      format: input.format,
      text: input.text,
      sourceName: input.sourceName,
      delimiter: input.delimiter,
      nestedMode: input.nestedMode,
    };

    try {
      worker.postMessage(message);
    } catch (err) {
      const detail =
        err instanceof Error
          ? err.message
          : "Could not send data to parser worker.";
      finish({
        cancelled: false,
        usedWorker: true,
        result: createParseError("MALFORMED_SYNTAX", detail),
      });
    }
  });
}
