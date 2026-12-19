import { useCallback, useState, type ReactNode } from "react";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";
import { DatasetContext } from "./datasetContextInstance";

export function DatasetProvider({ children }: { children: ReactNode }) {
  const [activeDataset, setActiveDataset] = useState<ParsedDataset | null>(
    null,
  );
  const [importPhase, setImportPhase] = useState<ImportPhase>("idle");
  const [lastError, setLastError] = useState<ParseError | null>(null);

  const hasRawRecords = Boolean(activeDataset?.rawRecords?.length);

  const setDataset = useCallback((dataset: ParsedDataset) => {
    setActiveDataset(dataset);
    setLastError(null);
    setImportPhase("success");
  }, []);

  const recordImportError = useCallback((error: ParseError) => {
    setLastError(error);
    setImportPhase("error");
  }, []);

  const clearDataset = useCallback(() => {
    setActiveDataset(null);
    setLastError(null);
    setImportPhase("idle");
  }, []);

  return (
    <DatasetContext.Provider
      value={{
        activeDataset,
        hasRawRecords,
        importPhase,
        lastError,
        setDataset,
        recordImportError,
        setImportPhase,
        clearDataset,
      }}
    >
      {children}
    </DatasetContext.Provider>
  );
}
