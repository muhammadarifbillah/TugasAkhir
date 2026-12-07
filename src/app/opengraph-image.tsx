import { ImageResponse } from "next/og";

export const alt = "FUSE: every stage is checked before any code ships";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Heritage Architecture OG image: Deep Night Blue with Warm Gold and Mountain Blue gate progression.
const GATES = [
  { name: "Analysis", c: 205, color: "#E0C58E", shape: "M12 3 21 12 12 21 3 12Z" },
  { name: "Design", c: 260, color: "#F0DCAD", shape: "M12 3.5a8.5 8.5 0 1 0 0.01 0Z" },
  { name: "Development", c: 282, color: "#B9C3D8", shape: "M12 3.5 21 19.5 3 19.5Z" },
  { name: "Testing", c: 310, color: "#67779B", shape: "M4.5 4.5h15v15h-15Z" },
  { name: "Handover", c: 371, color: "#E0C58E", shape: "M12 3 19.8 7.5 19.8 16.5 12 21 4.2 16.5 4.2 7.5Z" },
];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(900px 500px at 50% -10%, rgba(224,197,142,0.22), #112250 72%)",
          color: "#F5F0EA",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="42" height="42" viewBox="0 0 100 100">
              <polygon points="26,9 74,9 80,15 74,21 26,21 20,15" fill="#E0C58E" />
              <polygon points="26,79 74,79 80,85 74,91 26,91 20,85" fill="#E0C58E" />
              <path d="M 28.5,24 L 6,46.5 L 6,53.5 L 28.5,76 L 36.8,67.7 L 19.1,50 L 36.8,32.3 Z" fill="#F5F0EA" />
              <path d="M 71.5,24 L 94,46.5 L 94,53.5 L 71.5,76 L 63.2,67.7 L 80.9,50 L 63.2,32.3 Z" fill="#F5F0EA" />
              <path d="M 50,50 L 30.8,50 Q 44.62,44.62 50,30.8 Z" fill="#F0DCAD" />
              <path d="M 50,50 L 50,30.8 Q 55.38,44.62 69.2,50 Z" fill="#E0C58E" />
              <path d="M 50,50 L 50,69.2 Q 44.62,55.38 30.8,50 Z" fill="#E0C58E" />
              <path d="M 50,50 L 69.2,50 Q 55.38,55.38 50,69.2 Z" fill="#3B507D" />
            </svg>
            <div style={{ fontSize: 32, fontWeight: 700, color: "#F5F0EA", letterSpacing: 2 }}>FUSE</div>
          </div>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, marginTop: 20, maxWidth: 980, letterSpacing: -1.5 }}>
            Every stage is checked before any code ships.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {GATES.map((g) => (
            <div key={g.name} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <svg width="30" height="30" viewBox="0 0 24 24">
                  <path d={g.shape} fill="none" stroke={g.color} strokeWidth="2" strokeLinejoin="round" />
                </svg>
                <div style={{ fontSize: 24, color: "#B9C3D8" }}>{`${g.c}°C`}</div>
              </div>
              <div style={{ height: 14, background: g.color, borderRadius: 999, marginTop: 14, boxShadow: "0 0 18px " + g.color }} />
              <div style={{ fontSize: 24, marginTop: 12 }}>{g.name}</div>
              <div style={{ fontSize: 20, color: "#5BD19F", marginTop: 4 }}>Passed</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 22, color: "#B9C3D8", borderTop: "1px solid #3B507D", paddingTop: 18, display: "flex" }}>
          Mapped to NIST SP 800-218 v1.1 and ISO/IEC 27001:2022 Annex A
        </div>
      </div>
    ),
    { ...size },
  );
}
