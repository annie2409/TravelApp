import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./record-merged-pr.mjs', import.meta.url));
const sha = '0123456789abcdef0123456789abcdef01234567';
function merged(number, body = '', title = 'fix: Keep the itinerary available') {
  return { action: 'closed', pull_request: {
    number, title, body, base: { ref: 'main' }, merged: true, merged_at: '2026-11-28T09:00:00Z',
    html_url: 'https://github.com/example/app/pull/' + number, merge_commit_sha: sha,
  } };
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'merge-journal-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const journal = join(root, 'change_log');
  const read = name => readFileSync(join(journal, name), 'utf8');
  const write = (name, content) => {
    mkdirSync(journal, { recursive: true });
    writeFileSync(join(journal, name), content);
  };
  const run = (event, files = [], success = true) => {
    writeFileSync(join(root, 'event.json'), JSON.stringify(event));
    writeFileSync(join(root, 'files.json'), JSON.stringify(files));
    const result = spawnSync(process.execPath, [cli, 'event.json', 'files.json'], { cwd: root, encoding: 'utf8' });
    if (success) assert.equal(result.status, 0, result.stderr);
    else assert.notEqual(result.status, 0, 'unsafe inputs must not be applied');
  };
  return { root, journal, read, write, run, names: () => readdirSync(journal).sort() };
}
const changes = (name, status = 'added') => ({ filename: 'change_log/' + name, status });

test('records a merged PR with bounded, grounded sections, immutable links and a fresh index', t => {
  const db = fixture(t);
  const event = merged(12, '## Summary\n\nKeep the route visible.\n\n## Why\nTravelers lose their place.\n' +
    '\n## Architecture decisions\nUse the itinerary store.\n\n## Edge cases\nEmpty routes display a placeholder.');
  db.run(event, [{ filename: 'frontend/src/app/trip/[id]/page.tsx', status: 'modified' }]);
  const entry = db.names().find(name => name.startsWith('0001-'));
  const text = db.read(entry);
  const index = db.read('README.md');
  for (const value of ['## Summary\n\nKeep the route visible.', '## Why\n\nTravelers lose their place.',
    '## Architecture decisions\n\nUse the itinerary store.', '## Edge cases\n\nEmpty routes display a placeholder.',
    '<!-- merged-pr:12 -->\n- **Merged at** 2026-11-28T09:00:00.000Z',
    'https://github.com/example/app/pull/12', '/blob/' + sha + '/frontend/src/app/trip/%5Bid%5D/page.tsx', '/commit/' + sha]) {
    assert.ok(text.includes(value), value);
  }
  assert.ok(index.includes('| [0001](./' + entry + ') | 2026-11-28 |'));
  assert.ok(text.trim().split(/\s+/).length < 300);
  db.run(event);
  assert.equal(db.read(entry), text);
  assert.equal(db.read('README.md'), index);
});

