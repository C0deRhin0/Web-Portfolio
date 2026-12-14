# GitHub repository security baseline

Public repositories are readable by everyone. The owner, granted collaborators, and authorized integrations or deploy keys with write access can push to them. Anyone can fork a public repository and propose a pull request; a fork does not grant write access to the original.

For a new repository:

1. Use a passkey or two-factor authentication for the owning account and review authorized applications and collaborators regularly.
2. Decide whether the source and its full Git history may be public. Never commit credentials, private keys, personal documents, or production data; `.gitignore` is useful but does not remove data already committed.
3. Protect the default branch against force pushes and deletion. Require pull requests and passing, relevant automated checks before merging when the project has a working CI workflow. For a solo project, requiring zero additional approvals still permits the owner to merge after checks pass.
4. Enable secret scanning and push protection, and Dependabot alerts and security updates where available. Keep actions pinned to full commit SHAs and grant workflow tokens only the permissions they need.
5. Grant integrations access only to the repositories and resources they need. Verify automated updaters and deployments before enforcing branch rules; use a narrowly scoped GitHub App when an updater needs a bypass.
6. Review repository visibility, deployment permissions, and GitHub plan availability for each project. Public-repository branch rules and private-repository rules may have different plan requirements.

## Portfolio-specific operation

The portfolio's `main` branch requires a pull request and the `Test and build` GitHub Actions check. Force pushes and branch deletion are blocked, including for administrators. Normal changes should be made on a short-lived branch and merged after checks pass.

The activity updater uses a private GitHub App installed only on this repository. Its installation token has `single_file: write` for `src/data/githubActivity.json`, plus mandatory metadata read permission. It can bypass the pull-request and check rules to refresh that file, but cannot write other files. The app private key is stored in the repository Actions secret `PORTFOLIO_ACTIVITY_APP_PRIVATE_KEY`; the public client ID is stored in `PORTFOLIO_ACTIVITY_APP_CLIENT_ID`. Never commit the key. Rotate the key and update the secret if it is exposed.

The VPS deployment timer checks `origin/main`, builds and tests in an isolated worktree, and publishes only a successful static export. The deployer uses its own Node 22 installation. A history rewrite changes commit IDs and requires coordinating the VPS checkout before its next deployment.

Removing a file from the latest commit does not remove it from historical commits, clones, or cached references. Follow [GitHub's sensitive-data removal procedure](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository), and contact GitHub Support when its server-side cached references need removal. Previously downloaded copies cannot be recalled.
