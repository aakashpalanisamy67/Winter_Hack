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

function Login({ done }: { done: () => void }) {
  const [mode, set] = useState("Sign in"),
    [email, save] = useState(""),
    [notice, inform] = useState("");
  return (
    <section className="panel max-w-md mx-auto">
      <h2>{mode}</h2>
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
          save(v.email);
          const next = await auth(mode, v);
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
        <Field
          name="email"
          label="Email"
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
          />
        )}
        {!["Reset password", "Verify email", "Resend"].includes(mode) && (
          <>
            <Field
              name="password"
              autoComplete={
                mode === "Sign in" ? "current-password" : "new-password"
              }
              type="password"
              label="Password"
              max={128}
              minLength={mode === "Sign in" ? undefined : 12}
            />
            {mode !== "Sign in" && (
              <small>
                {local
                  ? "Use 12–128 characters."
                  : "Use 12–128 characters with upper and lowercase letters, a number and a symbol."}
              </small>
            )}
          </>
        )}
      </Form>
      {mode === "Sign in" ? (
        <>
          <button onClick={() => set("Register")}>Create an account</button>
          {!local && (
            <button onClick={() => set("Reset password")}>
              Forgot password?
            </button>
          )}
        </>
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
    loc = useLocation(),
    go = useNavigate();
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
            <>
              <Link to="/login">Sign In</Link>
              <Link className="btn dark" to="/create">
                Get Started
              </Link>
            </>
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
              done={() => {
                fail("");
                set(true);
                if (loc.pathname === "/login") go("/dashboard");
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
