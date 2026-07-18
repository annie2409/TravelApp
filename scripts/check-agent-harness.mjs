#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

const requiredFiles = [
  'AGENTS.md',
  'Architecture.md',
  'PRODUCT_SPEC.md',
  'change_log/README.md',
  'docs/agent-harness/README.md',
  'docs/agent-harness/automation-playbooks.md',
  'docs/agent-harness/principles.md',
  'docs/agent-harness/quality-score.md',
  'docs/agent-harness/research-notes.md',
  'docs/agent-harness/technical-debt.md',
  '.github/pull_request_template.md',
  '.agents/read/README.md',
  '.agents/read/project-map.md',
  '.agents/read/recent-changes.md',
  '.agents/read/roles/builder.md',
  '.agents/read/roles/researcher.md',
  '.agents/read/roles/reviewer.md',
  'scripts/update-agent-context.mjs',
];

const requiredLinks = [
  ['AGENTS.md', 'docs/agent-harness/README.md'],
  ['AGENTS.md', '.agents/read/README.md'],
  ['AGENTS.md', 'npm run agent:check'],
  ['docs/agent-harness/README.md', '.agents/read/recent-changes.md'],
  ['docs/agent-harness/README.md', 'docs/agent-harness/quality-score.md'],
  ['docs/agent-harness/README.md', 'docs/agent-harness/technical-debt.md'],
  ['.agents/read/README.md', 'docs/agent-harness/principles.md'],
  ['change_log/README.md', '0008'],
  ['Architecture.md', 'Agent Harness'],
];

for (const file of requiredFiles) {
  assertFile(file);
}

for (const [file, expected] of requiredLinks) {
  const contents = read(file);
  if (contents && !contents.includes(expected)) {
    failures.push(`${file} must reference ${expected}`);
  }
}

const recentChanges = read('.agents/read/recent-changes.md');
if (recentChanges && !recentChanges.startsWith('# Recent Changes\n\nContext: .agents/read/recent-changes.md')) {
  failures.push('.agents/read/recent-changes.md must start with the standard context header.');
}

if (recentChanges) {
  const commitRows = recentChanges
    .split('\n')
    .filter((line) => line.startsWith('| [`'));

  if (commitRows.length > 20) {
    failures.push('.agents/read/recent-changes.md must list at most 20 commits.');
  }
}

try {
  execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'update-agent-context.mjs'), '--check'], {
    cwd: rootDir,
    stdio: 'inherit',
  });
} catch {
  failures.push('Recent change context is stale.');
}

if (failures.length > 0) {
  console.error('\nAgent harness check failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log('Agent harness check passed.');

function assertFile(file) {
  const fullPath = path.join(rootDir, file);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    failures.push(`Missing required file: ${file}`);
  }
}

function read(file) {
  const fullPath = path.join(rootDir, file);
  if (!fs.existsSync(fullPath)) {
    return '';
  }

  return fs.readFileSync(fullPath, 'utf8');
}
