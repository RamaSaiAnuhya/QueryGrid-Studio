import { parseCsv } from "./csvParser";
import { parseJson } from "./jsonParser";
import {
  createParseError,
  type ParsedDataset,
  type ParseResult,
  type SupportedFormat,
} from "./types";

export interface ParseWorkerRequest {
  id: number;
  format: SupportedFormat;
  text: string;
  sourceName: string;
  delimiter?: "," | "\t" | ";";
  nestedMode?: "stringify" | "reject";
}

export type ParseWorkerResponse =
  | { id: number; type: "phase"; phase: "parsing" }
  | { id: number; type: "result"; result: ParseResult<ParsedDataset> }
  | { id: number; type: "error"; message: string };

self.onmessage = (event: MessageEvent<ParseWorkerRequest>) => {
  const req = event.data;
  if (
    !req ||
    typeof req.id !== "number" ||
    typeof req.text !== "string" ||
    (req.format !== "csv" && req.format !== "json")
  ) {
    return;
  }

  try {
    self.postMessage({
      id: req.id,
      type: "phase",
      phase: "parsing",
    } satisfies ParseWorkerResponse);

    const result: ParseResult<ParsedDataset> =
      req.format === "json"
        ? parseJson(req.text, {
            sourceName: req.sourceName,
            nestedMode: req.nestedMode,
          })
        : parseCsv(req.text, {
            sourceName: req.sourceName,
            format: "csv",
            delimiter: req.delimiter,
          });

    self.postMessage({
      id: req.id,
      type: "result",
      result,
    } satisfies ParseWorkerResponse);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected worker parse failure.";
    self.postMessage({
      id: req.id,
      type: "result",
      result: createParseError("MALFORMED_SYNTAX", message),
    } satisfies ParseWorkerResponse);
  }
};
