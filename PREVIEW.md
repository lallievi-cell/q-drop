# Q-DROP Preview

The development branch does not deploy to production GitHub Pages.

## Play in a browser using GitHub Codespaces

1. Open the development branch in GitHub and select **Code → Codespaces → Create codespace on qdrop/foundations-stability** (GitHub login and available Codespaces quota required).
2. The dev container installs dependencies with `npm ci` and starts Vite on port 5173 automatically.
3. If the server does not start, use the terminal command `VITE_BASE_PATH=/ npm run dev -- --host 0.0.0.0 --port 5173 --strictPort`.
4. Open the forwarded port 5173 via the Ports tab. This separate origin has independent localStorage. Keep port visibility private and stop the codespace when finished.

## Local playtest

```sh
git fetch origin
git worktree add ../qdrop-preview origin/qdrop/foundations-stability
cd ../qdrop-preview
npm ci
npm run dev
```

Open the printed local URL. An existing worktree should be updated separately rather than overwritten. You can also download the CI build artifact, extract it, and serve it via a static HTTP server. Do not copy production profile backups into preview unless you deliberately want to test migration.
