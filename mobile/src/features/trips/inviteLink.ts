export function buildInviteUrl(code: string): string {
  return `wandersync://join/${encodeURIComponent(code)}`;
}

/** Extract invite code from a path, URL, or raw code. */
export function extractInviteCode(value: string): string {
  const urlMatch = value.match(/\/join\/([A-Za-z0-9_-]+)/i);
  if (urlMatch?.[1]) return urlMatch[1];
  return value.trim();
}
