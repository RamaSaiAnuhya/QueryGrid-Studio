export function formatMatchPercentage(
  matchingRecords: number,
  denominator: number,
): string {
  if (
    !Number.isFinite(matchingRecords) ||
    !Number.isFinite(denominator) ||
    denominator <= 0
  ) {
    return "0%";
  }

  const safeMatches = Math.max(0, matchingRecords);
  if (safeMatches === 0) return "0%";

  const pct = (safeMatches / denominator) * 100;
  if (pct < 0.1) return "<0.1%";

  const clamped = Math.min(100, pct);
  return Number.isInteger(clamped) ? `${clamped}%` : `${clamped.toFixed(1)}%`;
}
