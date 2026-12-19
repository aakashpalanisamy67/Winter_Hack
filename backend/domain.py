import hashlib
import json
import re
import secrets
from collections import Counter
from datetime import UTC, date, datetime
from urllib.parse import urlsplit

from matching import draw, recover


class Error(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def require(ok, message="Invalid input", status=400):
    if not ok:
        raise Error(status, message)


def keys(v, names):
    require(type(v) == dict and set(v) == set(names.split()))


def field(v, k, size=120, optional=False):
    x = v.get(k)
    require(
        type(x) == str
        and not re.search(r"[\x00-\x08\x0b-\x1f\ud800-\udfff]", x)
        and len(x) <= size
        and (optional or x.strip()),
        "Check " + k,
    )
    return x.strip()


def money(x):
    require(
        re.fullmatch(r"[0-9]{1,6}(?:\.[0-9]{1,2})?", x) and float(x) <= 100000,
        "Check amount",
    )
    return float(x)


def settings(v, count, today):
    keys(v, "title description currency minimum maximum capacity deadline date")
    values = {
        k: field(v, k, {"title": 80, "description": 600}.get(k, 10), k == "description")
        for k in v
    }
    require(values["currency"] in ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "NZD"])
    require(
        money(values["minimum"]) <= money(values["maximum"]), "Minimum exceeds maximum"
    )
    require(
        re.fullmatch("[0-9]{1,2}", values["capacity"])
        and max(count, 3) <= int(values["capacity"]) <= 50,
        f"Choose a participant limit from {max(count, 3)} to 50",
    )
    try:
        start, end = [date.fromisoformat(values[k]) for k in ("deadline", "date")]
    except ValueError:
        raise Error(400, "Invalid dates")
    require(
        today <= start <= end
        and start.isoformat() == values["deadline"]
        and end.isoformat() == values["date"],
        "Choose a current or future deadline on or before the exchange",
    )
    return values


def wishlist(v):
    keys(v, "items details")
    keys(v["details"], "interests preferred dislikes notes")
    require(type(v["items"]) == list and len(v["items"]) <= 6)
    for item in v["items"]:
        keys(item, "name description url price category")
        for k in item:
            item[k] = field(item, k, 300 if k == "url" else 120, k != "name")
        if item["price"]:
            money(item["price"])
        if item["url"]:
            try:
                url = urlsplit(item["url"])
                require(
                    url.scheme == "https"
                    and url.hostname
                    and url.username is None
                    and url.netloc.lower() in (url.hostname, url.hostname + ":443")
                    and len(url.hostname) <= 253
                    and re.fullmatch(
                        r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",
                        url.hostname,
                    )
                    and not url.hostname.endswith((".local", ".localhost", ".internal"))
                    and item["url"].isascii()
                    and "\x7f" not in item["url"]
                    and not re.search(r"[\s\\]", item["url"]),
                    "Use an HTTPS link with a public domain",
                )
            except ValueError:
                raise Error(400, "Invalid link")
    for k in v["details"]:
        field(v["details"], k, optional=True)
    require(
        len(json.dumps(v, ensure_ascii=False).encode()) <= 4800,
        "Please shorten your wishlist",
    )
    return v


def uid():
    return secrets.token_hex(12)


def now():
    return datetime.now(UTC).isoformat()


