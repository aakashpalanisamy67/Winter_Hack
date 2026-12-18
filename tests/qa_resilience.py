"""Real loopback writes, lost acknowledgement, stale tabs and dashboard paging."""

import os
import secrets
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

site = os.environ["SITE"]
assert urlsplit(site).hostname in ("localhost", "127.0.0.1")
with sync_playwright() as driver:
    browser = driver.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    p = browser.new_page(
        reduced_motion="reduce", viewport={"width": 390, "height": 844}
    )
    p.set_default_timeout(12000)
    p.goto(site + "/create", timeout=150000)
    p.get_by_text("Create an account").click()
    p.get_by_label("Display name").fill("Resilience Tester")
    p.get_by_label("Email").fill(secrets.token_hex(8) + "@example.org")
    pw = secrets.token_urlsafe(18)
    p.get_by_label("Password", exact=True).fill(pw)
    p.get_by_label("Confirm password", exact=True).fill(pw)
    p.locator("form button.btn").click()
    p.get_by_label("Event name").fill("Winter team")
    p.get_by_label("Registration deadline").fill("2099-12-01")
    p.get_by_label("Gift exchange date").fill("2099-12-24")

    def interrupt(route):
        response = route.fetch()
        assert response.ok
        route.abort("connectionreset")

    p.route("**/api/events", interrupt, times=1)
    create = p.get_by_role("button", name="Create event")
    create.click()
    expect(p.get_by_text("No confirmation received.", exact=False)).to_be_visible()
    create.click()
    expect(p.get_by_text("Invite friends")).to_be_visible()
    assert p.evaluate("!sessionStorage.length")
    p.get_by_text("My events").click()
    expect(p.locator(".dash-card")).to_have_count(1)
    p.get_by_role("button", name="Account menu").click()
    p.get_by_role("menuitem", name="Profile").click()
    p.get_by_label("Display name").fill("Stale")
    # A second edit in the same account wins before the open form submits.
    assert p.evaluate("""async () => {
      const headers={"X-Sorted":"1","Content-Type":"application/json"};
      const {profile}=await (await fetch("/api/me",{headers})).json();
      return (await fetch("/api/me",{method:"PATCH",headers,body:JSON.stringify({revision:profile.revision,name:"Winter",preferences:""})})).ok
    }""")
    p.get_by_text("Update profile").click()
    expect(p.get_by_text("Profile changed.", exact=False)).to_be_visible()
    # Create more test events through the actual API. Return only the count.
    assert p.evaluate("""async () => {
      const headers={"X-Sorted":"1","Content-Type":"application/json"};
      let count=0;
      for(let i=0;i<20;i++){
        const body=JSON.stringify({title:"Group "+i,description:"",maximum:"20",minimum:"10",currency:"USD",capacity:"3",deadline:"2099-01-01",date:"2099-12-24"});
        if((await fetch("/api/events",{method:"POST",headers,body})).ok) count++;
      }
      return count;
    }""") == 20
    p.reload()
    expect(p.get_by_label("Display name")).to_have_value("Winter")
    p.get_by_text("My events").click()
    expect(p.locator(".dash-card")).to_have_count(20)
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
        p.set_viewport_size({"width": w, "height": h})
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.get_by_text("Load more exchanges").click()
    expect(p.locator(".dash-card")).to_have_count(21)
    assert p.locator(".dash-card h3 a").evaluate_all(
        "els=>new Set(els.map(e=>e.href)).size===21"
    )
    assert not p.get_by_text("Load more exchanges").count()
    expect(p.get_by_role("button", name="Sign out")).to_have_count(0)
    p.get_by_role("button", name="Account menu").click()
    p.get_by_role("menuitem", name="Sign out").click()
    expect(p.get_by_text("Create an account")).to_be_visible()
    p.go_back()
    expect(p.get_by_text("Create an account")).to_be_visible()
    assert p.evaluate("!sessionStorage.length")
    browser.close()
    print("PASS lost create response, stale profile, dashboard paging and logout/back")
