import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// The public contract is the persisted agent briefing, generated from the reviewed journal.
test('a merged note appears with its rationale and a bot commit does not make the briefing stale', t => {
  const repo = mkdtempSync(path.join(os.tmpdir(), 'agent-briefing-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  const run = (...args) => spawnSync(process.execPath, ['scripts/update-agent-context.mjs', ...args], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, AGENT_CONTEXT_REF: '' },
  });
  mkdirSync(path.join(repo, 'scripts'));
  mkdirSync(path.join(repo, 'change_log'));
  copyFileSync(new URL('./update-agent-context.mjs', import.meta.url), path.join(repo, 'scripts/update-agent-context.mjs'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.test');
  git('config', 'commit.gpgsign', 'false');
  const note = path.join(repo, 'change_log/0010-routing.md');
  writeFileSync(note, '# 0010 — Routing\n\n## Summary\nUse regional routes.\n\n## Why\nReduce latency.\n');
  git('add', '.');
  git('commit', '-qm', 'Add historical decision');
  const beforeMerge = git('rev-parse', 'HEAD');
  const baseline = run('--stdout', '--ref', beforeMerge);
  assert.equal(baseline.status, 0, baseline.stderr);
  assert.match(baseline.stdout, /Reduce latency/);

  writeFileSync(note, readFileSync(note, 'utf8') +
    '\n## Architecture decisions\nRoute by tenant.\n\n## Edge cases\nKeep unassigned tenants local.\n' +
    '\n<!-- merged-pr:18 -->\n- **Merged at** 2026-11-27T12:30:00.000Z\n');
  writeFileSync(path.join(repo, 'change_log/0011-older.md'),
    '# 0011 — Older release\n\n- **Date (UTC)**: 2026-05-01\n\n## Summary\nEarlier release.\n');
  const preview = run('--stdout', '--limit', '1');
  assert.equal(preview.status, 0, preview.stderr);
  for (const detail of ['Use regional routes.', 'Reduce latency.', 'Route by tenant.', 'Keep unassigned tenants local.', '../../change_log/0010-routing.md']) {
    assert.ok(preview.stdout.includes(detail), detail);
  }
  assert.doesNotMatch(preview.stdout, /Earlier release/);
  assert.equal(run('--ref', beforeMerge, '--stdout').stdout, baseline.stdout);
  const generated = run();
  assert.equal(generated.status, 0, generated.stderr);
  git('add', '.');
  git('commit', '-qm', 'Publish merged record and briefing');
  const verified = run('--check');
  assert.equal(verified.status, 0, verified.stderr);
  writeFileSync(note, '# 0010 — Routing\n\n## Summary\nRoute by city.\n');
  assert.notEqual(run('--check').status, 0);
  assert.notEqual(run('--stdout', '--ref', 'absent-ref').status, 0);
});
