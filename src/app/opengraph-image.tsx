import { ImageResponse } from "next/og";

export const alt = "Narrative Radar by Tanaka — Solana-first crypto narrative intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0A0A0A",
          padding: "72px",
          color: "#F5F5F5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              border: "3px solid #FF6B00",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ width: 16, height: 16, borderRadius: "50%", background: "#FF6B00" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: 1 }}>NARRATIVE RADAR</div>
            <div style={{ fontSize: 20, color: "#FF6B00" }}>by Tanaka</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 56, fontWeight: 800, lineHeight: 1.15 }}>
            <div>Discover global narratives.</div>
            <div>Explore them on Solana.</div>
          </div>
          <div style={{ fontSize: 26, color: "#A1A1AA" }}>
            Global narrative intelligence + Solana on-chain activity, with an explainable Radar Score.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#A1A1AA" }}>
          <div>CoinGecko x Superteam &quot;Long Tail&quot; Hackathon</div>
          <div style={{ color: "#FF6B00" }}>narrative-radar-xi.vercel.app</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
