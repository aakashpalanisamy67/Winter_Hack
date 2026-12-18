// @vitest-environment jsdom
import { vi, expect, it, afterEach } from "vitest";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
vi.mock("aws-amplify/auth/cognito", () => ({
  cognitoUserPoolsTokenProvider: { setKeyValueStorage: vi.fn() },
}));
vi.mock("aws-amplify/utils", () => ({ sharedInMemoryStorage: {} }));

vi.mock("aws-amplify", () => ({ Amplify: { configure: vi.fn() } }));
vi.mock("aws-amplify/auth", () => ({
  signUp: vi.fn(async () => ({ isSignUpComplete: false })),
  confirmSignUp: vi.fn(),
  resetPassword: vi.fn(),
  confirmResetPassword: vi.fn(),
  resendSignUpCode: vi.fn(),
}));
it("uses Amplify for account management and the cookie API for login", async () => {
  vi.stubEnv("VITE_POOL", "pool");
  vi.stubEnv("VITE_CLIENT", "client");
  vi.stubEnv("VITE_API", "https://api.example.org");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ generation: "demo", remaining: 1800000 }),
    ),
  );
  const { auth, authenticated, logout } = await import("../src/service");
  const input = {
    email: "test@example.org",
    password: crypto.randomUUID(),
    code: "123456",
  };
  for (const [mode, next] of Object.entries({
    Register: "Verify email",
    Resend: "Verify email",
    "Verify email": "Sign in",
    "Reset password": "Set password",
    "Set password": "Sign in",
    "Sign in": "Done",
  })) {
    expect(await auth(mode, input)).toBe(next);
  }
  expect(fetch).toHaveBeenCalledWith(
    "https://api.example.org/login",
    expect.objectContaining({ credentials: "include", method: "POST" }),
  );
  expect(sessionStorage.length).toBe(0);
  expect(localStorage.length).toBe(0);
  expect(await authenticated()).toBe(true);
  await logout();
  vi.unstubAllEnvs();
});

it("fails closed for partial cloud configuration", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_CLIENT", "client");
  const { auth, local } = await import("../src/service");
  expect(local).toBe(false);
  await expect(auth("Sign in", {})).rejects.toThrow("Cloud sign-in needs");
  vi.unstubAllEnvs();
});

it("keeps provider diagnostics out of login errors", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_POOL", "pool");
  vi.stubEnv("VITE_CLIENT", "client");
  vi.stubEnv("VITE_API", "https://api.example.org");
  try {
    const { auth } = await import("../src/service");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("internal diagnostic", { status: 503 })),
    );
    await expect(auth("Sign in", {})).rejects.toThrow(
      "Service unavailable. Please try again.",
    );
  } finally {
    vi.unstubAllEnvs();
  }
});
