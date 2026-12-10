import { VibeMusicEngine } from "./music.js";
import { downloadCanvasPng, renderStoryPoster, renderXCardPoster } from "./poster.js";

/**
 * @typedef {import("../scripts/lib/metrics.ts").Dataset} Dataset
 */

/** @param {number | null | undefined} n */
const fmt = (n) => new Intl.NumberFormat("en-US").format(n ?? 0);
// Synced to 104 BPM: 2 bars = 4615ms for interactive browsing
const SLIDE_DURATION_MS = 4615;
const LIGHT_THEMES = new Set([0, 3, 8, 9]);
const SLIDE_ENERGY = [0.45, 0.6, 0.72, 0.65, 0.85, 0.78, 0.72, 0.92, 0.42, 0.68];

const ICON_VOL_ON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
const ICON_VOL_OFF = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
const ICON_PAUSE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
const ICON_PLAY = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
const ICON_DOWNLOAD = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
const BRAND_EMBLEM = `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 5v14M17 5v5a4 4 0 0 1-4 4H7M15 18l3-3 3 3" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** @param {unknown} str */
function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** @param {number | null | undefined} h */
function formatHour(h) {
  if (h === null || h === undefined) return "—";
  return `${String(h).padStart(2, "0")}:00`;
}

/**
 * Staggered Pop-In Waffle Matrix of ALL 2026 repos on full-bleed Vermilion Red
 * @param {Dataset["abandonment"]["repoLifespans"]} repos
 */
function buildWaffleSvg(repos) {
  const ordered = [
    ...repos.filter((r) => r.status === "survivor"),
    ...repos.filter((r) => r.status === "fresh"),
    ...repos.filter((r) => r.status === "abandoned" || r.status === "one-day"),
    ...repos.filter((r) => r.status === "archived"),
  ];
  const cols = 12;
  const cell = 24;
  const gap = 5;
  const rows = Math.max(1, Math.ceil(ordered.length / cols));
  const W = cols * (cell + gap) - gap;
  const H = rows * (cell + gap) - gap;

  const palette = {
    survivor: "#d4ff00",
    fresh: "#ffffff",
    abandoned: "#09090b",
    "one-day": "#09090b",
    archived: "#4a0f16",
  };

  const cells = ordered
    .map((r, i) => {
      const x = (i % cols) * (cell + gap);
      const y = Math.floor(i / cols) * (cell + gap);
      const fill = palette[r.status];
      const delay = (i * 0.016).toFixed(3);
      const slash =
        r.status === "one-day" || r.status === "archived"
          ? `<line x1="${x + 6}" y1="${y + 6}" x2="${x + cell - 6}" y2="${y + cell - 6}" stroke="#ff2e3b" stroke-width="2.2" stroke-linecap="round"/>`
          : "";
      return `<g class="anim-tile" style="--d:${delay}s"><title>${escapeHtml(r.shortName)}: ${r.commits} commits · ${r.lifespanDays}d</title><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="6" fill="${fill}"/>${slash}</g>`;
    })
    .join("");

  return `<svg class="waffle-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grid of all ${ordered.length} 2026 repositories">${cells}</svg>`;
}

/**
 * Animated SVG 52-Week Context-Switching Fever Line on Electric Cobalt
 * @param {Dataset["focus"]["weeklySeries"]} series
 * @param {number} peakWeek
 */
function buildFeverSvg(series, peakWeek) {
  const W = 360;
  const H = 160;
  const padL = 20;
  const padR = 14;
  const padT = 22;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(4, ...series.map((w) => w.distinctRepos));

  const pts = series.map((w, idx) => {
    const x = padL + (idx / Math.max(1, series.length - 1)) * plotW;
    const y = padT + plotH - (w.distinctRepos / maxVal) * plotH;
    return { x, y, w };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${(padL + plotW).toFixed(1)},${(padT + plotH).toFixed(1)} L${padL},${(padT + plotH).toFixed(1)} Z`;
  const peakPt = pts.find((p) => p.w.week === peakWeek) ?? pts[0];
  const healthyY = padT + plotH - (2 / maxVal) * plotH;

  return `
    <svg class="fever-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly distinct repos touched in 2026">
      <line x1="${padL}" y1="${healthyY.toFixed(1)}" x2="${W - padR}" y2="${healthyY.toFixed(1)}" stroke="#ffffff" stroke-dasharray="4 4" stroke-width="1.2" opacity="0.45"/>
      <text x="${W - 104}" y="${(healthyY - 5).toFixed(1)}" fill="#ffffff" opacity="0.8" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">cap: 2 repos/wk</text>
      <path d="${areaPath}" fill="rgba(212,255,0,0.2)"/>
      <path class="anim-line" d="${linePath}" fill="none" stroke="#d4ff00" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="6" fill="#d4ff00" stroke="#1438ff" stroke-width="2.5"/>
      <text x="${Math.min(W - 102, Math.max(padL, peakPt.x - 42)).toFixed(1)}" y="${Math.max(14, peakPt.y - 10).toFixed(1)}" fill="#d4ff00" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700">W${peakPt.w.week}: ${peakPt.w.distinctRepos} repos</text>
      <text x="${padL}" y="${H - 5}" fill="#d6e0ff" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">JAN</text>
      <text x="${(padL + plotW * 0.48).toFixed(0)}" y="${H - 5}" fill="#d6e0ff" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">JUN</text>
      <text x="${W - 30}" y="${H - 5}" fill="#d6e0ff" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">DEC</text>
    </svg>
  `;
}

