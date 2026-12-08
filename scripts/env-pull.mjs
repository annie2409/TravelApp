#!/usr/bin/env node
/**
 * Pull local-dev env files from GCP Secret Manager.
 *
 * Writes (gitignored):
 *   - frontend/.env.local
 *   - mobile/.env
 *
 * Never prints secret values — only names and status.
 *
 * Usage:
 *   npm run env:pull
 *   node scripts/env-pull.mjs [--project=travel-app-505913] [--seed-from-local]
 *
 * Requires: gcloud auth login + secretAccessor (or owner) on the project.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const DEFAULT_PROJECT = 'travel-app-505913';
const DEFAULT_WEB_ORIGIN =
  'https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app';

/** Secrets pulled into frontend/.env.local (1:1 name). */
const FRONTEND_SECRETS = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
  'YOUTUBE_DATA_API_KEY',
  'GEMINI_API_KEY',
];

/** Required for local web boot. */
const FRONTEND_REQUIRED = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
];

/**
 * Mobile env mapping: local var → SM secret name (or null for non-secret default).
 */
const MOBILE_MAP = [
  {
    env: 'EXPO_PUBLIC_SUPABASE_URL',
    secret: 'NEXT_PUBLIC_SUPABASE_URL',
    required: true,
  },
  {
    env: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    secret: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    required: true,
  },
  {
    env: 'EXPO_PUBLIC_WEB_ORIGIN',
    secret: 'EXPO_PUBLIC_WEB_ORIGIN',
    required: false,
    fallback: DEFAULT_WEB_ORIGIN,
  },
  {
    // Same Maps browser/SDK key as web. Empty → Android MapView stays unmounted
    // (avoids IllegalStateException) and native map UI degrades.
    env: 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY',
    secret: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
    required: false,
  },
];

