export interface ShortcutDefinition {
  keys: string[];
  label: string;
  group: "Navigation" | "Dialogs" | "Table";
}

export const KEYBOARD_SHORTCUTS: readonly ShortcutDefinition[] = [
  {
    keys: ["/"],
    label: "Focus global table search",
    group: "Navigation",
  },
  {
    keys: ["?"],
    label: "Open keyboard shortcuts help",
    group: "Navigation",
  },
  {
    keys: ["Esc"],
    label: "Close active drawer, dialog, or menu",
    group: "Dialogs",
  },
  {
    keys: ["Ctrl / ⌘", "Enter"],
    label: "Parse and import pasted data",
    group: "Dialogs",
  },
  {
    keys: ["Tab"],
    label: "Move focus (trapped inside open dialogs)",
    group: "Table",
  },
  {
    keys: ["Enter"],
    label: "Open JSON inspector on a focused table row",
    group: "Table",
  },
  {
    keys: ["←", "→"],
    label: "Switch between workbench tabs",
    group: "Table",
  },
];

export interface KeyEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  target?: EventTarget | null;
}

/**
 * Returns true when an event originates from an editable form element or
 * contentEditable node so global single-key shortcuts never hijack typing.
 */
export function isTypingTarget(
  target: EventTarget | null | undefined,
): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
  };
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (el.isContentEditable === true) return true;
  if (typeof el.getAttribute === "function") {
    const editable = el.getAttribute("contenteditable");
    if (editable === "" || editable === "true") return true;
  }
  return false;
}

export function isGlobalSearchShortcut(event: KeyEventLike): boolean {
  if (event.key !== "/") return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return !isTypingTarget(event.target);
}

export function isShortcutsHelpShortcut(event: KeyEventLike): boolean {
  if (event.key !== "?") return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return !isTypingTarget(event.target);
}

export function isSubmitShortcut(event: KeyEventLike): boolean {
  return event.key === "Enter" && Boolean(event.ctrlKey || event.metaKey);
}
