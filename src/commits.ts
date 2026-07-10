export type ChangeType =
  | 'feat'
  | 'fix'
  | 'perf'
  | 'refactor'
  | 'docs'
  | 'test'
  | 'chore'
  | 'build'
  | 'ci'
  | 'style'
  | 'revert'
  | 'other';

export interface ParsedCommit {
  type: ChangeType;
  scope?: string;
  subject: string;
  breaking: boolean;
  hash?: string;
}

const TITLE_PATTERN = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/;
const SECTION_BY_TYPE: Record<string, string> = {
  feat: 'Features',
  fix: 'Fixes',
  perf: 'Performance',
  refactor: 'Refactoring',
  docs: 'Documentation',
  test: 'Tests',
  chore: 'Maintenance',
  build: 'Maintenance',
  ci: 'Maintenance',
  style: 'Maintenance',
  revert: 'Reverts',
  other: 'Other',
};

export function parseCommitTitle(raw: string): ParsedCommit | null {
  const line = raw.trim();
  if (line.length === 0) return null;
  const match = TITLE_PATTERN.exec(line);
  if (!match) return null;
  const type = match[1].toLowerCase() as ChangeType;
  if (!(type in SECTION_BY_TYPE)) return null;
  const scope = match[2]?.trim();
  const subject = match[4].trim();
  if (subject.length === 0) return null;
  return {
    type,
    scope: scope && scope.length > 0 ? scope : undefined,
    subject,
    breaking: match[3] === '!',
  };
}

export function parseGitLog(output: string): ParsedCommit[] {
  const commits: ParsedCommit[] = [];
  for (const line of output.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const tab = trimmed.indexOf('\t');
    const hash = tab === -1 ? undefined : trimmed.slice(0, tab);
    const title = tab === -1 ? trimmed : trimmed.slice(tab + 1);
    const parsed = parseCommitTitle(title);
    if (!parsed) continue;
    commits.push({ ...parsed, hash: hash && hash.length > 0 ? hash : undefined });
  }
  return commits;
}

export function sectionForType(type: string): string {
  return SECTION_BY_TYPE[type] ?? 'Other';
}

export function groupCommits(commits: ParsedCommit[]): { title: string; commits: ParsedCommit[] }[] {
  const order = [
    'Features',
    'Fixes',
    'Performance',
    'Refactoring',
    'Documentation',
    'Tests',
    'Maintenance',
    'Reverts',
    'Other',
  ];
  const buckets = new Map<string, ParsedCommit[]>();
  for (const commit of commits) {
    const title = sectionForType(commit.type);
    const bucket = buckets.get(title) ?? [];
    bucket.push(commit);
    buckets.set(title, bucket);
  }
  return order
    .filter((title) => buckets.has(title))
    .map((title) => ({ title, commits: buckets.get(title) ?? [] }));
}
