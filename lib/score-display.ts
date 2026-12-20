import type { MatchupState } from "./league.ts";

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
