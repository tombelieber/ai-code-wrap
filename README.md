# 2026 Code & AI Roast Wrapped

A brutally honest, Spotify Wrapped-style **2026 Git + GitHub + AI Roast** generator.
Instead of glazing your commit count, it audits your **actual author-verified commits** (zero fork noise, zero teammates, zero bots), exposes how many repos died in under 14 days, charts your peak ADHD context-switching week, and exports a **30-second 1080×1920 9:16 MP4 Reel with built-in 104 BPM Midnight Lo-Fi music**.

## Run via Any Coding Agent (Zero Setup)

Paste this into Claude Code, Codex, Antigravity, or Cursor:

```text
Clone https://github.com/tombelieber/code-wrapped-2026, install dependencies, run `bun run wrap` on my local repos + GitHub account, and give me the generated 9:16 MP4 video (`exports/roast-wrapped-2026-reel.mp4`). If I have private repos I want masked, ask me or create `web/data/codenames.json` with descriptive codenames first.
```

## Manual Quick Start

Prerequisites: [Bun](https://bun.sh), `ffmpeg` (`brew install ffmpeg`), and optional `gh` CLI (`gh auth login`).

```bash
git clone https://github.com/tombelieber/code-wrapped-2026
cd code-wrapped-2026
bun install
bunx playwright install chromium
bun run wrap
```

Outputs:

- **30s 9:16 Vertical MP4 Reel (with Lo-Fi music):** `exports/roast-wrapped-2026-reel.mp4`
- **Interactive Story Web App:** run `bun run dev` and open the printed `http://127.0.0.1:<port>` URL (includes 1-click Story PNG & X Card PNG downloads + Share-Safe Codename Mode).

## Privacy & Share-Safe Codenames

- All collected data (`web/data/*.json`) and exported videos (`exports/`) are gitignored and stay 100% local on your machine.
- To replace private repo names with descriptive public-safe codenames in the video and PNG posters, add a local `web/data/codenames.json`:

  ```json
  {
    "my-secret-saas": "ai-agent-saas",
    "secret-ios-app": "social-ios-app"
  }
  ```
- Or run `bun run collect:public` to include only public GitHub repositories.
