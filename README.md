# Guess Who is the Couple — The Elevation Church Manchester

A dramatic photo-guessing game for Couples Evening. Show a couple's photo, run a
countdown while everyone guesses, then reveal the name with confetti. Couples with
multiple photos cycle through the rest before moving on.

## Run locally (with live folder scanning)

```bash
python3 -m http.server 8077
```

Then open http://127.0.0.1:8077/ and press **F** for fullscreen.

When served locally this way, the app scans the `family life couples/` folder live —
just drop in a new couple folder and refresh the page.

### Controls
- **Space / →** — advance (reveal → cycle photos → next couple)
- **←** — previous couple
- **F** — fullscreen
- On-screen: Prev · Reveal · Next · Restart

## Adding couples

Inside `family life couples/`, create one folder per couple named after them
(e.g. `The Smith's`) and put their photos inside. That's it.

## Deploy to GitHub Pages (static hosting)

GitHub Pages can't scan folders, so the app falls back to `manifest.json`.
**Always rebuild the manifest before pushing:**

```bash
./deploy.sh           # rebuilds manifest.json, commits, and pushes
```

Or manually:

```bash
python3 build_manifest.py
git add -A && git commit -m "Update couples" && git push
```

After the first push, enable Pages: repo **Settings → Pages → Source: `main` / root**.
The site appears at `https://<username>.github.io/<repo>/`.
