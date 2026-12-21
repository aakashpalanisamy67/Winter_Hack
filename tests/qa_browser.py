"""Full loopback QA. Use a separate SORTED_DB, never a production site."""

import json, os, sqlite3, secrets
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

site = os.environ["SITE"]
assert urlsplit(site).hostname in ("localhost", "127.0.0.1")
db_path = Path(os.environ["SORTED_DB"]).resolve()
out = Path(os.getenv("QA_OUTPUT", "qa-output"))
out.mkdir(exist_ok=True, parents=True)
sizes = [
    (1920, 1080),
    (1440, 900),
    (1366, 768),
    (1024, 768),
    (768, 1024),
    (430, 932),
    (390, 844),
    (375, 812),
    (320, 568),
]
product = "https://shop.example.org/book"
errors = []
layouts = {}
a11y = {}
timings = []
shifts = {}
active = None
stage = "start"


def snapshot(p, label):
    p.screenshot(
        path=out / (label + ".png"),
        mask=[
            p.locator(
                "input, textarea, main article, main .notice,main strong,main h3,main small,main p"
            )
        ],
        timeout=5000,
    )


def check(p, label, axe=True):
    global stage, active
    stage = label
    active = p
    p.evaluate("document.fonts.ready")
    p.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
    layouts[label] = []
    for w, h in sizes:
        p.set_viewport_size({"width": w, "height": h})
        diff = p.evaluate(
            """() => {
        const root=document.documentElement, dialog=document.querySelector("dialog[open]");
        let controls=[...(dialog||document).querySelectorAll("button,input,select,a,summary,textarea")].filter(x=>x.getClientRects().length);
        return Math.ceil(Math.max(0,root.scrollWidth-innerWidth,...controls.map(x=>{let b=x.getBoundingClientRect();return Math.max(-b.left,b.right-innerWidth)}))) }"""
        )
        if diff > 1 or p.evaluate(
            "Array.from(document.images).some(x=>!x.complete||!x.naturalWidth)"
        ):
            layouts[label].append([w, diff])
            snapshot(p, label + str(w))
    if axe:
        if not p.evaluate("!!window.axe"):
            p.add_script_tag(path="frontend/node_modules/axe-core/axe.min.js")
        a11y[label] = p.evaluate(
            """async()=> (await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target])"""
        )
    shifts[label] = p.evaluate("window.shiftTotal")
    if label == "home":
        p.screenshot(path=out / "mobile.png", full_page=True)
    if label == "create":
        p.screenshot(path=out / "create-mobile.png", full_page=True)
    p.set_viewport_size({"width": 1440, "height": 900})
    if label in ("login", "create"):
        p.screenshot(path=out / (label + ".png"), full_page=True)
    if label == "profile":
        p.locator("summary").click()
        p.screenshot(path=out / "dashboard.png", mask=[p.locator("summary")])
        p.locator("summary").click()
    print(label, layouts[label], a11y.get(label), flush=True)


def click(p, label):
    global active
    active = p
    p.get_by_text(label, exact=True).first.click()


def visible(p, label):
    expect(p.get_by_text(label, exact=True).first).to_be_visible()


def fill(p, label, value):
    p.get_by_label(label, exact=True).fill(value)


def confirm(p, label):
    click(p, label)
    p.locator("dialog[open]").get_by_text("Confirm").click()


def event():
    row = db.execute(
        "select body from records where p=? and s='D'", ("E" + eid,)
    ).fetchone()
    return json.loads(row[0])


def valid(e):
    assert set(e["pairs"].keys()) == set(e["members"]) == set(e["pairs"].values())
    assert all(
        a != b and [a, b] not in e["rules"].values() for a, b in e["pairs"].items()
    )


def responses(r):
    if "/api/" in r.url:
        assert r.headers.get("cache-control") == "no-store"
        assert "/invites/" not in r.url or r.url.endswith("/invites/preview")
        timings.append((r.request.method, r.status))


def newpage():
    p = browser.new_page(
        reduced_motion="reduce", viewport={"width": 1440, "height": 900}
    )
    p.set_default_timeout(9000)
    p.on("pageerror", lambda _: errors.append("pageerror"))
    p.on(
        "console",
        lambda msg: (
            errors.append("console")
            if msg.type == "error"
            and not msg.text.startswith("Failed to load resource:")
            else None
        ),
    )
    p.on("response", responses)
    p.context.route(
        product,
        lambda r: r.fulfill(
            status=200, content_type="text/plain", body="Local navigation fixture"
        ),
    )
    p.add_init_script(
        """window.shiftTotal=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.shiftTotal+=e.value})).observe({type:"layout-shift",buffered:true})"""
    )
    return p


