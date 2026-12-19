from functools import lru_cache
import hashlib
import re
import secrets
from urllib.parse import urlsplit

import json
import os
import time

from domain import Error, handle, require
from matching import Impossible
from store import Dynamo


def request(db, user, email, method, path, body):
    try:
        require(len(body.encode()) <= 20000, "Request too large", 413)
        try:
            v = json.loads(body or "{}")
        except (ValueError, RecursionError):
            raise Error(400, "Invalid JSON")
        return 200, handle(db, user, email, method, path, v)
    except Error as e:
        return e.status, {"error": str(e)}
    except Impossible as e:
        return 409, {"error": str(e)}
    except (
        Exception
    ) as exc:  # noqa: BLE001 - keep infrastructure details out of HTTP responses
        print("Request failed", type(exc).__name__)
        return 500, {"error": "Unable to process request"}


def authorized(claims):
    try:
        return (
            isinstance(claims, dict)
            and claims.get("token_use") == "id"
            and isinstance(claims.get("sub"), str)
            and bool(claims["sub"].strip())
            and isinstance(claims.get("email"), str)
            and bool(claims["email"].strip())
            and str(claims.get("email_verified")).lower() == "true"
            and int(claims.get("exp", 0)) > time.time()
            and claims["aud"] == os.environ["CLIENT"]
            and claims["iss"] == os.environ["ISSUER"]
        )
    except (KeyError, TypeError, ValueError, OverflowError):
        return False


IDLE = 1800000
LIFETIME = 28800


@lru_cache(maxsize=2)
def signing_keys(issuer):
    import jwt

    return jwt.PyJWKClient(issuer + "/.well-known/jwks.json", timeout=5)


def identity(token):
    import jwt

    try:
        key = signing_keys(os.environ["ISSUER"]).get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            issuer=os.environ["ISSUER"],
            audience=os.environ["CLIENT"],
            options={"require": ["exp", "iat", "sub"]},
        )
    except jwt.PyJWTError:
        raise Error(401, "Invalid identity") from None
    require(authorized(claims), "Invalid identity", 401)
    return claims["sub"], claims["email"]


def cognito(path, values):
    import boto3
    from botocore.exceptions import ClientError

    require(path == "/login", "Unknown route", 404)
    provider = boto3.client("cognito-idp")
    client = os.environ["CLIENT"]
    try:
        response = provider.initiate_auth(
            ClientId=client,
            AuthFlow="USER_PASSWORD_AUTH",
            AuthParameters={
                "USERNAME": values["email"],
                "PASSWORD": values["password"],
            },
        )
    except ClientError as exc:
        code = exc.response["Error"]["Code"]
        if code == "UserNotConfirmedException":
            raise Error(403, "Verify email") from None
        if code == "TooManyRequestsException":
            raise Error(429, "Too many attempts. Try again later.") from None
        raise Error(401, "Check your email address and password.") from None
    result = response.get("AuthenticationResult")
    require(result, "Additional authentication required", 403)
    # No refresh credential survives the exchange, even if verification fails.
    try:
        return identity(result["IdToken"])
    finally:
        provider.revoke_token(ClientId=client, Token=result["RefreshToken"])


def cookie(name, value, secure):
    age = LIFETIME if value else 0
    if secure and os.environ.get("FRONTEND_ORIGIN", "").endswith(".amplifyapp.com"):
        return (
            f"{name}={value}; Path=/; Max-Age={age}; HttpOnly; Secure; "
            "SameSite=None; Partitioned"
        )
    return f"{name}={value}; Path=/; Max-Age={age}; HttpOnly; SameSite=Lax" + (
        "; Secure" if secure else ""
    )


def session_key(headers, name):
    values = [
        part.strip().partition("=")[2]
        for part in re.split("[;,]", headers.get("cookie", ""))
        if part.strip().partition("=")[0] == name
    ]
    if len(values) == 1 and re.fullmatch("[A-Za-z0-9_-]{43}", values[0]):
        return hashlib.sha256(values[0].encode()).hexdigest()
    return None


def clock():
    return time.time_ns() // 1000000


def timing(row, now):
    return {
        "remaining": min(row["last"] + IDLE, row["expires"]) - now,
        "generation": row["generation"],
    }


