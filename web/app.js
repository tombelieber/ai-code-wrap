import { VibeMusicEngine } from "./music.js";
import { downloadCanvasPng, renderStoryPoster, renderXCardPoster } from "./poster.js";

/**
 * @typedef {import("../scripts/lib/metrics.ts").Dataset} Dataset
 */

/** @param {number | null | undefined} n */
const fmt = (n) => new Intl.NumberFormat("en-US").format(n ?? 0);
const SLIDE_DURATION_MS = 8500;
const LIGHT_THEMES = new Set([2, 7]);
const SLIDE_ENERGY = [0.25, 0.55, 0.6, 0.8, 0.72, 0.68, 0.9, 0.35, 0.55];

const ICON_VOL_ON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
const ICON_VOL_OFF = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
const ICON_PAUSE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
const ICON_PLAY = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
const ICON_DOWNLOAD = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;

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
 * SVG Waffle Dot-Matrix of ALL 2026 repos by survival status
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
    survivor: "#22d394",
    fresh: "#fbbf24",
    abandoned: "#ff4764",
    "one-day": "#ff4764",
    archived: "#5c4d52",
  };

  const cells = ordered
    .map((r, i) => {
      const x = (i % cols) * (cell + gap);
      const y = Math.floor(i / cols) * (cell + gap);
      const fill = palette[r.status];
      const slash =
        r.status === "one-day" || r.status === "archived"
          ? `<line x1="${x + 6}" y1="${y + 6}" x2="${x + cell - 6}" y2="${y + cell - 6}" stroke="#140b0e" stroke-width="2" stroke-linecap="round"/>`
          : "";
      return `<g><title>${escapeHtml(r.shortName)}: ${r.commits} commits · ${r.lifespanDays}d (${r.status})</title><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="6" fill="${fill}"/>${slash}</g>`;
    })
    .join("");

  return `<svg class="waffle-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grid of all ${ordered.length} 2026 repositories by survival">${cells}</svg>`;
}

/**
 * SVG 52-Week Context-Switching Fever Line Chart
 * @param {Dataset["focus"]["weeklySeries"]} series
 * @param {number} peakWeek
 */
function buildFeverSvg(series, peakWeek) {
  const W = 360;
  const H = 148;
  const padL = 24;
  const padR = 12;
  const padT = 18;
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

  // Subtle horizontal ref line at 2 repos ("healthy focus cap")
  const healthyY = padT + plotH - (2 / maxVal) * plotH;

  return `
    <svg class="fever-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly distinct repos touched in 2026">
      <defs>
        <linearGradient id="feverFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff8c24" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#ff8c24" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${healthyY.toFixed(1)}" x2="${W - padR}" y2="${healthyY.toFixed(1)}" stroke="#38bdf8" stroke-dasharray="4 4" stroke-width="1" opacity="0.65"/>
      <text x="${padL + 2}" y="${(healthyY - 4).toFixed(1)}" fill="#38bdf8" font-family="IBM Plex Mono, monospace" font-size="8.5">focus cap (2 repos/wk)</text>
      <path d="${areaPath}" fill="url(#feverFill)"/>
      <path d="${linePath}" fill="none" stroke="#ff8c24" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="5" fill="#ff8c24" stroke="#0a101f" stroke-width="2"/>
      <text x="${Math.min(W - 92, Math.max(padL, peakPt.x - 40)).toFixed(1)}" y="${Math.max(12, peakPt.y - 9).toFixed(1)}" fill="#ffb46b" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700">W${peakPt.w.week}: ${peakPt.w.distinctRepos} repos</text>
      <text x="${padL}" y="${H - 5}" fill="#8ea1c4" font-family="IBM Plex Mono, monospace" font-size="9">Jan</text>
      <text x="${(padL + plotW * 0.48).toFixed(0)}" y="${H - 5}" fill="#8ea1c4" font-family="IBM Plex Mono, monospace" font-size="9">Jun</text>
      <text x="${W - 26}" y="${H - 5}" fill="#8ea1c4" font-family="IBM Plex Mono, monospace" font-size="9">Dec</text>
    </svg>
  `;
}

/**
 * SVG 24-Hour Polar Radial Clock (HKT)
 * @param {number[]} hours
 */
