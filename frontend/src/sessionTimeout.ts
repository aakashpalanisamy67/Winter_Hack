import {
  api,
  channel,
  current,
  end,
  idleMessage,
  type Timing,
} from "./service";

// One manager per mounted app. Messages can revoke or prompt a server read only.
export function monitor(show: (seconds: number | null) => void) {
  const generation = current!.generation;
  let deadline = Date.now() + current!.remaining;
  let timer: number,
    stopped = false,
    warning = false,
    sequence = 0,
    applied = 0;
  const root = document.getElementById("root");
  function mask(hidden: boolean) {
    if (root) root.hidden = hidden;
  }
  function tick() {
    clearTimeout(timer);
    const left = deadline - Date.now();
    if (left <= 0) {
      mask(true);
      void verify(false, true);
      return;
    }
    warning = left <= 300000;
    show(warning ? Math.ceil(left / 1000) : null);
    timer = window.setTimeout(
      tick,
      warning ? Math.min(left, 1000) : left - 300000,
    );
  }
  async function verify(active = false, due = false) {
    const id = ++sequence;
    try {
      const result: Timing = await (active
        ? api("/activity", "POST")
        : api("/session", "GET", undefined, due));
      if (stopped || current?.generation !== generation) return;
      if (result.generation !== generation) {
        end("Session changed. Please sign in again.", false);
        return;
      }
      if (active) channel?.postMessage({ type: "check", generation });
      if (id < applied) return;
      applied = id;
      deadline = Date.now() + result.remaining;
      mask(document.hidden);
      tick();
    } catch {
      // A suspended request can abort after a newer deadline check has begun.
      if (id !== sequence) return;
      if (
        !stopped &&
        current?.generation === generation &&
        (due || root?.hidden)
      )
        end(
          due ? idleMessage : "Unable to verify session. Please sign in again.",
          false,
        );
    }
  }
  let lastSent = 0;
  let trailing: number | undefined;
  function activity(e: Event) {
    if (
      e.isTrusted &&
      !warning &&
      !document.hidden &&
      Date.now() < deadline &&
      !(e instanceof KeyboardEvent && e.repeat)
    ) {
      clearTimeout(trailing);
      const send = () => {
        lastSent = Date.now();
        void verify(true);
      };
      // Coalesce bursts while preserving the final interaction.
      if (Date.now() - lastSent >= 1000) send();
      else
        trailing = window.setTimeout(
          send,
          Math.min(1000, 1000 - (Date.now() - lastSent)),
        );
    }
  }
  const inputs = ["click", "keydown", "input", "touchend"];
  function visibility() {
    mask(true);
    if (!document.hidden) void verify(false, Date.now() >= deadline);
  }
  function receive({ data }: MessageEvent) {
    if (data?.type === "changed")
      end("Session changed. Reload to continue.", false);
    else if (data?.generation === generation) {
      if (data.type === "end")
        end(data.message === idleMessage ? idleMessage : "", false);
      else if (data.type === "check" && !document.hidden) void verify();
    }
  }
  channel?.addEventListener("message", receive);
  document.addEventListener("visibilitychange", visibility);
  inputs.forEach((name) => window.addEventListener(name, activity, true));
  tick();
  return {
    resume: () => verify(true),
    stop() {
      stopped = true;
      clearTimeout(trailing);
      clearTimeout(timer);
      mask(false);
      channel?.removeEventListener("message", receive);
      document.removeEventListener("visibilitychange", visibility);
      inputs.forEach((name) =>
        window.removeEventListener(name, activity, true),
      );
    },
  };
}
