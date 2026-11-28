import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const publisher = fileURLToPath(new URL('./publish-agent-context.sh', import.meta.url));

test('concurrent PRs both land, then replaying the event is a no-op', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'wandersync-publish-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const origin = path.join(dir, 'origin.git');
  const writer = path.join(dir, 'writer');
  const other = path.join(dir, 'other');
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git(dir, 'init', '--bare', '--initial-branch=main', origin);
  git(dir, 'clone', origin, writer);
  function setIdentity(repo) {
    git(repo, 'config', 'user.name', 'Fixture');
    git(repo, 'config', 'user.email', 'fixture@example.test');
    git(repo, 'config', 'commit.gpgsign', 'false');
  }
  setIdentity(writer);
  for (const subdir of ['scripts', 'change_log', '.agents/read']) {
    mkdirSync(path.join(writer, subdir), { recursive: true });
  }
  writeFileSync(path.join(writer, 'change_log/README.md'), 'Index\n');
  writeFileSync(path.join(writer, '.agents/read/recent-changes.md'), 'README.md\n');
  // A competing PR claims the first filename, forcing the publisher to rerun
  // the generator against the new tree before it can select the next one.
  writeFileSync(path.join(writer, 'scripts/record-merged-pr.mjs'), `
    import fs from 'node:fs';
    const pr = JSON.parse(fs.readFileSync(process.argv[2])).number;
    const entries = fs.readdirSync('change_log').filter(f => f.endsWith('-pr.md'));
    if (!entries.some(f => fs.readFileSync('change_log/' + f, 'utf8') === String(pr))) {
      fs.writeFileSync('change_log/' + (entries.length + 1) + '-pr.md', String(pr));
    }
  `);
  writeFileSync(path.join(writer, 'scripts/update-agent-context.mjs'), `
    import fs from 'node:fs';
    fs.writeFileSync('.agents/read/recent-changes.md', fs.readdirSync('change_log').sort().join('\\n') + '\\n');
  `);
  writeFileSync(path.join(writer, 'scripts/check-agent-harness.mjs'), `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    assert.equal(fs.readFileSync('.agents/read/recent-changes.md', 'utf8'), fs.readdirSync('change_log').sort().join('\\n') + '\\n');
  `);
  git(writer, 'add', '.');
  git(writer, 'commit', '-m', 'Fixture');
  git(writer, 'switch', '-c', 'feature');
  writeFileSync(path.join(writer, 'trip notes.md'), 'Authored change');
  git(writer, 'add', 'trip notes.md');
  git(writer, 'commit', '-m', 'PR change');
  const head = git(writer, 'rev-parse', 'HEAD');
  git(writer, 'push', 'origin', 'HEAD:refs/pull/42/head');
  git(writer, 'switch', 'main');
  git(writer, 'merge', '--no-ff', 'feature', '-m', 'Merge PR 42');
  const merge = git(writer, 'rev-parse', 'HEAD');
  git(writer, 'push', 'origin', 'main');
  git(dir, 'clone', origin, other);
  setIdentity(other);
  writeFileSync(path.join(other, 'change_log/1-pr.md'), '41');
  git(other, 'add', 'change_log');
  git(other, 'commit', '-m', 'Competing PR');
  const hook = path.join(writer, '.git/hooks/pre-push');
  writeFileSync(hook, '#!/bin/sh\nunset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE\ngit -C "$OTHER_CHECKOUT" push --quiet origin main\n');
  chmodSync(hook, 0o755);

  const event = path.join(dir, 'event.json');
  const files = path.join(dir, 'files.json');
  writeFileSync(event, JSON.stringify({
    number: 42, pull_request: { head: { sha: head }, merge_commit_sha: merge, commits: 1, changed_files: 1 },
  }));
  // An incomplete API response exercises the same full-diff fallback as a
  // 3,001-file PR, without constructing thousands of unrelated fixture files.
  writeFileSync(files, '[]');
  const publish = () => execFileSync('bash', [publisher, event, files], {
    cwd: writer, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, OTHER_CHECKOUT: other },
  });
  assert.match(publish(), /Regenerating from its new tip/);
  assert.deepEqual(JSON.parse(readFileSync(files, 'utf8')), [{ filename: 'trip notes.md', status: 'added' }]);
  assert.equal(git(origin, 'show', 'main:change_log/1-pr.md'), '41');
  assert.equal(git(origin, 'show', 'main:change_log/2-pr.md'), '42');
  assert.equal(git(origin, 'show', 'main:.agents/read/recent-changes.md'), '1-pr.md\n2-pr.md\nREADME.md');
  assert.equal(git(origin, 'diff', '--name-only', 'main^', 'main'), '.agents/read/recent-changes.md\nchange_log/2-pr.md');
  const published = git(origin, 'rev-parse', 'main');
  assert.match(publish(), /already recorded/);
  assert.equal(git(origin, 'rev-parse', 'main'), published);
});
