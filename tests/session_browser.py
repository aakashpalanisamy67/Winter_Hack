"""Local two-tab test with a controlled server clock and browser timers."""

import os
import secrets
import sys
from urllib.parse import urlsplit
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path.cwd()))
from local import Server, open_db
import app

site = os.getenv("SITE", "http://localhost:5173")
assert urlsplit(site).hostname in ("localhost", "127.0.0.1")
now = 0
app.clock = lambda: now
with sync_playwright() as driver:
    os.environ["TABLE"] = "tabs_" + secrets.token_hex(12)
    server = ThreadingHTTPServer(
        ("127.0.0.1", int(os.getenv("SORTED_PORT", "8787"))), Server
    )
    server.db = open_db()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = driver.chromium.launch(executable_path=os.environ["CHROMIUM"])
    context = browser.new_context()
    first, other = context.new_page(), context.new_page()
    for label, tab in [("first", first), ("other", other)]:
        tab.on(
            "response",
            lambda res, label=label: (
                print(label, now, res.status, urlsplit(res.url).path, flush=True)
                if "/api/" in res.url
                else None
            ),
        )
    email = secrets.token_hex(8) + "@example.org"
    password = secrets.token_urlsafe(18)

    def login(register):
        first.goto(site + "/login", timeout=150000)
        if register:
            first.get_by_text("Create an account").click()
            first.get_by_label("Display name").fill("Session Tester")
        first.get_by_label("Email").fill(email)
        first.get_by_label("Password", exact=True).fill(password)
        if register:
            first.get_by_label("Confirm password", exact=True).fill(password)
        first.locator("form button.btn").click()
        expect(first.get_by_text("My exchanges")).to_be_visible()
        other.goto(site + "/dashboard")
        expect(other.get_by_text("My exchanges")).to_be_visible()

    try:
        first.clock.install()
        login(True)
        assert first.evaluate(
            "!document.cookie && !localStorage.length && !sessionStorage.length"
        )
        assert context.cookies()[0]["httpOnly"]
        expect(first.get_by_role("button", name="Sign out")).to_have_count(0)
        first.get_by_role("button", name="Account menu").click()
        first.get_by_role("menuitem", name="Sign out").click()
        for page in [first, other]:
            expect(page.get_by_text("Create an account")).to_be_visible()
        other.reload()
        expect(other.get_by_text("Create an account")).to_be_visible()
        login(False)
        now = 1500000
        first.clock.fast_forward(1500000)
        dialog = first.get_by_role("dialog")
        expect(dialog).to_be_visible()
        with other.expect_response("**/api/session"), first.expect_response(
            "**/api/activity"
        ):
            dialog.get_by_text("Continue Session").click()
        expect(dialog).to_be_hidden()
        expect(other.get_by_text("My exchanges")).to_be_visible()
        now += 1800000
        first.clock.fast_forward(1800000)
        for page in [first, other]:
            expect(
                page.get_by_text(
                    "Your session expired due to inactivity. Please sign in again."
                )
            ).to_be_visible()
            expect(page.get_by_text("My exchanges")).to_have_count(0)
        assert not context.cookies()
        print("PASS two tabs, logout, warning, continue, expiry, cookie removal")
    finally:
        browser.close()
        server.shutdown()
        server.server_close()
        server.db.client.delete_table(TableName=server.db.table)
