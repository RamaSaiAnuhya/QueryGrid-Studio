import { createContext } from "react";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";

export interface DatasetContextValue {
  /** Most recently parsed dataset; remains untouched when a later import fails. */
  activeDataset: ParsedDataset | null;
  /** Whether the active dataset includes structured JSON records for nested inspection. */
  hasRawRecords: boolean;
  /** Current import lifecycle phase for UI banners/badges. */
  importPhase: ImportPhase;
  /** Last error from a failed import attempt (does not clear activeDataset). */
  lastError: ParseError | null;
  /** Commit a newly parsed dataset as the active dataset. */
  setDataset: (dataset: ParsedDataset) => void;
  /** Record a parse/import failure without clearing activeDataset. */
  recordImportError: (error: ParseError) => void;
  /** Update the current import phase. */
  setImportPhase: (phase: ImportPhase) => void;
  /** Explicitly clear the active dataset and reset status. */
  clearDataset: () => void;
}

export const DatasetContext = createContext<DatasetContextValue | undefined>(
  undefined,
);
