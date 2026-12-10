<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/logo-light.svg">
    <img alt="AI Code Wrap" src="./docs/assets/logo-dark.svg" width="420">
  </picture>
</p>

<h3 align="center">Brutally honest Spotify Wrapped for your Git, GitHub, and AI coding history.</h3>
<p align="center">Zero glazing. Zero fork padding. 1 command &rarr; 1080&times;1920 104 BPM Roast Reel.</p>

<p align="center">
  <a href="#watch-the-demo"><strong>Demo Video</strong></a>
  &nbsp;&bull;&nbsp;
  <a href="#run-with-any-ai-agent"><strong>Agent 1-Liner</strong></a>
  &nbsp;&bull;&nbsp;
  <a href="#manual-quickstart"><strong>Quickstart</strong></a>
  &nbsp;&bull;&nbsp;
  <a href="#why-not-normal-github-wrapped"><strong>Why Roast?</strong></a>
  &nbsp;&bull;&nbsp;
  <a href="#privacy--share-safe-codenames"><strong>Privacy</strong></a>
</p>

<p align="center">
  <a href="https://github.com/tombelieber/ai-code-wrap/stargazers"><img alt="GitHub Stars" src="https://img.shields.io/github/stars/tombelieber/ai-code-wrap?style=flat-square&color=D4FF00&logo=github&logoColor=white&label=Stars"></a>
  <a href="./package.json"><img alt="Bun 1.4+" src="https://img.shields.io/badge/Bun-1.4%2B-FBF0DF?style=flat-square&logo=bun&logoColor=000"></a>
  <a href="./tsconfig.json"><img alt="TypeScript Strict" src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white"></a>
  <a href="./scripts/export-video.ts"><img alt="FFmpeg 1080x1920" src="https://img.shields.io/badge/FFmpeg-1080x1920%20MP4-007808?style=flat-square&logo=ffmpeg&logoColor=white"></a>
  <a href="./LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-E3B341?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://github.com/tombelieber/ai-code-wrap/releases/download/v0.1.0/ai-code-wrap-reel.mp4"><img alt="Watch Full 46s Reel With 104 BPM Lo-Fi Audio" src="https://img.shields.io/badge/Watch%20Full%2046s%20Reel%20(With%20Audio)-FF2E3B?style=for-the-badge&logo=youtube&logoColor=white"></a>
  <a href="https://x.com/Tangwingho"><img alt="Follow @Tangwingho on X" src="https://img.shields.io/badge/X%20%40Tangwingho-000000?style=for-the-badge&logo=x&logoColor=white"></a>
  <a href="https://www.threads.com/@tomtang3.ai"><img alt="Follow @tomtang3.ai on Threads" src="https://img.shields.io/badge/Threads%20%40tomtang3.ai-101010?style=for-the-badge&logo=threads&logoColor=white"></a>
</p>

<p align="center">
  &#11088; <em>Star this repo if your Git history hurt your feelings.</em>
</p>

---

## Watch the Demo

<p align="center">
  <a href="https://github.com/tombelieber/ai-code-wrap/releases/download/v0.1.0/ai-code-wrap-reel.mp4" title="Click to watch full 1080x1920 MP4 with 104 BPM Midnight Lo-Fi audio">
    <img src="./docs/assets/demo-reel.gif" alt="AI Code Wrap 9:16 Roast Reel live preview" width="320" />
  </a>
</p>

<p align="center">
  <strong><a href="https://github.com/tombelieber/ai-code-wrap/releases/download/v0.1.0/ai-code-wrap-reel.mp4">&#9654; Watch / Download the Full 1080&times;1920 46s Reel with 104 BPM Midnight Lo-Fi Music (MP4)</a></strong>
</p>

<p align="center">
  <img src="./docs/assets/preview-strip.png" alt="AI Code Wrap 4-panel showcase: Opening, Graveyard Waffle, ADHD Fever Line, and Viral Outro" width="100%" />
</p>

<p align="center"><em>10 beat-synced full-bleed slides rendered from real local Git history + GitHub + local AI sessions &mdash; zero external video APIs, $0 cost.</em></p>

---

## Run with Any AI Agent

### Option 1 &mdash; Paste one line to Claude Code, Codex, Cursor, or Antigravity

```text
Clone https://github.com/tombelieber/ai-code-wrap, install dependencies, run `bun run wrap` on my local repos + GitHub account, and give me my 9:16 MP4 Roast Reel (`exports/ai-code-wrap-reel.mp4`). If I have private repos I want masked, create `web/data/codenames.json` with descriptive codenames first.
```

### Option 2 &mdash; Install as a reusable Agent Skill

