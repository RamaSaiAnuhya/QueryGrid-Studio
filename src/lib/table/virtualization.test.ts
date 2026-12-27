import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  VIRTUALIZATION_THRESHOLD,
  getEstimatedRowHeight,
  getNextFocusedRowIndex,
  getVirtualSpacerHeights,
  shouldVirtualizeRows,
} from "./virtualization";

describe("table virtualization helpers", () => {
  it("enables virtualization only above the configured row threshold", () => {
    assert.equal(shouldVirtualizeRows(0), false);
    assert.equal(shouldVirtualizeRows(VIRTUALIZATION_THRESHOLD), false);
    assert.equal(shouldVirtualizeRows(VIRTUALIZATION_THRESHOLD + 1), true);
  });

  it("maps table densities to deterministic row heights", () => {
    assert.equal(getEstimatedRowHeight("compact"), 25);
    assert.equal(getEstimatedRowHeight("comfortable"), 37);
    assert.equal(getEstimatedRowHeight("spacious"), 49);
  });

  it("calculates top and bottom spacer heights accurately", () => {
    assert.deepEqual(getVirtualSpacerHeights([], 1000), {
      paddingTop: 0,
      paddingBottom: 0,
    });
    assert.deepEqual(
      getVirtualSpacerHeights(
        [
          { start: 370, end: 407 },
          { start: 407, end: 444 },
        ],
        3700,
      ),
      { paddingTop: 370, paddingBottom: 3256 },
    );
  });

  it("clamps keyboard navigation within dataset bounds", () => {
    assert.equal(getNextFocusedRowIndex(0, "ArrowUp", 10), 0);
    assert.equal(getNextFocusedRowIndex(0, "ArrowDown", 10), 1);
    assert.equal(getNextFocusedRowIndex(9, "ArrowDown", 10), 9);
    assert.equal(getNextFocusedRowIndex(5, "Home", 10), 0);
    assert.equal(getNextFocusedRowIndex(5, "End", 10), 9);
    assert.equal(getNextFocusedRowIndex(2, "Enter", 10), null);
    assert.equal(getNextFocusedRowIndex(0, "ArrowDown", 0), null);
  });
});
