# code-wrapped-2026

Spotify Wrapped-style interactive **2026 Git + GitHub + AI Wrap** generator and static web app.

## Canonical Commands

| Goal                                                                 | Command                  |
| -------------------------------------------------------------------- | ------------------------ |
| Fast static gate (`<1s`)                                             | `bun run check:fast`     |
| TypeScript strict check                                              | `bun run typecheck`      |
| Unit tests                                                           | `bun test`               |
| Full local check                                                     | `bun run check`          |
| Collect FULL 2026 data (personal + VickyAI, public + private tagged) | `bun run collect`        |
| Collect Public-Only sanitized data                                   | `bun run collect:public` |
| Run local preview server (dynamic port via `PORT=0`)                 | `bun run dev`            |

## Invariants

- `web/` stays zero-bundler browser-native ESM so it deploys directly to Cloudflare Pages or any static host.
- Never commit raw tokens, emails, or personal filesystem paths into `web/data/*.json`.
- Every repo in the dataset carries `visibility: "public" | "private"` so `--public-only` filtering stays deterministic.
