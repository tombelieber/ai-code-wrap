import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const webRoot = resolve("web");
const outDir = resolve("exports");
const outFile = join(outDir, "ai-code-wrap-reel.mp4");
const dataPath = join(webRoot, "data", "wrapped-2026.json");
const codenamesPath = join(webRoot, "data", "codenames.json");

const BPM = 104;
const BAR_MS = (60 / BPM) * 4 * 1000; // 2307.69ms per 4-beat bar

// 20-bar exact beat-synced Reel structure (46.15s total, 5 exact 4-bar chord loops)
// 2 full bars (4.62s) per slide so every chart and roast line is comfortable to read
const SLIDE_BARS = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2];

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

function startTempServer() {
  return Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch(req) {
      const url = new URL(req.url);
      const reqPath = url.pathname === "/" ? "/index.html" : url.pathname;
      const fullPath = resolve(join(webRoot, reqPath));
      if (!fullPath.startsWith(webRoot) || !existsSync(fullPath)) {
        return new Response("Not found", { status: 404 });
      }
      const contentType = mimeTypes[extname(fullPath)] ?? "application/octet-stream";
      return new Response(Bun.file(fullPath), {
        headers: { "Content-Type": contentType, "Cache-Control": "no-store" },
      });
    },
  });
}

function synthesizeLofiWav(wavPath: string, totalSec: number) {
  const sampleRate = 44100;
  const totalSamples = Math.ceil((totalSec + 0.5) * sampleRate);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  const stepSec = 60 / BPM / 4;
  const CHORDS = [
    [174.61, 207.65, 261.63, 311.13, 392.0],
    [138.59, 174.61, 207.65, 261.63, 311.13],
    [116.54, 138.59, 174.61, 207.65, 261.63],
    [130.81, 164.81, 233.08, 293.66, 311.13],
  ];
  const BASS = [
    [87.31, 0, 0, 87.31, 0, 0, 103.83, 0, 0, 0, 87.31, 0, 0, 130.81, 0, 0],
    [69.3, 0, 0, 69.3, 0, 0, 87.31, 0, 0, 0, 69.3, 0, 0, 103.83, 0, 0],
    [58.27, 0, 0, 58.27, 0, 0, 69.3, 0, 0, 0, 58.27, 0, 0, 87.31, 0, 0],
    [65.41, 0, 0, 65.41, 0, 0, 77.78, 0, 0, 0, 98.0, 0, 0, 77.78, 0, 0],
  ];
  const PLUCKS = [
    [0, 0, 523.25, 0, 0, 622.25, 0, 0, 0, 0, 466.16, 0, 0, 0, 392.0, 0],
    [0, 0, 523.25, 0, 0, 0, 698.46, 0, 0, 0, 622.25, 0, 0, 523.25, 0, 0],
    [0, 0, 466.16, 0, 0, 523.25, 0, 0, 0, 0, 349.23, 0, 0, 0, 415.3, 0],
    [0, 0, 466.16, 0, 0, 0, 523.25, 0, 0, 466.16, 0, 0, 392.0, 0, 0, 0],
  ];

  let rng = 1337;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return (rng / 0xffffffff) * 2 - 1;
  };

  let t = 0;
  let step = 0;
  while (t < totalSec) {
    const bar = Math.floor(step / 16) % 4;
    const beat16 = step % 16;
    const startIdx = Math.floor(t * sampleRate);

    if (beat16 === 0 || beat16 === 10) {
      const dur = beat16 === 0 ? stepSec * 14.5 : stepSec * 5;
      const vol = beat16 === 0 ? 0.05 : 0.025;
      const len = Math.min(totalSamples - startIdx, Math.floor(dur * sampleRate));
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        const env = Math.min(1, dt / 0.03) * Math.exp(-dt * (beat16 === 0 ? 1.15 : 3.2));
        let sL = 0;
        let sR = 0;
        for (const f of CHORDS[bar]) {
          sL += Math.sin(2 * Math.PI * f * dt) + 0.25 * Math.sin(2 * Math.PI * f * 2 * dt);
          sR +=
            Math.sin(2 * Math.PI * f * 1.003 * dt) + 0.25 * Math.sin(2 * Math.PI * f * 2.003 * dt);
        }
        L[startIdx + i] += sL * env * vol;
        R[startIdx + i] += sR * env * vol;
      }
    }

    const bf = BASS[bar][beat16];
    if (bf) {
      const len = Math.min(totalSamples - startIdx, Math.floor(stepSec * 2.6 * sampleRate));
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        const val =
          Math.sin(2 * Math.PI * bf * dt) * Math.min(1, dt / 0.015) * Math.exp(-dt * 4.2) * 0.3;
        L[startIdx + i] += val;
        R[startIdx + i] += val;
      }
    }

    if (beat16 === 0 || beat16 === 10 || beat16 === 6) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.24 * sampleRate));
      const vol = beat16 === 0 ? 0.52 : 0.38;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        phase += (2 * Math.PI * (42 + 95 * Math.exp(-dt * 28))) / sampleRate;
        const val = Math.sin(phase) * Math.exp(-dt * 12) * vol;
        L[startIdx + i] += val;
        R[startIdx + i] += val;
      }
    }

    if (beat16 === 4 || beat16 === 12) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.14 * sampleRate));
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        lp = lp * 0.65 + rand() * 0.35;
        const body =
          Math.sin(2 * Math.PI * (120 + 100 * Math.exp(-dt * 35)) * dt) * Math.exp(-dt * 28) * 0.15;
        const noise = lp * Math.exp(-dt * 22) * 0.15;
        L[startIdx + i] += body + noise;
        R[startIdx + i] += body + noise * 0.92;
      }
    }

    if (beat16 % 2 === 0) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.045 * sampleRate));
      const vol = beat16 % 4 === 2 ? 0.068 : 0.034;
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        const n = rand();
        const hp = n - prev * 0.85;
        prev = n;
        const val = hp * Math.exp(-dt * 75) * vol;
        L[startIdx + i] += val;
        R[startIdx + i] += val;
      }
    }

    const pf = PLUCKS[bar][beat16];
    if (pf) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.36 * sampleRate));
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        const val =
          Math.sin(2 * Math.PI * pf * dt) * Math.min(1, dt / 0.01) * Math.exp(-dt * 8.5) * 0.068;
        L[startIdx + i] += val * 0.85;
        R[startIdx + i] += val * 1.15;
      }
    }

    t += stepSec * (step % 2 === 0 ? 1.12 : 0.88);
    step++;
  }

  const wavBuf = Buffer.alloc(44 + totalSamples * 4);
  wavBuf.write("RIFF", 0);
  wavBuf.writeUInt32LE(36 + totalSamples * 4, 4);
  wavBuf.write("WAVE", 8);
  wavBuf.write("fmt ", 12);
  wavBuf.writeUInt32LE(16, 16);
  wavBuf.writeUInt16LE(1, 20);
  wavBuf.writeUInt16LE(2, 22);
  wavBuf.writeUInt32LE(sampleRate, 24);
  wavBuf.writeUInt32LE(sampleRate * 4, 28);
  wavBuf.writeUInt16LE(4, 32);
  wavBuf.writeUInt16LE(16, 34);
  wavBuf.write("data", 36);
  wavBuf.writeUInt32LE(totalSamples * 4, 40);

  const fadeIn = Math.floor(0.25 * sampleRate);
  const fadeOut = Math.floor(1.4 * sampleRate);
  for (let i = 0; i < totalSamples; i++) {
    let env = 1;
    if (i < fadeIn) env = i / fadeIn;
    else if (i > totalSamples - fadeOut) env = Math.max(0, (totalSamples - i) / fadeOut);
    const sL = Math.tanh(L[i] * 1.18) * env;
    const sR = Math.tanh(R[i] * 1.18) * env;
    wavBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sL * 32767))), 44 + i * 4);
    wavBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sR * 32767))), 44 + i * 4 + 2);
  }
  writeFileSync(wavPath, wavBuf);
}