/**
 * SVG 24-Hour Polar Radial Clock (HKT)
 * @param {number[]} hours
 */
function buildPolarClockSvg(hours) {
  const cx = 98;
  const cy = 98;
  const innerR = 26;
  const maxR = 74;
  const maxVal = Math.max(1, ...hours);

  const spokes = hours
    .map((count, h) => {
      const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
      const r = innerR + (count / maxVal) * (maxR - innerR);
      const x1 = cx + Math.cos(angle) * innerR;
      const y1 = cy + Math.sin(angle) * innerR;
      const x2 = cx + Math.cos(angle) * r;
      const y2 = cy + Math.sin(angle) * r;
      const isNight = h >= 22 || h < 4;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isNight ? "#00e5ff" : "rgba(239,250,255,0.28)"}" stroke-width="${isNight ? 5.5 : 3.5}" stroke-linecap="round"/>`;
    })
    .join("");

  return `
    <svg class="polar-svg" viewBox="0 0 196 196" role="img" aria-label="24-hour coding clock">
      <circle cx="${cx}" cy="${cy}" r="${maxR}" fill="none" stroke="rgba(239,250,255,0.14)" stroke-width="1"/>
      ${spokes}
      <circle cx="${cx}" cy="${cy}" r="${innerR - 4}" fill="#061019"/>
      <text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#00e5ff" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700">24H</text>
      <text x="${cx}" y="14" text-anchor="middle" fill="#00e5ff" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="700">00</text>
      <text x="184" y="${cy + 3}" text-anchor="middle" fill="#9fd1e4" font-family="IBM Plex Mono, monospace" font-size="9.5">06</text>
      <text x="${cx}" y="190" text-anchor="middle" fill="#9fd1e4" font-family="IBM Plex Mono, monospace" font-size="9.5">12</text>
      <text x="12" y="${cy + 3}" text-anchor="middle" fill="#9fd1e4" font-family="IBM Plex Mono, monospace" font-size="9.5">18</text>
    </svg>
  `;
}

