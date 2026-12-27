import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  WORKER_PARSE_THRESHOLD_BYTES,
  parseWithWorker,
  shouldUseParseWorker,
  type ParseWorkerLike,
} from "./parseWorkerClient";
import type { ParseWorkerRequest, ParseWorkerResponse } from "./parseWorker";

function createMockWorker(
  onPost: (req: ParseWorkerRequest, worker: ParseWorkerLike) => void,
) {
  let terminated = false;
  const worker: ParseWorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(req) {
      onPost(req, worker);
    },
    terminate() {
      terminated = true;
    },
  };
  return {
    worker,
    isTerminated: () => terminated,
  };
}

describe("parseWorkerClient", () => {
  it("gates worker usage by payload size and availability", () => {
    assert.equal(shouldUseParseWorker(100, true), false);
    assert.equal(
      shouldUseParseWorker(WORKER_PARSE_THRESHOLD_BYTES, true),
      true,
    );
    assert.equal(
      shouldUseParseWorker(WORKER_PARSE_THRESHOLD_BYTES, false),
      false,
    );
  });

  it("falls back to main thread for payloads below the threshold", async () => {
    const outcome = await parseWithWorker({
      format: "csv",
      text: "name,age\nAda,36\n",
      sourceName: "small.csv",
      byteLength: 16,
    });

    assert.equal(outcome.cancelled, false);
    if (!outcome.cancelled) {
      assert.equal(outcome.usedWorker, false);
      assert.equal(outcome.result.success, true);
      if (outcome.result.success) {
        assert.equal(outcome.result.data.rowCount, 1);
      }
    }
  });

  it("streams phase updates, ignores stale IDs, and terminates worker on result", async () => {
    const phases: string[] = [];
    const mock = createMockWorker((req, worker) => {
      // Stale response with wrong ID must be ignored
      worker.onmessage?.({
        data: {
          id: req.id + 999,
          type: "error",
          message: "stale error",
        },
      } as MessageEvent<ParseWorkerResponse>);

      worker.onmessage?.({
        data: { id: req.id, type: "phase", phase: "parsing" },
      } as MessageEvent<ParseWorkerResponse>);

      worker.onmessage?.({
        data: {
          id: req.id,
          type: "result",
          result: {
            success: true,
            data: {
              sourceName: req.sourceName,
              format: "json",
              columns: ["id"],
              rows: [{ id: 1 }],
              rowCount: 1,
              warnings: [],
              rawRecords: [{ id: 1 }],
            },
          },
        },
      } as unknown as MessageEvent<ParseWorkerResponse>);
    });

    const outcome = await parseWithWorker(
      {
        format: "json",
        text: '[{"id":1}]',
        sourceName: "large.json",
        byteLength: WORKER_PARSE_THRESHOLD_BYTES + 1,
      },
      {
        workerFactory: () => mock.worker,
        onPhase: (p) => phases.push(p),
      },
    );

    assert.deepEqual(phases, ["parsing"]);
    assert.equal(mock.isTerminated(), true);
    assert.equal(outcome.cancelled, false);
    if (!outcome.cancelled) {
      assert.equal(outcome.usedWorker, true);
      assert.equal(outcome.result.success, true);
    }
  });

  it("converts worker errors into structured parse errors and terminates", async () => {
    const mock = createMockWorker((_req, worker) => {
      worker.onerror?.({ message: "Worker crashed" } as ErrorEvent);
    });

    const outcome = await parseWithWorker(
      {
        format: "csv",
        text: "a,b\n1,2\n",
        sourceName: "broken.csv",
        byteLength: WORKER_PARSE_THRESHOLD_BYTES + 10,
      },
      { workerFactory: () => mock.worker },
    );

    assert.equal(mock.isTerminated(), true);
    assert.equal(outcome.cancelled, false);
    if (!outcome.cancelled) {
      assert.equal(outcome.result.success, false);
      if (!outcome.result.success) {
        assert.match(outcome.result.error.message, /Worker crashed/);
      }
    }
  });

  it("cancels in-flight worker parsing when AbortSignal fires", async () => {
    const controller = new AbortController();
    const mock = createMockWorker(() => {
      // Never resolves naturally
    });

    const promise = parseWithWorker(
      {
        format: "csv",
        text: "a,b\n1,2\n",
        sourceName: "huge.csv",
        byteLength: WORKER_PARSE_THRESHOLD_BYTES + 100,
      },
      {
        signal: controller.signal,
        workerFactory: () => mock.worker,
      },
    );

    controller.abort();
    const outcome = await promise;
    assert.equal(outcome.cancelled, true);
    assert.equal(mock.isTerminated(), true);
  });
});
