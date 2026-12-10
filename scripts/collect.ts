import { type Dirent, existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import {
  type AuthorMatcher,
  type Commit,
  canonicalSlug,
  coAuthors,
  createAuthorMatcher,
  deriveMetrics,
  hktCommit,
  in2026,
  isOwnAuthor,
  type Repo,
  type Sessions,
  SINCE,
  type Sources,
  safeRepoName,
  scopeFor,
  UNTIL,
} from "./lib/metrics.ts";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "target",
  "dist",
  "build",
  ".next",
  ".venv",
  "venv",
  ".turbo",
  "vendor",
  "Pods",
]);
const SKIP_SEGMENTS = ["@github-fork/", "_migration-backups/", "-worktrees/"];

type GhRepoMeta = {
  nameWithOwner: string;
  isPrivate: boolean;
  isArchived: boolean;
  isFork: boolean;
  primaryLanguage: string | null;
  stargazerCount: number;
  createdAt: string | null;
};

function runCmd(cmd: string[], env?: Record<string, string>): string | null {
  const proc = Bun.spawnSync(cmd, {
    stdout: "pipe",
    stderr: "pipe",
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (proc.exitCode !== 0) return null;
  return new TextDecoder().decode(proc.stdout).trim();
}

function detectGhAccounts(): string[] {
  const raw = runCmd(["gh", "auth", "status"]);
  if (!raw) return [];
  const accounts = new Set<string>();
  for (const line of raw.split("\n")) {
    const m = line.match(/account\s+([a-zA-Z0-9-]+)\s*\(/);
    if (m?.[1]) accounts.add(m[1]);
  }
  return [...accounts];
}

function detectAuthorIdentity(accounts: string[], extraEmails: string[], extraNames: string[]) {
  const emails = new Set<string>(extraEmails);
  const names = new Set<string>(extraNames);

  const gitName = runCmd(["git", "config", "--global", "user.name"]);
  const gitEmail = runCmd(["git", "config", "--global", "user.email"]);
  if (gitName) names.add(gitName);
  if (gitEmail) emails.add(gitEmail);

  for (const user of accounts) {
    names.add(user);
    const token = runCmd(["gh", "auth", "token", "-u", user]);
    if (!token) continue;
    const rawUser = runCmd(["gh", "api", "user"], { GH_TOKEN: token });
    if (rawUser) {
      try {
        const u = JSON.parse(rawUser);
        if (u?.login) names.add(String(u.login));
        if (u?.name) names.add(String(u.name));
        if (u?.email) emails.add(String(u.email));
        if (u?.id && u?.login) {
          emails.add(`${u.id}+${u.login}@users.noreply.github.com`);
        }
      } catch {}
    }
  }

  return createAuthorMatcher(emails, names);
}

function collectGitHub(accounts: string[]) {
  const repoMap = new Map<string, GhRepoMeta>();
  const orgs = new Set<string>();
  let prs = 0;
  let reviews = 0;
  let issues = 0;
  let collectedAccounts = 0;

  const query = `
    query {
      viewer {
        login
        organizations(first: 20) { nodes { login } }
        repositories(first: 100, affiliations: [OWNER, ORGANIZATION_MEMBER, COLLABORATOR], orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes {
            nameWithOwner
            isPrivate
            isArchived
            isFork
            createdAt
            stargazerCount
            primaryLanguage { name }
          }
        }
        contributionsCollection(from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z") {
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
        }
      }
    }
  `;

  for (const user of accounts) {
    const token = runCmd(["gh", "auth", "token", "-u", user]);
    if (!token) continue;
    const raw = runCmd(["gh", "api", "graphql", "-f", `query=${query}`], { GH_TOKEN: token });
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const viewer = parsed?.data?.viewer;
      if (!viewer) continue;
      collectedAccounts++;
      for (const org of viewer.organizations?.nodes ?? []) {
        if (org?.login) orgs.add(org.login);
      }
      const cc = viewer.contributionsCollection;
      prs += Number(cc?.totalPullRequestContributions ?? 0);
      reviews += Number(cc?.totalPullRequestReviewContributions ?? 0);
      issues += Number(cc?.totalIssueContributions ?? 0);
      for (const r of viewer.repositories?.nodes ?? []) {
        if (!r?.nameWithOwner) continue;
        const slug = String(r.nameWithOwner).toLowerCase();
        repoMap.set(slug, {
          nameWithOwner: String(r.nameWithOwner),
          isPrivate: Boolean(r.isPrivate),
          isArchived: Boolean(r.isArchived),
          isFork: Boolean(r.isFork),
          primaryLanguage: r.primaryLanguage?.name ?? null,
          stargazerCount: Number(r.stargazerCount ?? 0),
          createdAt: r.createdAt ?? null,
        });
      }
    } catch {
      // ignore malformed payload
    }
  }

  return {
    repoMap,
    github: {
      prs,
      reviews,
      issues,
      organizations: [...orgs].sort(),
      requestedAccounts: accounts.length,
      collectedAccounts,
    },
  };
}

function detectDevRoots(explicitRoots: string[]): string[] {
  if (explicitRoots.length) return explicitRoots.filter((r) => existsSync(r));
  const home = homedir();
  const candidates = [
    "dev",
    "Developer",
    "projects",
    "Projects",
    "code",
    "Code",
    "src",
    "workspace",
  ];
  return candidates.map((c) => join(home, c)).filter((p) => existsSync(p));
}

function findPrimaryGitRepos(roots: string[]): { repoDir: string; root: string }[] {
  const found: { repoDir: string; root: string }[] = [];

  for (const root of roots) {
    function walk(dir: string) {
      let entries: Dirent[];
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      const gitEntry = entries.find((e) => e.name === ".git");
      if (gitEntry) {
        if (gitEntry.isDirectory()) {
          const rel = relative(root, dir);
          if (!SKIP_SEGMENTS.some((seg) => rel.includes(seg))) {
            found.push({ repoDir: dir, root });
          }
        }
        return;
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (SKIP_DIRS.has(entry.name)) continue;
        if (entry.name.startsWith(".") && !entry.name.startsWith("@")) continue;
        walk(join(dir, entry.name));
      }
    }
    walk(root);
  }

  return found.sort((a, b) => a.repoDir.localeCompare(b.repoDir));
}

function detectStack(repoDir: string, ghLang: string | null): { language: string; stack: string } {
  const has = (name: string) => existsSync(join(repoDir, name));
  const hasRust = has("Cargo.toml") || existsSync(join(repoDir, "crates"));
  const hasBun = has("bun.lock") || has("bun.lockb");
  const hasPy = has("pyproject.toml") || has("requirements.txt");
  const hasSwift = has("Package.swift") || has("ios");
  const hasGo = has("go.mod");
  const hasTs = has("tsconfig.json");
  const hasJs = has("package.json");

  let language = ghLang ?? "Unknown";
  if (language === "Unknown") {
    if (hasRust && !hasJs) language = "Rust";
    else if (hasGo) language = "Go";
    else if (hasPy) language = "Python";
    else if (hasSwift && !hasJs) language = "Swift";
    else if (hasTs) language = "TypeScript";
    else if (hasJs) language = "JavaScript";
  }

  let stack = language;
  if (hasBun && hasRust) stack = "Bun + Rust";
  else if (hasBun && hasSwift) stack = "Bun + Swift";
  else if (hasRust && hasJs) stack = "TS/JS + Rust";
  else if (hasBun) stack = "Bun / TS";
  else if (hasRust) stack = "Rust";
  else if (hasGo) stack = "Go";
  else if (hasPy) stack = "Python";
  else if (hasSwift) stack = "Swift / iOS";
  else if (hasTs) stack = "TypeScript";
  else if (hasJs) stack = "JavaScript";

  return { language, stack };
}

function collectLocalRepo(
  repoDir: string,
  devRoot: string,
  ghMap: Map<string, GhRepoMeta>,
  matcher: AuthorMatcher,
): Repo | null {
  const relPath = relative(devRoot, repoDir);
  if (basename(repoDir) === "ai-code-wrap" || basename(repoDir) === "code-wrapped-2026")
    return null;

  const remote = runCmd(["git", "-C", repoDir, "remote", "get-url", "origin"]) ?? "";
  const hasUpstream = Boolean(runCmd(["git", "-C", repoDir, "remote", "get-url", "upstream"]));
  const slug = canonicalSlug(remote);
  const ghMeta = slug ? ghMap.get(slug) : undefined;
  const isFork = Boolean(ghMeta?.isFork || hasUpstream);

  // Strictly filter commits to the runner's own author identities (zero fork/teammate/bot padding)
  const logOut = runCmd([
    "git",
    "-C",
    repoDir,
    "log",
    `--since=${SINCE}`,
    `--until=${UNTIL}`,
    "--format=%H%x1f%ct%x1f%an%x1f%ae%x1f%(trailers:key=Co-Authored-By,valueonly=true)%x1e",
  ]);
  const commits: Commit[] = [];
  if (logOut) {
    for (const record of logOut.split("\x1e")) {
      const trimmed = record.trim();
      if (!trimmed) continue;
      const [hash, secStr, authorName = "", authorEmail = "", trailers = ""] =
        trimmed.split("\x1f");
      if (!isOwnAuthor(authorName, authorEmail, matcher)) continue;
      const sec = Number(secStr);
      if (!hash || !Number.isFinite(sec)) continue;
      const c = hktCommit(hash, sec * 1000, coAuthors(trailers));
      if (c) commits.push(c);
    }
  }

  if (commits.length === 0) return null;

  const firstOut = runCmd([
    "git",
    "-C",
    repoDir,
    "log",
    "--reverse",
    "--format=%ct",
    "--max-parents=0",
  ]);
  const firstSec = firstOut
    ? Math.min(...firstOut.split("\n").map(Number).filter(Number.isFinite))
    : Number.NaN;
  const created2026 =
    (Number.isFinite(firstSec) && in2026(firstSec * 1000)) || in2026(ghMeta?.createdAt ?? null);

  const wtOut = runCmd(["git", "-C", repoDir, "worktree", "list", "--porcelain"]);
  const worktrees = wtOut ? wtOut.split("\n").filter((l) => l.startsWith("worktree ")).length : 1;

  const archivedFile = join(repoDir, "ARCHIVED.md");
  const hasArchivedMd = existsSync(archivedFile);
  const isArchived = hasArchivedMd || Boolean(ghMeta?.isArchived);
  let archived2026 = false;
  if (hasArchivedMd) {
    try {
      archived2026 = in2026(statSync(archivedFile).mtimeMs);
    } catch {
      archived2026 = true;
    }
  } else if (ghMeta?.isArchived && (created2026 || commits.length > 0)) {
    archived2026 = true;
  }

  const { language, stack } = detectStack(repoDir, ghMeta?.primaryLanguage ?? null);
  const displayName = safeRepoName(ghMeta?.nameWithOwner ?? slug ?? basename(repoDir));

  return {
    key: slug ?? `local:${relPath.toLowerCase()}`,
    name: displayName,
    visibility: ghMeta ? (ghMeta.isPrivate ? "private" : "public") : "private",
    scope: scopeFor(`${relPath}/${remote}`),
    commits,
    language,
    stack,
    worktrees: Math.max(1, worktrees),
    isArchived,
    archived2026,
    created2026,
    isFork,
    stargazerCount: ghMeta?.stargazerCount ?? null,
  };
}

function countFilesIn2026(root: string, ext: string | null, directoriesOnly = false): number {
  if (!existsSync(root)) return 0;
  let count = 0;

  function walk(dir: string, depth: number) {
    let entries: Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = join(dir, e.name);
      if (directoriesOnly) {
        if (!e.isDirectory() || e.name.startsWith(".")) continue;
        try {
          if (in2026(statSync(full).mtimeMs)) count++;
        } catch {}
        continue;
      }
      if (e.isDirectory()) {
        if (depth < 4) walk(full, depth + 1);
      } else if (!ext || e.name.endsWith(ext)) {
        try {
          if (in2026(statSync(full).mtimeMs)) count++;
        } catch {}
      }
    }
  }

  walk(root, 0);
  return count;
}

function collectSessions(): Sessions {
  const home = homedir();
  return {
    claudeCode: countFilesIn2026(join(home, ".claude", "projects"), ".jsonl"),
    codex: countFilesIn2026(join(home, ".codex", "sessions"), ".jsonl"),
    antigravity: countFilesIn2026(join(home, ".gemini", "antigravity", "brain"), null, true),
  };
}

function parseArgs(argv: string[]) {
  const devRoots: string[] = [];
  let accounts: string[] = [];
  const extraEmails: string[] = [];
  const extraNames: string[] = [];
  let publicOnly = false;
  let outPath = "";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--public-only") publicOnly = true;
    else if (arg === "--dev-root" && argv[i + 1]) devRoots.push(resolve(argv[++i]));
    else if (arg === "--accounts" && argv[i + 1]) {
      accounts = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--emails" && argv[i + 1]) {
      extraEmails.push(...argv[++i].split(",").map((s) => s.trim()));
    } else if (arg === "--names" && argv[i + 1]) {
      extraNames.push(...argv[++i].split(",").map((s) => s.trim()));
    } else if (arg === "--out" && argv[i + 1]) outPath = argv[++i];
  }

  if (!accounts.length) accounts = detectGhAccounts();
  if (!outPath) {
    outPath = publicOnly ? "web/data/wrapped-2026-public.json" : "web/data/wrapped-2026.json";
  }
  return {
    devRoots: detectDevRoots(devRoots),
    accounts,
    extraEmails,
    extraNames,
    publicOnly,
    outPath: resolve(outPath),
  };
}

