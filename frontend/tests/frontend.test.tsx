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
  expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Join" })).toBeTruthy();
  fireEvent.click(screen.getByText("Create Secret Santa"));
  fireEvent.click(await screen.findByText("Create an account"));
  expect(screen.getByText("Register", { selector: "button" })).toBeTruthy();
});

it("supports santa-hero red/cream toggle, 3D model-viewer without 2D fallback, and real route links", () => {
  vi.stubGlobal("scrollTo", vi.fn());
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  const shell = document.querySelector(".santa-hero-shell");
  expect(shell?.getAttribute("data-theme")).toBe("red");
  fireEvent.click(screen.getByRole("button", { name: "Switch to cream" }));
  expect(shell?.getAttribute("data-theme")).toBe("cream");
  expect(screen.getByRole("button", { name: "Switch to red" })).toBeTruthy();

  expect(document.querySelector('img[src="/santa.svg"]')).toBeNull();
  const viewer = document.querySelector("model-viewer");
  expect(viewer?.getAttribute("src")).toBe("/santa.glb");
  expect(viewer?.getAttribute("alt")).toBe("3D Santa");
  expect(
    screen.getByRole("link", { name: "Invite friends" }).getAttribute("href"),
  ).toBe("/join");
  expect(
    screen.getByRole("link", { name: /Gift/i }).getAttribute("href"),
  ).toBe("/create");
});

it("renders top-right profile menu with silhouette avatar, swaps avatar on /profile, and signs out from menu", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  const profilePayload = {
    events: [{ id: "e1", admin: true, status: "Open" }],
    profile: { name: "Alex", email: "alex@e.org", preferences: "", revision: 1 },
    next: null,
  };
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/session"))
      return Response.json({ remaining: 1800000, generation: "d" });
    if (url.endsWith("/me") && (!init?.method || init.method === "GET"))
      return Response.json(profilePayload);
    if (url.endsWith("/me") && init?.method === "PATCH")
      return Response.json({ ...profilePayload.profile, name: "Alex Updated" });
    if (url.endsWith("/logout")) return Response.json({});
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetcher);

  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  const avatar = await screen.findByRole("button", { name: "Account menu" });
  expect(avatar.closest("header")?.lastElementChild?.contains(avatar)).toBe(true);
  expect(avatar.querySelector("svg.avatar-svg")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Sign out" })).toBeNull();

  fireEvent.click(avatar);
  expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Profile" }));

  const nameInput = (await screen.findByLabelText(
    "Display name",
  )) as HTMLInputElement;
  fireEvent.click(screen.getByRole("button", { name: "Pine tree silhouette" }));
  expect(
    avatar.querySelector('svg[aria-label="Pine tree silhouette"]'),
  ).toBeTruthy();

  fireEvent.change(nameInput, { target: { value: "Alex Updated" } });
  fireEvent.click(screen.getByRole("button", { name: "Update profile" }));
  expect(await screen.findByText("Profile updated")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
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
  expect(
    (screen.getByLabelText("Maximum budget") as HTMLInputElement).value,
  ).toBe("15000");
  const maxInput = screen.getByLabelText("Maximum budget") as HTMLInputElement;
  fireEvent.change(maxInput, { target: { value: "15000" } });
  expect(maxInput.checkValidity()).toBe(true);
  fireEvent.change(maxInput, { target: { value: "15001" } });
  expect(maxInput.checkValidity()).toBe(false);
});

it("supports display name, confirm password, animated SVG eye toggle, and invite banner on auth", async () => {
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
  const toggleBtn = screen.getAllByRole("button", { name: "Show password" })[0];
  expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");
  expect(toggleBtn.querySelector("svg.eye-icon")).toBeTruthy();
  fireEvent.click(toggleBtn);
  expect(pw.type).toBe("text");
  expect(
    screen
      .getByRole("button", { name: "Hide password" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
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
  let revealed = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/session"))
        return Response.json({ remaining: 1800000, generation: "demo" });
      if (url.endsWith("/me"))
        return Response.json({
          events: [],
          profile: { name: "Alex", email: "a@e.org", preferences: "", revision: 1 },
          next: null,
        });
      if (url.endsWith("/reveal")) {
        revealed = true;
        return Response.json({
          match: {
            name: "Former recipient",
            wish: event.wish,
            assignmentVersion: 1,
          },
        });
      }
      return Response.json(
        revealed
          ? { ...event, assignmentVersion: 2, revision: 4, notice: "Reveal again" }
          : event,
      );
    }),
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

it("renders dashboard progress, contextual actions, and festive empty state", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  let empty = false;
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith("/session"))
      return Response.json({ remaining: 1800000, generation: "d" });
    return Response.json({
      events: empty
        ? []
        : [
            {
              id: "ev1",
              title: "Office Santa",
              description: "",
              minimum: "0",
              maximum: "5000",
              currency: "INR",
              capacity: "10",
              deadline: "2099-12-01",
              date: "2099-12-24",
              count: 4,
              status: "Open",
              admin: true,
              gift: "",
              notice: "",
            },
          ],
      profile: { name: "Alex", email: "a@e.org", preferences: "", revision: 1 },
      next: null,
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const { unmount } = render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByText("4 / 10 joined")).toBeTruthy();
  expect(screen.getByText("Draw names")).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Create an Event" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Join an Event" })).toBeTruthy();
  expect(screen.queryByText(/My profile/i)).toBeNull();
  unmount();

  empty = true;
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByText("No gift exchanges yet")).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Create an Event" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Enter Invite Code" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Join an Event" })).toBeNull();
});

