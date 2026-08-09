# chgbump-cli

`chgbump` rewrites the `## Unreleased` block in a changelog using conventional commit subjects from git. It is built for small repos that keep changelogs by hand and do not want a release bot.

## What it does

- Reads commits from `<since>..HEAD` with `git log`.
- Parses titles like `feat(nginx): rotate access logs`.
- Groups entries into Features, Fixes, Performance, Documentation, Tests, Maintenance, and Other.
- Replaces the existing Unreleased section, or inserts one after the changelog title.
- Leaves tagged release sections untouched.
- Adds the short hash to each entry when git provides one.

Edge cases:

- Merge commits and non-conventional titles are skipped.
- A `!` before the colon marks a breaking change and adds a `BREAKING` label.
- Empty commit ranges produce a single "No conventional commits found" line.
- The changelog file must already have a top-level `#` heading.

## Usage

```sh
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0
```

Dry run prints the new section without writing the file:

```sh
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0 --dry-run
```

Example input titles:

```text
feat(nginx): rotate access logs by size
fix: keep gzip archives during retention
docs: note logrotate ordering
```

## Limits

The tool only reads commit subjects. It does not create tags, push branches, or edit GitHub releases. It expects a linear changelog with `##` release headings.

## Tests

```sh
npm test
```
