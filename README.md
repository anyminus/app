# AnyMinus Mini App mirror · Cloudflare Pages

This branch defines an exact static copy of a verified live GitHub Pages Mini App. The separate admin panel, architecture site and promo site are not copied. No credentials or second frontend build. It does not change Telegram's URL or configure automatic failover.

## Connect Cloudflare Pages once

In **Workers & Pages → Pages → Connect to Git**, select only the repository **anyminus/app** in the GitHub installation.

- Production branch: **cloudflare-pages**, not main
- Framework preset: **None**
- Build command: **python3 mirror.py copy mirror.json dist**
- Build output directory: **dist**
- Root directory: leave blank
- Enable automatic production deployments; disable preview branch deployments.

The mirror has its own host. Confirm catalog, audio, login and recording there before any Telegram or traffic changes. Add only the exact owned mirror origin into the backend allowlist if needed. Do not allow all pages.dev hosts. A mirror deploy never announces a product release.

## Update in one command

In a clean checkout of this branch, with an authenticated GitHub CLI that can read repo Actions artifacts and git push access to this branch:

    bash sync-pages.sh

The command finds the already-live version, checks its successful GitHub Pages smoke, obtains the artifact and pushes only its signed-off file checksums to this branch. Cloudflare automatically publishes that branch and verifies every asset before release. If GitHub is unavailable or a newer release goes live during the copy, the Cloudflare build fails closed and retains its previous deployment. The deployed copy serves its own files without contacting GitHub per visitor. Commits to main alone do not update the mirror.
