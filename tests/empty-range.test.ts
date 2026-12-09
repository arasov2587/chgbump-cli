import test from 'node:test';
import assert from 'node:assert/strict';
import { renderUnreleased } from '../src/chgbump.ts';

test('empty range keeps the section readable', () => {
  const text = renderUnreleased([], '2024-02-01');
  assert.equal(text.trim(), '## Unreleased (2024-02-01)\n\n- No conventional commits found.');
});