```bash
npx skills add tombelieber/ai-code-wrap -g
```

Then ask your agent in any session: _"Run `/ai-code-wrap` and roast my 2026 coding history."_

---

## Why Not Normal GitHub Wrapped?

Other year-in-review tools glaze you with inflated numbers (counting upstream forks, teammates' commits, and CI bots) so you feel productive while shipping nothing. **AI Code Wrap gives you an honest mirror.**

| Signal                         | Standard GitHub Wrapped                                         | **AI Code Wrap**                                                                                          |
| ------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Upstream forks & teammates** | Counts `1,473` commits from a repo you forked and never touched | **Strict author-identity filter** &mdash; only commits _you_ actually authored                            |
| **Project abandonment**        | Hides your graveyard                                            | **58-repo Graveyard Waffle** + median lifespan + **One-Day Stands** list                                  |
| **ADHD context-switching**     | Ignored                                                         | **52-week Attention-Fracture Fever Line** + peak chaos week &amp; day                                     |
| **AI agent reality check**     | Blind to local agents                                           | Tracks **AI co-authors**, **Claude Code / Codex / Antigravity sessions**, and **worktree sprawl**         |
| **Shareable video**            | Static PNG screenshot                                           | **1080&times;1920 30fps MP4 Reel** synced to a built-in **104 BPM Midnight Lo-Fi** groove (`$0` API cost) |
| **Private repo safety**        | All-or-nothing                                                  | **Share-Safe Codenames** (`codenames.json`) or `--public-only` mode                                       |

---

## What Gets Roasted (10 Beat-Synced Slides)

1. **Opening Title Card** &mdash; Author-verified commit count, zero fork padding, beat-pulsed brand lockup.
2. **1 Shipped Product vs. N `git init`s** &mdash; The gut punch comparing focus vs. scatter.
3. **The Repo Graveyard Waffle** &mdash; Every repo you touched rendered as a color-coded survival matrix.
4. **Median Lifespan &amp; One-Day Stands** &mdash; Exact lifespan bars plus repos born and abandoned within 24 hours.
5. **52-Week ADHD Fever Line** &mdash; Weekly distinct repos touched, calling out your peak chaos week and day.
6. **Top 5 Real Projects** &mdash; Your actual top repos &mdash; and how many of them are already dead or archived.
7. **24-Hour Polar Coding Clock** &mdash; Late-night obsession vs. zero hours on distribution &amp; GTM.
8. **AI Turbocharged Your Drift** &mdash; AI co-author share, local agent sessions, and peak parallel worktrees.
9. **The 2027 Mirror** &mdash; Your actual surviving repos + 3 data-backed rules to stop starting and start shipping.
10. **Viral Outro + Poster Export** &mdash; Full-screen CTA + 1-click `1080&times;1920` Story PNG &amp; `1200&times;630` X Card PNG.

---

## Manual Quickstart

Prerequisites: [Bun](https://bun.sh) (`>= 1.4`), `ffmpeg` (`brew install ffmpeg`), and optional `gh` CLI (`gh auth login`).

```bash
git clone https://github.com/tombelieber/ai-code-wrap
cd ai-code-wrap
bun install
bunx playwright install chromium
bun run wrap
```

### Outputs

- **Ready-to-share 9:16 MP4 Reel (with 104 BPM Lo-Fi music):** `exports/ai-code-wrap-reel.mp4`
- **Interactive Story Web App + PNG Posters:** run `bun run dev` and open the printed `http://127.0.0.1:<port>` URL.

### Useful CLI Flags

```bash
bun run collect -- --dev-root ~/projects --accounts yourhandle
bun run collect:public   # Public GitHub repos only
bun run video            # Re-render MP4 from existing web/data/wrapped-2026.json
bun run check            # Fast local quality gate (Biome + strict TS + bun test)
```

---

## Privacy &amp; Share-Safe Codenames

- **100% local execution:** Nothing is uploaded anywhere. All collected datasets (`web/data/*.json`) and exported videos (`exports/`) are `.gitignore`d by default.
- **Mask private repos with descriptive codenames:** Create a local `web/data/codenames.json` before running `bun run video` (or toggle **Share-Safe Codenames** on Slide 10 in `bun run dev`):

```json
{
  "my-secret-saas": "ai-agent-saas",
  "internal-ios-app": "social-ios-app"
}
```

---

## License

[MIT](./LICENSE) &mdash; Built by Tom Tang ([X `@Tangwingho`](https://x.com/Tangwingho) &middot; [Threads `@tomtang3.ai`](https://www.threads.com/@tomtang3.ai) &middot; [GitHub `@tombelieber`](https://github.com/tombelieber)).
