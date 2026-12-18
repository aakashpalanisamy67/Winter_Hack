// Kari Shea, CC0. Provenance and encoding notes in docs/IMAGE_ASSET_AUDIT.md.
export default function Present() {
  return (
    <img
      className="present"
      src="/winter-1440.webp"
      srcSet="/winter-720.webp 720w, /winter-1440.webp 1440w"
      sizes="(max-width:760px) 90vw, (max-width:1280px) 47vw, 585px"
      width="1440"
      height="960"
      fetchPriority="high"
      alt="Gifts wrapped in gold and black paper with red twine beneath a lit Christmas tree"
    />
  );
}

export function GiftRevealBox() {
  const dots = [
    { left: "22%", color: "var(--brand-primary)" },
    { left: "36%", color: "var(--brand-hover)" },
    { left: "50%", color: "var(--border-soft)" },
    { left: "64%", color: "var(--text-primary)" },
    { left: "78%", color: "var(--brand-primary)" },
  ];
  return (
    <div className="gift-box-anim" aria-hidden="true">
      <div className="confetti-burst">
        {dots.map((d, idx) => (
          <span
            key={idx}
            className="confetti-dot"
            style={{ left: d.left, background: d.color }}
          />
        ))}
      </div>
      <svg width="84" height="72" viewBox="0 0 84 72" fill="none">
        <g className="gift-lid">
          <rect
            x="10"
            y="18"
            width="64"
            height="12"
            rx="3"
            fill="var(--brand-primary)"
          />
          <path
            d="M42 18C36 8 24 8 26 16C27 19 36 18 42 18ZM42 18C48 8 60 8 58 16C57 19 48 18 42 18Z"
            stroke="var(--brand-hover)"
            strokeWidth="3"
            fill="var(--border-soft)"
          />
        </g>
        <rect
          x="14"
          y="30"
          width="56"
          height="36"
          rx="4"
          fill="var(--bg-surface)"
          stroke="var(--border-soft)"
          strokeWidth="2"
        />
        <rect x="37" y="30" width="10" height="36" fill="var(--brand-primary)" />
      </svg>
    </div>
  );
}
