const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const frontend = path.join(__dirname, 'frontend');
const envFile = path.join(frontend, '.env');
if (!fs.existsSync(envFile)) {
  fs.copyFileSync(path.join(frontend, '.env.example'), envFile);
  console.log('Created frontend/.env. Set the Supabase project URL and publishable key before starting the app.');
}
execFileSync('npm', ['ci'], { cwd: frontend, stdio: 'inherit', shell: process.platform === 'win32' });
