const W = 1440;
const H = 520;

/** 140 stars on a fixed hash so server and client render the same sky. */
const STARS = Array.from({ length: 140 }, (_, i) => ({
  x: (i * 367 + 53) % W,
  y: (i * 211 + i * i * 13) % H,
  r: 0.6 + ((i * 7) % 5) * 0.25,
  o: 0.35 + ((i * 11) % 6) / 10,
}));

const LEAF = "M0 0 C18 -9 44 -9 64 0 C44 9 18 9 0 0 Z";

/** Leaf sprays hanging from the top corners: [x, y, angle, scale]. */
const SPRAY: readonly (readonly [number, number, number, number])[] = [
  [0, 10, 20, 1.4], [20, 40, 40, 1.2], [60, 0, 60, 1.3], [10, 80, 10, 1.1], [90, 30, 75, 1], [40, 110, 30, 0.9],
  [130, 0, 95, 1], [0, 150, 5, 0.9], [150, 40, 110, 0.8], [70, 70, 50, 1.1], [180, 10, 120, 0.7], [110, 90, 70, 0.8],
];

const leaves = (key: string) =>
  SPRAY.map(([x, y, a, s], i) => <path key={`${key}${i}`} d={LEAF} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} />);

/** One side's foliage: a corner spray plus a larger spray hanging beside the moon, seen against its halo. */
const side = (mirror: boolean) => (
  <g data-hero-leaves={mirror ? "right" : "left"} transform={mirror ? `translate(${W} 0) scale(-1 1)` : undefined} fill="#000">
    <path d="M0 0 Q120 40 200 0 L200 0 L0 0 Z" />
    {leaves("c")}
    <path d="M0 0 Q60 60 150 70 M20 0 Q90 30 190 40" stroke="#000" strokeWidth={3} fill="none" />
    <g transform="translate(380 -20) scale(1.2)">
      <path d="M0 0 Q70 50 170 60 M40 0 Q100 20 200 18 M10 30 Q60 90 120 130" stroke="#000" strokeWidth={3} fill="none" />
      {leaves("m")}
      <g transform="translate(60 40) rotate(-12) scale(0.85)">{leaves("n")}</g>
    </g>
  </g>
);

/** The night sky over the hero: a small whole moon at the top centre, a wide blurred blue-teal nebula, dense stars and leaves. */
export function HeroBackdrop({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      focusable="false"
      data-hero-backdrop=""
      className={className}
    >
      <defs>
        <radialGradient id="hero-moon-fill" cx="0.42" cy="0.7" r="0.75">
          <stop offset="0" stopColor="#e3e9f0" />
          <stop offset="0.6" stopColor="#a9b5c3" />
          <stop offset="1" stopColor="#7d8a99" />
        </radialGradient>
        <radialGradient id="hero-moon-halo">
          <stop offset="0.6" stopColor="#3d7bd9" stopOpacity="0.35" />
          <stop offset="1" stopColor="#3d7bd9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hero-moon-shade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
        <filter id="hero-nebula-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="40" />
        </filter>
      </defs>
      {STARS.map((s, i) => (
        <circle key={i} className="hero-star" cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
      ))}
      {/* Blue-teal nebula around the moon: three blurred ellipses, the widest almost a third of the sky. */}
      <g data-hero-nebula="" filter="url(#hero-nebula-blur)">
        <ellipse cx={W / 2} cy={64} rx={460} ry={90} fill="#2f6fd6" opacity={0.35} />
        <ellipse cx={W / 2 - 60} cy={84} rx={300} ry={70} fill="#1fb5c9" opacity={0.3} />
        <ellipse cx={W / 2 + 40} cy={52} rx={160} ry={60} fill="#9fd8ff" opacity={0.35} />
      </g>
      <g data-hero-moon="">
        <circle cx={W / 2} cy={56} r={130} fill="url(#hero-moon-halo)" />
        <circle cx={W / 2} cy={56} r={44} fill="url(#hero-moon-fill)" />
        <circle cx={W / 2 - 14} cy={44} r={7} fill="#7d8a99" opacity={0.35} />
        <circle cx={W / 2 + 16} cy={66} r={5} fill="#7d8a99" opacity={0.3} />
        <circle cx={W / 2 + 4} cy={38} r={9} fill="#7d8a99" opacity={0.2} />
        <circle cx={W / 2} cy={56} r={44} fill="url(#hero-moon-shade)" />
      </g>
      {side(false)}
      {side(true)}
    </svg>
  );
}
