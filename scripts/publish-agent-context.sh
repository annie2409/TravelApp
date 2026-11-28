#!/usr/bin/env bash
# Run in a clean checkout with a writable origin and event files outside it.
set -euo pipefail

event_file=${1:?expected a merged PR event JSON path}
files_file=${2:?expected a PR files JSON path}
pr_number=$(jq -er '.number | select(type == "number" and . > 0 and . == floor)' "$event_file")
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Publishing requires a clean checkout." >&2
  exit 1
fi

# GitHub's PR files endpoint stops at 3,000 paths. Recover an oversized
# diff from the original PR head without checking it out. The first parent
# before a merge/squash (or the parent of the rebased series) supplies its base.
expected_files=$(jq -er '(.pull_request.changed_files // 0) | select(type == "number" and . >= 0 and . == floor)' "$event_file")
if (( expected_files > $(jq length "$files_file") )); then
  head_sha=$(jq -er '.pull_request.head.sha | select(test("^[0-9a-f]{40}$"))' "$event_file")
  merge_sha=$(jq -er '.pull_request.merge_commit_sha | select(test("^[0-9a-f]{40}$"))' "$event_file")
  commit_count=$(jq -er '.pull_request.commits | select(type == "number" and . >= 1 and . == floor)' "$event_file")
  git fetch --no-tags origin "refs/pull/$pr_number/head"
  for before in "$merge_sha^1" "$merge_sha~$commit_count"; do
    # --name-only reports the destination path for a rename. The recorder
    # uses only filename and status. -z preserves tabs and newlines in names.
    merge_base=$(git merge-base "$before" "$head_sha")
    for pair in A:added MTC:modified D:removed R:renamed; do
      git -c diff.renameLimit=0 diff --no-ext-diff --no-textconv --find-renames --name-only -z --diff-filter="${pair%%:*}" "$merge_base" "$head_sha" -- |
        jq -Rs --arg status "${pair#*:}" 'split("\u0000") | map(select(length > 0) | {filename: ., $status})'
    done | jq -s 'add' > "$files_file.complete"
    if jq -e --argjson count "$expected_files" --slurpfile known "$files_file" '
      INDEX(.[]; .filename) as $by_name |
      length == $count and all($known[0][]; . as $file | $by_name[$file.filename] != null)
    ' "$files_file.complete" >/dev/null; then
      mv "$files_file.complete" "$files_file"
      break
    fi
  done
  if (( expected_files != $(jq length "$files_file") )); then
    echo "Could not recover the complete file list for PR #$pr_number." >&2
    exit 1
  fi
fi

# Each merged event runs independently. A rejected push is retried only when
# main has advanced, so concurrent jobs can each choose an available entry ID.
git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
while true; do
  base=$(git rev-parse refs/remotes/origin/main)
  git switch --detach --quiet "$base"
  node scripts/record-merged-pr.mjs "$event_file" "$files_file"
  node scripts/update-agent-context.mjs
  node scripts/check-agent-harness.mjs

  git add -- change_log/ .agents/read/recent-changes.md
  if git diff --cached --quiet; then
    echo "PR #$pr_number is already recorded."
    exit 0
  fi

  git commit -m "docs: record merged PR #$pr_number" -- change_log/ .agents/read/recent-changes.md
  if git push origin HEAD:refs/heads/main; then
    exit 0
  fi

  git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
  if [[ "$(git rev-parse refs/remotes/origin/main)" == "$base" ]]; then
    echo "Push failed while main remained at $base. Check repository permissions and branch rules." >&2
    exit 1
  fi
  echo "Main advanced while recording PR #$pr_number. Regenerating from its new tip."
  sleep "$((1 + RANDOM % 3))"
done
