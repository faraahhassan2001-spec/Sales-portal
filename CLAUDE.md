# SalesPoint LP (Sales Portal)

React 18 + Vite 6 + Tailwind 4 app exported from Figma Make.

- Remote: https://github.com/faraahhassan2001-spec/Sales-portal.git (branch `main`)
- Install: `npm install --legacy-peer-deps` (`react-leaflet` declares a React 19 peer but is not imported; only plain `leaflet` is used)
- Dev server: `npm run dev` (http://localhost:5173)
- Production build: `npm run build`

## Standing instruction: auto commit & push

The owner has given standing approval: whenever an update, enhancement or bug fix is completed, commit and push it to `origin/main` without asking first. Follow these steps every time:

1. **Verify first.** Run `npm run build` and it must succeed. For UI changes, also load the affected page in the dev server and check that it renders with no console errors. If verification fails, fix it or report it; do not push broken work.
2. **No secrets.** Before committing, check `git status` and the staged diff. Never commit `.env*` files (except `.env.example`), keys, tokens, passwords, credentials files, `node_modules/`, `dist/` or `.claude/settings.local.json`. If a secret is found, stop and tell the owner.
3. **Stage deliberately.** Add only the files that belong to the change; avoid a blind `git add -A` when there are unrelated files.
4. **Meaningful message.** Use a conventional-style subject (`feat:`, `fix:`, `refactor:`, `style:`, `chore:`, `docs:`) and a short summary of what changed and why.
5. **Push** with `git push origin main`, then report the commit hash to the owner.

Never force-push or rewrite published history unless the owner explicitly asks.
