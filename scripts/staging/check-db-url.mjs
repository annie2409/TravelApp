import { pathToFileURL } from 'node:url';

export function checkStagingDbUrl(value) {
  const ref = 'sbechhqaapdxqutrjtqt';
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Set SUPABASE_DB_URL to the staging Postgres session-pooler URL.');
  }
  const isPooler = url.hostname.endsWith('.pooler.supabase.com') && url.username.endsWith('.' + ref);
  const isDirect = url.hostname === 'db.' + ref + '.supabase.co';
  const mode = url.searchParams.get('sslmode') ?? 'require';
  let password;
  try {
    password = decodeURIComponent(url.password);
  } catch {
    throw new Error('URL-encode the staging database password.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !(isPooler || isDirect)
      || (url.port && url.port !== '5432') || url.pathname !== '/postgres' || !password || url.hash
      || /\[YOUR-PASSWORD\]|<[^>]+>/i.test(password)
      || [...url.searchParams.keys()].some(key => key !== 'sslmode')
      || url.searchParams.getAll('sslmode').length > 1
      || !['require', 'verify-ca', 'verify-full'].includes(mode)) {
    throw new Error('Use the staging database on port 5432 with its URL-encoded password and TLS.');
  }
  url.searchParams.set('sslmode', mode);
  return url.toString();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Callers capture stdout privately; only errors without credentials go to stderr.
  process.stdout.write(checkStagingDbUrl(process.env.SUPABASE_DB_URL));
}
