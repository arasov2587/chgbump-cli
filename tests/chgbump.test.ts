import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCommits, parseCommitTitle, parseGitLog, sectionForType } from '../src/commits.ts';
import { parseArgs, renderUnreleased, replaceUnreleased } from '../src/chgbump.ts';

test('parses conventional titles', () => {
  const commit = parseCommitTitle('feat(nginx): rotate access logs');
  assert.ok(commit);
  assert.equal(commit.type, 'feat');
  assert.equal(commit.scope, 'nginx');
  assert.equal(commit.subject, 'rotate access logs');
  assert.equal(commit.breaking, false);
});

test('marks breaking changes', () => {
  const commit = parseCommitTitle('fix!: drop legacy path');
  assert.ok(commit);
  assert.equal(commit.breaking, true);
});

test('skips merge and malformed titles', () => {
  assert.equal(parseCommitTitle('Merge branch main'), null);
  assert.equal(parseCommitTitle('not conventional'), null);
  assert.equal(parseCommitTitle('unknown: thing'), null);
});

test('parses git log output with hashes', () => {
  const commits = parseGitLog('a1b2c3d\tfeat: add dry run\nbad line\nb2c3d4e\tfix: quote paths');
  assert.equal(commits.length, 2);
  assert.equal(commits[0].hash, 'a1b2c3d');
  assert.equal(commits[1].subject, 'quote paths');
});

test('groups sections in a stable order', () => {
  const commits = [
    { type: 'docs', subject: 'note ordering', breaking: false },
    { type: 'feat', subject: 'add parser', breaking: false },
    { type: 'fix', subject: 'skip empty', breaking: false },
  ] as const;
  const groups = groupCommits([...commits]);
  assert.deepEqual(groups.map((group) => group.title), ['Features', 'Fixes', 'Documentation']);
  assert.equal(sectionForType('chore'), 'Maintenance');
});

test('renders empty ranges', () => {
  const text = renderUnreleased([], '2024-01-01');
  assert.match(text, /No conventional commits found/);
  assert.match(text, /## Unreleased \(2024-01-01\)/);
});

test('replaces an existing unreleased block', () => {
  const input = '# Changelog\n\n## Unreleased\n\n- old\n\n## v1.2.0\n\n- shipped\n';
  const output = replaceUnreleased(input, '## Unreleased (2024-01-01)\n\n### Fixes\n\n- new\n');
  assert.match(output, /### Fixes/);
  assert.doesNotMatch(output, /- old/);
  assert.match(output, /## v1.2.0/);
});

test('inserts a missing unreleased block', () => {
  const input = '# Changelog\n\n## v1.2.0\n\n- shipped\n';
  const output = replaceUnreleased(input, '## Unreleased (2024-01-01)\n\n- new\n');
  assert.match(output, /# Changelog\n\n## Unreleased/);
  assert.match(output, /## v1.2.0/);
});

test('parses cli options', () => {
  const options = parseArgs(['CHANGELOG.md', '--since', 'v1.2.0', '--dry-run']);
  assert.equal(options.changelog, 'CHANGELOG.md');
  assert.equal(options.since, 'v1.2.0');
  assert.equal(options.dryRun, true);
});

test('rejects missing since', () => {
  assert.throws(() => parseArgs(['CHANGELOG.md']), /--since/);
  assert.throws(() => parseArgs(['--since', 'v1.0.0']), /changelog/);
});
