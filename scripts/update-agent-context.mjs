#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = '.agents/read/recent-changes.md';
const journal = 'change_log';
const filenamePattern = /^\d{4,}-[a-zA-Z0-9_-]+\.md$/;
const options = parseArgs({ options: {
  check: { type: 'boolean' }, stdout: { type: 'boolean' }, help: { type: 'boolean' },
  ref: { type: 'string' }, limit: { type: 'string', default: '20' },
} }).values;

if (options.help) {
  console.log('Usage: node scripts/update-agent-context.mjs [--check | --stdout] [--ref <git-ref>] [--limit 1..100]');
  process.exit(0);
}

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' });
}

function readEntries(ref) {
  if (ref) {
    const tree = git('rev-parse', '--verify', '--end-of-options', ref + '^{tree}').trim();
    return git('ls-tree', '-z', tree + ':' + journal).split('\0').flatMap(row => {
      const [metadata, name] = row.split('\t');
      if (!metadata.startsWith('100') || !filenamePattern.test(name)) return [];
      return [entry(name, git('cat-file', 'blob', metadata.split(' ')[2]))];
    });
  }
  const directory = path.join(root, journal);
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter(file => file.isFile() && filenamePattern.test(file.name))
    .map(file => entry(file.name, fs.readFileSync(path.join(directory, file.name), 'utf8')));
}

// The briefing is an excerpt. Links in the authored record may be relative to change_log/.
function excerpt(markdown) {
  const plain = markdown.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!?\[([^\]\n]*)\]\([^\n)]*\)/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
  return plain.length > 250 ? plain.slice(0, 247).trimEnd() + '…' : plain;
}

function entry(name, markdown) {
  const sections = new Map();
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let section;
  let fence;
  for (const line of lines) {
    const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1].startsWith(fence) && !line.slice(marker[0].length).trim()) fence = undefined;
      continue;
    }
    if (fence) continue;
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      section = heading[1].toLowerCase();
      if (!sections.has(section)) sections.set(section, []);
    } else if (/^<!-- merged-pr:\d+ -->$/.test(line) || /^#\s/.test(line)) {
      section = undefined;
    } else if (section) {
      sections.get(section).push(line);
    }
  }
  const merged = markdown.match(/^- \*\*Merged at\*\*\s+(\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/m)?.[1];
  const date = markdown.match(/^- \*\*Date \(UTC\)\*\*:?\s+(\d{4}-\d{2}-\d{2})/m)?.[1];
  const title = excerpt(lines.find(line => line.startsWith('# '))?.slice(2) ?? name);
  const details = [];
  for (const label of ['Summary', 'Why', 'Architecture decisions', 'Edge cases']) {
    const text = excerpt((sections.get(label.toLowerCase()) ?? []).join('\n'));
    if (text) details.push('- **' + label + '** ' + text);
  }
  const safeTitle = title.replace(/([\\[\]])/g, '\\$1');
  const link = '../../' + journal + '/' + name;
  return { name, date: merged ?? date ?? '', body: ['### [' + safeTitle + '](' + link + ')', '', ...details].join('\n').trimEnd() };
}

function main() {
  const limit = Number(options.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('--limit must be an integer from 1 to 100.');
  const entries = readEntries(options.ref || process.env.AGENT_CONTEXT_REF);
  entries.sort((a, b) => b.date.localeCompare(a.date) || b.name.localeCompare(a.name, 'en', { numeric: true }));
  const blocks = entries.slice(0, limit).map(record => record.body);
  const markdown = ['# Recent Changes', 'Context: ' + target,
    'Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.',
    ...blocks].join('\n\n') + '\n';
  const output = path.join(root, target);
  if (options.stdout) {
    process.stdout.write(markdown);
  } else if (options.check) {
    if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== markdown) {
      throw new Error(target + ' is stale. Run npm run agent:context.');
    }
    console.log(target + ' matches the change log.');
  } else {
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, markdown);
    console.log('Updated ' + target + ' from the change log.');
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
