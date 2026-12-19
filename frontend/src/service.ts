import { Amplify } from "aws-amplify";
import { cognitoUserPoolsTokenProvider } from "aws-amplify/auth/cognito";
import { sharedInMemoryStorage } from "aws-amplify/utils";
import {
  signUp,
  confirmSignUp,
  resetPassword,
  confirmResetPassword,
  resendSignUpCode,
} from "aws-amplify/auth";
const {
  VITE_POOL: userPoolId,
  VITE_CLIENT: userPoolClientId,
  VITE_API,
} = import.meta.env;
export const local =
  import.meta.env.DEV && !userPoolId && !userPoolClientId && !VITE_API;
function checkConfig() {
  if (
    !local &&
    (!userPoolId || !userPoolClientId || !VITE_API?.startsWith("https://"))
  )
    throw Error(
      "Cloud sign-in needs VITE_POOL, VITE_CLIENT and an HTTPS VITE_API.",
    );
}
if (!local && userPoolId && userPoolClientId) {
  Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } });
  cognitoUserPoolsTokenProvider.setKeyValueStorage(sharedInMemoryStorage);
}

// Retire credentials left by the previous tab-storage client.
function clearLegacy() {
  sessionStorage.removeItem("session");
  for (const key of Object.keys(sessionStorage))
    if (
      key.startsWith("CognitoIdentityServiceProvider." + userPoolClientId + ".")
    )
      sessionStorage.removeItem(key);
}
clearLegacy();
export type Timing = { remaining: number; generation: string };
export let current: Timing | undefined;
let epoch = 0;
export const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("sorted-session")
    : null;
export const idleMessage =
  "Your session expired due to inactivity. Please sign in again.";
export function end(message = "", broadcast = true) {
  const generation = current?.generation;
  current = undefined;
  epoch++;
  clearLegacy();
  sessionStorage.removeItem("pendingCreate");
  if (broadcast && generation)
    channel?.postMessage({ type: "end", generation, message });
  window.dispatchEvent(new CustomEvent("expired", { detail: message }));
}
export async function authenticated() {
  try {
    current = await api("/session");
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return false;
    throw e;
  }
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api(
  path: string,
  method = "GET",
  body?: object,
  idleDeadlineReached = false,
) {
  checkConfig();
  const login = ["/register", "/login"].includes(path);
  const started = epoch;
  const res = await fetch((local ? "/api" : VITE_API) + path, {
    method,
    credentials: "include",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
    headers: {
      "Content-Type": "application/json",
      "X-Sorted": "1",
      ...(!login && current ? { "X-Generation": current.generation } : {}),
    },
    body: JSON.stringify(body),
  }).catch(() => {
    throw Error(
      method === "GET"
        ? "Connection interrupted. Please retry."
        : "No confirmation received. Check your changes before retrying.",
    );
  });

  const data = await res.json().catch(() => null);
  if (started !== epoch) throw new ApiError(401, "Session ended");
  if (
    !login &&
    path !== "/logout" &&
    (res.status === 401 ||
      (res.status === 409 && data?.error === "Session changed"))
  ) {
    if (path !== "/session" || current)
      end(
        data?.error === "Session expired" ||
          (idleDeadlineReached && res.status === 401)
          ? idleMessage
          : "Your session ended. Please sign in again.",
      );
  }
  if (!res.ok || !data)
    throw new ApiError(
      res.status,
      data?.error || data?.message || "Service unavailable. Please try again.",
    );
  return data;
}
// Remember only an opaque retry key. Never persist event contents.
export async function createEvent(values: Record<string, string>) {
  const requestId =
    sessionStorage.getItem("pendingCreate") ||
    crypto.randomUUID().replaceAll("-", "");
  sessionStorage.setItem("pendingCreate", requestId);
  try {
    const event = await api("/events", "POST", { ...values, requestId });
    sessionStorage.removeItem("pendingCreate");
    return event.id;
  } catch (error) {
    if (error instanceof ApiError && [400, 409, 413].includes(error.status))
      sessionStorage.removeItem("pendingCreate");
    throw error;
  }
}
export async function logout() {
  try {
    await api("/logout", "POST");
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401))
      throw Error(
        "Signed out of this tab. Server revocation could not be confirmed.",
      );
  } finally {
    end();
  }
}
export async function auth(
  mode: string,
  {
    email: username,
    password,
    code: confirmationCode,
    name,
  }: Record<string, string>,
) {
  checkConfig();

  if (local && mode === "Reset password") {
    await api("/auth/forgot-password", "POST", { email: username });
    return "Set password";
  }
  if (local && mode === "Set password") {
    await api("/auth/reset-password", "POST", {
      email: username, code: confirmationCode.trim(), password,
    });
    return "Sign in";
  }
  if (local || mode === "Sign in") {
    try {
      current = await api(
        mode === "Register" ? "/register" : "/login",
        "POST",
        { email: username, password },
      );
      if (mode === "Register" && name?.trim()) {
        await api("/me", "PATCH", {
          name: name.trim(),
          preferences: "",
          revision: 0,
        });
      }
      channel?.postMessage({ type: "changed" });
      return "Done";
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.status === 403 &&
        e.message === "Verify email"
      )
        return "Verify email";
      throw e;
    }
  }
  try {
    switch (mode) {
      case "Register":
        return (
          await signUp({
            username,
            password,
            options: {
              userAttributes: {
                email: username,
                ...(name?.trim() ? { name: name.trim() } : {}),
              },
            },
          })
        ).isSignUpComplete
          ? "Sign in"
          : "Verify email";
      case "Verify email":
        await confirmSignUp({ username, confirmationCode });
        return "Sign in";
      case "Resend":
        await resendSignUpCode({ username });
        return "Verify email";
      case "Reset password":
        await resetPassword({ username });
        return "Set password";
      case "Set password":
        await confirmResetPassword({
          username,
          confirmationCode,
          newPassword: password,
        });
        return "Sign in";
      default:
        throw Error("Unknown step");
    }
  } catch (error) {
    const messages: Record<string, string> = {
      NotAuthorizedException: "Check your email address and password.",
      UserNotFoundException: "Check your email address and password.",
      UsernameExistsException:
        "Unable to register. Try signing in or resetting your password.",
      LimitExceededException: "Too many attempts. Try again later.",
      TooManyRequestsException: "Too many attempts. Try again later.",
      CodeMismatchException: "Check the code in your email.",
      ExpiredCodeException: "That code has expired. Request another code.",
      InvalidPasswordException:
        "Choose a password that meets all the requirements.",
    };
    const name = error instanceof Error ? error.name : "";
    throw Error(
      Object.hasOwn(messages, name)
        ? messages[name]
        : "Could not complete authentication. Check your details and try again.",
    );
  }
}
