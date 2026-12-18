import "./santa-hero.css";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Gift } from "lucide-react";
import {
  BASE_ORBIT,
  SantaScene,
  type ModelViewerElement,
} from "./SantaScene";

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

  const flakes = useMemo(
    () =>
      Array.from({ length: 46 }, () => ({
        left: Math.random() * 100 + "%",
        delay: -Math.random() * 9 + "s",
        dur: 7 + Math.random() * 6 + "s",
        scale: 0.5 + Math.random() * 1.1,
      })),
    [],
  );

  // Santa turns slightly toward the pointer (flip the minus sign to reverse)
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!stage.current || !mv.current) return;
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
        <div className="snow" aria-hidden="true">
          {flakes.map((f, i) => (
            <i
              key={i}
              style={{
                left: f.left,
                animationDelay: f.delay,
                animationDuration: f.dur,
                scale: String(f.scale),
              }}
            />
          ))}
        </div>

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
          Gift
          <br />
          ideas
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