def handle(db, user, email, method, path, v):
    require(user, "Sign in required", 401)
    require(type(v) == dict)
    if method == "GET":
        keys(v, "")
    today = datetime.now(UTC).date()
    uk = "U" + user

    def account():
        return {
            "name": email.split("@")[0][:40],
            "email": email,
            "created": now(),
            "preferences": "",
        }

    cursor = re.fullmatch(r"/me/after/([a-f0-9]{24})", path)
    if path == "/me" or (method == "GET" and cursor):
        current = db.get(uk, "P")
        profile = current or account()
        profile.setdefault("revision", 1 if current else 0)
        profile["email"] = email
        if method == "PATCH":
            keys(v, "name preferences revision")
            expected = profile["revision"]
            require(
                type(v["revision"]) is int and v["revision"] == expected,
                "Profile changed. Refresh to see the latest version.",
                409,
            )
            profile["revision"] += 1
            profile.update(
                name=field(v, "name", 40),
                preferences=field(v, "preferences", optional=True),
            )
            db.commit([(uk, "P", profile, expected)])
            return profile
        require(method == "GET")
        events = []
        after = "M" + cursor[1] if cursor else None
        refs = list(db.list(uk, "M", after, 21))
        for ref in refs[:20]:
            e = db.get("E" + ref["id"], "D")
            if e and user in e["members"]:
                events.append(project(e, user, today))
        return {
            "events": events,
            "profile": profile,
            "next": refs[19]["id"] if len(refs) > 20 else None,
        }
    preview = method == "POST" and path == "/invites/preview"
    if preview or (method == "GET" and path.startswith("/invites/")):
        if preview:
            keys(v, "code")
        code = field(v, "code") if preview else path[9:]
        require(re.fullmatch(r"[a-zA-Z0-9_-]{16}", code), "Invalid invitation", 404)
        ref = db.get("I" + code, "D")
        require(ref, "Invalid invitation", 404)
        e = db.get("E" + ref["id"], "D")
        require(e, "Event unavailable", 404)
        return project(e, None, today)
    creating = method == "POST" and path == "/events"
    extra = []
    if creating:
        eid = uid()
        # Store the receipt in the same transaction as the event and membership.
        if "requestId" in v:
            key = field(v, "requestId", 32)
            require(re.fullmatch("[a-f0-9]{32}", key))
            v.pop("requestId")
            digest = hashlib.sha256(json.dumps(v, sort_keys=True).encode()).hexdigest()
            receipt = db.get(uk, "C" + key)
            if receipt:
                require(
                    receipt["digest"] == digest and db.get("E" + receipt["id"], "D"),
                    "Creation already processed. Check My events.",
                    409,
                )
                return {"id": receipt["id"]}
            extra.append((uk, "C" + key, {"id": eid, "digest": digest}, 0))
        e = {
            "id": eid,
            "info": settings(v, 1, today),
            "created": now(),
            "owner": user,
            "code": secrets.token_urlsafe(12),
            "status": "Open",
            "members": {},
            "rules": {},
            "pairs": {},
            "version": 0,
            "revision": 0,
        }
        extra.append(("I" + e["code"], "D", {"id": eid}, 0))
        route = "create"
    else:
        m = re.fullmatch("/events/([a-f0-9]{24})(/.*)?", path)
        require(m, "Unknown route", 404)
        eid, tail = m.groups()
        route = method + (tail or "")
        e = db.get("E" + eid, "D")
        require(e, "Unknown event", 404)
    pk = "E" + eid
    members = e["members"]
    admin = user == e["owner"]
    pairs = e["pairs"]
    rules = e["rules"]
    rev = e["revision"]
    result = {}
    changed_count = 0
    deleting = False
    if creating or route == "POST/join":
        if not creating:
            keys(v, "code")
            require(
                isinstance(v["code"], str)
                and v["code"].isascii()
                and secrets.compare_digest(e["code"], v["code"]),
                "Invalid invitation",
                403,
            )
            require(user not in members, "Already joined", 409)
            require(
                open_for_join(e, today) and len(members) < int(e["info"]["capacity"]),
                "Registration closed or full",
                409,
            )
        members[user] = {
            "joined": now(),
            "gift": "",
            "notice": "",
            "seen": False,
            "wish": {"items": [], "details": {}},
        }
        extra.append((uk, "M" + eid, {"id": eid}, 0))
        result = {"id": eid}
    else:
        require(user in members, "Members only", 403)
        me = members[user]
        if route == "GET":
            view = project(e, user, today)
            view.update(wish=me["wish"], revision=rev, assignmentVersion=e["version"])
            if admin:
                names = db.names(members)
                view.update(
                    code=e["code"],
                    manuallyClosed=e["status"] == "Closed",
                    owner=user,
                    people=[{"id": k, "name": names[k]} for k in members],
                    rules=[
                        {"id": k, "label": names[a] + " ↛ " + names[b]}
                        for k, (a, b) in rules.items()
                    ],
                    summary=dict(Counter(m["gift"] for m in members.values())),
                )
            return view
        if route not in (
            "POST/dropout",
            "POST/reveal",
            "PUT/my-wishlist",
            "PATCH/gift-status",
        ):
            require(admin, "Organizer only", 403)
        require(
            e["status"] != "Complete" or route == "POST/reveal", "Event complete", 409
        )
        require(
            type(v.get("revision")) == int and v.pop("revision") == rev,
            "Event changed. Refresh and try again.",
            409,
        )
        forbidden = {tuple(x) for x in rules.values()}
        if route not in (
            "PATCH",
            "POST/restrictions",
            "PUT/my-wishlist",
            "PATCH/gift-status",
        ):
            keys(v, "")
        if route == "PATCH":
            require(not pairs)
            e["info"] = settings(v, len(members), today)
        elif route == "DELETE":
            require(not pairs)
            deleting = True
            extra = [("U" + k, "M" + eid, None) for k in members] + [
                ("I" + e["code"], "D", None)
            ]
        elif route == "POST/close":
            require(e["status"] == "Open")
            e["status"] = "Closed"
        elif route == "POST/reopen":
            require(
                e["status"] == "Closed" and e["info"]["deadline"] >= today.isoformat(),
                "Update the deadline before reopening.",
            )
            e["status"] = "Open"
        elif route == "POST/complete":
            require(pairs)
            e["status"] = "Complete"
        elif route == "PUT/my-wishlist":
            me.update(wish=wishlist(v), wishUpdated=now())
        elif route == "POST/restrictions":
            keys(v, "giver recipient direction")
            a, b = field(v, "giver"), field(v, "recipient")
            require(
                not pairs
                and a != b
                and a in members
                and b in members
                and v["direction"] in ["One way", "Both ways"],
                "Choose two different participants before drawing",
            )
            for edge in [(a, b), (b, a)] if v["direction"] == "Both ways" else [(a, b)]:
                require(
                    edge not in forbidden and len(rules) < 100,
                    "Duplicate rule or rule limit reached",
                )
                rules[uid()] = list(edge)
        elif re.fullmatch("DELETE/restrictions/[a-f0-9]{24}", route):
            require(rules.pop(route.split("/")[-1], None))
        elif route == "POST/draw":
            require(not pairs, "Already drawn", 409)
            require(len(members) >= 3, "At least 3 participants are required to draw names", 409)
            e.update(pairs=draw(members, forbidden), status="Drawn", version=1)
            for person in members.values():
                person["gift"] = "Assigned"
        elif route == "POST/reveal":
            require(pairs)
            recipient = pairs[user]
            result = {
                "match": {
                    "assignmentVersion": e["version"],
                    "name": db.get("U" + recipient, "P")["name"],
                    "wish": members[recipient]["wish"],
                }
            }
            if me["seen"]:
                return result
            e["everRevealed"] = True
            me.update(seen=True, notice="")
        elif route == "PATCH/gift-status":
            keys(v, "gift")
            require(
                pairs
                and v["gift"] in ["Assigned", "Preparing", "Ready", "Sent", "Received"]
            )
            me.update(gift=v["gift"], giftUpdated=now())
        elif route == "POST/dropout" or re.fullmatch(
            "DELETE/participants/[A-Za-z0-9_-]+", route
        ):
            leaving = user if route == "POST/dropout" else route.split("/")[-1]
            require(
                leaving in members
                and leaving != e["owner"]
                and (not pairs or leaving == user),
                "Organizer must stay. Removal is only available before drawing.",
            )
            if pairs:
                new = recover(pairs, leaving, forbidden, e.get("everRevealed", False))
                e.update(pairs=new, version=e["version"] + 1)
                for k, b in new.items():
                    if pairs[k] != b:
                        changed_count += 1
                        members[k].update(
                            gift="Assigned",
                            giftUpdated=now(),
                            seen=False,
                            notice="Your match changed. Reveal again before sending a gift.",
                        )
            if route != "POST/dropout":
                # A removed participant may still hold the original shared link.
                extra.append(("I" + e["code"], "D", None))
                e["code"] = secrets.token_urlsafe(12)
                extra.append(("I" + e["code"], "D", {"id": eid}, 0))
            del members[leaving]
            e["rules"] = {k: r for k, r in rules.items() if leaving not in r}
            extra.append(("U" + leaving, "M" + eid, None))
        else:
            raise Error(404, "Unknown action")
    if (creating or route == "POST/join") and not db.get(uk, "P"):
        extra.append((uk, "P", account(), 0))
    e["revision"] += 1
    require(
        len(json.dumps(e, ensure_ascii=False).encode()) < 380000,
        "Event storage limit reached",
    )
    audit = {
        "actor": user,
        "action": route.split("/")[:2],
        "timestamp": now(),
        "version": e["version"],
        "revision": e["revision"],
    }
    if route == "POST/dropout":
        audit["changedCount"] = changed_count
    db.commit(
        [(pk, "D", None if deleting else e, rev), (pk, "A" + uid(), audit), *extra]
    )
    return result


def open_for_join(e, today):
    return e["status"] == "Open" and e["info"]["deadline"] >= today.isoformat()


def project(e, user, today):
    result = dict(
        e["info"],
        id=e["id"],
        count=len(e["members"]),
        status="Closed"
        if e["status"] == "Open" and not open_for_join(e, today)
        else e["status"],
    )
    if user:
        m = e["members"][user]
        result.update(admin=user == e["owner"], gift=m["gift"], notice=m["notice"])
    return result
