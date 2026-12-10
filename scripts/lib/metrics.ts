export const YEAR = 2026;
export const SINCE = "2026-01-01T00:00:00+08:00";
export const UNTIL = "2026-12-31T23:59:59+08:00";
const endExclusive = Date.parse("2027-01-01T00:00:00+08:00");
const start = Date.parse(SINCE);
const hktOffset = 8 * 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type Agent = "claude" | "codex" | "copilot" | "other";
export type Visibility = "public" | "private";
export type Scope = "personal" | "vickyai" | "other";
export type RepoLifecycleStatus = "survivor" | "one-day" | "abandoned" | "archived" | "fresh";
export type Sessions = { claudeCode: number; codex: number; antigravity: number };
export type GitHubActivity = { prs: number; reviews: number; issues: number };
export type Commit = NonNullable<ReturnType<typeof hktCommit>>;

export type Repo = {
  key: string;
  name: string;
  visibility: Visibility;
  scope: Scope;
  commits: Commit[];
  language: string;
  stack: string;
  worktrees: number;
  isArchived: boolean;
  archived2026: boolean;
  created2026: boolean;
  isFork: boolean;
  stargazerCount: number | null;
};

export type Sources = {
  repos: Repo[];
  sessions: Sessions;
  github: GitHubActivity & {
    organizations: string[];
    requestedAccounts: number;
    collectedAccounts: number;
  };
  asOfDate?: string;
};

export type Dataset = ReturnType<typeof deriveMetrics>;

export type AuthorMatcher = {
  emails: Set<string>;
  names: Set<string>;
};

export function createAuthorMatcher(
  emails: Iterable<string>,
  names: Iterable<string>,
): AuthorMatcher {
  return {
    emails: new Set([...emails].map((e) => e.trim().toLowerCase()).filter(Boolean)),
    names: new Set([...names].map((n) => n.trim().toLowerCase()).filter(Boolean)),
  };
}

export function isOwnAuthor(
  authorName: string,
  authorEmail: string,
  matcher: AuthorMatcher,
): boolean {
  const email = authorEmail.trim().toLowerCase();
  const name = authorName.trim().toLowerCase();
  if (email && matcher.emails.has(email)) return true;
  if (name && matcher.names.has(name)) return true;
  for (const known of matcher.names) {
    if (known.length >= 3 && (name.startsWith(`${known} (`) || name === known)) return true;
  }
  return false;
}

export function in2026(timestamp: string | number | null): boolean {
  const ms = typeof timestamp === "string" ? Date.parse(timestamp) : timestamp;
  return ms !== null && ms >= start && ms < endExclusive;
}

export function hktCommit(hash: string, timestampMs: number, agents: Agent[] = []) {
  if (!in2026(timestampMs)) return null;
  const hkt = new Date(timestampMs + hktOffset);
  const iso = hkt.toISOString();
  return {
    hash,
    timestamp: `${iso.slice(0, 19)}+08:00`,
    date: iso.slice(0, 10),
    hour: hkt.getUTCHours(),
    weekday: (hkt.getUTCDay() + 6) % 7,
    month: hkt.getUTCMonth(),
    agents,
  };
}

