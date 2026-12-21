import type { MatchupState } from "./league.ts";

/** Leave a full line between endpoint labels without moving either data point. */
export function trailLabelYs(focus: number, other: number): [number, number] {
  const gap = Math.abs(focus - other);
  if (gap >= 12) return [focus, other];
  const offset = (12 - gap) / 2 * (focus <= other ? -1 : 1);
  return [focus + offset, other - offset];
}

/** Up to 2 decimals, without a trailing zero. */
export function formatPoints(n: number) {
  return n.toFixed(2).replace(/0$/, "").replace(/\.0$/, "");
}

export function keyStarter<T extends { score?: number; projection?: number }>(starters: T[]) {
  for (const key of ["score", "projection"] as const) {
    const player = starters.reduce<T | undefined>((best, p) =>
      (p[key] ?? 0) > (best?.[key] ?? 0) ? p : best, undefined);
    if (player) return { player, value: player[key]!, label: key === "score" ? "pts" : "proj" };
  }
}

/** A weekly projection is independent of the live score, including a two-week total. */
export function showProjectionBracket(state: MatchupState, projected: number | null) {
  return state === "live" && projected != null;
}

/** Which side the scoreboard should emphasize.
 * A final or live score emphasizes the side ahead. A projected score emphasizes the favorite.
 * A tie emphasizes neither side.
 */
export function scoreEmphasis(
  state: MatchupState,
  points: number | null,
  projected: number | null,
  opponentPoints: number | null,
  opponentProjected: number | null,
): "ahead" | "favorite" | "plain" {
  if (state === "final" || state === "live") {
    if (points == null || opponentPoints == null || points <= opponentPoints) return "plain";
    return "ahead";
  }
  if (projected != null && opponentProjected != null && projected > opponentProjected) return "favorite";
  return "plain";
}
