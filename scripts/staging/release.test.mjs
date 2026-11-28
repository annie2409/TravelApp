import assert from 'node:assert/strict';
import test from 'node:test';
import { checkStagingDbUrl } from './check-db-url.mjs';
import { reportFailure } from './notify.mjs';
import { checkRelease } from './smoke.mjs';

const sha = '0123456789abcdef0123456789abcdef01234567';
const ref = 'sbechhqaapdxqutrjtqt';
const stage = 'https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app';
const pool = `postgresql://postgres.${ref}:fixture@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require`;

test('only accepts TLS database connections scoped to the staging project', () => {
  assert.doesNotThrow(() => checkStagingDbUrl(pool));
  assert.equal(checkStagingDbUrl(pool.split('?')[0]), pool);
  assert.doesNotThrow(() => checkStagingDbUrl(`postgresql://postgres:fixture@db.${ref}.supabase.co/postgres?sslmode=verify-full`));
  for (const wrong of [undefined, pool.replace(ref, 'other'), pool.replace('5432', '6543'),
    pool.replace('fixture', '[YOUR-PASSWORD]'), pool.replace('require', 'disable'),
    pool + '&host=other.invalid', pool.replace('.com:', '.com.example.org:')]) {
    assert.throws(() => checkStagingDbUrl(wrong));
  }
});

test('requires the deployed SHA, both app routes and the actual Google OAuth destination', async () => {
  let targetHost = 'accounts.google.com';
  const requests = [];
  async function fetchFixture(input, options) {
    const url = new URL(input);
    requests.push(url.pathname);
    assert.equal(options.redirect, 'manual');
    if (url.origin === stage) {
      if (url.pathname === '/deployed-revision.txt') return new Response(sha);
      if (url.pathname === '/login') return new Response('Continue with Google / Continue with Email');
      if (url.pathname === '/login/verify') return new Response('Verifying sign-in');
    }
    assert.equal(url.origin, `https://${ref}.supabase.co`);
    assert.equal(url.searchParams.get('redirect_to'), stage + '/login/verify');
    assert.equal(url.searchParams.get('code_challenge_method'), 's256');
    return Response.redirect(`https://${targetHost}/o/oauth2/auth?redirect_uri=${encodeURIComponent(url.origin + '/auth/v1/callback')}`, 302);
  }
  await checkRelease(sha, fetchFixture);
  assert.deepEqual(requests, ['/deployed-revision.txt', '/login', '/login/verify', '/auth/v1/authorize']);
  targetHost = 'unrelated.example';
  await assert.rejects(checkRelease(sha, fetchFixture), /did not reach Google/);
  await assert.rejects(checkRelease(sha, async () => new Response('old commit')), /expected commit/);
});

test('a failure assigns one issue to the team and the next failure comments on it', async () => {
  const context = { repo: { owner: 'owner', repo: 'repo' }, serverUrl: 'https://github.com', runId: 123, sha };
  const existing = [], comments = [];
  const github = {
    paginate: { iterator: async function* () { yield { data: existing }; } },
    rest: { issues: {
      listForRepo() {},
      async create(issue) { existing.push({ ...issue, user: { login: 'github-actions[bot]' }, number: 9 }); },
      async createComment(comment) { comments.push(comment); },
    } },
  };
  await reportFailure(github, context, { deploy: { result: 'failure' } });
  await reportFailure(github, context, { frontend: { result: 'failure' }, deploy: { result: 'skipped' } });
  assert.equal(existing.length, 1);
  assert.deepEqual(existing[0].assignees, ['Bennyhwanggggg', 'annie2409']);
  for (const login of existing[0].assignees) {
    assert.ok(existing[0].body.includes(`@${login}`));
    assert.ok(comments[0].body.includes(`@${login}`));
  }
  assert.match(existing[0].body, /deploy/);
  assert.match(existing[0].body, /owner\/repo\/actions\/runs\/123/);
  assert.equal(comments[0].issue_number, 9);
  assert.match(comments[0].body, /frontend/);
});
