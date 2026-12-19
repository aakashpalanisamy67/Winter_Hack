import "@fontsource/berkshire-swash";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-600-italic.css";
import "./style.css";
import { monitor } from "./sessionTimeout";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import { Brand, Home } from "./Home";
import { auth, authenticated, logout, local, api } from "./service";
import { Form, Field, Dashboard, Create, Join, Exchange } from "./events";
import { Profile } from "./Profile";
import { Snowfall } from "./Snowfall";
import {
  ProfileAvatar,
  pickDefaultAvatar,
  type AvatarId,
} from "./Avatars";

const STRICT_EMAIL =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

function PasswordInput({
  name,
  label,
  autoComplete,
  placeholder,
  value,
  onInput,
}: {
  name: string;
  label: string;
  autoComplete: string;
  placeholder: string;
  value?: string;
  onInput?: (v: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const inputId = "pw-" + name;
  return (
    <div className="field-group">
      <label htmlFor={inputId}>
        {label}
        <span className="required" aria-hidden="true" />
      </label>
      <div className="pw-wrap">
        <input
          id={inputId}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required
          value={value}
          onChange={onInput ? (e) => onInput(e.currentTarget.value) : undefined}
        />
        <button
          type="button"
          className={"pw-toggle" + (visible ? " is-visible" : "")}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((v) => !v)}
        >
          <svg
            className="eye-icon"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              className="eye-outline"
              d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
            />
            <circle className="eye-pupil" cx="12" cy="12" r="3" />
            <line className="eye-slash" x1="3" y1="3" x2="21" y2="21" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function Login({
  done,
  inviteCode,
}: {
  done: () => void;
  inviteCode?: string | null;
}) {
  const [mode, changeMode] = useState("Sign in"),
    [email, save] = useState(""),
    [displayName, setDisplayName] = useState(""),
    [pw, setPw] = useState(""),
    [confirmPw, setConfirmPw] = useState(""),
    [notice, inform] = useState("");
  function set(next: string) {
    changeMode(next);
    setPw("");
    setConfirmPw("");
  }
  const choosingPassword = mode === "Register" || mode === "Set password";
  const mismatch = choosingPassword && confirmPw.length > 0 && pw !== confirmPw;
  return (
    <section className="panel max-w-md mx-auto">
      {inviteCode && (
        <div className="invite-banner" role="status">
          You have an invitation waiting. Sign in or create an account to preview
          the event and confirm your participation.
        </div>
      )}
      {(mode === "Sign in" || mode === "Register") && (
        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "Sign in"}
            onClick={() => {
              inform("");
              set("Sign in");
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "Register"}
            onClick={() => {
              inform("");
              set("Register");
            }}
          >
            Create an account
          </button>
        </div>
      )}
      <h2>{mode === "Register" ? "Create an account" : mode}</h2>
      {local && (
        <small>
          Local development · Use a test email and a unique test password.
        </small>
      )}
      {notice && <p role="status">{notice}</p>}
      {local && mode === "Set password" && (
        <p>Enter the six-digit code sent to your registered email. Check your spam folder too.
          It expires in 10 minutes. Wait 60 seconds before requesting another.
          Choose a password with 12 to 128 characters.</p>
      )}
      <Form
        key={mode}
        label={mode}
        submit={async (v) => {
          const cleanEmail = (v.email || "").trim();
          if (cleanEmail.length > 254 || !STRICT_EMAIL.test(cleanEmail))
            throw Error("Use a valid email address");
          if (choosingPassword && pw !== confirmPw)
            throw Error("Passwords do not match");
          save(cleanEmail);
          const next = await auth(mode, { ...v, email: cleanEmail });
          if (next === "Done") done();
          else {
            inform(
              mode === "Set password"
                ? "Password updated. Sign in with your new password."
                : mode === "Verify email"
                  ? "Email verified. Sign in to continue."
                  : next === "Verify email" || next === "Set password"
                    ? next === "Set password"
                      ? "If this account exists, check your inbox for a reset code."
                      : "Check your email for a confirmation code."
                    : "",
            );
            set(next);
          }
        }}
      >
        {mode === "Register" && (
          <Field
            name="name"
            label="Display name"
            placeholder="How your group sees you"
            value={displayName}
            autoComplete="name"
            max={40}
            onInput={setDisplayName}
          />
        )}
        <Field
          name="email"
          label="Email"
          placeholder="you@example.com"
          value={email}
          autoComplete="username"
          type="email"
          max={254}
          onInput={save}
        />
        {["Verify email", "Set password"].includes(mode) && (
          <Field
            autoComplete="one-time-code"
            name="code"
            label="Code from your email"
            placeholder="Enter confirmation code"
          />
        )}
        {!["Reset password", "Verify email", "Resend"].includes(mode) && (
          <>
            <PasswordInput
              name="password"
              label="Password"
              autoComplete={
                mode === "Sign in" ? "current-password" : "new-password"
              }
              placeholder={
                mode === "Sign in" ? "Enter your password" : "Choose a password"
              }
              value={pw}
              onInput={setPw}
            />
            {choosingPassword && (
              <>
                <PasswordInput
                  name="confirmPassword"
                  label="Confirm password"
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPw}
                  onInput={setConfirmPw}
                />
                {mismatch && (
                  <span role="alert" className="error">
                    Passwords do not match
                  </span>
                )}
                {!local && (
                  <small>
                    Cloud accounts require upper and lowercase letters, a number,
                    and a symbol.
                  </small>
                )}
              </>
            )}
          </>
        )}
      </Form>
      {mode === "Sign in" ? (
        <button onClick={() => { inform(""); set("Reset password"); }}>
          Forgot password?
        </button>
      ) : (
        <button
          onClick={() => {
            inform("");
            set("Sign in");
          }}
        >
          Back to sign in
        </button>
      )}
      {!local && mode === "Register" && (
        <button onClick={() => set("Verify email")}>
          I have a verification code
        </button>
      )}
      {mode === "Reset password" && (
        <button onClick={() => set("Set password")}>I have a reset code</button>
      )}
      {mode === "Set password" && (
        <button onClick={() => { inform(""); set("Reset password"); }}>
          Request another code
        </button>
      )}
      {mode === "Verify email" && (
        <button
          onClick={() => {
            inform("");
            set("Resend");
          }}
        >
          Resend code
        </button>
      )}
    </section>
  );
}
function ProfileMenu({
  profile,
  avatarId,
  avatarImage,
  onSignOut,
}: {
  profile: { name: string; email: string } | null;
  avatarId: AvatarId;
  avatarImage?: string | null;
  onSignOut: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node))
        setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="profile-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="profile-avatar-btn"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <ProfileAvatar id={avatarId} image={avatarImage} size={40} />
      </button>
      {open && (
        <div className="profile-dropdown" role="menu" aria-label="Account options">
          <div className="profile-dropdown-meta">
            <span className="profile-dropdown-avatar">
              <ProfileAvatar id={avatarId} image={avatarImage} size={36} />
            </span>
            <div>
              <strong className="block">{profile?.name || "Account"}</strong>
              {profile?.email && <small>{profile.email}</small>}
            </div>
          </div>
          <Link
            to="/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            Profile
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void onSignOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function App() {
  const [signed, set] = useState<boolean>(),
    [error, fail] = useState(""),
    [pendingInvite, setPendingInvite] = useState<string | null>(null),
    [theme, setTheme] = useState<"red" | "cream">("red"),
    [avatarOverride, setAvatarOverride] = useState<AvatarId | null>(null),
    [avatarImage, setAvatarImage] = useState<string | null>(null),
    [profileMeta, setProfileMeta] = useState<{
      name: string;
      email: string;
    } | null>(null),
    loc = useLocation(),
    go = useNavigate();
  const activeAvatar: AvatarId =
    avatarOverride ?? pickDefaultAvatar(profileMeta?.email || profileMeta?.name);
  const routeInvite =
    loc.pathname === "/join"
      ? new URLSearchParams(loc.hash.slice(1)).get("code") ||
        new URLSearchParams(loc.search).get("code")
      : null;
  const activeInvite = routeInvite || pendingInvite;
  useEffect(() => {
    if (routeInvite) setPendingInvite(routeInvite);
    if (loc.pathname === "/join" && !loc.hash && loc.search) {
      const qCode = new URLSearchParams(loc.search).get("code");
      if (qCode) go("/join#code=" + encodeURIComponent(qCode), { replace: true });
    }
  }, [loc.pathname, loc.search, loc.hash, routeInvite, go]);
  const [seconds, show] = useState<number | null>(null);
  const manager = useRef<ReturnType<typeof monitor> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!signed) {
      setProfileMeta(null);
      return;
    }
    const instance = monitor(show);
    manager.current = instance;
    api("/me")
      .then((res) => {
        if (res?.profile)
          setProfileMeta({
            name: res.profile.name,
            email: res.profile.email,
          });
      })
      .catch(() => {});
    return () => {
      instance.stop();
      manager.current = null;
    };
  }, [signed]);
  useEffect(() => {
    if (seconds !== null && !dialog.current?.open) dialog.current?.showModal();
  }, [seconds]);
  async function signOut() {
    try {
      await logout();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    authenticated()
      .then(set)
      .catch((e) => {
        fail(e.message);
        set(false);
      });
    const expire = (e: Event) => {
      fail((e as CustomEvent).detail || "");
      show(null);
      go("/login", { replace: true });
      set(false);
    };
    window.addEventListener("expired", expire);
    return () => window.removeEventListener("expired", expire);
  }, []);
  useEffect(() => {
    if (!loc.hash || loc.pathname !== "/") window.scrollTo(0, 0);
  }, [loc]);
  const isHome = loc.pathname === "/";
  const profileMenuNode = signed ? (
    <ProfileMenu
      profile={profileMeta}
      avatarId={activeAvatar}
      avatarImage={avatarImage}
      onSignOut={signOut}
    />
  ) : null;
  const themeToggleBtn = (
    <button
      type="button"
      className="pill"
      onClick={() => setTheme((t) => (t === "red" ? "cream" : "red"))}
    >
      {theme === "red" ? "Switch to cream" : "Switch to red"}
    </button>
  );
  return (
    <div className="app-shell" data-theme={theme}>
      {!isHome && (
        <div className="ambient-backdrop" aria-hidden="true">
          <svg
            className="ambient-map"
            viewBox="0 0 1000 400"
            preserveAspectRatio="xMidYMax slice"
          >
            <path d="M60 140c40-50 130-70 200-40s90 90 40 140-120 60-170 20S30 190 60 140zM380 90c50-40 150-30 200 20s20 110-40 130-140-10-170-60 0-60 10-90zM640 150c60-60 190-50 260 10s30 130-40 150-170 0-210-60 -30-60-10-100z" />
          </svg>
          <Snowfall className="snowfall-inner" />
        </div>
      )}
      {!isHome && (
        <header className="site-header">
          <div className="flex items-center gap-4">
            <Brand />
            {signed && (
              <Link className="pill" to="/dashboard">
                My events
              </Link>
            )}
          </div>
          <div className="flex items-center gap-3 font-bold">
            {themeToggleBtn}
            {profileMenuNode}
          </div>
        </header>
      )}
      {error && (
        <p className="wrap error" role="alert">
          {error}
        </p>
      )}
      {isHome ? (
        <Home
          signed={!!signed}
          profileMenu={profileMenuNode}
          theme={theme}
          onThemeChange={setTheme}
        />
      ) : (
        <main key={loc.pathname + loc.search + loc.hash}>
          {signed === undefined ? (
            <p>Loading…</p>
          ) : !signed ? (
            <Login
              inviteCode={activeInvite}
              done={() => {
                fail("");
                set(true);
                if (activeInvite && loc.pathname !== "/join") {
                  const target = "/join#code=" + encodeURIComponent(activeInvite);
                  setPendingInvite(null);
                  go(target, { replace: true });
                } else if (loc.pathname === "/login") {
                  go("/dashboard");
                }
              }}
            />
          ) : (
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/create" element={<Create />} />
              <Route path="/join" element={<Join />} />
              <Route path="/event/:id" element={<Exchange />} />
              <Route
                path="/profile"
                element={
                  <Profile
                    onSignOut={signOut}
                    onProfileUpdate={setProfileMeta}
                    avatarId={activeAvatar}
                    avatarImage={avatarImage}
                    onAvatarChange={setAvatarOverride}
                    onAvatarImageChange={setAvatarImage}
                  />
                }
              />
              <Route path="*" element={<Navigate replace to="/dashboard" />} />
            </Routes>
          )}
        </main>
      )}
      {signed && seconds !== null && (
        <dialog
          ref={dialog}
          className="panel m-auto max-w-md backdrop:bg-black/50"
          aria-labelledby="timeout-title"
          onCancel={(e) => e.preventDefault()}
        >
          <h2 id="timeout-title">Your session is about to expire</h2>
          <p>
            For your security, you will be logged out after 30 minutes of
            inactivity.
          </p>
          <p role="timer" className="my-5 text-3xl font-bold tabular-nums">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </p>
          <div className="flex flex-wrap gap-4">
            <button
              className="btn dark"
              onClick={() => manager.current?.resume()}
            >
              Continue Session
            </button>
            <button onClick={signOut}>Log Out Now</button>
          </div>
        </dialog>
      )}
      <footer className={isHome ? "home-footer" : undefined}>
        <Brand />
        <span className="footer-sep" aria-hidden="true">
          ·
        </span>
        <small>© {new Date().getFullYear()} Secret Santa, Sorted</small>
      </footer>
    </div>
  );
}
// Keep previously shared query links usable. New invitations use fragments only.
const legacy = new URLSearchParams(location.search).get("code");
if (location.pathname === "/join" && legacy)
  history.replaceState(null, "", "/join#code=" + encodeURIComponent(legacy));
window.addEventListener("pagehide", () => {
  if (root) root.hidden = true;
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  );
