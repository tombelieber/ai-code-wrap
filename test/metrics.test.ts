import { describe, expect, test } from "bun:test";
import {
  canonicalSlug,
  coAuthors,
  createAuthorMatcher,
  deduplicateRepos,
  deriveMetrics,
  hktCommit,
  isOwnAuthor,
  longestStreak,
  personaFor,
  type Repo,
} from "../scripts/lib/metrics.ts";

describe("metrics core", () => {
  test("isOwnAuthor matches configured author identities and excludes teammates, forks, and bots", () => {
    const matcher = createAuthorMatcher(
      ["alex@example.com", "12345+alexdev@users.noreply.github.com"],
      ["Alex Chen", "alexdev"],
    );
    expect(isOwnAuthor("Alex Chen", "alex@example.com", matcher)).toBe(true);
    expect(isOwnAuthor("alexdev", "12345+alexdev@users.noreply.github.com", matcher)).toBe(true);
    expect(isOwnAuthor("Alex Chen (Laptop)", "other@example.com", matcher)).toBe(true);
    expect(isOwnAuthor("Teammate", "teammate@example.com", matcher)).toBe(false);
    expect(isOwnAuthor("Upstream Author", "upstream@oss.dev", matcher)).toBe(false);
    expect(
      isOwnAuthor("github-actions[bot]", "github-actions[bot]@users.noreply.github.com", matcher),
    ).toBe(false);
  });

  test("hktCommit converts timestamps into Asia/Hong_Kong and filters 2026", () => {
    const first = hktCommit("abc1", Date.parse("2025-12-31T16:30:00Z"), ["claude"]);
    expect(first).not.toBeNull();
    expect(first?.date).toBe("2026-01-01");
    expect(first?.hour).toBe(0);
    expect(first?.month).toBe(0);
    expect(hktCommit("old", Date.parse("2025-12-31T15:59:59Z"))).toBeNull();
  });

  test("coAuthors classifies Claude, Codex, Copilot, and Other AI trailers", () => {
    expect(coAuthors("Claude Opus <noreply@anthropic.com>")).toEqual(["claude"]);
    expect(coAuthors("OpenAI Codex <codex@openai.com>")).toEqual(["codex"]);
    expect(coAuthors("Antigravity <ai@google.com>")).toEqual(["other"]);
    expect(coAuthors("Human Dev <human@example.com>")).toEqual([]);
  });

  test("canonicalSlug normalizes HTTPS and SSH GitHub URLs", () => {
    expect(canonicalSlug("https://github.com/alexdev/Sample-App.git")).toBe("alexdev/sample-app");
    expect(canonicalSlug("git@github.com:org/demo.git")).toBe("org/demo");
    expect(canonicalSlug("")).toBeNull();
  });

  test("longestStreak finds max consecutive days", () => {
    const res = longestStreak([
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-05",
      "2026-03-06",
    ]);
    expect(res).toEqual({
      longestStreakDays: 3,
      longestStreakStart: "2026-03-01",
      longestStreakEnd: "2026-03-03",
    });
  });

  test("deduplicateRepos merges duplicate clones without double-counting commits", () => {
    const c1 = hktCommit("h1", Date.parse("2026-06-01T12:00:00+08:00"), ["claude"]);
    const c2 = hktCommit("h2", Date.parse("2026-06-01T23:00:00+08:00"), []);
    if (!c1 || !c2) throw new Error("expected 2026 commits");
    const r1: Repo = {
      key: "alexdev/demo",
      name: "alexdev/demo",
      visibility: "public",
      scope: "personal",
      commits: [c1],
      language: "TypeScript",
      stack: "Bun / TS",
      worktrees: 1,
      isArchived: false,
      archived2026: false,
      created2026: true,
      isFork: false,
      stargazerCount: 5,
    };
    const r2: Repo = { ...r1, commits: [c1, c2], worktrees: 4 };
    const merged = deduplicateRepos([r1, r2]);
    expect(merged).toHaveLength(1);
    expect(merged[0].commits).toHaveLength(2);
    expect(merged[0].worktrees).toBe(4);
  });

  test("deriveMetrics computes abandonment, one-day stands, chaos week, and publicOnly split", () => {
    const c1 = hktCommit("p1", Date.parse("2026-03-01T23:15:00+08:00"), ["claude"]);
    const c2 = hktCommit("p2", Date.parse("2026-05-15T01:15:00+08:00"), ["claude"]);
    const c3 = hktCommit("p3", Date.parse("2026-05-15T02:00:00+08:00"), ["codex"]);
    if (!c1 || !c2 || !c3) throw new Error("expected commits");
    const sources = {
      asOfDate: "2026-12-10",
      repos: [
        {
          key: "alexdev/survivor",
          name: "alexdev/survivor",
          visibility: "public" as const,
          scope: "personal" as const,
          commits: [c1, c2],
          language: "Rust",
          stack: "Rust",
          worktrees: 2,
          isArchived: false,
          archived2026: false,
          created2026: true,
          isFork: false,
          stargazerCount: 10,
        },
        {
          key: "local:one-day-stand",
          name: "one-day-stand",
          visibility: "private" as const,
          scope: "personal" as const,
          commits: [c3],
          language: "TypeScript",
          stack: "Bun / TS",
          worktrees: 8,
          isArchived: false,
          archived2026: false,
          created2026: true,
          isFork: false,
          stargazerCount: null,
        },
      ],
      sessions: { claudeCode: 100, codex: 50, antigravity: 40 },
      github: {
        prs: 12,
        reviews: 3,
        issues: 4,
        organizations: ["demo-org"],
        requestedAccounts: 1,
        collectedAccounts: 1,
      },
    };

    const full = deriveMetrics(sources, false);
    expect(full.summary.totalCommits).toBe(3);
    expect(full.abandonment.survivorsCount).toBe(1);
    expect(full.abandonment.oneDayStandsCount).toBe(1);
    expect(full.abandonment.diedUnder14dCount).toBe(1);
    expect(full.focus.maxReposInOneDay).toBe(2);
    expect(full.focus.maxReposInOneWeek).toBe(2);

    const pub = deriveMetrics(sources, true);
    expect(pub.dataset).toBe("public");
    expect(pub.summary.totalCommits).toBe(2);
    expect(pub.topRepos.map((r) => r.shortName)).toEqual(["survivor"]);
  });

  test("personaFor handles empty history gracefully", () => {
    expect(
      personaFor({
        totalCommits: 0,
        abandonedPct: 0,
        maxReposInOneWeek: 0,
        nightOwlPct: 0,
        coAuthoredPct: 0,
        maxWorktrees: 0,
        longestStreakDays: 0,
        survivorsCount: 0,
      }).title,
    ).toBe("The Uncommitted");
  });
});
