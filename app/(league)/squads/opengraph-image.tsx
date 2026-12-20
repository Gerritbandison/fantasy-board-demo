import { ImageResponse } from "next/og";
import { LEAGUE } from "@/lib/league";
import { squadPoints, squadReport, trendWord } from "@/lib/squads";

const report = squadReport();
const leader = report.squads[0];

export const alt = `Who's got the best squad, Chicken League Week ${LEAGUE.week}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function SquadImage() {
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
        CHICKEN LEAGUE · WEEK {LEAGUE.week}
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <div style={{ display: "flex", fontSize: 42, fontWeight: 700, color: "#e6b325" }}>Who&apos;s got the best squad</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 68, fontWeight: 800, lineHeight: 1 }}>{leader?.name ?? "Squad rankings"}</div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 32, lineHeight: 1.3 }}>
          {leader
            ? `Last 3 ${squadPoints(leader.last3Total)} · Last 5 ${squadPoints(leader.last5Total)} · ${trendWord(leader.trend) ?? "no read"}`
            : "Waiting for player scores."}
        </div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 26, color: "#e6b325" }}>Form · Weeks {report.recentWeeks.join(", ")}</div>
      </div>
    </div>,
    { ...size },
  );
}