async function main() {
  const { devRoots, accounts, extraEmails, extraNames, publicOnly, outPath } = parseArgs(
    process.argv.slice(2),
  );
  const startedAt = Date.now();
  const matcher = detectAuthorIdentity(accounts, extraEmails, extraNames);
  const { repoMap, github } = collectGitHub(accounts);
  const localDirs = findPrimaryGitRepos(devRoots);
  const repos: Repo[] = [];

  for (const { repoDir, root } of localDirs) {
    const repo = collectLocalRepo(repoDir, root, repoMap, matcher);
    if (repo) repos.push(repo);
  }

  const sessions = collectSessions();
  const sources: Sources = { repos, sessions, github };
  const dataset = deriveMetrics(sources, publicOnly, false);

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(
    JSON.stringify({
      ok: true,
      dataset: dataset.dataset,
      accountsDetected: accounts,
      rootsScanned: devRoots.length,
      elapsedSeconds: Number(elapsed),
      totalCommits: dataset.summary.totalCommits,
      activeRepos: dataset.summary.totalReposActive2026,
      diedUnder14d: dataset.abandonment.diedUnder14dCount,
      oneDayStands: dataset.abandonment.oneDayStandsCount,
      survivors30d: dataset.abandonment.survivorsCount,
      medianLifespanDays: dataset.abandonment.medianLifespanDays,
      maxReposInOneWeek: dataset.focus.maxReposInOneWeek,
      persona: dataset.persona.title,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
