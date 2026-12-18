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
import { auth, authenticated, logout, local } from "./service";
import { Form, Field, Dashboard, Create, Join, Exchange } from "./events";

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
  return (
    <label>
      {label}
      <span className="required" aria-hidden="true" />
      <div className="pw-wrap">
        <input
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
          className="pw-toggle"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </label>
  );
}

function Login({
  done,
  inviteCode,
}: {
  done: () => void;
  inviteCode?: string | null;
}) {
  const [mode, set] = useState("Sign in"),
    [email, save] = useState(""),
    [displayName, setDisplayName] = useState(""),
    [pw, setPw] = useState(""),
    [confirmPw, setConfirmPw] = useState(""),
    [notice, inform] = useState("");
  const mismatch = mode === "Register" && confirmPw.length > 0 && pw !== confirmPw;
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
      <Form
        key={mode}
        label={mode}
        submit={async (v) => {
          const cleanEmail = (v.email || "").trim();
          if (cleanEmail.length > 254 || !STRICT_EMAIL.test(cleanEmail))
            throw Error("Use a valid email address");
          if (mode === "Register" && pw !== confirmPw)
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
                    ? "Check your email for a confirmation code."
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
            {mode === "Register" && (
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
        !local && (
          <button onClick={() => set("Reset password")}>
            Forgot password?
          </button>
        )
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
      {!local && mode === "Reset password" && (
        <button onClick={() => set("Set password")}>I have a reset code</button>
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
export function App() {
  const [signed, set] = useState<boolean>(),
    [error, fail] = useState(""),
    [pendingInvite, setPendingInvite] = useState<string | null>(null),
    loc = useLocation(),
    go = useNavigate();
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
    if (!signed) return;
    const instance = monitor(show);
    manager.current = instance;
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
  return (
    <>
      <header>
        <Brand />
        {loc.pathname === "/" && (
          <nav>
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#privacy">Privacy</a>
          </nav>
        )}
        <div className="flex items-center gap-5 font-bold">
          {signed ? (
            <>
              <Link to="/dashboard">My events</Link>
              <button onClick={signOut}>Sign out</button>
            </>
          ) : (
            loc.pathname === "/" && (
              <>
                <Link to="/login">Sign In</Link>
                <Link className="btn dark" to="/create">
                  Get Started
                </Link>
              </>
            )
          )}
        </div>
      </header>
      {error && (
        <p className="wrap error" role="alert">
          {error}
        </p>
      )}
      {loc.pathname === "/" ? (
        <Home />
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
      <footer>
        <Brand />
        <small>© {new Date().getFullYear()} Secret Santa, Sorted</small>
      </footer>
    </>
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
