"""Negative form paths in an isolated local browser session."""

import os, secrets
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

url = os.environ["SITE"]
assert urlsplit(url).hostname in ("localhost", "127.0.0.1")
out = Path(os.environ["QA_OUTPUT"])
out.mkdir(exist_ok=True, parents=True)
email = secrets.token_hex(6) + "@example.org"
password = secrets.token_urlsafe(15) + "Aa2!"


def text(label):
    return p.get_by_text(label, exact=True).first


def field(label):
    return p.get_by_label(label, exact=True)


def invalid(label, value):
    locator = field(label)
    locator.fill(value)
    assert not locator.evaluate("e=>e.checkValidity()")


def submit(label):
    p.get_by_role("button", name=label, exact=True).first.click()


def failshot(name):
    p.screenshot(
        path=out / (name + ".png"),
        mask=[
            p.locator(
                "input,textarea,main strong,main small,main article,main summary,main p"
            )
        ],
    )


def run():
    p.goto(url + "/login")
    invalid("Email", "bad")
    invalid("Password", "")
    field("Email").fill(email)
    field("Password").fill(password)
    submit("Sign in")
    expect(text("Invalid credentials")).to_be_visible()
    submit("Create an account")
    assert field("Email").input_value() == email
    invalid("Password", "short")
    invalid("Email", "bad")
    submit("Back to sign in")
    submit("Create an account")
    field("Email").fill(email)
    field("Password").fill(password)
    submit("Register")
    expect(text("My exchanges")).to_be_visible()
    p.locator("summary").click()
    invalid("Display name", "")
    field("Display name").fill("   ")
    submit("Update profile")
    expect(text("Check name")).to_be_visible()
    field("Display name").fill("a" * 80)
    assert len(field("Display name").input_value()) == 40
    p.locator("header .brand").click()
    text("Create an Event").click()
    for label, value in [
        ("Event name", ""),
        ("Participant limit", "51"),
        ("Participant limit", "1"),
        ("Minimum budget", "-1"),
        ("Maximum budget", "100001"),
        ("Gift exchange date", ""),
    ]:
        invalid(label, value)
    field("Event name").fill("x" * 100)
    assert len(field("Event name").input_value()) == 80
    field("Minimum budget").fill("0")
    field("Maximum budget").fill("5")
    field("Participant limit").fill("3")
    field("Registration deadline (UTC)").fill("2099-12-10")
    field("Gift exchange date").fill("2099-12-01")
    submit("Create event")
    expect(p.get_by_text("Choose a current or future", exact=False)).to_be_visible()
    field("Gift exchange date").fill("2099-12-25")
    created.clear()
    # Two immediate native submit events, with real persistence.
    p.locator("form").evaluate("(f)=>{ f.requestSubmit(); f.requestSubmit() }")
    expect(text("Invite friends")).to_be_visible()
    p.wait_for_timeout(250)
    print("create requests", len(created), flush=True)
    text("My wishlist").click()
    submit("+ Add gift idea")
    invalid("Gift name", "")
    invalid("Estimated price", "-1")
    invalid("Product URL", "bad link")
    field("Gift name").fill("Tea")
    field("Estimated price").fill("12")
    for link in (
        "javascript:void(0)",
        "https://shop.example.org:/book",
        "https://shop.example.org:0443/book",
    ):
        field("Product URL").fill(link)
        submit("Save wishlist")
        expect(text("Use an HTTPS link with a public domain")).to_be_visible()
    field("Product URL").fill("https://shop.example.org:443/book")
    submit("Save wishlist")
    expect(text("Wishlist saved")).to_be_visible()
    submit("Remove idea")
    assert text("Wishlist saved").count() == 0
    submit("Save wishlist")
    expect(text("Wishlist saved")).to_be_visible()
    text("Edit event").click()
    submit("Delete event")
    dialog = p.locator("dialog[open]")
    if not dialog.get_attribute("aria-label") and not dialog.get_attribute(
        "aria-labelledby"
    ):
        failshot("dialog-name")
        print("unnamed dialog", flush=True)
        raise AssertionError("Modal has no accessible name")
    dialog.get_by_text("Cancel").click()
    # Hold a real request until the loading UI renders, then forward unchanged.
    held = []
    p.route("**/api/me", lambda route: held.append(route), times=1)
    text("← My exchanges").click()
    expect(text("Loading…")).to_be_visible()
    p.wait_for_function("document.querySelector('[role=status]')!==null")
    assert len(held) == 1
    held[0].continue_()
    expect(text("My exchanges")).to_be_visible()
    if len(created) != 1:
        failshot("duplicates")
    assert len(created) == 1
    expect(p.locator("a.panel")).to_have_count(1)
    p.context.clear_cookies()
    p.reload()
    expect(text("Create an account")).to_be_visible()
    print("PASS")


with sync_playwright() as driver:
    b = driver.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    p = b.new_page(reduced_motion="reduce")
    created = []
    p.on(
        "request",
        lambda r: (
            created.append(1)
            if r.method == "POST" and r.url.endswith("/api/events")
            else None
        ),
    )
    try:
        run()
    except Exception:
        failshot("form-failure")
        raise
    finally:
        b.close()
