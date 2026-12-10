/**
 * @typedef {import("../scripts/lib/metrics.ts").Dataset} Dataset
 * @typedef {Record<string, string>} CodenameMap
 */

/** @param {number | null | undefined} n */
const fmt = (n) => new Intl.NumberFormat("en-US").format(n ?? 0);

/**
 * @param {Dataset["topRepos"][number]} repo
 * @param {CodenameMap} codenames
 * @param {boolean} maskPrivate
 */
function displayLabel(repo, codenames, maskPrivate) {
  if (!maskPrivate || repo.visibility === "public") return repo.shortName;
  return codenames[repo.shortName] ?? "stealth-project";
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Dataset} data
 * @param {{ codenames?: CodenameMap; maskPrivate?: boolean }} [opts]
 */
export function renderStoryPoster(canvas, data, opts = {}) {
  const codenames = opts.codenames ?? {};
  const maskPrivate = opts.maskPrivate ?? false;
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const s = data.summary;
  const ab = data.abandonment;
  const f = data.focus;

  ctx.fillStyle = "#0C0D11";
  ctx.fillRect(0, 0, W, H);

  // Subtle top crimson wash
  const grad = ctx.createRadialGradient(W * 0.85, 160, 40, W * 0.85, 160, 560);
  grad.addColorStop(0, "rgba(255, 59, 92, 0.24)");
  grad.addColorStop(1, "rgba(255, 59, 92, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 800);

  // Title
  ctx.fillStyle = "#FF3B5C";
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText("2026 ROAST RECEIPT · AUTHOR-VERIFIED", 84, 130);

  ctx.fillStyle = "#F6F6F2";
  ctx.font = '800 84px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${s.totalReposCreated2026} repos started.`, 80, 245);
  ctx.fillStyle = "#FF3B5C";
  ctx.fillText(`${ab.diedUnder14dCount} dead < 14 days.`, 80, 342);

  ctx.fillStyle = "#B8BCCB";
  ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${fmt(s.totalCommits)} real commits · ${ab.medianLifespanDays}d median lifespan · ${ab.oneDayStandsCount} one-day stands`,
    84,
    412,
  );

  // Mini Graveyard Waffle Matrix on canvas
  const cols = 15;
  const cell = 48;
  const gap = 12;
  const startX = 84;
  const startY = 472;
  const colors = {
    survivor: "#22D394",
    fresh: "#FBBF24",
    abandoned: "#FF4764",
    "one-day": "#FF4764",
    archived: "#4B505E",
  };
  const ordered = [
    ...ab.repoLifespans.filter((r) => r.status === "survivor"),
    ...ab.repoLifespans.filter((r) => r.status === "fresh"),
    ...ab.repoLifespans.filter((r) => r.status === "abandoned" || r.status === "one-day"),
    ...ab.repoLifespans.filter((r) => r.status === "archived"),
  ];
  ordered.forEach((r, idx) => {
    const x = startX + (idx % cols) * (cell + gap);
    const y = startY + Math.floor(idx / cols) * (cell + gap);
    ctx.fillStyle = colors[r.status] ?? "#4B505E";
    roundRect(ctx, x, y, cell, cell, 10);
    ctx.fill();
  });

  // 3 Honest Receipts strip
  const receiptY = 760;
  const pills = [
    { val: `${f.maxReposInOneWeek} repos`, sub: "jumped in 1 week", color: "#FF8C24" },
    {
      val: `${data.clock.nightOwlPct}%`,
      sub: `night · peak ${String(data.clock.peakHour ?? 0).padStart(2, "0")}:00`,
      color: "#38E8FF",
    },
    {
      val: `${data.ai.coAuthoredPct}% AI`,
      sub: `${data.ai.maxWorktrees}× max worktrees`,
      color: "#CCFF00",
    },
  ];
  pills.forEach((p, idx) => {
    const x = 84 + idx * 310;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, x, receiptY, 292, 160, 22);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.font = '800 46px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(p.val, x + 24, receiptY + 78);
    ctx.fillStyle = "#C2C5D3";
    ctx.font = '600 21px "IBM Plex Mono", monospace';
    ctx.fillText(p.sub, x + 24, receiptY + 124);
  });

  // Top 5 Real Repos
  ctx.fillStyle = "#CCFF00";
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillText("WHERE YOUR COMMITS ACTUALLY WENT", 84, 998);

  data.topRepos.slice(0, 5).forEach((r, idx) => {
    const y = 1036 + idx * 96;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, 84, y, W - 168, 78, 16);
    ctx.fill();

    ctx.fillStyle = "#CCFF00";
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillText(`0${idx + 1}`, 110, y + 49);

    ctx.fillStyle = "#F6F6F2";
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    const rawName = displayLabel(r, codenames, maskPrivate);
    const label = rawName.length > 22 ? `${rawName.slice(0, 21)}…` : rawName;
    ctx.fillText(label, 172, y + 49);

    const alive = r.status === "survivor" || r.status === "fresh";
    ctx.fillStyle = alive ? "#22D394" : "#FF4764";
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillText(alive ? `${r.lifespanDays}d ALIVE` : `${r.lifespanDays}d DEAD`, 580, y + 48);

    ctx.fillStyle = "#F6F6F2";
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    const cText = fmt(r.commits);
    const tw = ctx.measureText(cText).width;
    ctx.fillText(cText, W - 110 - tw, y + 49);
  });

  // Bottom Persona / 2027 Rule Card
  ctx.fillStyle = "#CCFF00";
  roundRect(ctx, 84, 1555, W - 168, 235, 28);
  ctx.fill();

  ctx.fillStyle = "#0C0D11";
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText("DIAGNOSIS", 120, 1612);

  ctx.font = '800 50px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(data.persona.title, 120, 1680);

  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("2027 Rule: Stop running `git init`. Ship & distribute 2 winners.", 120, 1742);

  ctx.fillStyle = "rgba(246,246,242,0.68)";
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText("Get your 2026 Roast -> github.com/tombelieber/code-wrapped-2026", 84, 1852);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Dataset} data
 * @param {{ codenames?: CodenameMap; maskPrivate?: boolean }} [opts]
 */
export function renderXCardPoster(canvas, data, opts = {}) {
  const codenames = opts.codenames ?? {};
  const maskPrivate = opts.maskPrivate ?? false;
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const s = data.summary;
  const ab = data.abandonment;

  ctx.fillStyle = "#0C0D11";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#FF3B5C";
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.fillText("2026 CODE + AI ROAST WRAPPED", 58, 70);

  ctx.fillStyle = "#F6F6F2";
  ctx.font = '800 62px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${s.totalReposCreated2026} repos started.`, 56, 154);
  ctx.fillStyle = "#FF3B5C";
  ctx.fillText(`${ab.diedUnder14dCount} dead < 14d.`, 56, 226);

  ctx.fillStyle = "#C2C5D3";
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${fmt(s.totalCommits)} commits · ${ab.medianLifespanDays}d median life · ${data.focus.maxReposInOneWeek} repos in 1 wk`,
    58,
    276,
  );

  // Diagnosis pill
  ctx.fillStyle = "#CCFF00";
  roundRect(ctx, 58, 318, 540, 148, 20);
  ctx.fill();
  ctx.fillStyle = "#0C0D11";
  ctx.font = '700 17px "IBM Plex Mono", monospace';
  ctx.fillText("2026 DIAGNOSIS", 82, 356);
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(data.persona.title, 82, 404);
  ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("2027 Rule: Less git init, more distribution.", 82, 442);

  // Right column top 5
  ctx.fillStyle = "#38E8FF";
  ctx.font = '700 19px "IBM Plex Mono", monospace';
  ctx.fillText("TOP 5 REAL REPOS (AUTHOR-VERIFIED)", 646, 70);

  data.topRepos.slice(0, 5).forEach((r, idx) => {
    const y = 98 + idx * 86;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, 646, y, 496, 70, 14);
    ctx.fill();
    ctx.fillStyle = "#CCFF00";
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillText(`0${idx + 1}`, 668, y + 43);
    ctx.fillStyle = "#F6F6F2";
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    const rawName = displayLabel(r, codenames, maskPrivate);
    const label = rawName.length > 18 ? `${rawName.slice(0, 17)}…` : rawName;
    ctx.fillText(label, 720, y + 43);
    const alive = r.status === "survivor" || r.status === "fresh";
    ctx.fillStyle = alive ? "#22D394" : "#FF4764";
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText(alive ? "ALIVE" : "DEAD", 965, y + 42);
    ctx.fillStyle = "#F6F6F2";
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    const cText = fmt(r.commits);
    const tw = ctx.measureText(cText).width;
    ctx.fillText(cText, 1122 - tw, y + 43);
  });

  ctx.fillStyle = "rgba(246,246,242,0.68)";
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    `Peak ${String(data.clock.peakHour ?? 0).padStart(2, "0")}:00 HKT · ${data.ai.coAuthoredPct}% AI · Get yours -> github.com/tombelieber/code-wrapped-2026`,
    58,
    568,
  );
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} filename
 */
export function downloadCanvasPng(canvas, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
