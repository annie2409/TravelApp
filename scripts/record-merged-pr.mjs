import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const directory = 'change_log';
const numbered = /^(\d{4,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const aliases = {
  Summary: ['summary', 'description', 'overview', 'what changed'],
  Why: ['why', 'motivation', 'rationale', 'background'],
  'Architecture decisions': ['architecture decisions', 'architectural decisions', 'design decisions', 'design', 'architecture'],
  'Edge cases': ['edge cases', 'regression cases', 'failure modes', 'compatibility', 'known limitations'],
};
const table = '| ID | Date (UTC) | Title | Type |\n|---|---|---|---|';

function excerpt(value, words, characters = 340) {
  const flat = value.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const tokens = flat.split(' ');
  if (tokens.length <= words && flat.length <= characters) return flat;
  return [...tokens.slice(0, words).join(' ')].slice(0, characters - 1).join('').trimEnd() + '…';
}

// PR text is data. Escape Markdown structures, table delimiters, HTML and
// mentions before interpolating it in either a standalone entry or an index.
function markdown(value) {
  return value.replace(/[&<>\\|#@[\]*_~\x60!]/g, c => '&#' + c.codePointAt(0) + ';')
    .replace(/^([+\-]|\d+[.)])(?=\s)/, prefix => prefix.replace(/\W$/, c => '&#' + c.codePointAt(0) + ';'));
}

function prose(body) {
  const sections = new Map();
  let section = '';
  let fence = '';
  for (let line of body.replace(/<!--[\s\S]*?(?:-->|$)/g, '').split(/\r?\n/)) {
    const delimiter = line.match(/^\s*(\x60{3,}|~{3,})/);
    if (delimiter) {
      if (!fence) fence = delimiter[1];
      else if (delimiter[1].startsWith(fence)) fence = '';
      continue;
    }
    if (fence || !line.trim()) continue;
    const heading = line.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/);
    if (heading) {
      section = heading[1].trim().toLowerCase();
      continue;
    }
    line = line.trim().replace(/^[-*+]\s+(?:\[[ xX]\]\s*)?/, '');
    if (line === 'Describe the change.') continue;
    sections.set(section, (sections.get(section) || '') + ' ' + line);
  }
  return sections;
}

function mergeInfo(event) {
  const pr = event.pull_request;
  if (event.action !== 'closed' || pr?.merged !== true || pr.base?.ref !== 'main') return;
  const number = pr.number;
  const url = String(pr.html_url).match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/([1-9]\d*)$/);
  const date = new Date(pr.merged_at);
  if (!Number.isSafeInteger(number) || !url || Number(url[2]) !== number ||
      !/^[0-9a-f]{40}$/i.test(pr.merge_commit_sha) || typeof pr.merged_at !== 'string' ||
      !Number.isFinite(date.getTime()) || typeof pr.title !== 'string' || !pr.title.trim()) {
    throw new Error('Invalid merged pull request metadata');
  }
  return { number, url: url[0], repo: 'https://github.com/' + url[1], sha: pr.merge_commit_sha,
    date: date.toISOString(), title: excerpt(pr.title, 22, 130), sections: prose(pr.body || '') };
}

function readRegular(name) {
  const path = join(directory, name);
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return '';
  if (!stat.isFile()) throw new Error('Expected a regular file at ' + path);
  return readFileSync(path, 'utf8');
}

function replaceFile(name, content) {
  // Atomic replacement also avoids modifying a hard-linked file in place.
  const temp = join(directory, '.merge-' + randomUUID());
  writeFileSync(temp, content, { flag: 'wx' });
  renameSync(temp, join(directory, name));
}

function owners(content, pr) {
  const markers = new Set();
  const metadata = content.replace(/^\s*(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, '');
  for (const match of metadata.matchAll(/^<!-- merged-pr:(\d+) -->\r?\n- \*\*Merged at\*\* \S+\r?\n- \*\*Source\*\* \[PR #(\d+)\]\((https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+)\)/gm)) {
    if (match[1] === match[2]) markers.add(match[3]);
  }
  if (markers.size) return markers;
  const references = [...metadata.split(/^##\s/m, 1)[0].matchAll(/^\s*[-*]\s+\*\*(?:PR(?:\s*\/\s*Commit)?|Pull request)\s*:?\*\*\s*:?\s*(.*)$/gim)];
  for (const [, line] of references) {
    const urls = line.match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*\b/g);
    if (urls) for (const url of urls) markers.add(url);
    else for (const match of line.matchAll(/#([1-9]\d*)\b/g)) markers.add(pr.repo + '/pull/' + match[1]);
  }
  return markers;
}

function recordType(title) {
  const prefix = title.match(/^(feat|fix|docs|refactor|ci|build|test|chore)(?:\([^)]+\))?!?:/i)?.[1].toLowerCase();
  return ({ ci: 'infra', build: 'infra' })[prefix] || prefix || 'change';
}

function sourceLinks(files, pr, limit = 3) {
  const result = [];
  for (const file of files) {
    const path = file.filename;
    if (file.status === 'removed' || path.startsWith('change_log/') || path.length > 180 ||
        !path.split('/').every(part => part && part !== '.' && part !== '..') ||
        /[\p{Cc}\p{Cf}\\]/u.test(path)) continue;
    const target = path.split('/').map(part => encodeURIComponent(part)
      .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16))).join('/');
    result.push('[' + markdown(path) + '](' + pr.repo + '/blob/' + pr.sha + '/' + target + ')');
    if (result.length === limit) break;
  }
  return result.join(' · ');
}

function enriched(content, filename, pr, files) {
  const marker = '<!-- merged-pr:' + pr.number + ' -->';
  const date = pr.date.slice(0, 10);
  const start = content.trimEnd() || '# ' + filename.split('-')[0] + ' — ' + markdown(pr.title) +
    '\n\n- **Date (UTC)** ' + date + '\n- **Type** ' + recordType(pr.title);
  const provenance = marker + '\n- **Merged at** ' + pr.date + '\n- **Source** [PR #' + pr.number +
    '](' + pr.url + ') · [merge commit](' + pr.repo + '/commit/' + pr.sha + ')';
  if (content.replace(/\r\n/g, '\n').includes('\n' + provenance + '\n')) return content;
  const sections = [];
  const wordCount = str => str.trim().split(/\s+/).length;
  let remaining = 299 - wordCount(start + '\n## Sources\n' + provenance);
  const authored = prose(content);
  const missing = Object.keys(aliases).filter(heading => !authored.has(heading.toLowerCase()));
  for (const [i, heading] of missing.entries()) {
    const aliasesForHeading = aliases[heading];
    const value = aliasesForHeading.map(key => authored.get(key)).find(Boolean) ||
      aliasesForHeading.map(key => pr.sections.get(key)).find(Boolean) ||
      (heading === 'Summary' && (pr.sections.get('') || pr.title));
    const allowance = Math.min(48, Math.floor(remaining / (missing.length - i)) - wordCount(heading) - 1);
    if (allowance < 2) continue;
    let text = markdown(excerpt(value || 'Undocumented in the PR.', allowance));
    if (!value) {
      const related = heading === 'Architecture decisions' ? files.filter(f => /(?:^|\/)Architecture\.md$|^docs\/adrs?\//i.test(f.filename))
        : heading === 'Edge cases' ? files.filter(f => /(?:^|\/)(?:__tests__|tests?|e2e)\/|[.-](?:test|spec)\.[^/]+$/i.test(f.filename)) : [];
      const references = sourceLinks(related, pr, 2);
      if (references && wordCount(references) + 3 <= allowance) text = 'See changed files ' + references + '.';
    }
    const section = '## ' + heading + '\n\n' + text;
    sections.push(section);
    remaining -= wordCount(section);
  }
  const links = sourceLinks(files, pr);
  const sources = links && wordCount(links) <= remaining ? links + '\n\n' : '';
  return [start, ...sections, '## Sources\n\n' + sources + provenance].join('\n\n') + '\n';
}

function indexWithEntries(original, entries, pr) {
  let index = original || '# Change Log\n';
  const hasSection = /^## Index[ \t]*\r?$/im;
  if (!hasSection.test(index)) index = index.trimEnd() + '\n\n## Index\n\n' + table + '\n';
  const start = index.search(hasSection);
  const next = index.slice(start + 1).search(/^##\s/m);
  const end = next < 0 ? index.length : start + 1 + next;
  let section = index.slice(start, end);
  const rows = [];
  for (const [name, content] of entries) {
    if (section.split(/\r?\n/).some(line => line.startsWith('|') &&
        (line.includes('](./' + name + ')') || line.includes('](' + name + ')')))) continue;
    const id = name.split('-')[0];
    const title = content.match(/^#\s+(.+)$/m)?.[1].replace(/^\d+\s*[—–-]\s*/, '') || pr.title;
    const date = content.match(/^\s*-\s*\*\*Date \(UTC\):?\*\*\s*:?\s*(\d{4}-\d{2}-\d{2})/m)?.[1] || pr.date.slice(0, 10);
    const type = content.match(/^\s*-\s*\*\*Type:?\*\*\s*:?\s*([^\r\n]+)/im)?.[1] || recordType(pr.title);
    // Decode our own punctuation entities before escaping for this table cell.
    const label = title.replace(/&#(\d{1,3});/g, (_, code) => String.fromCharCode(Number(code)));
    rows.push('| [' + id + '](./' + name + ') | ' + date + ' | ' + markdown(excerpt(label, 22, 130)) +
      ' | ' + markdown(excerpt(type, 5, 35)) + ' |');
  }
  if (!rows.length) return index;
  const existing = section.match(/^\|\s*ID\s*\|\s*Date \(UTC\)\s*\|\s*Title\s*\|\s*Type\s*\|[ \t]*\r?\n\|[-: |]+\|(?:\r?\n\|[^\n]*)*/im);
  if (existing) {
    const at = existing.index + existing[0].length;
    section = section.slice(0, at) + '\n' + rows.join('\n') + section.slice(at);
  } else {
    section = section.replace(hasSection, match => match + '\n\n' + table + '\n' + rows.join('\n') + '\n');
  }
  return index.slice(0, start) + section + index.slice(end);
}

function record(event, filesPath) {
  const pr = mergeInfo(event);
  if (!pr) return;
  const files = JSON.parse(readFileSync(filesPath, 'utf8'));
  if (!Array.isArray(files) || !files.every(file => typeof file?.filename === 'string' && typeof file.status === 'string')) {
    throw new Error('Expected a flat array of changed files from the pull request files API');
  }
  const stat = lstatSync(directory, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw new Error('Expected change_log to be a directory');
  if (!stat) mkdirSync(directory);
  const index = readRegular('README.md');
  const names = readdirSync(directory).filter(name => numbered.test(name)).sort();
  const added = new Set(files.filter(file => file.status === 'added').map(file => file.filename));
  const entries = new Map();
  for (const name of names) {
    const content = readRegular(name);
    const claims = owners(content, pr);
    if (claims.size ? claims.size === 1 && claims.has(pr.url) : added.has(directory + '/' + name)) {
      entries.set(name, content);
    }
  }
  if (!entries.size) {
    const reserved = [...index.matchAll(/\]\((?:\.\/)?(\d{4,})-[a-z0-9-]+\.md\)/g)].map(match => Number(match[1]));
    const next = Math.max(0, ...reserved, ...names.map(name => Number(name.split('-')[0]))) + 1;
    if (!Number.isSafeInteger(next)) throw new Error('Invalid changelog sequence');
    const slug = pr.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 65).replace(/^-|-$/g, '') || 'pr-' + pr.number;
    entries.set(String(next).padStart(4, '0') + '-' + slug + '.md', '');
  }
  for (const [name, content] of entries) {
    const updated = enriched(content, name, pr, files);
    if (content !== updated) replaceFile(name, updated);
    entries.set(name, updated);
  }
  const updatedIndex = indexWithEntries(index, entries, pr);
  if (index !== updatedIndex) replaceFile('README.md', updatedIndex);
}

const [eventPath, filesPath] = process.argv.slice(2);
if (!eventPath || !filesPath || process.argv.length !== 4) {
  throw new Error('Usage: node scripts/record-merged-pr.mjs <event.json> <changed-files.json>');
}
record(JSON.parse(readFileSync(eventPath, 'utf8')), filesPath);
