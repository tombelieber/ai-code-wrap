---

name: ai-code-wrap
description: Generate a brutally honest Spotify Wrapped-style Git, GitHub, and AI coding roast (1080x1920 9:16 MP4 Reel with 104 BPM Lo-Fi music + interactive story app + shareable PNG posters) from the user's real local repos and GitHub history.
---

# AI Code Wrap Skill

Use this skill when the user asks to generate their **Git / GitHub / AI Wrapped** or **Code Roast video**.

## Workflow

1. Check prerequisites: `bun`, `ffmpeg`, and optional `gh` CLI (`gh auth status`).
2. Clone or update `https://github.com/tombelieber/ai-code-wrap` into a clean working directory (e.g. `~/dev/ai-code-wrap` or `/tmp/ai-code-wrap`), then run:

   ```bash
   bun install
   bunx playwright install chromium
   ```
3. Run `bun run collect` to scan the user's local Git repositories (strictly author-filtered to the user's own Git/GitHub identities — excluding upstream forks, teammates, and bots), GitHub GraphQL stats, and local AI session logs (Claude Code, Codex, Antigravity).
4. Privacy check before video/poster export:
   - Inspect `web/data/wrapped-2026.json` (`topRepos`, `abandonment.oneDayStandNames`, `focus.peakChaosWeekRepos`).
   - If the user has private repositories they want masked before sharing, create `web/data/codenames.json` mapping each private repo's `shortName` to a descriptive public-safe codename (never commit `web/data/*.json`).
5. Run `bun run video` to record the beat-synced 1080×1920 9:16 MP4 Reel with built-in 104 BPM Midnight Lo-Fi music (`exports/ai-code-wrap-reel.mp4`).
6. Deliver the generated video path (`exports/ai-code-wrap-reel.mp4`), highlight the top 3 roast receipts, and offer `bun run dev` if the user wants to browse interactively or download `Story PNG` / `X Card PNG`.