/** @param {Dataset} data */
function buildSlides(data) {
  const s = data.summary;
  const st = data.streaks;
  const ab = data.abandonment;
  const f = data.focus;
  const clk = data.clock;
  const ai = data.ai;

  const contrastList = [
    ...ab.repoLifespans.filter((r) => r.status === "survivor").slice(0, 2),
    ...ab.repoLifespans
      .filter((r) => r.status === "abandoned" || r.status === "archived")
      .slice(0, 3),
    ...ab.repoLifespans.filter((r) => r.status === "one-day").slice(0, 1),
  ].slice(0, 6);
  const maxLife = Math.max(30, ...contrastList.map((r) => r.lifespanDays));

  const top5 = data.topRepos.slice(0, 5);
  const maxTopCommits = Math.max(1, top5[0]?.commits ?? 1);
  const deadInTop5 = top5.filter((r) => r.status !== "survivor" && r.status !== "fresh");
  const deadTop5Commits = deadInTop5.reduce((sum, r) => sum + r.commits, 0);

  const aiPct = Math.round(ai.coAuthoredPct);

  const survivorChips =
    ab.repoLifespans
      .filter((r) => r.status === "survivor")
      .slice(0, 4)
      .map((r) => `<strong>${escapeHtml(r.shortName)}</strong> (${r.lifespanDays}d)`)
      .join(", ") || "<strong>your top repo</strong>";

  return [
    // Slide 0: CINEMATIC OPENING TITLE CARD (Acid Lime Full-Bleed)
    `
      <div class="open-hero-row anim-1">
        <img class="open-avatar anim-pulse" src="./assets/creator-avatar.jpg" alt="@tombelieber" width="72" height="72" />
        <div class="open-emblem">${BRAND_EMBLEM}</div>
      </div>
      <div class="mega-year anim-1">2026</div>
      <h1 class="headline anim-2">Your Git &amp; AI Roast is ready.</h1>
      <div class="open-stamp anim-2">NO GLAZING · ONLY RECEIPTS</div>
      <p class="lead anim-3"><strong>${fmt(s.totalCommits)} author-verified commits.</strong> Zero forks. Zero teammates. Let's see how many ideas survived.</p>
      <div class="open-byline anim-3">X @TANGWINGHO · THREADS @TOMTANG3.AI</div>
      <div class="cta-stack anim-3">
        <button type="button" class="primary-cta" id="startMusicBtn">
          ${ICON_PLAY}
          <span>Play With 104 BPM Lo-Fi</span>
        </button>
        <button type="button" class="ghost-cta" id="startMutedBtn">Watch muted</button>
      </div>
    `,

    // Slide 1: THE GUT PUNCH (Pitch Black + Vermilion Red)
    `
      <h2 class="headline anim-1">Other founders shipped 1 product &amp; made $. You ran <code>git init</code> <em>${s.totalReposCreated2026}×</em>.</h2>
      <div class="vs-blocks anim-2">
        <div class="vs-col">
          <div class="vs-big">1</div>
          <div class="vs-lbl">Product shipped, marketed &amp; paid</div>
        </div>
        <div class="vs-col hot">
          <div class="vs-big">${s.totalReposActive2026}</div>
          <div class="vs-lbl">Repos you opened &amp; scattered across</div>
        </div>
      </div>
      <p class="lead anim-3"><strong>${fmt(s.totalCommits)} commits</strong> across <strong>${s.totalActiveDays} days</strong>. Legendary output — terrifying lack of focus.</p>
    `,

    // Slide 2: THE GRAVEYARD WAFFLE (Full-Bleed Vermilion Red)
    `
      <h2 class="headline anim-1"><em>${ab.diedUnder30dCount} of ${ab.eligibleCount}</em> projects died before Day 30.</h2>
      <div class="anim-2">${buildWaffleSvg(ab.repoLifespans)}</div>
      <div class="legend-row anim-2">
        <span class="legend-item"><i class="swatch" style="background:#d4ff00"></i>${ab.survivorsCount} survived 30d+</span>
        <span class="legend-item"><i class="swatch" style="background:#09090b"></i>${ab.diedUnder14dCount} dead &lt;14d</span>
        <span class="legend-item"><i class="swatch" style="background:#4a0f16"></i>${s.archivedCount2026} archived</span>
      </div>
      <p class="lead anim-3">Only <strong>${ab.survivalRatePct}%</strong> lasted a month. You don't have a coding problem — you have a <strong>quitting-at-the-boring-part</strong> problem.</p>
    `,

    // Slide 3: 10-DAY ATTENTION SPAN (Full-Bleed Warm Paper)
    `
      <h2 class="headline anim-1">Median repo lifespan: <em>${ab.medianLifespanDays} days.</em></h2>
      <div class="lifespan-list anim-2">
        ${contrastList
          .map((r) => {
            const pct = Math.max(4, Math.round((r.lifespanDays / maxLife) * 100));
            const alive = r.status === "survivor";
            const color = alive ? "#0c7a52" : "#e02828";
            return `
              <div class="life-row">
                <div class="life-name">${escapeHtml(r.shortName)}</div>
                <div class="life-track"><div class="life-bar anim-bar" style="width:${pct}%;background:${color}"></div></div>
                <div class="life-days" style="color:${color}">${r.lifespanDays}d</div>
              </div>
            `;
          })
          .join("")}
      </div>
      <p class="lead anim-3">Plus <strong>${ab.oneDayStandsCount} one-day stands</strong> born and abandoned in 24 hours:</p>
      <div class="grave-chips anim-3">
        ${ab.oneDayStandNames
          .slice(0, 6)
          .map((n) => `<span class="grave-chip">${escapeHtml(n)}</span>`)
          .join("")}
      </div>
    `,

    // Slide 4: PEAK ADHD FEVER LINE (Full-Bleed Electric Cobalt)
    `
      <h2 class="headline anim-1">Week ${f.peakChaosWeekNumber}: jumped across <em>${f.maxReposInOneWeek} repos</em> in 7 days.</h2>
      <div class="anim-2">${buildFeverSvg(f.weeklySeries, f.peakChaosWeekNumber)}</div>
      <p class="lead anim-3">Peak chaos day <strong>${escapeHtml(f.peakChaosDayDate ?? "—")}</strong>: <strong>${f.maxReposInOneDay} projects in 24 hours</strong>.</p>
      <div class="chaos-tags anim-3">
        ${f.peakChaosWeekRepos
          .slice(0, 6)
          .map((n) => `<span class="chaos-tag">${escapeHtml(n)}</span>`)
          .join("")}
      </div>
    `,

    // Slide 5: TOP 5 REAL REPOS (Pitch Black + Acid Lime / Red)
    `
      <h2 class="headline anim-1">Even in your Top 5, <em>${deadInTop5.length} projects</em> are dead.</h2>
      <div class="rank-bars anim-2">
        ${top5
          .map((r) => {
            const pct = Math.max(8, Math.round((r.commits / maxTopCommits) * 100));
            const alive = r.status === "survivor" || r.status === "fresh";
            const color = alive ? "#d4ff00" : "#ff2e3b";
            return `
              <div class="rank-item">
                <div class="rank-top">
                  <div class="rank-title">
                    <span class="name">${escapeHtml(r.shortName)}</span>
                    <span class="status-badge ${alive ? "alive" : "dead"}">${alive ? `${r.lifespanDays}d` : r.status}</span>
                  </div>
                  <span class="mono" style="font-size:14px;font-weight:700">${fmt(r.commits)}</span>
                </div>
                <div class="rank-bar-track">
                  <div class="rank-bar-fill anim-bar" style="width:${pct}%;background:${color}"></div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
      <p class="lead anim-3"><strong>${fmt(deadTop5Commits)} commits</strong> burned on dead Top-5 repos + <strong>${fmt(f.scatteredCommits)}</strong> on side quests.</p>
    `,

    // Slide 6: 3 AM POLAR CLOCK (Deep Midnight + Electric Cyan)
    `
      <h2 class="headline anim-1"><em>${formatHour(clk.peakHour)}</em> peak hour. Zero hours on GTM.</h2>
      <div class="polar-wrap anim-2">
        ${buildPolarClockSvg(clk.hours)}
        <div class="polar-callouts">
          <div>
            <div class="callout-num">${clk.nightOwlPct}%</div>
            <div class="callout-sub">between 22:00 &amp; 04:00</div>
          </div>
          <div>
            <div class="callout-num">${st.longestStreakDays}d</div>
            <div class="callout-sub">streak (${escapeHtml(clk.peakWeekday ?? "—")}s peak)</div>
          </div>
        </div>
      </div>
      <p class="lead anim-3"><strong>${fmt(st.peakDayCommits)} commits</strong> on ${escapeHtml(st.peakDayDate ?? "—")} alone. Imagine putting 20% of that energy into distribution.</p>
    `,

    // Slide 7: AI TURBOCHARGED DRIFT (Full-Bleed Hot Magenta)
    `
      <h2 class="headline anim-1">AI didn't cure your ADHD. It <em>turbocharged</em> it.</h2>
      <div class="mega-ai anim-2">${ai.coAuthoredPct}% AI</div>
      <div class="ratio-bar anim-2">
        <div class="ratio-ai anim-bar" style="width:${aiPct}%"></div>
      </div>
      <div class="agent-strip anim-2">
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.claudeCode)}</div>
          <div class="agent-lbl">CLAUDE CODE</div>
        </div>
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.codex)}</div>
          <div class="agent-lbl">CODEX</div>
        </div>
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.antigravity)}</div>
          <div class="agent-lbl">ANTIGRAVITY</div>
        </div>
      </div>
      <p class="lead anim-3"><strong>${ai.maxWorktrees} parallel worktrees</strong> on <strong>${escapeHtml(ai.maxWorktreesRepo ? ai.maxWorktreesRepo.split("/").pop() : "one repo")}</strong> — then you archived it.</p>
    `,

    // Slide 8: THE 2027 MIRROR (Full-Bleed Warm Paper)
    `
      <h2 class="headline anim-1">You <em>can</em> finish when you stop starting.</h2>
      <p class="lead anim-2">Proof from your own log: ${survivorChips}.</p>
      <div class="rule-list anim-3">
        <div class="rule-row">
          <div class="rule-idx">01</div>
          <div class="rule-text">Hard cap: max 2 active repos per week (down from ${f.maxReposInOneWeek}).</div>
        </div>
        <div class="rule-row">
          <div class="rule-idx">02</div>
          <div class="rule-text">No new <code>git init</code> until a live product ships GTM &amp; real $.</div>
        </div>
        <div class="rule-row">
          <div class="rule-idx">03</div>
          <div class="rule-text">Day-14 rule: launch to users or archive cleanly — zero zombie folders.</div>
        </div>
      </div>
    `,

    // Slide 9: FULL-SCREEN VIRAL OUTRO & BRAND CTA (Acid Lime Full-Bleed)
    `
      <div class="outro-creator anim-1">
        <img class="outro-avatar anim-pulse" src="./assets/creator-avatar.jpg" alt="@Tangwingho" width="60" height="60" />
        <div class="outro-creator-meta">
          <div class="outro-handle">@Tangwingho</div>
          <div class="outro-sub">X @TANGWINGHO · THREADS @TOMTANG3.AI</div>
        </div>
      </div>
      <h2 class="headline anim-1">Dare to roast your own 2026?</h2>
      <div class="outro-card anim-2">
        <div class="outro-kicker">RUN VIA CLAUDE · CODEX · CURSOR · ANTIGRAVITY</div>
        <div class="outro-url">github.com/tombelieber/ai-code-wrap</div>
        <div class="outro-steps">Paste the GitHub URL to your coding agent → get your author-verified 30s 9:16 Roast Reel in one command (<code>bun run wrap</code>).</div>
      </div>
      <div class="poster-mini-controls anim-3">
        <button type="button" class="mask-toggle" id="maskToggleBtn">Share-Safe Codenames: OFF</button>
        <div class="download-row">
          <button type="button" class="dl-btn" id="dlStoryBtn">${ICON_DOWNLOAD}<span>Story PNG</span></button>
          <button type="button" class="dl-btn secondary" id="dlXBtn">${ICON_DOWNLOAD}<span>X Card PNG</span></button>
        </div>
      </div>
    `,
  ];
}

/** @returns {Promise<Dataset>} */
async function loadDataset() {
  for (const url of ["./data/wrapped-2026.json", "./data/wrapped-2026.sample.json"]) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) return /** @type {Promise<Dataset>} */ (res.json());
    } catch {
      // try next
    }
  }
  throw new Error("No wrapped dataset found");
}

/** @returns {Promise<Record<string, string>>} */
async function loadCodenames() {
  try {
    const res = await fetch("./data/codenames.json", { cache: "no-store" });
    if (res.ok) return /** @type {Promise<Record<string, string>>} */ (res.json());
  } catch {
    // optional
  }
  return {};
}

async function init() {
  const [data, codenames] = await Promise.all([loadDataset(), loadCodenames()]);
  const music = new VibeMusicEngine();

  const shell = document.getElementById("storyShell");
  const viewport = document.getElementById("slidesViewport");
  const track = document.getElementById("progressTrack");
  const counter = document.getElementById("slideCounter");
  const playBtn = document.getElementById("playBtn");
  const audioBtn = document.getElementById("audioBtn");
  const eqBars = document.getElementById("eqBars");

  if (!shell || !viewport || !track || !counter) {
    throw new Error("Missing story shell elements");
  }

  const slidesHtml = buildSlides(data);
  const total = slidesHtml.length;

  viewport.innerHTML = slidesHtml
    .map((html, idx) => `<article class="slide theme-${idx}" data-index="${idx}">${html}</article>`)
    .join("");

  track.innerHTML = slidesHtml
    .map(
      (_, idx) =>
        `<button type="button" class="progress-seg" data-jump="${idx}" aria-label="Slide ${idx + 1}"><span class="progress-fill"></span></button>`,
    )
    .join("");

  const slideEls = [...viewport.querySelectorAll(".slide")];
  const segEls = /** @type {HTMLElement[]} */ ([...track.querySelectorAll(".progress-seg")]);
  const fillEls = segEls.map(
    (el) => /** @type {HTMLElement} */ (el.querySelector(".progress-fill")),
  );

  let maskPrivate = false;
  const maskToggleBtn = document.getElementById("maskToggleBtn");
  maskToggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    maskPrivate = !maskPrivate;
    maskToggleBtn.textContent = maskPrivate
      ? "Share-Safe Codenames: ON"
      : "Share-Safe Codenames: OFF";
    maskToggleBtn.classList.toggle("active", maskPrivate);
  });

  document.getElementById("dlStoryBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = document.createElement("canvas");
    renderStoryPoster(c, data, { codenames, maskPrivate });
    downloadCanvasPng(c, `git-roast-2026-story-${maskPrivate ? "share" : data.dataset}.png`);
  });

  document.getElementById("dlXBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = document.createElement("canvas");
    renderXCardPoster(c, data, { codenames, maskPrivate });
    downloadCanvasPng(c, `git-roast-2026-x-card-${maskPrivate ? "share" : data.dataset}.png`);
  });

  let current = 0;
  let paused = true;
  let elapsed = 0;
  let lastTick = performance.now();

  function syncHud() {
    if (playBtn) playBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    if (audioBtn) audioBtn.innerHTML = music.playing ? ICON_VOL_ON : ICON_VOL_OFF;
    eqBars?.classList.toggle("playing", music.playing);
  }

  /** @param {number} nextIndex */
  function showSlide(nextIndex, resetTimer = true) {
    current = Math.max(0, Math.min(total - 1, nextIndex));
    if (resetTimer) elapsed = 0;
    lastTick = performance.now();

    slideEls.forEach((el, i) => {
      el.classList.toggle("active", i === current);
    });
    segEls.forEach((el, i) => {
      el.classList.toggle("done", i < current);
      if (i > current) fillEls[i].style.width = "0%";
      if (i < current) fillEls[i].style.width = "100%";
    });

    if (shell) shell.dataset.light = LIGHT_THEMES.has(current) ? "true" : "false";
    if (counter) counter.textContent = `${String(current + 1).padStart(2, "0")} / ${total}`;
    music.setEnergy(SLIDE_ENERGY[current] ?? 0.5);
  }

  /** @param {number} now */
  function tick(now) {
    const dt = now - lastTick;
    lastTick = now;
    if (!paused && current < total - 1) {
      elapsed += dt;
      const pct = Math.min(100, (elapsed / SLIDE_DURATION_MS) * 100);
      fillEls[current].style.width = `${pct}%`;
      if (elapsed >= SLIDE_DURATION_MS) {
        showSlide(current + 1, true);
      }
    } else if (current === total - 1) {
      fillEls[current].style.width = "100%";
    }
    requestAnimationFrame(tick);
  }

  document.getElementById("startMusicBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    music.start();
    paused = false;
    showSlide(1, true);
    syncHud();
  });

  document.getElementById("startMutedBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    paused = false;
    showSlide(1, true);
    syncHud();
  });

  document.getElementById("tapPrev")?.addEventListener("click", () => showSlide(current - 1));
  document.getElementById("tapNext")?.addEventListener("click", () => showSlide(current + 1));

  segEls.forEach((seg) => {
    seg.addEventListener("click", () => showSlide(Number(seg.dataset.jump)));
  });

  playBtn?.addEventListener("click", () => {
    paused = !paused;
    syncHud();
  });

  audioBtn?.addEventListener("click", () => {
    music.toggle();
    syncHud();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") showSlide(current + 1);
    else if (e.key === "ArrowLeft") showSlide(current - 1);
    else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      syncHud();
    } else if (e.key.toLowerCase() === "m") {
      music.toggle();
      syncHud();
    }
  });

  let touchStartX = 0;
  shell.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  });
  shell.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (dx < -45) showSlide(current + 1);
    else if (dx > 45) showSlide(current - 1);
  });

  showSlide(0, true);
  syncHud();
  requestAnimationFrame(tick);
}

init().catch((err) => {
  document.body.innerHTML = `<pre style="color:#fff;padding:24px">${escapeHtml(err instanceof Error ? err.message : err)}</pre>`;
});