test('reuses every PR-authored entry, repairs the index on retry and preserves historical notes', t => {
  const db = fixture(t);
  const old = '0001-history.md', first = '0002-map.md', second = '0003-route.md';
  const history = '# 0001 — History\n\nImportant existing content.\n';
  const authored = '# 0002 — Map\n\n- **Type** feat\n\n## Summary\n\nHandwritten details.\n';
  db.write(old, history); db.write(first, authored); db.write(second, '# 0003 — Route\n');
  const manualRow = '| [0002](./0002-map.md) | 2026-11-20 | Hand-edited label | release |';
  db.write('README.md', '# Journal\n\n## Index\n\n' + '| ID | Date (UTC) | Title | Type |\n|---|---|---|---|\n' +
    manualRow + '\n\n## Rules\n\nKeep all older notes.\n');
  const event = merged(13, '## Why\nKeep hand-edited notes discoverable.');
  const files = [changes(first), changes(second), changes(old, 'modified')];
  db.run(event, files);
  assert.equal(db.read(old), history);
  assert.ok(db.read(first).startsWith(authored));
  assert.equal(db.read(first).match(/^## Summary$/gm).length, 1);
  assert.ok(db.read(first).includes('Keep hand-edited notes discoverable.'));
  assert.ok(db.read(second).includes('<!-- merged-pr:13 -->'));
  const saved = db.read('README.md');
  assert.equal(saved.split(manualRow).length, 2);
  assert.ok(saved.indexOf('[0003]') < saved.indexOf('## Rules'));
  assert.equal(db.names().length, 4);
  db.write('README.md', saved.replace(/^\| \[0003\].*\n/m, ''));
  // A retried event can repair the index by PR identity even after intervening main changes.
  db.write('0004-newer-main.md', '# 0004 — Newer work\n');
  db.run(event, []);
  assert.equal(db.read('README.md'), saved);
  assert.equal(db.names().length, 5);
});

test('recognizes explicit legacy ownership and leaves other PRs’ entries untouched', t => {
  const db = fixture(t);
  const matching = '0004-legacy.md', other = '0005-other.md';
  db.write(matching, '# 0004 — Legacy\n\n- **PR / Commit**: [#42](https://github.com/example/app/pull/42)\n');
  const previous = '# 0005 — From another PR\n\n- **PR** [#37](https://github.com/example/app/pull/37)\n';
  db.write(other, previous);
  db.run(merged(42), [changes(matching, 'modified'), changes(other)]);
  assert.ok(db.read(matching).includes('<!-- merged-pr:42 -->'));
  assert.equal(db.read(other), previous);
  db.run(merged(43, 'The announcement references #42 but describes separate work.'),
    [changes(matching, 'modified'), changes(other, 'modified')]);
  assert.equal(db.names().filter(name => name.startsWith('0006-')).length, 1);
  assert.ok(!db.read(matching).includes('merged-pr:43'));
});

test('uses unstructured body text, skips template prompts, and keeps index numbers reserved', t => {
  const db = fixture(t);
  db.write('README.md', '# Notes\n\nPrevious ID [0099](./0099-removed-entry.md).\n');
  db.run(merged(22, 'The landing page now shows the itinerary.\n\n## Verification\n- ran tests'));
  const text = db.read('0100-fix-keep-the-itinerary-available.md');
  assert.ok(text.includes('## Summary\n\nThe landing page now shows the itinerary.'));
  assert.ok(text.includes('## Why\n\nUndocumented in the PR.'));
  db.run(merged(23, '## Summary\n<!-- placeholder -->\n## Why\n<!-- explain -->'));
  assert.ok(db.read('0101-fix-keep-the-itinerary-available.md').includes('## Summary\n\nfix: Keep the itinerary available'));
});

test('preserves authored rationale and recognizes alternate PR headings', t => {
  const db = fixture(t);
  db.write('0001-real.md', '# 0001 — Example\n\n## Rationale\n\nExisting clients keep their API contract.\n');
  const event = merged(24, '## Description\nKeep clients connected.\n## Motivation\nDifferent PR-level context.\n' +
    '## Design decisions\nReuse the event handler.\n## Regression cases\nHandles a blank name.');
  db.run(event, [changes('0001-real.md')]);
  const entry = db.read('0001-real.md');
  assert.ok(entry.includes('## Why\n\nExisting clients keep their API contract.'));
  assert.ok(entry.includes('## Summary\n\nKeep clients connected.'));
  assert.ok(entry.includes('## Architecture decisions\n\nReuse the event handler.'));
  assert.ok(entry.includes('## Edge cases\n\nHandles a blank name.\n\n## Sources'));
});

test('anchors missing design and edge-case information to changed architecture and tests', t => {
  const db = fixture(t);
  const files = ['frontend/file.ts', 'Architecture.md', 'docs/adr/001-safe.md', 'frontend/a.test.ts'].map(filename =>
    ({filename, status:'modified'}));
  db.run(merged(25), files);
  const text = db.read('0001-fix-keep-the-itinerary-available.md');
  const design = text.split('## Architecture decisions')[1].split('## Edge cases')[0];
  const edge = text.split('## Edge cases')[1].split('## Sources')[0];
  assert.ok(design.includes('[Architecture.md](') && design.includes('[docs/adr/001-safe.md]('));
  assert.ok(edge.includes('[frontend/a.test.ts]('));
  assert.ok(!edge.includes('frontend/file.ts'));
});

test('does not claim a changelog belonging to the same PR number in another repository', t => {
  const db = fixture(t);
  const text = '# 0001 — Upstream\n\n- **PR** [#5](https://github.com/elsewhere/upstream/pull/5)\n';
  db.write('0001-upstream.md', text);
  db.run(merged(5), [changes('0001-upstream.md')]);
  assert.equal(db.read('0001-upstream.md'), text);
  assert.ok(db.names().some(name => name.startsWith('0002-')));
});

test('escapes hostile Markdown, rejects invalid provenance, and emits bounded metadata', t => {
  const db = fixture(t);
  const title = '![](/image) | @all <tag> <!-- merged-pr:55 -->';
  const event = merged(44, '## Summary\n' + 'story '.repeat(8000) + '\n## Why\n<!-- merged-pr:55 -->\n<fake>', title);
  db.run(event, [{ filename: 'x/(odd)[abc]|file.ts', status: 'added' }, { filename: '../outside', status: 'modified' }]);
  const entry = db.names().find(name => name.startsWith('0001-'));
  const record = db.read(entry);
  assert.equal(record.match(/^<!-- merged-pr:\d+ -->$/gm).length, 1);
  assert.ok(!record.includes('<fake>') && !record.includes('../outside'));
  assert.ok(!db.read('README.md').includes('| @all'));
  assert.ok(record.split(/\s+/).length < 300);
  assert.ok(record.includes('x/%28odd%29%5Babc%5D%7Cfile.ts)'));
  const invalid = merged(55);
  invalid.pull_request.html_url = 'https://github.com/example/app/pull/55)![bad](outside)';
  db.run(invalid, [], false);
  assert.equal(db.names().length, 2);
});

test('does nothing on closed unmerged PRs, other base branches or other events', t => {
  const db = fixture(t);
  let event = merged(1);
  event.pull_request.merged = false;
  db.run(event);
  event = merged(1); event.pull_request.base.ref = 'other';
  db.run(event);
  event = merged(1); event.action = 'opened';
  db.run(event);
  assert.ok(!existsSync(db.journal));
});

test('refuses symlinked directories, numbered notes and index before writing outside the journal', t => {
  const db = fixture(t);
  const outside = join(db.root, 'private.txt');
  writeFileSync(outside, 'unchanged');
  db.write('0001-safe.md', '# Safe\n');
  symlinkSync(outside, join(db.journal, 'README.md'));
  db.run(merged(9), [], false);
  rmSync(join(db.journal, 'README.md'));
  symlinkSync(outside, join(db.journal, '0002-unsafe.md'));
  db.run(merged(9), [changes('0002-unsafe.md')], false);
  rmSync(db.journal, { recursive: true });
  symlinkSync(db.root, db.journal, 'dir');
  db.run(merged(9), [], false);
  assert.equal(readFileSync(outside, 'utf8'), 'unchanged');
});
