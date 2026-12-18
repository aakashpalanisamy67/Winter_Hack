# Contributing

Start with SETUP_GUIDE.md and a focused branch. Keep secrets, local databases, generated output and personal data out of commits. Do not share invitation links or real gift details in bug reports. Reproduce with disposable accounts.

For business changes add tests for permitted and denied actors, invalid states and revision conflicts. For matching changes verify the full permutation and include an impossible case. Update the corresponding API, storage, security, user and deployment documents and date CHANGELOG.md. Format TypeScript with Prettier and Python with Ruff.

Run the commands in TESTING_DOCUMENTATION.md. Describe behavior, rationale, affected files, test results, risks and rollback in the pull request. Request separate review for infrastructure costs, credential changes, data migrations, retention and deployment. CI has read-only repository access and no deployment step.
