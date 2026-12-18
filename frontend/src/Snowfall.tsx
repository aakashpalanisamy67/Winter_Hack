type FlakeSpec = {
  left: string;
  delay: string;
  dur: string;
  drift: string;
  scale: number;
  variant?: 0 | 1 | 2;
};

// Deterministic seeded arrays (no Math.random() in render)
const FAR_FLAKES: FlakeSpec[] = Array.from({ length: 24 }, (_, i) => ({
  left: ((i * 41 + 7) % 98) + 1 + "%",
  delay: -((i * 1.37) % 14).toFixed(2) + "s",
  dur: (11 + (i % 5) * 1.4).toFixed(1) + "s",
  drift: (i % 2 === 0 ? 14 : -14) + "px",
  scale: 0.8 + (i % 3) * 0.25,
}));

const MID_FLAKES: FlakeSpec[] = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 53 + 13) % 96) + 2 + "%",
  delay: -((i * 1.73) % 12).toFixed(2) + "s",
  dur: (8.5 + (i % 4) * 1.2).toFixed(1) + "s",
  drift: (i % 2 === 0 ? 22 : -20) + "px",
  scale: 0.85 + (i % 4) * 0.2,
}));

const CRYSTAL_FLAKES: FlakeSpec[] = Array.from({ length: 10 }, (_, i) => ({
  left: ((i * 71 + 9) % 94) + 3 + "%",
  delay: -((i * 2.11) % 13).toFixed(2) + "s",
  dur: (12.5 + (i % 4) * 1.6).toFixed(1) + "s",
  drift: (i % 2 === 0 ? 28 : -26) + "px",
  scale: 0.75 + (i % 3) * 0.22,
  variant: (i % 3) as 0 | 1 | 2,
}));

function CrystalSvg({ variant }: { variant: 0 | 1 | 2 }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {variant === 0 && (
        // Classic branched 6-pointed dendrite
        <>
          <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
          <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
          <path d="M5.5 10.5L7.2 8.2 4.5 6.5M18.5 13.5l-1.7 2.3 2.7 1.7" />
          <path d="M18.5 10.5l-1.7-2.3 2.7-1.7M5.5 13.5l1.7 2.3-2.7 1.7" />
        </>
      )}
      {variant === 1 && (
        // Slender star crystal
        <>
          <path d="M12 1.5v21M2.9 6.75l18.2 10.5M21.1 6.75L2.9 17.25" />
          <circle cx="12" cy="12" r="2.2" />
          <path d="M10.4 5.2L12 6.8l1.6-1.6M10.4 18.8L12 17.2l1.6 1.6" />
        </>
      )}
      {variant === 2 && (
        // Delicate hex crystal
        <>
          <polygon points="12,5.5 17.6,8.75 17.6,15.25 12,18.5 6.4,15.25 6.4,8.75" />
          <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
        </>
      )}
    </svg>
  );
}

export function Snowfall({ className = "" }: { className?: string }) {
  return (
    <div
      className={"snowfall-layer " + className}
      aria-hidden="true"
    >
      <div className="snow-far">
        {FAR_FLAKES.map((f, i) => (
          <i
            key={i}
            style={
              {
                left: f.left,
                animationDelay: f.delay,
                animationDuration: f.dur,
                "--drift": f.drift,
                "--s": f.scale,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="snow-mid">
        {MID_FLAKES.map((f, i) => (
          <i
            key={i}
            style={
              {
                left: f.left,
                animationDelay: f.delay,
                animationDuration: f.dur,
                "--drift": f.drift,
                "--s": f.scale,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="snow-crystals">
        {CRYSTAL_FLAKES.map((f, i) => (
          <span
            key={i}
            className="snow-crystal"
            style={
              {
                left: f.left,
                animationDelay: f.delay,
                animationDuration: f.dur,
                "--drift": f.drift,
                "--s": f.scale,
              } as React.CSSProperties
            }
          >
            <CrystalSvg variant={f.variant ?? 0} />
          </span>
        ))}
      </div>
    </div>
  );
}