it("renders stage stepper, local QR, WhatsApp share link, Santa preview, and reveal privacy blur", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  const openEvent = {
    id: "ev1",
    owner: "u1",
    title: "Winter Exchange",
    description: "",
    minimum: "500",
    maximum: "2000",
    currency: "INR",
    capacity: "10",
    deadline: "2099-12-01",
    date: "2099-12-24",
    code: "abcdefghijklmnop",
    count: 2,
    status: "Open",
    notice: "",
    gift: "",
    revision: 1,
    admin: true,
    people: [{ id: "u1", name: "Alex" }],
    rules: [],
    summary: {},
    wish: { items: [], details: {} },
    assignmentVersion: 0,
  };
  const drawnEvent = {
    ...openEvent,
    count: 3,
    status: "Drawn",
    gift: "Assigned",
    assignmentVersion: 1,
  };
  let useDrawn = false;
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith("/session"))
      return Response.json({ remaining: 1800000, generation: "d" });
    if (url.endsWith("/me"))
      return Response.json({
        events: [],
        profile: { name: "Alex", email: "a@e.org", preferences: "", revision: 1 },
        next: null,
      });
    if (url.endsWith("/reveal"))
      return Response.json({
        match: {
          name: "Sam",
          wish: { items: [], details: {} },
          assignmentVersion: 1,
        },
      });
    return Response.json(useDrawn ? drawnEvent : openEvent);
  });
  vi.stubGlobal("fetch", fetcher);

  const { unmount } = render(
    <MemoryRouter initialEntries={["/event/ev1"]}>
      <App />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(
      "Need at least 3 participants before names can be drawn",
    ),
  ).toBeTruthy();
  expect(await screen.findByLabelText("Event invitation QR code")).toBeTruthy();
  const wa = screen.getByRole("link", { name: "Share on WhatsApp" });
  expect(wa.getAttribute("href")).toContain("https://wa.me/?text=");
  expect(wa.getAttribute("href")).toContain("Winter%20Exchange");

  fireEvent.click(screen.getByText("Preview what my Santa sees"));
  expect(
    screen.getByText(/Your wishlist is empty right now/i),
  ).toBeTruthy();
  unmount();

  useDrawn = true;
  render(
    <MemoryRouter initialEntries={["/event/ev1"]}>
      <App />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByText("Reveal my recipient"));
  expect(await screen.findByText("You’re giving to Sam")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Privacy blur" }));
  expect(screen.getByRole("button", { name: "Show recipient details" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Hide recipient" }));
  expect(screen.queryByText("You’re giving to Sam")).toBeNull();
});

it("supports profile photo upload, validation, and removal on /profile", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  const profilePayload = {
    events: [],
    profile: { name: "Alex", email: "alex@e.org", preferences: "", revision: 1 },
    next: null,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/session"))
        return Response.json({ remaining: 1800000, generation: "d" });
      return Response.json(profilePayload);
    }),
  );

  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <App />
    </MemoryRouter>,
  );

  const fileInput = (await screen.findByLabelText(
    "Upload photo file",
  )) as HTMLInputElement;
  const badFile = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
  fireEvent.change(fileInput, { target: { files: [badFile] } });
  expect(
    await screen.findByText("Please choose a PNG, JPG, or WebP image."),
  ).toBeTruthy();

  const goodFile = new File(["pngbytes"], "avatar.png", { type: "image/png" });
  fireEvent.change(fileInput, { target: { files: [goodFile] } });
  const imgs = await screen.findAllByAltText("Profile picture");
  expect(imgs.length).toBeGreaterThanOrEqual(2);

  fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
  expect(screen.queryByAltText("Profile picture")).toBeNull();
  const avatarBtn = screen.getByRole("button", { name: "Account menu" });
  expect(avatarBtn.querySelector("svg.avatar-svg")).toBeTruthy();
});
