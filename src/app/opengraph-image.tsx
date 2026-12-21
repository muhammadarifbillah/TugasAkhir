import { ImageResponse } from "next/og";
import {
  FUSE_ACCENT_LIGHT,
  FUSE_LENS_BOTTOM,
  FUSE_LENS_CORE,
  FUSE_LENS_LEFT,
  FUSE_LENS_RIGHT,
  FUSE_LENS_TOP,
  WORD_FUSE,
} from "@/components/brand/fuse-geometry";

export const alt = "FUSE: every stage is checked before any code ships";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Evidence-dossier OG image: paper ground, ink type, five gate verdicts.
const GATES = [
  { name: "Analysis", status: "Passed", color: "#146348", mark: "M5 12.5 10 17.5 19 7.5" },
  { name: "Design", status: "Passed", color: "#146348", mark: "M5 12.5 10 17.5 19 7.5" },
  { name: "Development", status: "Passed", color: "#146348", mark: "M5 12.5 10 17.5 19 7.5" },
  { name: "Testing", status: "Failed", color: "#B42318", mark: "M6 6 18 18M18 6 6 18" },
  { name: "Handover", status: "Locked", color: "#85540C", mark: "M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6Z" },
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
          padding: "64px 72px",
          background: "#F4F7FC",
          color: "#12284C",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="48" height="48" viewBox="0 0 100 100">
              <path d={FUSE_LENS_TOP} fill="#12284C" />
              <path d={FUSE_LENS_BOTTOM} fill="#12284C" />
              <path d={FUSE_LENS_LEFT} fill="#12284C" />
              <path d={FUSE_LENS_RIGHT} fill="#12284C" />
              <path d={FUSE_LENS_CORE} fill={FUSE_ACCENT_LIGHT} />
            </svg>
            <svg width="115" height="48" viewBox="0 0 240 100">
              {WORD_FUSE.map((d, index) => (
                <path key={index} d={d} fill="#12284C" />
              ))}
            </svg>
          </div>
          <div style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.06, marginTop: 22, maxWidth: 1000, letterSpacing: -1.5 }}>
            Every stage is checked before any code ships.
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          {GATES.map((g) => (
            <div
              key={g.name}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "18px 16px",
                background: "#FCFDFF",
                border: "2px solid #C9DCF8",
                borderRadius: 14,
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 700, color: "#12284C" }}>{g.name}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <path d={g.mark} fill="none" stroke={g.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div style={{ fontSize: 20, fontWeight: 700, color: g.color }}>{g.status}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 21, color: "#3D5478", borderTop: "1px solid #C9DCF8", paddingTop: 16, display: "flex" }}>
          Mapped to NIST SP 800-218 and ISO/IEC 27001:2022 Annex A
        </div>
      </div>
    ),
    { ...size },
  );
}
