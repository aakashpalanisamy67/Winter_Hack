# Local setup

Use Node 24, npm and Python 3.12. Run commands from the repository root containing local.py. The local server uses DynamoDB Local and boto3. No AWS account or credentials are required. Install Java 21 and extract the [AWS DynamoDB Local v2 download](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html) into `$env:LOCALAPPDATA\WinterHack\DynamoDBLocal`. The Java launcher uses the v2 Jetty connector to restrict the listener to loopback. Run it from the repository root. Keep the database on a private machine and restrict inbound network access.

Start the database in a PowerShell terminal on Windows. Leave it running. The data directory stays outside the checkout.

```powershell
.\start-dynamodb.ps1
```

Alternatively on Docker use `docker run -p 127.0.0.1:8000:8000 amazon/dynamodb-local` for a disposable instance.

In another terminal from the repo root, create the virtual environment once, then activate it and install the dependencies. The API creates the Records table at startup. The standalone command is safe to repeat.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-local.txt
python backend/create_table.py
```

The default endpoint is http://127.0.0.1:8000. DYNAMODB_ENDPOINT accepts loopback HTTP only. Use the same TABLE and endpoint for all local commands. Production uses SAM and the Lambda role.

```sh
npm --prefix frontend ci
python local.py
```

In another terminal in the same directory run

```sh
npm --prefix frontend run dev
```

Visit http://localhost:5173 and choose Create an Event → Create an account. Use a disposable email and unique test password of 12–128 characters. Set a public display name through My events → My profile. Use another browser context for each participant. The default local server binds 127.0.0.1:8787. Vite proxies /api. Keep both private. Stop each with Ctrl+C. The local database survives restarts.

No environment values are needed locally. Leave VITE_POOL, VITE_CLIENT and VITE_API unset. Providing any one selects cloud mode, which requires all three and a matching API CORS origin. Production builds always use cloud mode. Refer to DEPLOYMENT_GUIDE.md for HTTPS hosting. A production bundle without settings will not authenticate.

For tests keep DynamoDB Local running. Pytest creates and drops its own random tables. For tests/qa_browser.py set TABLE to a disposable name beginning with qa_ in both the API and test shells.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install "pip>=26.2,<27"
python -m pip install -r requirements-dev.txt
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
cfn-lint template.yaml
python tests/browser.py
```

The last command needs both local processes plus Chromium. Set CHROMIUM to an installed executable and SITE to the Vite origin without a trailing slash if different from the defaults. Use a trusted isolated environment for this headless test. It creates three disposable accounts and three exchanges, including one that the test deletes.

For an isolated demo set TABLE to a unique name such as qa_demo before launching local.py. SORTED_PORT overrides the backend port. Set the same SORTED_PORT in both terminals so Vite forwards requests to the right process. The default ports and database name remain unchanged. See TESTING_DOCUMENTATION.md for the exact audit commands and cloud configuration smoke test.

See [the QA commands](TESTING_DOCUMENTATION.md) for the additional multi-account and validation scripts. They use a fresh disposable test database and a read-only inspection connection.

Restart both services when upgrading. The hashed local session lookup requires a new sign-in for pre-upgrade sessions. Local account passwords and existing event records are unchanged.

## Local password recovery

Use a dedicated sender. With Gmail, enable two-step verification and generate an [app password](https://myaccount.google.com/apppasswords). Stop the previous local API, then run the following from the project root.

~~~powershell
.\.venv\Scripts\python.exe local.py --gmail
~~~

Enter the sender address and app password at the hidden prompt. The process authenticates at startup without sending a message. Repeat on restart. Never use your normal account password or put credentials in frontend variables, source files or chat.

Other providers can supply SMTP_HOST, SMTP_PORT (465 for implicit TLS or 587 for required STARTTLS), SMTP_USERNAME, SMTP_PASSWORD and SMTP_FROM through the backend process environment. Run local.py without --gmail in that case. Without credentials recovery returns 503. SMTP errors are logged by exception type only. Users can retry after one minute. No local inbox fallback is used.

Register an address you control, choose Forgot password? and check that mailbox. Local registration does not verify email ownership. Avoid testing with someone else's address.

POST /auth/forgot-password accepts email. POST /auth/reset-password accepts email, code and password and verifies and consumes the code atomically. The code expires in ten minutes or after five failed guesses. Requests within 60 seconds do not send a new message. Restarting the local API invalidates outstanding codes. A successful reset increments the account password version so existing sessions fail on their next request. Production continues to use Cognito.