function parseArgs(argv) {
  let project = process.env.WANDERSYNC_GCP_PROJECT || process.env.GCP_PROJECT || DEFAULT_PROJECT;
  let seedFromLocal = false;
  for (const arg of argv) {
    if (arg === '--seed-from-local') seedFromLocal = true;
    else if (arg.startsWith('--project=')) project = arg.slice('--project='.length);
    else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: node scripts/env-pull.mjs [--project=${DEFAULT_PROJECT}] [--seed-from-local]

Pulls Secret Manager secrets into frontend/.env.local and mobile/.env.
Never prints secret values.

Prerequisites:
  gcloud auth login
  IAM: roles/secretmanager.secretAccessor (or broader) on the project

--seed-from-local  Create missing SM secrets from values already in
                   frontend/.env.local / mobile/.env (does not overwrite).`);
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return { project, seedFromLocal };
}

function runGcloud(args, { allowFail = false } = {}) {
  try {
    return execFileSync('gcloud', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (err) {
    if (allowFail) return null;
    const stderr = (err.stderr || err.message || '').toString();
    // Strip anything that might look like a payload; keep status lines.
    const safe = stderr
      .split('\n')
      .filter((line) => !/^[A-Za-z0-9_\-]+=/.test(line.trim()))
      .join('\n')
      .slice(0, 800);
    throw new Error(`gcloud ${args[0]} failed: ${safe || err.message}`);
  }
}

function ensureGcloudAuth(project) {
  try {
    execFileSync('gcloud', ['--version'], { stdio: 'ignore' });
  } catch {
    console.error('gcloud CLI not found. Install Google Cloud SDK, then retry.');
    process.exit(1);
  }

  try {
    runGcloud(['auth', 'print-access-token']);
  } catch {
    console.error('gcloud is not authenticated. Run: gcloud auth login');
    process.exit(1);
  }

  // Smoke-check project access without printing secret payloads.
  const listed = runGcloud(
    ['secrets', 'list', `--project=${project}`, '--format=value(name)', '--limit=1'],
    { allowFail: true },
  );
  if (listed === null) {
    console.error(
      `Cannot list secrets on project ${project}. Check IAM (secretAccessor) and that the API is enabled.`,
    );
    process.exit(1);
  }
}

function listSecretNames(project) {
  const out = runGcloud([
    'secrets',
    'list',
    `--project=${project}`,
    '--format=value(name)',
  ]);
  return new Set(out ? out.split('\n').filter(Boolean) : []);
}

function accessSecret(project, name) {
  return runGcloud([
    'secrets',
    'versions',
    'access',
    'latest',
    `--secret=${name}`,
    `--project=${project}`,
  ]);
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function isUsableValue(val) {
  if (!val || !String(val).trim()) return false;
  const v = String(val).trim().toLowerCase();
  if (v.startsWith('your-') || v.includes('example') || v.includes('placeholder')) {
    return false;
  }
  return true;
}

function quoteEnv(value) {
  // Always double-quote; escape embedded quotes and newlines.
  const escaped = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
  return `"${escaped}"`;
}

function writeEnvFile(filePath, entries, headerLines) {
  const lines = [...headerLines, ''];
  for (const [key, value] of entries) {
    lines.push(`${key}=${quoteEnv(value)}`);
  }
  lines.push('');
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, lines.join('\n'), { mode: 0o600 });
}

function createSecret(project, name, value) {
  const tmp = path.join(
    root,
    `.env-pull-seed-${process.pid}-${Date.now()}.tmp`,
  );
  try {
    fs.writeFileSync(tmp, value, { mode: 0o600 });
    runGcloud([
      'secrets',
      'create',
      name,
      `--project=${project}`,
      '--replication-policy=automatic',
      `--data-file=${tmp}`,
    ]);
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore
    }
  }
}

function seedMissingFromLocal(project, existing) {
  const localFrontend = parseEnvFile(path.join(root, 'frontend', '.env.local'));
  const localMobile = parseEnvFile(path.join(root, 'mobile', '.env'));
  const candidates = [
    ...FRONTEND_SECRETS.map((name) => ({ name, value: localFrontend[name] })),
    {
      name: 'EXPO_PUBLIC_WEB_ORIGIN',
      value: localMobile.EXPO_PUBLIC_WEB_ORIGIN,
    },
  ];

  const created = [];
  const skipped = [];
  for (const { name, value } of candidates) {
    if (existing.has(name)) {
      skipped.push(`${name} (already in Secret Manager)`);
      continue;
    }
    if (!isUsableValue(value)) {
      skipped.push(`${name} (no usable local value)`);
      continue;
    }
    createSecret(project, name, value);
    existing.add(name);
    created.push(name);
  }
  return { created, skipped };
}

function main() {
  const { project, seedFromLocal } = parseArgs(process.argv.slice(2));
  console.log(`env:pull — project ${project}`);
  ensureGcloudAuth(project);

  const existing = listSecretNames(project);
  console.log(`Secret Manager secrets visible: ${[...existing].sort().join(', ') || '(none)'}`);

  if (seedFromLocal) {
    console.log('Seeding missing secrets from local env files (names only logged)…');
    const { created, skipped } = seedMissingFromLocal(project, existing);
    if (created.length) console.log(`Created in Secret Manager: ${created.join(', ')}`);
    if (skipped.length) console.log(`Seed skipped: ${skipped.join('; ')}`);
  }

  const missing = [];
  const optionalMissing = [];
  const frontendEntries = [];

  for (const name of FRONTEND_SECRETS) {
    if (!existing.has(name)) {
      if (FRONTEND_REQUIRED.includes(name)) missing.push(name);
      else optionalMissing.push(name);
      continue;
    }
    const value = accessSecret(project, name);
    if (!isUsableValue(value)) {
      if (FRONTEND_REQUIRED.includes(name)) missing.push(name);
      else optionalMissing.push(name);
      continue;
    }
    frontendEntries.push([name, value]);
  }

  const mobileEntries = [];
  for (const item of MOBILE_MAP) {
    if (item.secret && existing.has(item.secret)) {
      const value = accessSecret(project, item.secret);
      if (isUsableValue(value)) {
        mobileEntries.push([item.env, value]);
        continue;
      }
    }
    if (item.fallback) {
      mobileEntries.push([item.env, item.fallback]);
      continue;
    }
    if (item.required) missing.push(item.secret || item.env);
    else optionalMissing.push(item.secret || item.env);
  }

  if (missing.length) {
    console.error(`Missing required secrets in Secret Manager: ${missing.join(', ')}`);
    console.error(
      'Ask a project owner to create them, or run with --seed-from-local if you already have values in frontend/.env.local.',
    );
    process.exit(1);
  }

  const frontendPath = path.join(root, 'frontend', '.env.local');
  const mobilePath = path.join(root, 'mobile', '.env');

  writeEnvFile(frontendPath, frontendEntries, [
    '# Generated by npm run env:pull — do not commit.',
    `# Source: Secret Manager project ${project}`,
  ]);
  writeEnvFile(mobilePath, mobileEntries, [
    '# Generated by npm run env:pull — do not commit.',
    `# Source: Secret Manager project ${project}`,
  ]);

  console.log(`Wrote ${path.relative(root, frontendPath)} (${frontendEntries.map(([k]) => k).join(', ')})`);
  console.log(`Wrote ${path.relative(root, mobilePath)} (${mobileEntries.map(([k]) => k).join(', ')})`);

  if (optionalMissing.length) {
    console.log(
      `Optional secrets not in Secret Manager (features may degrade): ${optionalMissing.join(', ')}`,
    );
    console.log(
      'To add them later: put a real value in frontend/.env.local, then run npm run env:pull -- --seed-from-local',
    );
  }

  console.log('Done. Next: npm run setup && npm run dev');
}

main();
