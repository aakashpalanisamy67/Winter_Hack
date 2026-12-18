# Dependency security · 2026-12-17

|Check|Actual result|Scope|
|---|---|---|
|npm audit --json and npm audit --omit=dev|PASS, zero advisories reported|Lockfile graph, 266 total per full npm report|
|npm outdated --json|Empty object|Direct dependencies at check time|
|pip-audit on original project environment|FAIL, pip 25.0.1|12 advisory rows, six distinct identifiers|
|pip-audit on updated environment and pip check|PASS, no known vulnerabilities or broken requirements reported|39 installed distributions including test tools|
|Bandit over backend and local.py|PASS, zero reported issues and no scan errors|Runtime Python source|
|Gitleaks 8.24.3 dir on staged release files, full redaction|PASS, no findings|Source distribution excluding ignored files. No Git history exists.|

S08 covered PYSEC-2026-1795, PYSEC-2026-1796, PYSEC-2026-196, PYSEC-2026-2875, PYSEC-2026-2876 and PYSEC-2026-3721. These affected the development installer. The isolated environment now uses pip 26.3.1 and Playwright 1.66.0. CI and setup constrain pip to a patched major range. Python application code uses the standard library and the managed Lambda boto3 SDK. There is no production requirements.txt. The actual deployed runtime was unavailable for inventory.

The npm lockfile was preserved. Local fonts, React, Router, Lucide, Tailwind, Amplify Auth and the existing test tooling remain in use. Installed Amplify subpackages do not imply deployed analytics. The application configures authentication only. No new runtime dependency was introduced. The packaged license notices are static files and are not automatically fetched.

Reproduce in an isolated tooling environment with Bandit and pip-audit installed separately. Use a writable audit cache and the actual virtual environment path. The Gitleaks archive was checked against the publisher's release SHA-256 manifest before use.

```sh
npm audit --json
npm audit --omit=dev
npm outdated --json
python -m pip check
pip-audit --path .venv/lib/python3.12/site-packages --cache-dir ../audit-cache
bandit -r backend local.py
gitleaks dir ../staged-source --redact=100 --no-banner
```

Semgrep, active web scanning, CI runner images and cloud-managed service dependencies were not assessed by these tools. A clean scan is a dated observation. Update the baseline and repeat after dependency changes.
