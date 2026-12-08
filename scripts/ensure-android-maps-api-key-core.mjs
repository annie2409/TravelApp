/**
 * Pure helpers for syncing Google Maps API key meta-data into AndroidManifest XML.
 * Kept free of filesystem I/O so unit tests can cover the transform.
 */

export const META_NAME = 'com.google.android.geo.API_KEY';

const META_RE =
  /<meta-data\s+android:name="com\.google\.android\.geo\.API_KEY"\s+android:value="[^"]*"\s*\/>\s*/g;

export function escapeXmlAttr(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * @param {string} xml
 * @param {string} apiKey trimmed key or empty
 * @returns {{ xml: string, action: string }}
 */
export function syncManifest(xml, apiKey) {
  const without = xml.replace(META_RE, '');
  if (!apiKey) {
    return { xml: without, action: without === xml ? 'absent' : 'removed' };
  }
  const meta = `    <meta-data android:name="${META_NAME}" android:value="${escapeXmlAttr(apiKey)}"/>\n`;
  if (without.includes(`android:name="${META_NAME}"`)) {
    return { xml: without, action: 'unchanged-odd' };
  }
  const marker = '<application';
  const appOpen = without.indexOf(marker);
  if (appOpen < 0) {
    throw new Error('AndroidManifest.xml missing <application>');
  }
  const insertAt = without.indexOf('>', appOpen) + 1;
  const next = without.slice(0, insertAt) + '\n' + meta + without.slice(insertAt);
  return { xml: next, action: 'injected' };
}
