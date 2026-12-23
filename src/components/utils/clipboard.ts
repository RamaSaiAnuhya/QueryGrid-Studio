export interface CopyResult {
  ok: boolean;
  error?: string;
}

export async function copyTextToClipboard(text: string): Promise<CopyResult> {
  if (typeof window === "undefined") {
    return { ok: false, error: "Clipboard unavailable in this environment" };
  }

  try {
    if (
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
  } catch (err) {
    // Fall through to execCommand fallback when permission is denied or insecure context.
    const fallbackResult = tryExecCommandCopy(text);
    if (fallbackResult.ok) return fallbackResult;

    const message =
      err instanceof Error ? err.message : "Clipboard permission denied";
    return { ok: false, error: message };
  }

  return tryExecCommandCopy(text);
}

function tryExecCommandCopy(text: string): CopyResult {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);

    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);

    if (!copied) {
      return { ok: false, error: "Browser blocked copy command" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Clipboard copy unsupported" };
  }
}