export function coAuthors(trailers: string): Agent[] {
  const agents = new Set<Agent>();
  for (const trailer of trailers.split("\n")) {
    const name = trailer.trim().split("<")[0].trim().toLowerCase();
    const email = trailer.match(/<([^>]+)>/)?.[1].toLowerCase() ?? "";
    if (/^(claude|anthropic)(?:$|[\s-])/.test(name) || email === "noreply@anthropic.com") {
      agents.add("claude");
    } else if (/^(?:openai )?codex(?:$|[\s-])/.test(name) || email === "codex@openai.com") {
      agents.add("codex");
    } else if (/^(?:github )?copilot(?:$|[\s[-])/.test(name) || email.includes("copilot@")) {
      agents.add("copilot");
    } else if (
      /^(?:google )?(?:gemini|antigravity|cursor|aider|windsurf|devin|chatgpt|opencode|other ai)(?:$|[\s[-])/.test(
        name,
      )
    ) {
      agents.add("other");
    }
  }
  return [...agents];
}

export function canonicalSlug(remote: string): string | null {
  const match = remote
    .trim()
    .match(
      /^(?:(?:https?|ssh|git):\/\/(?:[^/]+@)?(?:ssh\.)?github\.com(?::\d+)?\/|[^/@:\s]+@github\.com:)([a-z0-9-]+\/[a-z0-9_.-]+)\/?$/i,
    );
  return match?.[1].replace(/\.git$/i, "").toLowerCase() ?? null;
}

export function scopeFor(location: string, workMarkers: readonly string[] = []): Scope {
  if (!workMarkers.length) return "personal";
  const lower = location.toLowerCase();
  return workMarkers.some((m) => lower.includes(m.toLowerCase())) ? "vickyai" : "personal";
}

const tokenPattern = /(?:gh[pousr]_|github_pat_|sk-(?:proj-|ant-)?|xox[baprs]-)[a-z0-9_-]{12,}/i;
export function safeRepoName(name: string): string {
  return /^(?:[a-z0-9-]+\/)?[a-z0-9_.-]{1,100}$/i.test(name) && !tokenPattern.test(name)
    ? name
    : "Local project";
}

export function shortRepoLabel(name: string): string {
  const idx = name.indexOf("/");
  return idx >= 0 ? name.slice(idx + 1) : name;
}

export function deduplicateRepos(repos: readonly Repo[]): Repo[] {
  const grouped = new Map<string, { repo: Repo; commits: Map<string, Commit> }>();
  for (const repo of repos) {
    const group = grouped.get(repo.key);
    if (!group) {
      grouped.set(repo.key, {
        repo: { ...repo },
        commits: new Map(repo.commits.map((c) => [c.hash, c])),
      });
      continue;
    }
    const current = group.repo;
    current.worktrees = Math.max(current.worktrees, repo.worktrees);
    current.isArchived ||= repo.isArchived;
    current.archived2026 ||= repo.archived2026;
    current.created2026 ||= repo.created2026;
    current.isFork ||= repo.isFork;
    if (repo.scope === "vickyai") current.scope = repo.scope;
    if (current.language === "Unknown") current.language = repo.language;
    if (current.stack === "Unknown" || current.stack === current.language)
      current.stack = repo.stack;
    for (const commit of repo.commits) group.commits.set(commit.hash, commit);
  }
  return [...grouped.values()].map(({ repo, commits }) => ({
    ...repo,
    commits: [...commits.values()],
  }));
}

export function longestStreak(dates: Iterable<string>) {
  let previous = -Infinity;
  let currentStart = "";
  let length = 0;
  let longestStreakDays = 0;
  let longestStreakStart: string | null = null;
  let longestStreakEnd: string | null = null;
  for (const date of [...new Set(dates)].sort()) {
    const day = Date.parse(date);
    if (day - previous === dayMs) {
      length++;
    } else {
      currentStart = date;
      length = 1;
    }
    previous = day;
    if (length > longestStreakDays) {
      longestStreakDays = length;
      longestStreakStart = currentStart;
      longestStreakEnd = date;
    }
  }
  return { longestStreakDays, longestStreakStart, longestStreakEnd };
}

export function percentage(part: number, total: number): number {
  return total ? Math.round((part * 1000) / total) / 10 : 0;
}

function weekIndex2026(dateStr: string): number {
  const diffDays = Math.floor((Date.parse(dateStr) - Date.parse("2026-01-01")) / dayMs);
  return Math.max(0, Math.min(51, Math.floor(diffDays / 7)));
}

function peakIndex(counts: number[]): number | null {
  const max = Math.max(...counts);
  return max > 0 ? counts.indexOf(max) : null;
}

export function personaFor(metrics: {
  totalCommits: number;
  abandonedPct: number;
  maxReposInOneWeek: number;
  nightOwlPct: number;
  coAuthoredPct: number;
  maxWorktrees: number;
  longestStreakDays: number;
  survivorsCount: number;
}) {
  const {
    totalCommits,
    abandonedPct,
    maxReposInOneWeek,
    nightOwlPct,
    coAuthoredPct,
    maxWorktrees,
    survivorsCount,
  } = metrics;

  if (!totalCommits) {
    return {
      title: "The Uncommitted",
      badge: "Zero commits",
      tagline: "No commits found yet.",
      traits: [],
    };
  }

  const traits = [
    `${abandonedPct}% of your 2026 repos died in under 14 days`,
    `Jumped across ${maxReposInOneWeek} different repos in a single week`,
    `${coAuthoredPct}% AI co-authored with up to ${maxWorktrees} parallel worktrees`,
  ];

  if (abandonedPct >= 55 && maxReposInOneWeek >= 5) {
    return {
      title: "Serial Repo Starter",
      badge: "Chronic `git init` addict",
      tagline:
        "Other founders shipped one product, did GTM, and made money. You ran `git init` like it was therapy.",
      traits,
    };
  }
  if (nightOwlPct >= 30 && coAuthoredPct >= 35) {
    return {
      title: "Midnight Prototype Machine",
      badge: "High output, zero distribution",
      tagline: "You coded at 2 AM like rent was due — then left half those ideas unread on disk.",
      traits,
    };
  }
  if (survivorsCount >= 4) {
    return {
      title: "The Relentless Finisher",
      badge: "Rare breed",
      tagline: "Actually stuck with multiple projects past the honeymoon phase.",
      traits,
    };
  }
  return {
    title: "The Restless Tinkerer",
    badge: "Too many tabs open",
    tagline: "High curiosity, brutal context-switching tax.",
    traits,
  };
}

export function deriveMetrics(sources: Sources, publicOnly = false, sample = false) {
  const repos = deduplicateRepos(sources.repos).filter(
    (r) => !publicOnly || r.visibility === "public",
  );
  const active = repos
    .filter((r) => r.commits.length > 0)
    .sort((a, b) => b.commits.length - a.commits.length || a.name.localeCompare(b.name));

  const hours = Array<number>(24).fill(0);
  const daysOfWeek = Array<number>(7).fill(0);
  const monthCounts = Array<number>(12).fill(0);
  const days = new Map<
    string,
    { count: number; topRepo: string | null; topCount: number; repos: Set<string> }
  >();
  const weeks = Array.from({ length: 52 }, (_, i) => ({
    week: i + 1,
    commits: 0,
    repos: new Set<string>(),
  }));
  const scopeCounts = { personal: 0, vickyai: 0, other: 0 };
  const stacks = new Map<string, { name: string; repos: number; commits: number }>();
  const byAgent = { claude: 0, codex: 0, other: 0 };
  let coAuthoredCommits = 0;
  let totalCommits = 0;

  let latestCommitDate = "2026-01-01";
  for (const repo of active) {
    for (const c of repo.commits) {
      if (c.date > latestCommitDate) latestCommitDate = c.date;
    }
  }
  const asOfMs = Date.parse(sources.asOfDate ?? latestCommitDate);

  const repoLifespans = active.map((repo) => {
    const daily = new Map<string, number>();
    let aiCoAuthored = 0;
    let firstDate = repo.commits[0].date;
    let lastDate = repo.commits[0].date;
    const name = safeRepoName(repo.name);
    const shortName = shortRepoLabel(name);

    for (const commit of repo.commits) {
      if (commit.date < firstDate) firstDate = commit.date;
      if (commit.date > lastDate) lastDate = commit.date;
      hours[commit.hour]++;
      daysOfWeek[commit.weekday]++;
      monthCounts[commit.month]++;
      daily.set(commit.date, (daily.get(commit.date) ?? 0) + 1);
      const wi = weekIndex2026(commit.date);
      weeks[wi].commits++;
      weeks[wi].repos.add(shortName);

      if (commit.agents.length) aiCoAuthored++;
      if (commit.agents.includes("claude")) byAgent.claude++;
      if (commit.agents.includes("codex")) byAgent.codex++;
      if (commit.agents.some((a) => a === "other" || a === "copilot")) byAgent.other++;
    }

    for (const [date, count] of daily) {
      const day = days.get(date) ?? {
        count: 0,
        topRepo: null,
        topCount: 0,
        repos: new Set<string>(),
      };
      day.count += count;
      day.repos.add(shortName);
      if (count > day.topCount || (count === day.topCount && name < (day.topRepo ?? ""))) {
        day.topRepo = name;
        day.topCount = count;
      }
      days.set(date, day);
    }

    const commits = repo.commits.length;
    totalCommits += commits;
    coAuthoredCommits += aiCoAuthored;
    scopeCounts[repo.scope] += commits;

    const stackName = repo.stack === "Unknown" ? repo.language : repo.stack;
    const stack = stacks.get(stackName) ?? { name: stackName, repos: 0, commits: 0 };
    stack.repos++;
    stack.commits += commits;
    stacks.set(stackName, stack);

    const lifespanDays = Math.max(
      1,
      Math.round((Date.parse(lastDate) - Date.parse(firstDate)) / dayMs) + 1,
    );
    const daysSinceLast = Math.max(0, Math.round((asOfMs - Date.parse(lastDate)) / dayMs));
    const daysSinceFirst = Math.max(0, Math.round((asOfMs - Date.parse(firstDate)) / dayMs));

    let status: RepoLifecycleStatus;
    if (repo.isArchived) {
      status = "archived";
    } else if (lifespanDays >= 30) {
      status = "survivor";
    } else if (daysSinceFirst < 14 && daysSinceLast <= 7) {
      status = "fresh";
    } else if (lifespanDays <= 1) {
      status = "one-day";
    } else {
      status = "abandoned";
    }

    return {
      name,
      shortName,
      visibility: repo.visibility,
      scope: repo.scope,
      commits,
      aiCoAuthored,
      language: repo.language,
      stack: repo.stack,
      worktrees: repo.worktrees,
      isArchived: repo.isArchived,
      created2026: repo.created2026,
      stargazerCount: repo.stargazerCount,
      firstDate,
      lastDate,
      activeDays: daily.size,
      lifespanDays,
      daysSinceLast,
      status,
    };
  });

  const topRepos = repoLifespans.slice(0, 10);
  const peakDay = [...days].sort(([a, x], [b, y]) => y.count - x.count || a.localeCompare(b))[0];
  const peakChaosDayEntry = [...days].sort(
    ([a, x], [b, y]) => y.repos.size - x.repos.size || y.count - x.count || a.localeCompare(b),
  )[0];
  const streak = longestStreak(days.keys());
  const peakMonth = peakIndex(monthCounts);
  const peakWeekday = peakIndex(daysOfWeek);
  const nightOwlPct = percentage(
    hours
      .slice(0, 4)
      .concat(hours.slice(22))
      .reduce((a, b) => a + b, 0),
    totalCommits,
  );
  const coAuthoredPct = percentage(coAuthoredCommits, totalCommits);

  const worktreeLeader = active.reduce<Repo | undefined>(
    (leader, repo) => (!leader || repo.worktrees > leader.worktrees ? repo : leader),
    undefined,
  );
  const maxWorktrees = worktreeLeader?.worktrees ?? 0;

  // Abandonment & survival analytics
  const eligible = repoLifespans.filter((r) => r.status !== "fresh");
  const oneDayStands = repoLifespans.filter(
    (r) => r.status === "one-day" || (r.status === "archived" && r.lifespanDays <= 1),
  );
  const diedUnder7d = eligible.filter((r) => r.lifespanDays <= 7);
  const diedUnder14d = eligible.filter((r) => r.lifespanDays <= 14);
  const diedUnder30d = eligible.filter((r) => r.lifespanDays < 30);
  const survivors = repoLifespans
    .filter((r) => r.status === "survivor")
    .sort((a, b) => b.commits - a.commits);
  const abandonedPct = percentage(diedUnder14d.length, eligible.length);
  const survivalRatePct = percentage(survivors.length, eligible.length);

  const sortedLifespans = [...eligible].map((r) => r.lifespanDays).sort((a, b) => a - b);
  const medianLifespanDays = sortedLifespans.length
    ? sortedLifespans[Math.floor(sortedLifespans.length / 2)]
    : 0;

  // Weekly focus / context switching
  const weeklySeries = weeks.map((w) => ({
    week: w.week,
    commits: w.commits,
    distinctRepos: w.repos.size,
    repos: [...w.repos].slice(0, 8),
  }));
  const peakChaosWeek = [...weeklySeries].sort(
    (a, b) => b.distinctRepos - a.distinctRepos || b.commits - a.commits,
  )[0];
  const top3Commits = topRepos.slice(0, 3).reduce((sum, r) => sum + r.commits, 0);
  const top3ConcentrationPct = percentage(top3Commits, totalCommits);
  const scatteredCommits = Math.max(0, totalCommits - top3Commits);

  const sessions = publicOnly ? { claudeCode: 0, codex: 0, antigravity: 0 } : sources.sessions;
  const githubAvailable = !publicOnly && sources.github.collectedAccounts > 0;
  const languages = [...stacks.values()]
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, 6)
    .map((stack) => ({ ...stack, commitShare: percentage(stack.commits, totalCommits) }));

  return {
    year: YEAR,
    timezone: "Asia/Hong_Kong",
    dataset: sample ? "sample" : publicOnly ? "public" : "full",
    authorFiltered: true,
    summary: {
      totalCommits,
      totalReposActive2026: active.length,
      totalReposCreated2026: repos.filter((r) => r.created2026).length,
      publicReposCount: active.filter((r) => r.visibility === "public").length,
      privateReposCount: active.filter((r) => r.visibility === "private").length,
      totalActiveDays: days.size,
      totalPRs: githubAvailable ? sources.github.prs : 0,
      totalReviews: githubAvailable ? sources.github.reviews : 0,
      totalIssues: githubAvailable ? sources.github.issues : 0,
      personalCommits: scopeCounts.personal,
      vickyaiCommits: scopeCounts.vickyai,
      archivedCount2026: repos.filter((r) => r.archived2026).length,
    },
    github: {
      activityIncluded: githubAvailable,
      accountsRequested: publicOnly ? 0 : sources.github.requestedAccounts,
      accountsCollected: publicOnly ? 0 : sources.github.collectedAccounts,
      organizations: publicOnly
        ? []
        : sources.github.organizations.filter(
            (o) => /^[a-z0-9-]{1,39}$/i.test(o) && !tokenPattern.test(o),
          ),
    },
    streaks: {
      ...streak,
      peakDayDate: peakDay?.[0] ?? null,
      peakDayCommits: peakDay?.[1].count ?? 0,
      peakDayTopRepo: peakDay?.[1].topRepo ?? null,
    },
    abandonment: {
      eligibleCount: eligible.length,
      oneDayStandsCount: oneDayStands.length,
      oneDayStandNames: oneDayStands.slice(0, 8).map((r) => r.shortName),
      diedUnder7dCount: diedUnder7d.length,
      diedUnder14dCount: diedUnder14d.length,
      diedUnder30dCount: diedUnder30d.length,
      survivorsCount: survivors.length,
      survivorNames: survivors.map((r) => r.shortName),
      freshCount: repoLifespans.filter((r) => r.status === "fresh").length,
      abandonedPct,
      survivalRatePct,
      medianLifespanDays,
      repoLifespans,
    },
    focus: {
      weeklySeries,
      maxReposInOneWeek: peakChaosWeek?.distinctRepos ?? 0,
      peakChaosWeekNumber: peakChaosWeek?.week ?? 1,
      peakChaosWeekRepos: peakChaosWeek?.repos ?? [],
      maxReposInOneDay: peakChaosDayEntry?.[1].repos.size ?? 0,
      peakChaosDayDate: peakChaosDayEntry?.[0] ?? null,
      peakChaosDayRepos: peakChaosDayEntry ? [...peakChaosDayEntry[1].repos].slice(0, 6) : [],
      top3ConcentrationPct,
      scatteredCommits,
    },
    topRepos,
    monthly: months.map((month, index) => ({ month, commits: monthCounts[index] })),
    peakMonth: peakMonth === null ? null : months[peakMonth],
    clock: {
      hours,
      weekdays: daysOfWeek,
      peakHour: peakIndex(hours),
      nightOwlPct,
      peakWeekday: peakWeekday === null ? null : weekdays[peakWeekday],
    },
    ai: {
      coAuthoredCommits,
      coAuthoredPct,
      byAgent,
      sessions: { ...sessions, total: sessions.claudeCode + sessions.codex + sessions.antigravity },
      sessionsIncluded: !publicOnly,
      maxWorktrees,
      maxWorktreesRepo: maxWorktrees && worktreeLeader ? safeRepoName(worktreeLeader.name) : null,
    },
    languages,
    persona: personaFor({
      totalCommits,
      abandonedPct,
      maxReposInOneWeek: peakChaosWeek?.distinctRepos ?? 0,
      nightOwlPct,
      coAuthoredPct,
      maxWorktrees,
      longestStreakDays: streak.longestStreakDays,
      survivorsCount: survivors.length,
    }),
  };
}
