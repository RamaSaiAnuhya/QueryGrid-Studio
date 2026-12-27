import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { readFileText, type FileReaderLike } from "./readFileText";

function createMockReader() {
  let abortCalls = 0;
  let readStarted = false;
  const reader: FileReaderLike = {
    result: null,
    onload: null,
    onerror: null,
    onabort: null,
    readAsText() {
      readStarted = true;
    },
    abort() {
      abortCalls += 1;
      reader.onabort?.({} as ProgressEvent<FileReader>);
    },
  };
  return {
    reader,
    getAbortCalls: () => abortCalls,
    isReadStarted: () => readStarted,
  };
}

describe("readFileText", () => {
  it("reads text and strips a leading UTF-8 BOM", async () => {
    const mock = createMockReader();
    const promise = readFileText(
      new Blob(["\uFEFFa,b\n1,2\n"]),
      undefined,
      () => mock.reader,
    );

    assert.equal(mock.isReadStarted(), true);
    mock.reader.result = "\uFEFFa,b\n1,2\n";
    mock.reader.onload?.({} as ProgressEvent<FileReader>);

    const outcome = await promise;
    assert.deepEqual(outcome, { cancelled: false, text: "a,b\n1,2\n" });
  });

  it("cancels immediately without starting a read when signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = createMockReader();

    const outcome = await readFileText(
      new Blob(["a,b\n1,2\n"]),
      controller.signal,
      () => mock.reader,
    );

    assert.deepEqual(outcome, { cancelled: true });
    assert.equal(mock.isReadStarted(), false);
  });

  it("aborts an in-flight file read and ignores late onload events", async () => {
    const controller = new AbortController();
    const mock = createMockReader();

    const promise = readFileText(
      new Blob(["a,b\n1,2\n"]),
      controller.signal,
      () => mock.reader,
    );

    assert.equal(mock.isReadStarted(), true);
    controller.abort();

    // Simulate a late onload firing after cancellation (race condition).
    mock.reader.result = "stale,content\n";
    mock.reader.onload?.({} as ProgressEvent<FileReader>);

    const outcome = await promise;
    assert.deepEqual(outcome, { cancelled: true });
    assert.equal(mock.getAbortCalls(), 1);
  });

  it("rejects when FileReader encounters an error without abort", async () => {
    const mock = createMockReader();
    const promise = readFileText(
      new Blob(["a,b\n"]),
      undefined,
      () => mock.reader,
    );

    mock.reader.onerror?.({} as ProgressEvent<FileReader>);

    await assert.rejects(promise, /Could not read the file/);
  });

  it("resolves as cancelled if onerror fires after abort", async () => {
    const controller = new AbortController();
    const mock = createMockReader();
    const silentReader: FileReaderLike = {
      ...mock.reader,
      abort() {
        // Do not synchronously invoke onabort; simulate browser firing onerror later.
      },
    };
    const promise = readFileText(
      new Blob(["a,b\n"]),
      controller.signal,
      () => silentReader,
    );

    controller.abort();
    silentReader.onerror?.({} as ProgressEvent<FileReader>);

    const outcome = await promise;
    assert.deepEqual(outcome, { cancelled: true });
  });
});
