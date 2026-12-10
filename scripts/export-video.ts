import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const webRoot = resolve("web");
const outDir = resolve("exports");
const outFile = join(outDir, "roast-wrapped-2026-reel.mp4");
const dataPath = join(webRoot, "data", "wrapped-2026.json");
const codenamesPath = join(webRoot, "data", "codenames.json");

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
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

  const BPM = 104;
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
      const vol = beat16 === 0 ? 0.048 : 0.024;
      const len = Math.min(totalSamples - startIdx, Math.floor(dur * sampleRate));
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        const env = Math.min(1, dt / 0.035) * Math.exp(-dt * (beat16 === 0 ? 1.15 : 3.2));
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
          Math.sin(2 * Math.PI * bf * dt) * Math.min(1, dt / 0.015) * Math.exp(-dt * 4.2) * 0.28;
        L[startIdx + i] += val;
        R[startIdx + i] += val;
      }
    }

    if (beat16 === 0 || beat16 === 10 || beat16 === 6) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.24 * sampleRate));
      const vol = beat16 === 0 ? 0.48 : 0.36;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const dt = i / sampleRate;
        phase += (2 * Math.PI * (42 + 90 * Math.exp(-dt * 28))) / sampleRate;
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
          Math.sin(2 * Math.PI * (120 + 100 * Math.exp(-dt * 35)) * dt) * Math.exp(-dt * 28) * 0.14;
        const noise = lp * Math.exp(-dt * 22) * 0.14;
        L[startIdx + i] += body + noise;
        R[startIdx + i] += body + noise * 0.92;
      }
    }

    if (beat16 % 2 === 0) {
      const len = Math.min(totalSamples - startIdx, Math.floor(0.045 * sampleRate));
      const vol = beat16 % 4 === 2 ? 0.065 : 0.032;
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
          Math.sin(2 * Math.PI * pf * dt) * Math.min(1, dt / 0.01) * Math.exp(-dt * 8.5) * 0.065;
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

  const fadeIn = Math.floor(0.6 * sampleRate);
  const fadeOut = Math.floor(1.8 * sampleRate);
  for (let i = 0; i < totalSamples; i++) {
    let env = 1;
    if (i < fadeIn) env = i / fadeIn;
    else if (i > totalSamples - fadeOut) env = Math.max(0, (totalSamples - i) / fadeOut);
    const sL = Math.tanh(L[i] * 1.15) * env;
    const sR = Math.tanh(R[i] * 1.15) * env;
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
  const workDir = join(tmpdir(), `code-wrapped-frames-${Date.now()}`);
  mkdirSync(workDir, { recursive: true });

  const server = startTempServer();
  const baseUrl = `http://127.0.0.1:${server.port}`;

  try {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 360, height: 640 },
      deviceScaleFactor: 3, // 1080x1920 retina
    });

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

    await page.addStyleTag({
      content: `
        .hud-actions, .cta-stack, .download-row, .mask-toggle, .hint { display: none !important; }
        .eq-bars i { height: 9px !important; }
        .story-shell { border-radius: 0 !important; width: 100vw !important; height: 100dvh !important; }
        .slide { padding: 66px 22px 44px !important; gap: 14px !important; transition: none !important; }
        .headline { font-size: 27px !important; }
        .lead { font-size: 13.5px !important; }
        .poster-canvas { width: 192px !important; height: 341px !important; }
      `,
    });

    await page.evaluate(() => {
      const tag = document.getElementById("datasetTag");
      if (tag) tag.textContent = "2026";
    });

    const slideCount = 9;
    for (let i = 0; i < slideCount; i++) {
      await page.evaluate((idx) => {
        const btn = document.querySelector(`.progress-seg[data-jump="${idx}"]`);
        if (btn instanceof HTMLElement) btn.click();
        document.querySelectorAll(".progress-fill").forEach((f, j) => {
          if (f instanceof HTMLElement) f.style.width = j <= idx ? "100%" : "0%";
        });
      }, i);
      await page.waitForTimeout(100);
      await page.screenshot({ path: join(workDir, `slide_${i}.png`), type: "png" });
    }
    await browser.close();

    const durations = [3.2, 3.6, 3.6, 3.6, 3.6, 3.6, 3.6, 3.8, 4.2];
    const xfade = 0.35;
    const totalSec = durations.reduce((a, b) => a + b, 0) - xfade * (slideCount - 1);
    const wavPath = join(workDir, "lofi.wav");
    synthesizeLofiWav(wavPath, totalSec);

    const ffArgs = ["-y"];
    for (let i = 0; i < slideCount; i++) {
      ffArgs.push("-loop", "1", "-t", String(durations[i]), "-i", join(workDir, `slide_${i}.png`));
    }
    ffArgs.push("-i", wavPath);

    const transitions = [
      "fade",
      "slideleft",
      "slideleft",
      "fade",
      "slideleft",
      "fade",
      "slideleft",
      "fade",
    ];
    let filter = "";
    let offset = durations[0] - xfade;
    let prev = "[0:v]";
    for (let i = 1; i < slideCount; i++) {
      const out = i === slideCount - 1 ? "[vout]" : `[v${i}]`;
      filter += `${prev}[${i}:v]xfade=transition=${transitions[i - 1]}:duration=${xfade}:offset=${offset.toFixed(2)}${out};`;
      prev = out;
      offset += durations[i] - xfade;
    }

    ffArgs.push(
      "-filter_complex",
      filter.slice(0, -1),
      "-map",
      "[vout]",
      "-map",
      `${slideCount}:a`,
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
    );

    execFileSync("ffmpeg", ffArgs, { stdio: "pipe" });
    console.log(JSON.stringify({ ok: true, videoPath: outFile, durationSec: totalSec }));
  } finally {
    server.stop(true);
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