def dispatch(
    db, path, method, body, headers, origin, authenticate=cognito, secure=True, recovery=None
):
    name = "__Host-sorted" if secure else "sorted_dev"
    clear = cookie(name, "", secure)
    try:
        require(len(body.encode()) <= 20000, "Request too large", 413)
        if method != "GET":
            source = headers.get("origin")
            if not source and headers.get("referer"):
                ref = urlsplit(headers["referer"])
                source = f"{ref.scheme}://{ref.netloc}"
            require(
                source == origin and headers.get("x-sorted") == "1",
                "Invalid request origin",
                403,
            )
        if not secure and recovery and method == "POST" and path in (
            "/auth/forgot-password", "/auth/reset-password"
        ):
            recovery(db, path, json.loads(body or "{}"))
            return 200, {"ok": True}, None
        key = session_key(headers, name)
        if method == "POST" and path in ("/login", "/register"):
            values = json.loads(body or "{}")
            require(
                isinstance(values, dict)
                and set(values) == {"email", "password"}
                and all(isinstance(x, str) and x for x in values.values())
            )
            user, email, *version = authenticate(path, values)
            raw = secrets.token_urlsafe(32)
            digest = hashlib.sha256(raw.encode()).hexdigest()
            now = clock()
            row = dict(
                id=user,
                email=email,
                last=now,
                expires=now + LIFETIME * 1000,
                generation=secrets.token_hex(16),
                revision=1,
            )
            if version:
                row["passwordVersion"] = version[0]
            changes = [("session", digest, row, 0)]
            if key:
                changes.append(("session", key, None))
            db.commit(changes)
            return 200, timing(row, now), cookie(name, raw, secure)
        require(key, "Sign in required", 401)
        for attempt in range(5):
            row = db.get("session", key)
            now = clock()
            require(row and "generation" in row, "Sign in required", 401)
            try:
                if not secure or "passwordVersion" in row:
                    account = db.get("account", row["email"])
                    if (not account or account["id"] != row["id"]
                            or account.get("passwordVersion", 0) != row.get("passwordVersion", 0)):
                        db.commit([("session", key, None, row["revision"])])
                        raise Error(401, "Sign in required")
                if timing(row, now)["remaining"] <= 0:
                    db.commit([("session", key, None, row["revision"])])
                    raise Error(401, "Session expired")
                expected = headers.get("x-generation")
                require(
                    not expected or expected == row["generation"],
                    "Session changed",
                    409,
                )
                if method == "POST" and path == "/logout":
                    db.commit([("session", key, None)])
                    return 200, {}, clear
                if method == "POST" and path == "/activity":
                    rev = row["revision"]
                    row.update(last=max(now, row["last"]), revision=rev + 1)
                    db.commit([("session", key, row, rev)])
                    return 200, timing(row, now), None
                if method == "GET" and path == "/session":
                    return 200, timing(row, now), None
                status, data = request(db, row["id"], row["email"], method, path, body)
                return status, data, None
            except Error as exc:
                if exc.status != 409 or str(exc) == "Session changed" or attempt == 4:
                    raise
    except Error as exc:
        return (
            exc.status,
            {"error": str(exc)},
            (
                clear
                if exc.status == 401 and path not in ("/login", "/register")
                else None
            ),
        )
    except (ValueError, RecursionError):
        return 400, {"error": "Invalid request"}, None


def handler(event, context):
    import boto3

    headers = {k.lower(): v for k, v in event.get("headers", {}).items()}
    if "cookies" in event:
        headers["cookie"] = "; ".join(event["cookies"])
    issued = None
    try:
        if event.get("isBase64Encoded"):
            status, result = 400, {"error": "Send JSON text"}
        elif not event.get("requestContext", {}).get("http"):
            status, result = 401, {"error": "Invalid session"}
        else:
            status, result, issued = dispatch(
                Dynamo(boto3.client("dynamodb"), os.environ["TABLE"]),
                event["rawPath"],
                event["requestContext"]["http"]["method"],
                event.get("body") or "",
                headers,
                os.environ["FRONTEND_ORIGIN"],
            )
    except Exception as exc:
        print("Service unavailable", type(exc).__name__)
        status, result = 503, {"error": "Service unavailable"}
    response = {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", "Cache-Control": "no-store"},
        "body": json.dumps(result),
    }
    if issued:
        response["cookies"] = [issued]
    return response
