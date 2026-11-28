const title = 'Staging deployment failed';
const marker = '<!-- wandersync-staging-release -->';
const maintainers = ['Bennyhwanggggg', 'annie2409'];

export async function reportFailure(github, context, jobs) {
  const repo = context.repo;
  const failed = Object.entries(jobs).filter(([, job]) => job.result === 'failure').map(([name]) => name);
  const link = `${context.serverUrl}/${repo.owner}/${repo.repo}/actions/runs/${context.runId}/attempts/${process.env.GITHUB_RUN_ATTEMPT}`;
  const recipients = maintainers.map(login => `@${login}`).join(' ');
  const message = `${recipients} staging failed in **${failed.join(', ')}** for \`${context.sha.slice(0, 12)}\`. [Open the workflow logs](${link}).`;
  // Use the issue API directly so a just-created issue is visible even before
  // GitHub's search index updates. Only reuse this workflow's tracking issue.
  for await (const page of github.paginate.iterator(github.rest.issues.listForRepo, { ...repo, state: 'open', per_page: 100 })) {
    const issue = page.data.find(item => !item.pull_request && item.user?.login === 'github-actions[bot]' && item.body?.includes(marker));
    if (issue) {
      await github.rest.issues.createComment({ ...repo, issue_number: issue.number, body: message });
      return;
    }
  }
  await github.rest.issues.create({ ...repo, title, assignees: maintainers, body: `${marker}\n\n${message}\n\nClose this issue after verifying a successful staging release.` });
}
