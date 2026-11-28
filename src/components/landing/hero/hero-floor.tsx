const W = 1440;
const H = 360;

/** Floating orbs: [cx, cy, r, kind]; all in the outer 30 % on each side, clear of the centred caption. */
const ORBS = [
  [250, 250, 16, "warm"],
  [380, 300, 20, "glass"],
  [1100, 235, 18, "blue"],
  [1225, 300, 20, "glass"],
] as const;

/** Ripple lines across the pool: shorter near the horizon, longer in front, on a fixed spread. */
const RIPPLE_LINES = Array.from({ length: 14 }, (_, i) => {
  const y = H * (0.36 + i * 0.042);
  const w = 120 + i * 70;
  const x = (i * 191 + 60) % (W - w);
  return [x, y, w] as const;
});

/** The blue burst sits on the water in the lower half, below the panels' bottom edges. */
const BURST_Y = 215;

/**
 * The water floor under the wall: the #hero-ripple filter the panel reflections use (rendered once),
 * a standing pool from just under the cards down to the grass, a blue burst, ripple lines and orbs.
 */
export function HeroFloor({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
      data-hero-floor=""
      className={className}
    >
      <defs>
        <filter id="hero-ripple" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.09" numOctaves={2} seed={7} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={16} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="hero-burst">
          <stop offset="0" stopColor="#bfe6ff" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#2f8cff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#2f8cff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-orb-warm" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="0.5" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-orb-blue" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#e6f7ff" />
          <stop offset="0.5" stopColor="#7fd0ff" />
          <stop offset="1" stopColor="#7fd0ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-orb-glass" cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.4" stopColor="#9ab4c8" stopOpacity="0.12" />
          <stop offset="1" stopColor="#9ab4c8" stopOpacity="0.3" />
        </radialGradient>
        <linearGradient id="hero-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e2a3a" stopOpacity="0" />
          <stop offset="1" stopColor="#0e2a3a" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      {/* Standing water: the pool spans almost the whole floor, from under the card row to the black grass. */}
      <g className="hero-water">
        <rect data-hero-water="" y={H * 0.1} width={W} height={H * 0.9} fill="url(#hero-sheen)" />
        <ellipse cx={W / 2} cy={BURST_Y} rx={240} ry={60} fill="url(#hero-burst)" />
        {[-60, -30, 0, 30, 60].map((a) => (
          <rect key={a} x={W / 2 - 1} y={BURST_Y - 50} width={2} height={100} fill="#7fd0ff" opacity={0.35} transform={`rotate(${a} ${W / 2} ${BURST_Y})`} />
        ))}
        {RIPPLE_LINES.map(([x, y, w], i) => (
          <rect key={i} className="hero-ripple-line" x={x} y={y} width={w} height={1.2} rx={0.6} fill="#7fd0ff" opacity={0.28} />
        ))}
        {ORBS.map(([cx, cy, r, kind], i) => (
          <g key={i} className="hero-orb">
            <circle cx={cx} cy={cy} r={kind === "glass" ? r : r * 2.2} fill={`url(#hero-orb-${kind})`} />
            {kind === "glass" && <circle cx={cx} cy={cy} r={r} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1} />}
            {kind === "glass" && <ellipse cx={cx} cy={cy + r + 6} rx={r * 1.4} ry={r * 0.35} fill="#9ab4c8" opacity={0.18} />}
          </g>
        ))}
      </g>
    </svg>
  );
}
