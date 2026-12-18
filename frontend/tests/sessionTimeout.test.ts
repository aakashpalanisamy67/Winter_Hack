// @vitest-environment jsdom
import { expect, it, vi, afterEach } from "vitest";
import { authenticated, channel, end, idleMessage } from "../src/service";
import { monitor } from "../src/sessionTimeout";
afterEach(() => {
  end("", false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("warns at 25 minutes, verifies Continue and expires after another 30 minutes", async () => {
  vi.useFakeTimers();
  const valid = { generation: "tab", remaining: 1800000 };
  const fetcher = vi.fn(async () => Response.json(valid));
  vi.stubGlobal("fetch", fetcher);
  await authenticated();
  const show = vi.fn();
  const expired = vi.fn();
  window.addEventListener("expired", expired);
  const manager = monitor(show);
  await vi.advanceTimersByTimeAsync(24 * 60000);
  expect(show).toHaveBeenLastCalledWith(null);
  await vi.advanceTimersByTimeAsync(60000);
  expect(show).toHaveBeenLastCalledWith(300);
  await vi.advanceTimersByTimeAsync(1000);
  expect(show).toHaveBeenLastCalledWith(299);
  await manager.resume();
  expect(fetcher).toHaveBeenLastCalledWith(
    "/api/activity",
    expect.objectContaining({ method: "POST" }),
  );
  expect(show).toHaveBeenLastCalledWith(null);
  await vi.advanceTimersByTimeAsync(1500000);
  expect(show).toHaveBeenLastCalledWith(300);
  fetcher.mockResolvedValueOnce(
    Response.json({ error: "Sign in required" }, { status: 401 }),
  );
  await vi.advanceTimersByTimeAsync(300000);
  expect(expired.mock.calls[0][0].detail).toBe(idleMessage);
  expect(fetcher).toHaveBeenCalledTimes(3);
  manager.stop();
  window.removeEventListener("expired", expired);
});
it("checks other tabs against the server and stops the timer on logout", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(async () =>
    Response.json({ generation: "tab", remaining: 1800000 }),
  );
  vi.stubGlobal("fetch", fetcher);
  await authenticated();
  const listener = vi.spyOn(channel!, "addEventListener");
  const manager = monitor(vi.fn());
  const receive = listener.mock.calls[0][1] as (e: MessageEvent) => void;
  const expired = vi.fn();
  window.addEventListener("expired", expired);
  receive(
    new MessageEvent("message", { data: { type: "check", generation: "tab" } }),
  );
  expect(fetcher).toHaveBeenCalledTimes(2);
  receive(
    new MessageEvent("message", { data: { type: "end", generation: "tab" } }),
  );
  expect(expired).toHaveBeenCalledOnce();
  manager.stop();
  window.removeEventListener("expired", expired);
});
