import assert from 'node:assert/strict';
import { syncManifest, escapeXmlAttr } from './ensure-android-maps-api-key-core.mjs';

const base = `<?xml version="1.0"?>
<manifest>
  <application android:name=".MainApplication">
    <meta-data android:name="expo.modules.updates.ENABLED" android:value="false"/>
    <activity android:name=".MainActivity"/>
  </application>
</manifest>
`;

assert.equal(escapeXmlAttr('a&b"c'), 'a&amp;b&quot;c');

const injected = syncManifest(base, 'AIzaTestKey');
assert.equal(injected.action, 'injected');
assert.match(
  injected.xml,
  /android:name="com\.google\.android\.geo\.API_KEY" android:value="AIzaTestKey"/
);

const removed = syncManifest(injected.xml, '');
assert.equal(removed.action, 'removed');
assert.doesNotMatch(removed.xml, /com\.google\.android\.geo\.API_KEY/);

const absent = syncManifest(base, '');
assert.equal(absent.action, 'absent');

assert.throws(() => syncManifest('<manifest/>', 'x'), /missing <application>/);

console.log('test-ensure-android-maps-api-key: ok');
