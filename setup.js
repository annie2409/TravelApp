const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🏁 Starting WanderSync Workspace Setup...\n');

// 1. Setup Backend .env
const backendEnvPath = path.join(__dirname, 'backend', '.env');
const backendEnvExamplePath = path.join(__dirname, 'backend', '.env.example');

if (!fs.existsSync(backendEnvPath)) {
  console.log('📝 Copying backend .env.example to .env...');
  fs.copyFileSync(backendEnvExamplePath, backendEnvPath);
} else {
  console.log('✅ Backend .env already exists.');
}

// 2. Setup Frontend .env
const frontendEnvPath = path.join(__dirname, 'frontend', '.env');
const frontendEnvExamplePath = path.join(__dirname, 'frontend', '.env.example');

if (!fs.existsSync(frontendEnvPath)) {
  console.log('📝 Copying frontend .env.example to .env...');
  fs.copyFileSync(frontendEnvExamplePath, frontendEnvPath);
} else {
  console.log('✅ Frontend .env already exists.');
}

// 3. Install dependencies
try {
  console.log('\n📦 Installing root dependencies (concurrently)...');
  execSync('npm install', { stdio: 'inherit' });

  console.log('\n📦 Installing backend dependencies...');
  execSync('npm install --prefix backend', { stdio: 'inherit' });

  console.log('\n📦 Installing frontend dependencies...');
  execSync('npm install --prefix frontend', { stdio: 'inherit' });

  // 4. Generate Prisma Client
  console.log('\n💎 Generating Prisma client (using local Prisma version)...');
  execSync('npm run db:generate --prefix backend', { stdio: 'inherit' });

  console.log('\n✨ Setup complete! You are ready to go!');
  console.log('🚀 Run the following command to start both backend & frontend concurrently:');
  console.log('\n   npm run dev\n');
} catch (error) {
  console.error('\n❌ An error occurred during setup:', error.message);
  process.exit(1);
}
