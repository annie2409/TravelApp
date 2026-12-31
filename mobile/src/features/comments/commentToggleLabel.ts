export function commentToggleLabel(open: boolean, total?: number) {
  if (open) return total ? `Hide comments (${total})` : 'Hide comments';
  if (total === undefined) return 'Comments';
  if (total === 0) return 'No comments';
  return total === 1 ? '1 comment' : `${total} comments`;
}