function buildPolarClockSvg(hours) {
  const cx = 95;
  const cy = 95;
  const innerR = 26;
  const maxR = 72;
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
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isNight ? "#38e8ff" : "rgba(238,249,255,0.28)"}" stroke-width="${isNight ? 5 : 3.5}" stroke-linecap="round"><title>${formatHour(h)}: ${fmt(count)} commits</title></line>`;
    })
    .join("");

  return `
    <svg class="polar-svg" viewBox="0 0 190 190" role="img" aria-label="24-hour Hong Kong coding clock">
      <circle cx="${cx}" cy="${cy}" r="${maxR}" fill="none" stroke="rgba(238,249,255,0.1)" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy}" r="${(innerR + maxR) / 2}" fill="none" stroke="rgba(238,249,255,0.08)" stroke-dasharray="3 3" stroke-width="1"/>
      ${spokes}
      <circle cx="${cx}" cy="${cy}" r="${innerR - 4}" fill="#07131a"/>
      <text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#a9d0df" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="700">HKT</text>
      <text x="${cx}" y="14" text-anchor="middle" fill="#38e8ff" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700">00</text>
      <text x="178" y="${cy + 3}" text-anchor="middle" fill="#a9d0df" font-family="IBM Plex Mono, monospace" font-size="9">06</text>
      <text x="${cx}" y="184" text-anchor="middle" fill="#a9d0df" font-family="IBM Plex Mono, monospace" font-size="9">12</text>
      <text x="11" y="${cy + 3}" text-anchor="middle" fill="#a9d0df" font-family="IBM Plex Mono, monospace" font-size="9">18</text>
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

  // Pick contrasting lifespan examples: top 2 survivors vs top abandoned/archived
  const contrastList = [
    ...ab.repoLifespans.filter((r) => r.status === "survivor").slice(0, 2),
    ...ab.repoLifespans
      .filter((r) => r.status === "abandoned" || r.status === "archived")
      .slice(0, 3),
    ...ab.repoLifespans.filter((r) => r.status === "one-day").slice(0, 2),
  ].slice(0, 6);
  const maxLife = Math.max(30, ...contrastList.map((r) => r.lifespanDays));

  const top5 = data.topRepos.slice(0, 5);
  const maxTopCommits = Math.max(1, top5[0]?.commits ?? 1);
  const deadInTop5 = top5.filter((r) => r.status !== "survivor" && r.status !== "fresh");
  const deadTop5Commits = deadInTop5.reduce((sum, r) => sum + r.commits, 0);

  const aiPct = Math.round(ai.coAuthoredPct);
  const humanPct = Math.max(0, 100 - aiPct);

  return [
    // Slide 0: Brutal Opening + Sound Unlock CTA
    `
      <h1 class="headline">Other founders shipped 1 product and made $. You opened <em>${s.totalReposCreated2026} repos.</em></h1>
      <div class="vs-stage">
        <div class="vs-side">
          <div class="vs-num good">1</div>
          <div class="vs-lbl">Product shipped, marketed &amp; monetized</div>
        </div>
        <div class="vs-divider">VS</div>
        <div class="vs-side">
          <div class="vs-num bad">${s.totalReposActive2026}</div>
          <div class="vs-lbl">Repos you started &amp; scattered across in 2026</div>
        </div>
      </div>
      <p class="lead">Zero fork padding. Zero teammates. Just <strong>${fmt(s.totalCommits)} real commits</strong> written by you — and an uncomfortable mirror.</p>
      <div class="cta-stack">
        <button type="button" class="primary-cta" id="startMusicBtn">
          ${ICON_PLAY}
          <span>Play 2026 Roast · With Music</span>
        </button>
        <button type="button" class="ghost-cta" id="startMutedBtn">Continue muted</button>
      </div>
    `,

    // Slide 1: The 58-Repo Graveyard Waffle Matrix
    `
      <h2 class="headline"><em>${ab.diedUnder30dCount} of ${ab.eligibleCount}</em> projects died before Day 30.</h2>
      <div class="viz-box">
        ${buildWaffleSvg(ab.repoLifespans)}
        <div class="legend-row">
          <span class="legend-item"><i class="swatch" style="background:#22d394"></i>${ab.survivorsCount} survived 30d+</span>
          <span class="legend-item"><i class="swatch" style="background:#ff4764"></i>${ab.diedUnder14dCount} dead &lt;14d</span>
          <span class="legend-item"><i class="swatch" style="background:#5c4d52"></i>${s.archivedCount2026} archived</span>
        </div>
      </div>
      <p class="lead">Every square is a real repo you touched in 2026. Only <strong>${ab.survivalRatePct}%</strong> made it past a single month. You don't have a coding problem — you have a <strong>quitting-at-the-boring-part</strong> problem.</p>
    `,

    // Slide 2: The 10-Day Attention Span (Lifespan Strip Chart)
    `
      <h2 class="headline">Your median repo lived <em>${ab.medianLifespanDays} days.</em></h2>
      <div class="lifespan-list">
        ${contrastList
          .map((r) => {
            const pct = Math.max(3, Math.round((r.lifespanDays / maxLife) * 100));
            const alive = r.status === "survivor";
            const color = alive ? "#12805c" : "#e03e2d";
            return `
              <div class="life-row">
                <div class="life-name">${escapeHtml(r.shortName)}</div>
                <div class="life-track"><div class="life-bar" style="width:${pct}%;background:${color}"></div></div>
                <div class="life-days" style="color:${color}">${r.lifespanDays}d</div>
              </div>
            `;
          })
          .join("")}
      </div>
      <p class="lead">Plus <strong>${ab.oneDayStandsCount} one-day stands</strong> — repos born and abandoned within 24 hours:</p>
      <div class="grave-chips">
        ${ab.oneDayStandNames
          .slice(0, 6)
          .map((n) => `<span class="grave-chip">${escapeHtml(n)}</span>`)
          .join("")}
      </div>
    `,

    // Slide 3: Peak ADHD Context Switching (52-Week Fever Line)
    `
      <h2 class="headline">Week ${f.peakChaosWeekNumber}: you jumped across <em>${f.maxReposInOneWeek} repos</em> in 7 days.</h2>
      <div class="viz-box">
        ${buildFeverSvg(f.weeklySeries, f.peakChaosWeekNumber)}
      </div>
      <p class="lead">On <strong>${escapeHtml(f.peakChaosDayDate ?? "—")}</strong> alone, you committed to <strong>${f.maxReposInOneDay} different projects in one day</strong>. Every context switch is unpaid tax on your real products:</p>
      <div class="chaos-tags">
        ${f.peakChaosWeekRepos
          .slice(0, 6)
          .map((n) => `<span class="chaos-tag">${escapeHtml(n)}</span>`)
          .join("")}
      </div>
    `,

    // Slide 4: Where Your 8,318 Real Commits Actually Went
    `
      <h2 class="headline">Even in your Top 5, <em>${deadInTop5.length} projects</em> are already dead.</h2>
      <div class="rank-bars">
        ${top5
          .map((r) => {
            const pct = Math.max(8, Math.round((r.commits / maxTopCommits) * 100));
            const alive = r.status === "survivor" || r.status === "fresh";
            const color = alive ? "#ccff00" : "#ff4d6d";
            return `
              <div class="rank-item">
                <div class="rank-top">
                  <div class="rank-title">
                    <span class="name">${escapeHtml(r.shortName)}</span>
                    <span class="status-badge ${alive ? "alive" : "dead"}">${alive ? `${r.lifespanDays}d` : r.status}</span>
                  </div>
                  <span class="mono" style="font-size:13px;font-weight:700">${fmt(r.commits)}</span>
                </div>
                <div class="rank-bar-track">
                  <div class="rank-bar-fill" style="width:${pct}%;background:${color}"></div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
      <p class="lead">You burned <strong>${fmt(deadTop5Commits)} commits</strong> on Top-5 repos you abandoned, plus <strong>${fmt(f.scatteredCommits)} commits</strong> scattered across 55 side quests.</p>
    `,

    // Slide 5: 3 AM Hero, Zero Distribution (Polar Clock)
    `
      <h2 class="headline"><em>${formatHour(clk.peakHour)}</em> peak hour. Zero hours on GTM.</h2>
      <div class="polar-wrap">
        ${buildPolarClockSvg(clk.hours)}
        <div class="polar-callouts">
          <div>
            <div class="callout-num">${clk.nightOwlPct}%</div>
            <div class="callout-sub">of commits between 22:00 and 04:00 HKT</div>
          </div>
          <div>
            <div class="callout-num">${st.longestStreakDays}d</div>
            <div class="callout-sub">longest streak (${escapeHtml(clk.peakWeekday ?? "—")}s hit hardest)</div>
          </div>
        </div>
      </div>
      <p class="lead">On <strong>${escapeHtml(st.peakDayDate ?? "—")}</strong> you pushed <strong>${fmt(st.peakDayCommits)} commits</strong> in 24 hours. Imagine if even 20% of that 3 AM obsession went into users, pricing, and distribution.</p>
    `,

    // Slide 6: AI Made Your ADHD 10x Faster
    `
      <h2 class="headline">AI didn't fix your focus. It <em>turbocharged</em> your drift.</h2>
      <div class="viz-box">
        <div class="ratio-bar">
          <div class="ratio-ai" style="width:${aiPct}%"></div>
          <div class="ratio-human" style="width:${humanPct}%"></div>
        </div>
        <div class="legend-row" style="justify-content:space-between">
          <span class="legend-item"><i class="swatch" style="background:#ff4fa3"></i>AI Co-Authored ${ai.coAuthoredPct}% (${fmt(ai.coAuthoredCommits)})</span>
          <span class="legend-item">Solo ${humanPct}%</span>
        </div>
      </div>
      <div class="agent-strip">
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.claudeCode)}</div>
          <div class="agent-lbl">Claude Code</div>
        </div>
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.codex)}</div>
          <div class="agent-lbl">Codex</div>
        </div>
        <div class="agent-pill">
          <div class="agent-val">${fmt(ai.sessions.antigravity)}</div>
          <div class="agent-lbl">Antigravity</div>
        </div>
      </div>
      <p class="lead">You ran <strong>${ai.maxWorktrees} parallel worktrees</strong> on <strong>${escapeHtml(ai.maxWorktreesRepo ? ai.maxWorktreesRepo.split("/").pop() : "one repo")}</strong> — and then literally archived it. Speed without direction is just faster circles.</p>
    `,

    // Slide 7: The 2027 Mirror (Earned Constructive Reflection)
    `
      <h2 class="headline">The honest truth: you <em>can</em> finish when you stop starting.</h2>
      <p class="lead">Your own git log proves it. When you stayed in one repo, you built real survivors: ${
        ab.repoLifespans
          .filter((r) => r.status === "survivor")
          .slice(0, 4)
          .map((r) => `<strong>${escapeHtml(r.shortName)}</strong> (${r.lifespanDays}d)`)
          .join(", ") || "<strong>your top project</strong>"
      }.</p>
      <div class="rule-list">
        <div class="rule-row">
          <div class="rule-idx">01</div>
          <div class="rule-text">Hard cap: max 2 active repos per week (down from ${f.maxReposInOneWeek}).</div>
        </div>
        <div class="rule-row">
          <div class="rule-idx">02</div>
          <div class="rule-text">No new <code>git init</code> until an existing survivor ships GTM and real $.</div>
        </div>
        <div class="rule-row">
          <div class="rule-idx">03</div>
          <div class="rule-text">Day-14 rule: launch it to real users or archive it cleanly — zero zombie folders.</div>
        </div>
      </div>
    `,

    // Slide 8: The Roast Receipt Poster + Viral CTA
    `
      <h2 class="headline">Keep the receipt for 2027.</h2>
      <div class="poster-preview-wrap">
        <canvas class="poster-canvas" id="posterCanvas"></canvas>
        <div class="viral-cta">
          <div class="viral-cta-title">Get your own 2026 Roast in 30s</div>
          <div class="viral-cta-url mono">github.com/tombelieber/code-wrapped-2026</div>
        </div>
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
    // optional local override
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
  const datasetTag = document.getElementById("datasetTag");
  const playBtn = document.getElementById("playBtn");
  const audioBtn = document.getElementById("audioBtn");
  const eqBars = document.getElementById("eqBars");

  if (!shell || !viewport || !track || !counter || !datasetTag) {
    throw new Error("Missing story shell elements");
  }

  datasetTag.textContent = String(data.dataset ?? "full").toUpperCase();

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
  const posterCanvas = /** @type {HTMLCanvasElement | null} */ (
    document.getElementById("posterCanvas")
  );
  const maskToggleBtn = document.getElementById("maskToggleBtn");

  function redrawPoster() {
    if (posterCanvas) renderStoryPoster(posterCanvas, data, { codenames, maskPrivate });
    if (maskToggleBtn) {
      maskToggleBtn.textContent = maskPrivate
        ? "Share-Safe Codenames: ON"
        : "Share-Safe Codenames: OFF";
      maskToggleBtn.classList.toggle("active", maskPrivate);
    }
  }

  redrawPoster();

  maskToggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    maskPrivate = !maskPrivate;
    redrawPoster();
  });

  document.getElementById("dlStoryBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = document.createElement("canvas");
    renderStoryPoster(c, data, { codenames, maskPrivate });
    downloadCanvasPng(c, `roast-wrapped-2026-story-${maskPrivate ? "share" : data.dataset}.png`);
  });

  document.getElementById("dlXBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = document.createElement("canvas");
    renderXCardPoster(c, data, { codenames, maskPrivate });
    downloadCanvasPng(c, `roast-wrapped-2026-x-card-${maskPrivate ? "share" : data.dataset}.png`);
  });

  let current = 0;
  let paused = true; // Start paused on Slide 1 so user unlocks music cleanly on first tap!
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
    if (counter) counter.textContent = `${current + 1} / ${total}`;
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
