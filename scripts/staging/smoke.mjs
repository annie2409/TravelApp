import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const app = 'https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app';
const auth = 'https://sbechhqaapdxqutrjtqt.supabase.co/auth/v1';

export async function checkRelease(sha, request = fetch) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Expected a full Git commit SHA.');
  async function get(url) {
    return request(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(10000) });
  }
  const revision = await get(`${app}/deployed-revision.txt?revision=${sha}`);
  if (revision.status !== 200 || (await revision.text()).trim() !== sha) throw new Error('Staging has not served the expected commit.');
  const login = await get(app + '/login');
  const html = await login.text();
  if (login.status !== 200 || !html.includes('Continue with Google') || !html.includes('Continue with Email')) {
    throw new Error('The staging sign-in page did not render both login methods.');
  }
  const callback = app + '/login/verify';
  const page = await get(callback);
  if (page.status !== 200 || !(await page.text()).includes('Verifying sign-in')) throw new Error('The staging sign-in callback did not render.');
  const authorize = new URL(auth + '/authorize');
  authorize.search = new URLSearchParams({
    provider: 'google', redirect_to: callback, code_challenge_method: 's256',
    code_challenge: createHash('sha256').update(randomBytes(32).toString('base64url')).digest('base64url'),
  });
  const response = await get(authorize);
  const location = response.headers.get('location');
  const target = location ? new URL(location) : null;
  if (response.status !== 302 || target?.origin !== 'https://accounts.google.com'
      || target.searchParams.get('redirect_uri') !== auth + '/callback') {
    throw new Error('Supabase Google sign-in did not reach Google with the expected callback.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (let attempt = 1; ; attempt++) {
    try {
      await checkRelease(process.argv[2]);
      console.log('Verified the deployed commit, sign-in routes and Supabase-to-Google redirect.');
      break;
    } catch (error) {
      if (attempt >= 5) throw error;
      console.warn(error.message);
      await delay(5000);
    }
  }
}
