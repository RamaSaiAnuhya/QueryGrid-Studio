import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadFilterPresets } from "./filterPresets";

const STORAGE_KEY = "querygrid.filterPresets.v1";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("loadFilterPresets validation", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: createMemoryStorage() },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  });

  it("drops malformed presets whose nested AST nodes are invalid", () => {
    const validPreset = {
      id: "preset_valid",
      name: "Active rows",
      combinator: "AND",
      expression: {
        version: 1,
        root: {
          id: "root",
          kind: "group",
          combinator: "AND",
          nodes: [
            {
              id: "c1",
              kind: "condition",
              columnId: "status",
              operator: "equals",
              value: "open",
            },
          ],
        },
      },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const brokenNodesPreset = {
      id: "preset_broken",
      name: "Broken",
      combinator: "AND",
      expression: {
        version: 1,
        root: {
          id: "root",
          kind: "group",
          combinator: "AND",
          nodes: "not-an-array",
        },
      },
    };

    const badChildPreset = {
      id: "preset_bad_child",
      name: "Bad child",
      combinator: "OR",
      expression: {
        version: 1,
        root: {
          id: "root",
          kind: "group",
          combinator: "OR",
          nodes: [{ id: "c1", kind: "condition", columnId: 123 }],
        },
      },
    };

    globalThis.window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([validPreset, brokenNodesPreset, badChildPreset]),
    );

    const loaded = loadFilterPresets();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.id).toBe("preset_valid");
  });
});
