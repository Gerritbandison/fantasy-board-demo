import { ImageResponse } from "next/og";
import { featuredFacts, ordinal, pfRank, teamOf } from "@/lib/scenario-sim";
import { scenarioSetup } from "@/lib/scenarios";

const setup = scenarioSetup();
const facts = featuredFacts(setup);
const leader = facts ? teamOf(setup, facts.leaderId) : [...setup.teams].sort((a, b) => b.pf - a.pf)[0];
const opponent = facts ? teamOf(setup, facts.opponentId) : null;

export const alt = `Week ${setup.scenarioWeek} playoff scenarios, Chicken League`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ScenarioImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#0f1e36",
        color: "white",
        padding: "72px",
      }}
    >
      <div style={{ display: "flex", fontSize: 28, letterSpacing: 2, color: "#e6b325", fontWeight: 700 }}>
        CHICKEN LEAGUE · WEEK {setup.scenarioWeek}
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 800, lineHeight: 1 }}>Playoff scenarios</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 34, lineHeight: 1.35, width: "100%" }}>
          {opponent ? `If ${opponent.name} beats ${leader.name}, the points leader needs help.` : `Top ${setup.playoffSpots}. Wins, then points for.`}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 28, color: "#e6b325" }}>
          {leader.name} · {leader.wins}-{leader.losses} · {leader.pf.toFixed(2)} PF · {ordinal(pfRank(setup, leader.id))} in scoring
        </div>
      </div>
    </div>,
    { ...size },
  );
}
