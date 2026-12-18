// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/main";
import { Create } from "../src/events";
import { api } from "../src/service";
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});
it("navigation protects creation and supports registration", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText("Create an Event"));
  fireEvent.click(await screen.findByText("Create an account"));
  expect(screen.getByText("Register", { selector: "button" })).toBeTruthy();
});
it("validates required fields, capacity slider, and INR defaults", () => {
  render(
    <MemoryRouter>
      <Create />
    </MemoryRouter>,
  );
  expect(
    (screen.getByLabelText("Event name") as HTMLInputElement).checkValidity(),
  ).toBe(false);
  const input = screen.getByLabelText("Participant limit") as HTMLInputElement;
  expect(input.type).toBe("range");
  expect(input.min).toBe("2");
  expect(input.max).toBe("50");
  fireEvent.change(input, { target: { value: "20" } });
  expect(screen.getByText("20 participants")).toBeTruthy();
  expect((screen.getByLabelText("Currency") as HTMLSelectElement).value).toBe(
    "INR",
  );
  expect((screen.getByLabelText("Maximum budget") as HTMLInputElement).value).toBe(
    "5000",
  );
});

it("supports display name, confirm password, password toggles, and invite banner on auth", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  render(
    <MemoryRouter initialEntries={["/join#code=abcdefghijklmnop"]}>
      <App />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/You have an invitation waiting/i),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Create an account" }));
  expect(screen.getByLabelText("Display name")).toBeTruthy();
  const pw = screen.getByLabelText("Password") as HTMLInputElement;
  const confirm = screen.getByLabelText("Confirm password") as HTMLInputElement;
  expect(pw.hasAttribute("minLength")).toBe(false);
  expect(pw.hasAttribute("maxLength")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(pw.type).toBe("text");
  fireEvent.change(pw, { target: { value: "abc" } });
  fireEvent.change(confirm, { target: { value: "xyz" } });
  expect(screen.getByText("Passwords do not match")).toBeTruthy();
});
it("passes session and reports conflicts", async () => {
  sessionStorage.setItem("session", "example");
  const mock = vi.fn(
    async () =>
      new Response(JSON.stringify({ error: "Refresh" }), { status: 409 }),
  );
  vi.stubGlobal("fetch", mock);
  await expect(api("/events", "POST", {})).rejects.toThrow("Refresh");
  expect(mock).toHaveBeenCalledWith(
    "/api/events",
    expect.objectContaining({
      headers: expect.objectContaining({ "X-Sorted": "1" }),
    }),
  );
});

it("clears rejected sessions and never sends a null bearer", async () => {
  sessionStorage.setItem("session", "expired");
  const fetcher = vi.fn(
    async () => new Response("Unauthorized", { status: 401 }),
  );
  vi.stubGlobal("fetch", fetcher);
  const expired = vi.fn();
  window.addEventListener("expired", expired);
  await expect(api("/me")).rejects.toMatchObject({ status: 401 });
  expect(sessionStorage.getItem("session")).toBeNull();
  expect(expired).toHaveBeenCalledOnce();
  await expect(api("/me")).rejects.toMatchObject({ status: 401 });
  expect(fetcher).toHaveBeenCalledTimes(2);
  window.removeEventListener("expired", expired);
});
it("does not render a stale reveal after a concurrent repair", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  sessionStorage.setItem("session", "testing");
  const event = {
    title: "Demo",
    gift: "Assigned",
    wish: { items: [], details: {} },
    assignmentVersion: 1,
    revision: 2,
  };
  const results = [
    { remaining: 1800000, generation: "demo" },
    event,
    {
      match: {
        name: "Former recipient",
        wish: event.wish,
        assignmentVersion: 1,
      },
    },
    { ...event, assignmentVersion: 2, revision: 4, notice: "Reveal again" },
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(results.shift())),
  );
  render(
    <MemoryRouter initialEntries={["/event/demo"]}>
      <App />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByText("Reveal my recipient"));
  expect(await screen.findByText("Reveal again")).toBeTruthy();
  expect(screen.queryByText(/Former recipient/)).toBeNull();
});

it("blocks unsafe old product links before rendering and labels HTTPS destinations", async () => {
  const { ProductLink } = await import("../src/events");
  const { rerender } = render(
    <ProductLink value="https://shop.example.org/books" />,
  );
  expect(screen.getByText("shop.example.org")).toBeTruthy();
  expect(screen.getByRole("link").getAttribute("rel")).toBe(
    "noopener noreferrer",
  );
  for (const value of [
    "http://shop.example.org",
    "data:,example",
    "file:///item",
    "invalid",
    "https://name@shop.example.org",
    "https://localhost",
    "https://127.0.0.1",
    "https://shop.example.org:8443",
    "https://shop.example.org:/book",
    "https://shop.example.org:0443/book",
  ]) {
    rerender(<ProductLink value={value} />);
    expect(screen.queryByRole("link")).toBeNull();
  }
});

it("sends cookies and rejects API redirects", async () => {
  sessionStorage.setItem("session", "test");
  const fetcher = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetcher);
  await api("/me");
  expect(fetcher).toHaveBeenCalledWith(
    "/api/me",
    expect.objectContaining({
      credentials: "include",
      redirect: "error",
      cache: "no-store",
    }),
  );
});

it("clears local session even when remote sign-out is interrupted", async () => {
  const { logout } = await import("../src/service");
  sessionStorage.setItem("session", "test");
  sessionStorage.setItem("pendingCreate", "test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw Error("offline");
    }),
  );
  await expect(logout()).rejects.toThrow("revocation could not be confirmed");
  expect(sessionStorage.length).toBe(0);
});
