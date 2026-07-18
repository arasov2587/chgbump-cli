import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupCommits, parseGitLog } from './commits.ts';
import type { ParsedCommit } from './commits.ts';

export interface CliOptions {
  changelog: string;
  since: string;
  dryRun: boolean;
  help: boolean;
  version: boolean;
}

const USAGE = `Usage: chgbump CHANGELOG.md --since <tag> [--dry-run]

Options:
  --since <tag>  collect commits after this git tag or revision
  --dry-run      print the rendered section without writing
  --help         show this text
  --version      print the package version`;

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    changelog: '',
    since: '',
    dryRun: false,
    help: false,
    version: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--version' || arg === '-v') {
      options.version = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--since') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--since needs a tag');
      options.since = value;
      index += 1;
    } else if (arg.startsWith('--since=')) {
      options.since = arg.slice('--since='.length);
      if (options.since.length === 0) throw new Error('--since needs a tag');
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (options.help || options.version) return options;
  if (positional.length !== 1) throw new Error('provide exactly one changelog path');
  if (options.since.length === 0) throw new Error('--since is required');
  options.changelog = positional[0];
  return options;
}

export function renderUnreleased(commits: ParsedCommit[], dateLabel: string): string {
  const lines = [`## Unreleased (${dateLabel})`, ''];
  if (commits.length === 0) {
    lines.push('- No conventional commits found.', '');
    return lines.join('\n');
  }
  for (const group of groupCommits(commits)) {
    lines.push(`### ${group.title}`, '');
    for (const commit of group.commits) {
      const scope = commit.scope ? `**${commit.scope}:** ` : '';
      const breaking = commit.breaking ? ' BREAKING' : '';
      const hash = commit.hash ? ` (${commit.hash})` : '';
      lines.push(`- ${scope}${commit.subject}${breaking}${hash}`);
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}

export function replaceUnreleased(changelog: string, section: string): string {
  const block = section.trimEnd() + '\n';
  const heading = /^##\s+Unreleased\b.*$/m.exec(changelog);
  if (heading) {
    const start = heading.index;
    const rest = changelog.slice(start + heading[0].length);
    const next = /^##\s+/m.exec(rest);
    const end = next ? start + heading[0].length + next.index : changelog.length;
    const suffix = end < changelog.length ? '\n' + changelog.slice(end).replace(/^\n+/, '') : '';
    return changelog.slice(0, start) + block + suffix;
  }
  const title = /^#\s+.*$/m.exec(changelog);
  if (!title) return block + '\n' + changelog;
  const insertAt = title.index + title[0].length;
  const tail = changelog.slice(insertAt).replace(/^\n+/, '\n');
  return changelog.slice(0, insertAt) + '\n\n' + block + tail;
}

export function gitLog(since: string, cwd: string): string {
  return execFileSync('git', ['log', `${since}..HEAD`, '--pretty=format:%h%x09%s'], {
    cwd,
    encoding: 'utf8',
  });
}

export function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  if (options.version) {
    console.log('0.1.0');
    return 0;
  }
  const path = resolve(options.changelog);
  try {
    const current = readFileSync(path, 'utf8');
    const output = gitLog(options.since, process.cwd());
    const commits = parseGitLog(output);
    const today = new Date().toISOString().slice(0, 10);
    const section = renderUnreleased(commits, today);
    if (options.dryRun) {
      console.log(section);
      return 0;
    }
    writeFileSync(path, replaceUnreleased(current, section), 'utf8');
    console.log(`updated ${path}`);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

const isEntrypoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  process.exitCode = main(process.argv.slice(2));
}
