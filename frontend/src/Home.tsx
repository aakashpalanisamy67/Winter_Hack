import "./santa-hero.css";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Gift } from "lucide-react";
import {
  BASE_ORBIT,
  SantaScene,
  type ModelViewerElement,
} from "./SantaScene";
import { Snowfall } from "./Snowfall";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <Gift size={30} strokeWidth={2.3} />
      Secret Santa, Sorted
    </Link>
  );
}

export function Home({
  signed = false,
  profileMenu,
  theme = "red",
  onThemeChange,
}: {
  signed?: boolean;
  profileMenu?: ReactNode;
  theme?: "red" | "cream";
  onThemeChange?: (t: "red" | "cream") => void;
}) {
  const [localTheme, setLocalTheme] = useState<"red" | "cream">("red");
  const activeTheme = onThemeChange ? theme : localTheme;
  const toggleTheme = () => {
    const next = activeTheme === "red" ? "cream" : "red";
    if (onThemeChange) onThemeChange(next);
    else setLocalTheme(next);
  };
  const stage = useRef<HTMLElement>(null);
  const mv = useRef<ModelViewerElement>(null);

  // Santa turns slightly toward the pointer (flip the minus sign to reverse)
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (
      !stage.current ||
      !mv.current ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const r = stage.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    mv.current.cameraOrbit = `${-x * 40}deg ${86 - y * 8}deg 1.28m`;
  };
  const onLeave = () => {
    if (mv.current) mv.current.cameraOrbit = BASE_ORBIT;
  };

  return (
    <div className="santa-hero-shell" data-theme={activeTheme} role="main">
      <main
        className="stage"
        ref={stage}
        data-theme={activeTheme}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <svg
          className="map"
          viewBox="0 0 1000 400"
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <path d="M60 140c40-50 130-70 200-40s90 90 40 140-120 60-170 20S30 190 60 140zM380 90c50-40 150-30 200 20s20 110-40 130-140-10-170-60 0-60 10-90zM640 150c60-60 190-50 260 10s30 130-40 150-170 0-210-60 -30-60-10-100z" />
        </svg>
        <div className="orbit" />
        <Snowfall className="snowfall-hero" />

        <nav>
          <div className="nav-l">
            <Link className="logo" to="/">
              Secret Santa, Sorted
            </Link>
          </div>
          <div className="nav-r">
            {signed ? (
              <>
                <Link className="pill solid" to="/dashboard">
                  My events
                </Link>
                {profileMenu}
              </>
            ) : (
              <>
                <Link className="pill" to="/login">
                  Log in
                </Link>
                <Link className="pill solid" to="/join">
                  Join
                </Link>
              </>
            )}
          </div>
        </nav>

        <h1>Secret Santa</h1>

        <SantaScene mvRef={mv} />

        <Link className="gift" to={signed ? "/dashboard" : "/create"}>
          <figure className="gift-figure">
            <svg
              className="gift-box-svg"
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
            >
              {/* Soft contact shadow */}
              <ellipse
                cx="32"
                cy="57"
                rx="20"
                ry="3.5"
                fill="rgba(0, 0, 0, 0.22)"
              />
              {/* 3D Gift Box Body */}
              <path
                d="M14 27L32 32L50 27V50L32 56L14 50V27Z"
                fill="var(--gift-body)"
                stroke="var(--gift-rim)"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Shaded right side */}
              <path
                d="M32 32L50 27V50L32 56V32Z"
                fill="var(--gift-side)"
              />
              {/* Vertical Ribbon */}
              <path
                d="M20 29L25 30.4V52.5L20 50.8V29Z"
                fill="var(--gift-ribbon)"
              />
              <path
                d="M39 30.1L44 28.7V51.8L39 53.5V30.1Z"
                fill="var(--gift-ribbon)"
                opacity="0.92"
              />
              {/* Overlapping Lid + Bow */}
              <g className="gift-lid-group">
                <path
                  d="M11 21L32 15.5L53 21L32 27.5L11 21Z"
                  fill="var(--gift-lid)"
                  stroke="var(--gift-rim)"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 21L32 27.5V33L11 26.5V21Z"
                  fill="var(--gift-body)"
                  stroke="var(--gift-rim)"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M32 27.5L53 21V26.5L32 33V27.5Z"
                  fill="var(--gift-side)"
                  stroke="var(--gift-rim)"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Lid ribbon */}
                <path
                  d="M19 19L39 25.3L44 23.8L24 17.6L19 19Z"
                  fill="var(--gift-ribbon)"
                />
                <path
                  d="M21 24L41 18.2L45 19.4L25 25.4L21 24Z"
                  fill="var(--gift-ribbon)"
                />
                {/* Multi-loop Bow + Tails */}
                <path
                  d="M32 19C26 11 17 12 20 17.5C22 20.5 28 19.5 32 19Z"
                  fill="var(--gift-ribbon)"
                  stroke="var(--gift-bow-trim)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M32 19C38 11 47 12 44 17.5C42 20.5 36 19.5 32 19Z"
                  fill="var(--gift-ribbon)"
                  stroke="var(--gift-bow-trim)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M30 19L24 25M34 19L40 25"
                  stroke="var(--gift-bow-trim)"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle
                  cx="32"
                  cy="18.5"
                  r="2.6"
                  fill="var(--gift-bow-trim)"
                />
              </g>
            </svg>
            <figcaption className="gift-caption">Gift ideas</figcaption>
          </figure>
        </Link>

        <section className="info">
          <h2>Invite friends and family</h2>
          <p>
            Draw names, set a budget and swap gifts online. Everyone gets a
            match and nobody peeks.
          </p>
          <Link to="/join">Invite friends</Link>
        </section>

        <Link className="cta" to="/create">
          Create Secret Santa
        </Link>
      </main>

      <button
        type="button"
        className="pill solid toggle"
        onClick={toggleTheme}
      >
        {activeTheme === "red" ? "Switch to cream" : "Switch to red"}
      </button>
    </div>
  );
}
