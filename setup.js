const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = __dirname;
const frontend = path.join(root, 'frontend');
const mobile = path.join(root, 'mobile');

const frontendLocal = path.join(frontend, '.env.local');
const frontendEnv = path.join(frontend, '.env');
const mobileEnv = path.join(mobile, '.env');

function hasUsableEnv(filePath, requiredKeys) {
  if (!fs.existsSync(filePath)) return false;
  const text = fs.readFileSync(filePath, 'utf8');
  return requiredKeys.every((key) => {
    const match = text.match(new RegExp(`^${key}=(.*)$`, 'm'));
    if (!match) return false;
    const val = match[1].trim().replace(/^["']|["']$/g, '');
    return Boolean(val) && !val.startsWith('your-');
  });
}

const frontendReady = hasUsableEnv(frontendLocal, [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
]) || hasUsableEnv(frontendEnv, [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
]);

if (!frontendReady) {
  if (!fs.existsSync(frontendEnv) && !fs.existsSync(frontendLocal)) {
    fs.copyFileSync(path.join(frontend, '.env.example'), frontendEnv);
    console.log(
      'Created frontend/.env from .env.example. Prefer: npm run env:pull (GCP Secret Manager), then re-run setup.',
    );
  } else {
    console.log(
      'Frontend env present but required Supabase keys look empty. Run: npm run env:pull',
    );
  }
}

if (!fs.existsSync(mobileEnv)) {
  fs.copyFileSync(path.join(mobile, '.env.example'), mobileEnv);
  console.log(
    'Created mobile/.env from .env.example. Prefer: npm run env:pull for staging values.',
  );
}

const npmCi = { stdio: 'inherit', shell: process.platform === 'win32' };
execFileSync('npm', ['ci'], { cwd: frontend, ...npmCi });
execFileSync('npm', ['ci'], { cwd: mobile, ...npmCi });
console.log('Installed frontend and mobile dependencies.');
