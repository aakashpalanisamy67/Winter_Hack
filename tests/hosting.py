"""Serve the actual production bundle with local emulation of Amplify's rule files."""

import fnmatch
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
import yaml

dist = Path("frontend/dist").resolve()
origin = "https://sorted.example.org"
rules = json.loads(Path("amplify-rewrites.json").read_text())
spec = yaml.safe_load(Path("customHttp.yml").read_text())["customHeaders"][0]
headers = {row["key"]: row["value"] for row in spec["headers"]}
errors = []


def serve(route):
    u = urlsplit(route.request.url)
    if (
        u.netloc == "example.execute-api.us-east-1.amazonaws.com"
        and u.path == "/session"
    ):
        route.fulfill(
            status=401,
            json={"error": "Sign in required"},
            headers={
                "Access-Control-Allow-Origin": origin,
                "Access-Control-Allow-Credentials": "true",
            },
        )
        return
    if u.netloc != "sorted.example.org":
        errors.append("Unexpected external request")
        route.abort()
        return
    path = u.path
    for rule in rules:
        if fnmatch.fnmatchcase(path, rule["source"].replace("<*>", "*")):
            path = rule["target"]
            break
    file = (dist / (path.strip("/") or "index.html")).resolve()
    if file.is_relative_to(dist) and file.is_file():
        route.fulfill(path=file, headers=headers)
    else:
        route.fulfill(status=404)


with sync_playwright() as driver:
    browser = driver.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    page = browser.new_page()
    page.route("**/*", serve)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(
        "window.policyErrors=[];document.addEventListener('securitypolicyviolation',e=>window.policyErrors.push(e.effectiveDirective))"
    )
    for suffix in [
        "/",
        "/join?code=abcdefghijklmnop",
        "/join#code=abcdefghijklmnop",
        "/create",
        "/dashboard",
        "/event/" + "a" * 24,
        "/login",
    ]:
        # Force a new document even when the previous query was canonicalized to this hash.
        page.goto("about:blank")
        response = page.goto(origin + suffix, wait_until="networkidle")
        assert response.status == 200 and page.url == origin + suffix.replace(
            "?code=", "#code="
        )
        assert (
            response.header_value("Content-Security-Policy")
            == headers["Content-Security-Policy"]
        )
        expect(page.locator("h1" if suffix == "/" else "form")).to_be_visible()
        if suffix != "/":
            expect(page.get_by_text("Forgot password?")).to_be_visible()
        expect(page.locator("[role=alert]")).to_have_count(0)
        assert page.evaluate("window.policyErrors") == []
        policy = page.locator(
            "meta[http-equiv='Content-Security-Policy']"
        ).get_attribute("content")
        assert (
            policy
            == "connect-src 'self' blob: https://example.execute-api.us-east-1.amazonaws.com https://cognito-idp.us-east-1.amazonaws.com"
        )
        assert response.header_value("x-frame-options") == "DENY"
        assert "camera=()" in response.header_value("permissions-policy")
        if suffix == "/":
            assert page.locator("model-viewer").evaluate(
                "el=>el.getAttribute('src') === '/santa.glb' && (el.getAttribute('alt') || '').length > 0"
            )

    # Exercise cloud-only forms without contacting Cognito or simulating a successful reset.
    def open_form(label):
        page.get_by_role("button", name=label, exact=True).or_(
            page.get_by_role("tab", name=label, exact=True)
        ).click()

    def validate(mode):
        expect(page.get_by_role("heading", name=mode, exact=True)).to_be_visible()
        open_form(mode)
        assert page.locator("form :invalid").count()
        for w, h in [
            (1920, 1080),
            (1440, 900),
            (1366, 768),
            (1024, 768),
            (768, 1024),
            (430, 932),
            (390, 844),
            (375, 812),
            (320, 568),
        ]:
            page.set_viewport_size({"width": w, "height": h})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.get_by_label("Email", exact=True).fill("bad")
        assert not page.get_by_label("Email", exact=True).evaluate(
            "e=>e.checkValidity()"
        )
        page.get_by_label("Email", exact=True).fill("test@example.org")

    open_form("Forgot password?")
    validate("Reset password")
    open_form("I have a reset code")
    assert page.get_by_label("Email", exact=True).input_value() == "test@example.org"
    validate("Set password")
    page.get_by_label("Password", exact=True).fill("")
    assert not page.get_by_label("Password", exact=True).evaluate(
        "e=>e.checkValidity()"
    )
    open_form("Back to sign in")
    open_form("Create an account")
    open_form("I have a verification code")
    validate("Verify email")
    open_form("Resend code")
    page.get_by_label("Email", exact=True).fill("")
    validate("Resend")
    open_form("Back to sign in")
    expect(page.get_by_role("heading", name="Sign in")).to_be_visible()
    assert not errors, errors
    assert page.evaluate("async () => (await fetch('/assets/absent.js')).status") == 404
    print("Production bundle passed local routing and CSP checks")
