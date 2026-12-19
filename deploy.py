"""Run from the extracted project root in AWS CloudShell."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

import boto3

REGION = "ap-south-1"
STACK = "sorted-mumbai"
BRANCH = "main"


def run(*args):
    subprocess.run(args, check=True)


def main():
    session = boto3.Session(region_name=REGION)
    print("AWS account", session.client("sts").get_caller_identity()["Account"], REGION)
    amplify = session.client("amplify")
    cf = session.client("cloudformation")
    run("sam", "--version")
    run("npm", "--prefix", "frontend", "ci", "--no-audit")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        package = root / "backend"
        package.mkdir()
        for module in Path("backend").glob("*.py"):
            shutil.copy(module, package)
        run(sys.executable, "-m", "pip", "install", "--platform", "manylinux2014_x86_64",
            "--platform", "manylinux_2_28_x86_64", "--platform", "manylinux_2_34_x86_64",
            "--python-version", "3.12", "--implementation", "cp", "--only-binary=:all:",
            "-r", "backend/requirements.txt", "-t", str(package))
        template = root / "template.yaml"
        shutil.copy("template.yaml", template)
        apps = [a for page in amplify.get_paginator("list_apps").paginate()
                for a in page["apps"] if a["name"] == STACK]
        settings = dict(customRules=json.loads(Path("amplify-rewrites.json").read_text()),
                        customHeaders=Path("customHttp.yml").read_text())
        if apps:
            if len(apps) != 1 or apps[0].get("description") != "Managed by sorted deploy.py":
                raise SystemExit("Amplify name conflict. Check sorted-mumbai in the console.")
            app = amplify.update_app(appId=apps[0]["appId"], **settings)["app"]
        else:
            app = amplify.create_app(name=STACK, platform="WEB",
                                     description="Managed by sorted deploy.py", **settings)["app"]
        branch = dict(appId=app["appId"], branchName=BRANCH)
        try:
            amplify.get_branch(**branch)
        except amplify.exceptions.NotFoundException:
            amplify.create_branch(**branch, enableAutoBuild=False)
        origin = f"https://{BRANCH}.{app['defaultDomain']}"
        run("sam", "deploy", "--template-file", str(template), "--region", REGION,
            "--stack-name", STACK, "--resolve-s3", "--capabilities", "CAPABILITY_IAM",
            "--no-fail-on-empty-changeset", "--confirm-changeset",
            "--parameter-overrides", "FrontendOrigin=" + origin)
        stack = cf.describe_stacks(StackName=STACK)["Stacks"][0]
        outputs = {o["OutputKey"]: o["OutputValue"] for o in stack["Outputs"]}
        os.environ.update(VITE_API=outputs["ViteApi"], VITE_POOL=outputs["VitePool"],
                          VITE_CLIENT=outputs["ViteClient"])
        run("node", "frontend/scripts/validate-cloud.mjs")
        run("npm", "--prefix", "frontend", "run", "build")
        archive = shutil.make_archive(str(root / "web"), "zip", "frontend/dist")
        job = amplify.create_deployment(**branch)
        upload = urllib.request.Request(job["zipUploadUrl"], Path(archive).read_bytes(),
                                        method="PUT", headers={"Content-Type": "application/zip"})
        with urllib.request.urlopen(upload, timeout=120):
            pass
        branch["jobId"] = job["jobId"]
        amplify.start_deployment(**branch)
        for _ in range(120):
            status = amplify.get_job(**branch)["job"]["summary"]["status"]
            if status == "SUCCEED":
                print("Deployed", origin)
                return
            if status in ("FAILED", "CANCELLED"):
                raise SystemExit("Check Amplify deployment logs: " + status)
            time.sleep(5)
        raise SystemExit("Check deployment status in Amplify for " + origin)


if __name__ == "__main__":
    main()
