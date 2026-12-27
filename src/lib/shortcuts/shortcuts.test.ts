import { describe, expect, it } from "vitest";
import {
  isGlobalSearchShortcut,
  isShortcutsHelpShortcut,
  isSubmitShortcut,
  isTypingTarget,
} from "./shortcuts";

function asTarget(el: Record<string, unknown>): EventTarget {
  return el as unknown as EventTarget;
}

describe("isTypingTarget", () => {
  it("returns true for input, textarea, select, and contentEditable", () => {
    expect(isTypingTarget(asTarget({ tagName: "INPUT" }))).toBe(true);
    expect(isTypingTarget(asTarget({ tagName: "textarea" }))).toBe(true);
    expect(isTypingTarget(asTarget({ tagName: "SELECT" }))).toBe(true);
    expect(
      isTypingTarget(asTarget({ tagName: "DIV", isContentEditable: true })),
    ).toBe(true);
    expect(
      isTypingTarget(
        asTarget({
          tagName: "DIV",
          getAttribute: (name: string) =>
            name === "contenteditable" ? "true" : null,
        }),
      ),
    ).toBe(true);
  });

  it("returns false for non-editable targets", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(asTarget({ tagName: "DIV" }))).toBe(false);
    expect(isTypingTarget(asTarget({ tagName: "BUTTON" }))).toBe(false);
  });
});

describe("shortcut matchers", () => {
  it("matches / only outside typing targets and without modifiers", () => {
    expect(
      isGlobalSearchShortcut({
        key: "/",
        target: asTarget({ tagName: "BODY" }),
      }),
    ).toBe(true);
    expect(
      isGlobalSearchShortcut({
        key: "/",
        target: asTarget({ tagName: "INPUT" }),
      }),
    ).toBe(false);
    expect(
      isGlobalSearchShortcut({
        key: "/",
        ctrlKey: true,
        target: asTarget({ tagName: "BODY" }),
      }),
    ).toBe(false);
  });

  it("matches ? only outside typing targets", () => {
    expect(
      isShortcutsHelpShortcut({
        key: "?",
        shiftKey: true,
        target: asTarget({ tagName: "DIV" }),
      }),
    ).toBe(true);
    expect(
      isShortcutsHelpShortcut({
        key: "?",
        target: asTarget({ tagName: "TEXTAREA" }),
      }),
    ).toBe(false);
  });

  it("matches Ctrl+Enter and Cmd+Enter", () => {
    expect(isSubmitShortcut({ key: "Enter", ctrlKey: true })).toBe(true);
    expect(isSubmitShortcut({ key: "Enter", metaKey: true })).toBe(true);
    expect(isSubmitShortcut({ key: "Enter" })).toBe(false);
  });
});