async function main() {
  if (!existsSync(dataPath)) {
    throw new Error("Missing web/data/wrapped-2026.json — run `bun run collect` first.");
  }
  const useCodenames = process.argv.includes("--codenames") || existsSync(codenamesPath);
  const codenames: Record<string, string> =
    useCodenames && existsSync(codenamesPath)
      ? JSON.parse(readFileSync(codenamesPath, "utf8"))
      : {};

  mkdirSync(outDir, { recursive: true });
  const workDir = join(tmpdir(), `git-roast-video-${Date.now()}`);
  mkdirSync(workDir, { recursive: true });

  const server = startTempServer();
  const baseUrl = `http://127.0.0.1:${server.port}`;

  try {
    const browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
      recordVideo: {
        dir: workDir,
        size: { width: 1080, height: 1920 },
      },
    });
    const page = await context.newPage();

    if (Object.keys(codenames).length > 0) {
      await page.route("**/data/wrapped-2026.json", async (route) => {
        const raw = JSON.parse(readFileSync(dataPath, "utf8"));
        const mask = (name: string, vis: string) =>
          vis === "public" ? name : (codenames[name] ?? name);
        const visMap = new Map<string, string>(
          raw.abandonment.repoLifespans.map((r: { shortName: string; visibility: string }) => [
            r.shortName,
            r.visibility,
          ]),
        );
        const maskByShort = (s: string) => mask(s, visMap.get(s) ?? "private");

        raw.topRepos = raw.topRepos.map((r: { shortName: string; visibility: string }) => ({
          ...r,
          shortName: mask(r.shortName, r.visibility),
        }));
        raw.abandonment.repoLifespans = raw.abandonment.repoLifespans.map(
          (r: { shortName: string; visibility: string }) => ({
            ...r,
            shortName: mask(r.shortName, r.visibility),
          }),
        );
        raw.abandonment.oneDayStandNames = raw.abandonment.oneDayStandNames.map(maskByShort);
        raw.focus.peakChaosWeekRepos = raw.focus.peakChaosWeekRepos.map(maskByShort);
        raw.focus.peakChaosDayRepos = raw.focus.peakChaosDayRepos.map(maskByShort);
        if (raw.ai.maxWorktreesRepo) {
          const short = String(raw.ai.maxWorktreesRepo).split("/").pop() ?? "";
          raw.ai.maxWorktreesRepo = maskByShort(short);
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(raw),
        });
      });
    }

    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    // Scale 432x768 mobile composition by 2.5x to fill 1080x1920 edge-to-edge with crisp vectors
    await page.addStyleTag({
      content: `
        html, body { width: 1080px !important; height: 1920px !important; overflow: hidden !important; background: #09090b !important; }
        .stage { padding: 0 !important; width: 1080px !important; height: 1920px !important; display: block !important; }
        .story-shell {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          margin: 0 !important;
          width: 432px !important;
          height: 768px !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          transform: scale(2.5) !important;
          transform-origin: top left !important;
        }
        .hud-actions, .cta-stack, .poster-mini-controls, .tap-zone { display: none !important; }
      `,
    });

    // Activate animated EQ bars + capture exact start offset so we trim pre-load blank frames
    const trimStartSec = await page.evaluate(() => {
      document.getElementById("eqBars")?.classList.add("playing");
      return performance.now() / 1000;
    });

    // Trigger Slide 0 entrance cleanly on Bar 1
    for (let i = 0; i < SLIDE_BARS.length; i++) {
      const holdMs = Math.round(SLIDE_BARS[i] * BAR_MS);
      await page.evaluate(
        ({ idx, dur }) => {
          // Force re-trigger CSS keyframe animations on Slide 0 too
          const active = document.querySelector(`.slide[data-index="${idx}"]`);
          if (active) {
            active.classList.remove("active");
            void (active as HTMLElement).offsetWidth;
          }
          const btn = document.querySelector(`.progress-seg[data-jump="${idx}"]`);
          if (btn instanceof HTMLElement) btn.click();

          // Smoothly animate current progress bar segment for exact bar duration
          const fills = [...document.querySelectorAll(".progress-fill")];
          fills.forEach((f, j) => {
            if (!(f instanceof HTMLElement)) return;
            f.style.transition = "none";
            f.style.width = j < idx ? "100%" : "0%";
          });
          const cur = fills[idx];
          if (cur instanceof HTMLElement) {
            void cur.offsetWidth;
            cur.style.transition = `width ${dur}ms linear`;
            cur.style.width = "100%";
          }
        },
        { idx: i, dur: holdMs },
      );
      await page.waitForTimeout(holdMs);
    }

    const rawVideoPath = await page.video()?.path();
    await context.close();
    await browser.close();

    if (!rawVideoPath || !existsSync(rawVideoPath)) {
      throw new Error("Playwright failed to save raw WebM video.");
    }

    const totalBars = SLIDE_BARS.reduce((a, b) => a + b, 0);
    const totalSec = (totalBars * BAR_MS) / 1000;
    const wavPath = join(workDir, "lofi-104bpm.wav");
    synthesizeLofiWav(wavPath, totalSec);

    // Trim page-load blank lead-in, mux with 104 BPM Lo-Fi stereo AAC, encode crisp 1080x1920 H.264 MP4
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-ss",
        trimStartSec.toFixed(3),
        "-i",
        rawVideoPath,
        "-i",
        wavPath,
        "-t",
        totalSec.toFixed(3),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-r",
        "30",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        outFile,
      ],
      { stdio: "pipe" },
    );

    console.log(
      JSON.stringify({
        ok: true,
        videoPath: outFile,
        durationSec: Number(totalSec.toFixed(2)),
        bars: totalBars,
        bpm: BPM,
      }),
    );
  } finally {
    server.stop(true);
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