def signup(p, i):
    click(p, "Create an account")
    if not i:
        check(p, "registration")
    fill(p, "Display name", names[i])
    fill(p, "Email", names[i] + "@example.org")
    p.get_by_label("Password", exact=True).fill(password)
    p.get_by_label("Confirm password", exact=True).fill(password)
    p.locator("form button.btn").click()


def fresh(p):
    click(p, "Refresh event")
    visible(p, "Refresh event")


def run():
    global eid, active, stage, db
    a = newpage()
    active = a
    a.goto(site, wait_until="networkidle")
    load = a.evaluate("performance.getEntriesByType('navigation')[0].loadEventEnd")
    check(a, "home")
    a.screenshot(path=out / "desktop.png")
    a.keyboard.press("Tab")
    assert a.evaluate(
        'document.activeElement.matches("nav .logo") && getComputedStyle(document.activeElement).outlineStyle!="none"'
    )
    a.locator("nav .pill").first.click()
    visible(a, "Create an account")
    check(a, "login")
    a.locator("footer a").click()
    click(a, "Log in")
    signup(a, 0)
    visible(a, "My exchanges")
    check(a, "empty-dashboard")
    expect(a.get_by_role("button", name="Sign out")).to_have_count(0)
    a.get_by_role("button", name="Account menu").click()
    a.get_by_role("menuitem", name="Sign out").click()
    visible(a, "Create an account")
    fill(a, "Email", names[0] + "@example.org")
    a.get_by_label("Password", exact=True).fill(password)
    a.locator("form button.btn").click()
    click(a, "Create an Event")
    visible(a, "Create an event")
    check(a, "create")
    fill(a, "Event name", "Test <b> & 🎄")
    fill(a, "Registration deadline (UTC)", "2098-01-01")
    fill(a, "Gift exchange date", "2098-12-24")
    a.get_by_label("Currency").select_option("EUR")
    fill(a, "Minimum budget", "250")
    click(a, "Create event")
    visible(a, "Minimum budget cannot exceed maximum budget")
    fill(a, "Minimum budget", "12.50")
    click(a, "Create event")
    visible(a, "Invite friends")
    db = sqlite3.connect(db_path.as_uri() + "?mode=ro", uri=True)
    eid = a.url.split("/")[-1]
    assert (
        event()["info"]["currency"] == "EUR" and event()["info"]["minimum"] == "12.50"
    )
    assert not a.locator("main h2 b").count()
    a.context.grant_permissions(["clipboard-read", "clipboard-write"])
    click(a, "Copy link")
    visible(a, "Link copied")
    invite = a.evaluate("navigator.clipboard.readText()")
    assert invite == a.get_by_label("Invitation link").input_value()
    assert "/join#code=" in invite
    click(a, "Edit event")
    check(a, "edit")
    click(a, "Edit event")
    members = [a]
    for i in range(1, 11):
        p = newpage()
        members.append(p)
        p.goto(invite if i % 2 else site + "/login")
        signup(p, i)
        if i % 2 == 0:
            click(p, "Enter Invite Code")
            if i == 2:
                check(p, "join")
            fill(p, "Invitation code", invite.split("=")[1])
            click(p, "View event")
        visible(p, "Confirm participation")
        if i == 1:
            check(p, "preview")
        click(p, "Confirm participation")
        visible(p, "Participant · Confirmed")
        if i == 1:
            p.goto(invite)
            click(p, "Confirm participation")
            visible(p, "Already joined")
            p.goto(a.url)
            visible(p, "Participant · Confirmed")
            check(p, "participant")
    print("11 enrolled", flush=True)
    for i, p in enumerate(members):
        fresh(p)
        click(p, "My wishlist")
        click(p, "+ Add gift idea")
        if i == 0:
            click(p, "Remove idea")
            click(p, "+ Add gift idea")
            check(p, "wishlist")
        fill(p, "Gift name", "idea" + str(i))
        fill(p, "Product URL", product)
        fill(p, "Category", "Books")
        p.get_by_label("Estimated price", exact=False).fill("15.50")
        fill(p, "Personal interests", "Art")
        click(p, "Save wishlist")
        visible(p, "Wishlist saved")
        if not i:
            fill(p, "Gift name", "edited")
            click(p, "Save wishlist")
            visible(p, "Wishlist saved")
    fresh(a)
    visible(a, "Participants (11)")
    check(a, "roster")
    a.get_by_label("Apply rule").select_option("Both ways")
    click(a, "Add restriction")
    visible(a, "Restriction added")
    click(a, "Close registration")
    check(a, "modal")
    expect(a.get_by_role("dialog", name="Close registration")).to_be_visible()
    a.keyboard.press("Escape")
    assert not a.locator("dialog[open]").count()
    confirm(a, "Close registration")
    visible(a, "Reopen registration")
    confirm(a, "Draw names")
    visible(a, "Reveal my recipient")
    valid(event())
    assert event()["version"] == 1

    def leave():
        p = members.pop()
        fresh(p)
        confirm(p, "Leave event")
        visible(p, "My exchanges")
        p.close()
        valid(event())

    leave()
    assert (
        len(event()["members"]) == 10
        and event()["version"] == 2
        and not event().get("everRevealed")
    )
    seen = set()
    for i, p in enumerate(members):
        fresh(p)
        click(p, "Reveal my recipient")
        visible(p, "Hide recipient")
        recipient = names.index(p.locator("main h3").nth(1).inner_text().split()[-1])
        assert i != recipient and {i, recipient} != {0, 1} and recipient not in seen
        seen.add(recipient)
        assert p.locator("main section article").count() == 1
        visible(p, "idea" + str(recipient) if recipient else "edited")
        if i == 1:
            check(p, "reveal")
            visible(p, "shop.example.org")
            assert p.evaluate("!sessionStorage.length && !localStorage.length")
            assert p.evaluate(
                "performance.getEntriesByType('resource').every(x=>!x.name.includes('shop.example.org'))"
            )
            with p.expect_popup() as popup:
                click(p, "View product ↗")
            popup.value.wait_for_load_state()
            assert popup.value.url == product and popup.value.evaluate(
                "window.opener===null && !document.referrer"
            )
            popup.value.close()
            click(p, "Hide recipient")
            visible(p, "Reveal my recipient")
    assert len(seen) == 10
    print("10 private reveals", flush=True)
    fresh(a)
    assert not a.get_by_text("Hide recipient").count()
    for status in ["Assigned", "Preparing", "Ready", "Sent", "Received"]:
        a.get_by_label("My outgoing gift").select_option(status)
        click(a, "Update gift")
        visible(a, "Gift status updated")
        assert event()["members"][event()["owner"]]["gift"] == status
    for _ in range(2):
        before = event()
        leave()
        after = event()
        assert after["version"] == before["version"] + 1
        for k, b in after["pairs"].items():
            if b == before["pairs"][k]:
                assert after["members"][k] == before["members"][k]
            else:
                assert (
                    after["members"][k]["notice"]
                    and after["members"][k]["gift"] == "Assigned"
                )
    fresh(a)
    confirm(a, "Complete event")
    visible(a, "My outgoing gift · " + event()["members"][event()["owner"]]["gift"])
    click(a, "My wishlist")
    check(a, "complete")
    click(a, "← My exchanges")
    visible(a, "My exchanges")
    a.locator("summary").click()
    check(a, "profile")
    expect(a.locator("main a.panel")).to_have_count(1)
    logs = [
        json.loads(r[0])
        for r in db.execute(
            "select body from records where p=? and s like 'A%'", ("E" + eid,)
        )
    ]
    assert sorted(row["revision"] for row in logs) == list(
        range(1, event()["revision"] + 1)
    )
    assert sum(row["action"] == ["POST", "dropout"] for row in logs) == 3
    assert event()["status"] == "Complete"
    a.goto(site + "/event/" + "0" * 24)
    visible(a, "Retry")
    click(a, "Retry")
    visible(a, "Retry")
    check(a, "error")
    a.goto(site + "/no-such-page")
    visible(a, "My exchanges")
    assert a.url.endswith("/dashboard")
    summary = dict(
        layouts=layouts,
        axe=a11y,
        shifts=shifts,
        errors=errors,
        api_requests=len(timings),
        http_errors=[x[1] for x in timings if x[1] >= 400],
        load_ms=load,
        audit_rows=len(logs),
    )
    (out / "browser.json").write_text(json.dumps(summary, indent=2))
    assert not any(layouts.values()) and not errors and not any(a11y.values())
    print("PASS", len(logs), "audit rows")


names = ["qa" + secrets.token_hex(5) for _ in range(11)]
password = secrets.token_urlsafe(18) + "Aa9!"
with sync_playwright() as driver:
    browser = driver.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    try:
        run()
    except Exception:
        if active and not active.is_closed():
            snapshot(active, "failure-" + stage)
        raise
    finally:
        browser.close()
