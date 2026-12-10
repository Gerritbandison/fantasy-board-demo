import { ImageResponse } from "next/og";
import { scenarioSetup } from "@/lib/scenarios";

const setup = scenarioSetup();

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
        <div style={{ display: "flex", marginTop: 28, fontSize: 40, lineHeight: 1.3, width: "100%" }}>
          {"Who's in, who's sweating, who's done."}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 28, color: "#e6b325" }}>
          Four teams. Last week of the regular season.
        </div>
      </div>
    </div>,
    { ...size },
  );
}
