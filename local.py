"""Development server only. Excluded from Lambda."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from getpass import getpass
import ssl
import hmac
import smtplib
from email.message import EmailMessage
from threading import Lock
import sys, json, hashlib, secrets, re, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, "backend")
from app import dispatch, clock
from store import Dynamo
from create_table import local_client, ensure_table
from botocore.exceptions import BotoCoreError, ClientError
from domain import Error, require, uid


EMAIL_RE = re.compile(
    r"^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r"@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
)


def account_auth(db, path, v):
    email = v["email"].strip().lower()
    require(
        len(email) <= 254 and bool(EMAIL_RE.fullmatch(email)),
        "Use a valid email address",
    )
    require(
        isinstance(v.get("password"), str) and bool(v["password"]),
        "Enter a password",
    )
    account = db.get("account", email)
    salt = account["salt"] if account else uid()
    digest = password_digest(v["password"], salt)
    if path == "/register":
        require(not account, "Email already registered")
        account = {"salt": salt, "digest": digest, "id": uid(), "email": email}
        db.commit([("account", email, account, 0)])
    require(
        account and secrets.compare_digest(account["digest"], digest),
        "Invalid credentials",
        401,
    )
    return account["id"], email, account.get("passwordVersion", 0)


def password_digest(password, salt):
    return hashlib.scrypt(
        password.encode(), salt=salt.encode(), n=16384, r=8, p=1
    ).hex()


# Local development only. Restarting the API invalidates outstanding codes.
RESET_KEY = secrets.token_bytes(32)
RESET_LOCK = Lock()
BAD_CODE = "Invalid or expired code. Request a new code if needed."


def code_digest(email, code):
    return hmac.digest(RESET_KEY, f"{email}:{code}".encode(), "sha256").hex()


MAILER = ThreadPoolExecutor(max_workers=2, thread_name_prefix="reset-mail")


def mail_config():
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    sender = os.getenv("SMTP_FROM", username).strip()
    host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    port = os.getenv("SMTP_PORT", "465")
    require(host and username and password and port in {"465", "587"}
            and EMAIL_RE.fullmatch(sender.lower()),
            "Password recovery is unavailable. Configure email on the local API.", 503)
    return host, int(port), username, password, sender


@contextmanager
def mail_connection():
    host, port, username, password, sender = mail_config()
    tls = ssl.create_default_context()
    options = dict(local_hostname="localhost", timeout=12)
    connection = (smtplib.SMTP_SSL(host, port, context=tls, **options)
                  if port == 465 else smtplib.SMTP(host, port, **options))
    with connection as smtp:
        if port == 587:
            smtp.starttls(context=tls)
        smtp.login(username, password)
        yield smtp, sender


def deliver_code(email, code):
    message = EmailMessage()
    message["To"] = email
    message["Subject"] = "Reset your Secret Santa password"
    message.set_content(
        f"Your reset code is {code}. It expires in 10 minutes. "
        "If you did not request this, ignore this message."
    )
    try:
        with mail_connection() as (smtp, sender):
            message["From"] = sender
            smtp.send_message(message, from_addr=sender, to_addrs=[email])
    except (OSError, smtplib.SMTPException, ValueError, Error) as exc:
        # Provider diagnostics can contain recipient addresses or credentials.
        print("Reset email delivery failed", type(exc).__name__, flush=True)


def enqueue_code(email, code):
    # Do not expose SMTP latency to the requester or hold the reset lock during I/O.
    MAILER.submit(deliver_code, email, code)


def recover(db, path, values):
    requesting = path == "/auth/forgot-password"
    fields = {"email"} if requesting else {"email", "code", "password"}
    require(isinstance(values, dict) and set(values) == fields
            and all(isinstance(v, str) for v in values.values()))
    email = values["email"].strip().lower()
    require(len(email) <= 254 and EMAIL_RE.fullmatch(email), "Use a valid email address")
    if requesting:
        mail_config()
    else:
        require(12 <= len(values["password"]) <= 128, "Use 12 to 128 characters.")
        require(re.fullmatch("[0-9]{6}", values["code"]), BAD_CODE)

    # Serialize attempts locally. Revision checks protect against other writers.
    with RESET_LOCK:
        account = db.get("account", email)
        now = clock()
        revision = account.get("revision", 1) if account else 0
        challenge = (account or {}).get("reset", {})
        if requesting:
            if not account or now < challenge.get("resend", 0):
                return
            code = f"{secrets.randbelow(1000000):06d}"
            account["reset"] = dict(digest=code_digest(email, code), attempts=5,
                                    expires=now+600000, resend=now+60000)
            account["revision"] = revision + 1
            db.commit([("account", email, account, revision)])
            enqueue_code(email, code)
            return

        require(challenge.get("expires", 0) > now and challenge["attempts"] > 0, BAD_CODE)
        valid = secrets.compare_digest(challenge["digest"], code_digest(email, values["code"]))
        account["revision"] = revision + 1
        if valid:
            salt = uid()
            account.update(salt=salt, digest=password_digest(values["password"], salt),
                           passwordVersion=account.get("passwordVersion", 0)+1)
            del account["reset"]
        else:
            challenge["attempts"] -= 1
        db.commit([("account", email, account, revision)])
        require(valid, BAD_CODE)


def open_db():
    db = Dynamo(local_client(), os.getenv("TABLE", "Records"))
    ensure_table(db.client, db.table)
    return db


class Server(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def serve(self):
        db = self.server.db
        issued = None
        try:
            n = int(self.headers.get("Content-Length", "0"))
            require(0 <= n <= 20000, "Request too large", 413)
            status, data, issued = dispatch(
                db,
                self.path.removeprefix("/api"),
                self.command,
                self.rfile.read(n).decode(),
                {k.lower(): v for k, v in self.headers.items()},
                os.getenv("SITE", "http://localhost:5173"),
                lambda path, v: account_auth(db, path, v),
                False,
                recovery=recover,
            )
        except Error as ex:
            status, data = ex.status, {"error": str(ex)}
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
            status, data = 400, {"error": "Invalid request"}
        except (BotoCoreError, ClientError):
            status, data = (
                503,
                {
                    "error": "Local storage unavailable. Check your changes before retrying."
                },
            )
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        if issued:
            self.send_header("Set-Cookie", issued)
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = serve


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--gmail", action="store_true", help="Prompt for Gmail SMTP credentials")
    args = parser.parse_args()
    if args.gmail:
        address = input("Gmail sender address: ").strip()
        os.environ.update(SMTP_HOST="smtp.gmail.com", SMTP_PORT="465",
                          SMTP_FROM=address, SMTP_USERNAME=address,
                          SMTP_PASSWORD=getpass("Gmail app password: ").replace(" ", ""))
    if args.gmail or os.getenv("SMTP_USERNAME"):
        try:
            with mail_connection():
                print("SMTP authentication succeeded.")
        except (OSError, smtplib.SMTPException, ValueError, Error) as exc:
            raise SystemExit(f"Check SMTP settings ({type(exc).__name__}).") from None
    else:
        print("Email recovery disabled. Start with --gmail or configure SMTP.")
    server = ThreadingHTTPServer(
        ("127.0.0.1", int(os.getenv("SORTED_PORT", "8787"))), Server
    )
    try:
        server.db = open_db()
    except (BotoCoreError, ClientError) as exc:
        raise SystemExit(f"DynamoDB Local unavailable ({type(exc).__name__}). Start it first.") from None
    server.serve_forever()
