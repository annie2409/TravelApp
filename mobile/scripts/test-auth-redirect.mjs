/**
 * Unit tests for auth redirect selection across the four runtimes:
 * native Android, native iOS, Expo Go Android, Expo Go iOS.
 *
 * Runs with Node 22 strip-types against the pure helper (no Expo runtime).
 */
import assert from 'node:assert/strict';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const moduleUrl = pathToFileURL(
  path.join(root, '../src/lib/auth/authRedirect.ts')
).href;

const {
  isExpoGoRuntime,
  nativeAuthRedirectUrl,
  resolveAuthRedirectUrl,
} = await import(moduleUrl);

function caseName(label) {
  return label;
}

/** Expo Go Pixel-style bare misreport — still Expo Go via applicationId. */
const expoGoBareMisreport = {
  appOwnership: null,
  executionEnvironment: 'bare',
  expoGoConfig: undefined,
  linkingUri: undefined,
  experienceUrl: undefined,
  hostUri: '127.0.0.1:8081',
  applicationId: 'host.exp.exponent',
};

/** Healthy Expo Go (storeClient). */
const expoGoStoreClient = {
  appOwnership: 'expo',
  executionEnvironment: 'storeClient',
  expoGoConfig: { debuggerHost: '127.0.0.1:8081' },
  linkingUri: 'exp://127.0.0.1:8081/',
  experienceUrl: 'exp://127.0.0.1:8081',
  hostUri: '127.0.0.1:8081',
};

/** Native expo run:* / store — bare without Expo Go signals. */
const nativeBare = {
  appOwnership: null,
  executionEnvironment: 'bare',
  expoGoConfig: undefined,
  linkingUri: 'wandersync://',
  experienceUrl: undefined,
  hostUri: '127.0.0.1:8081', // Metro may still publish hostUri in dev
  applicationId: 'com.wandersync.mobile',
};

/** Native standalone / release-like. */
const nativeStandalone = {
  appOwnership: 'standalone',
  executionEnvironment: 'standalone',
  expoGoConfig: null,
  linkingUri: 'wandersync://login/callback',
  experienceUrl: null,
  hostUri: undefined,
};

const cases = [
  {
    name: caseName('Expo Go Android (bare misreport + applicationId)'),
    env: expoGoBareMisreport,
    expectExpoGo: true,
    expectUrl: 'exp://127.0.0.1:8081/--/login/callback',
  },
  {
    name: caseName('Expo Go iOS (storeClient)'),
    env: expoGoStoreClient,
    expectExpoGo: true,
    expectUrl: 'exp://127.0.0.1:8081/--/login/callback',
  },
  {
    name: caseName('Expo Go via linkingUri only'),
    env: {
      appOwnership: null,
      executionEnvironment: 'bare',
      expoGoConfig: undefined,
      linkingUri: 'exp://192.168.1.10:8081/--/',
      hostUri: '192.168.1.10:8081',
    },
    expectExpoGo: true,
    expectUrl: 'exp://192.168.1.10:8081/--/login/callback',
  },
  {
    name: caseName('Native Android (expo run:android / bare)'),
    env: nativeBare,
    expectExpoGo: false,
    expectUrl: nativeAuthRedirectUrl,
  },
  {
    name: caseName('Native iOS (expo run:ios / bare)'),
    env: { ...nativeBare, linkingUri: 'wandersync://' },
    expectExpoGo: false,
    expectUrl: nativeAuthRedirectUrl,
  },
  {
    name: caseName(
      'Native with Metro expoGoConfig must still use wandersync://'
    ),
    env: {
      appOwnership: null,
      executionEnvironment: 'bare',
      expoGoConfig: { debuggerHost: '127.0.0.1:8081' },
      linkingUri: undefined,
      hostUri: '127.0.0.1:8081',
      applicationId: 'com.wandersync.mobile',
    },
    expectExpoGo: false,
    expectUrl: nativeAuthRedirectUrl,
  },
  {
    name: caseName('Native standalone must not use exp://'),
    env: nativeStandalone,
    expectExpoGo: false,
    expectUrl: nativeAuthRedirectUrl,
  },
  {
    name: caseName('hostUri alone must not force Expo Go path'),
    env: {
      appOwnership: null,
      executionEnvironment: 'bare',
      expoGoConfig: undefined,
      linkingUri: undefined,
      experienceUrl: undefined,
      hostUri: '127.0.0.1:8081',
      applicationId: 'com.wandersync.mobile',
    },
    expectExpoGo: false,
    expectUrl: nativeAuthRedirectUrl,
  },
  {
    name: caseName('Expo Go iOS applicationId alone'),
    env: {
      appOwnership: null,
      executionEnvironment: 'bare',
      applicationId: 'host.exp.Exponent',
      hostUri: '127.0.0.1:8081',
    },
    expectExpoGo: true,
    expectUrl: 'exp://127.0.0.1:8081/--/login/callback',
  },
];

let failed = 0;
for (const c of cases) {
  try {
    assert.equal(
      isExpoGoRuntime(c.env),
      c.expectExpoGo,
      `${c.name}: isExpoGoRuntime`
    );
    assert.equal(
      resolveAuthRedirectUrl(c.env),
      c.expectUrl,
      `${c.name}: resolveAuthRedirectUrl`
    );
    console.log(`ok - ${c.name} → ${c.expectUrl}`);
  } catch (err) {
    failed += 1;
    console.error(`not ok - ${c.name}`);
    console.error(err instanceof Error ? err.message : err);
  }
}

assert.equal(nativeAuthRedirectUrl, 'wandersync://login/callback');

if (failed > 0) {
  console.error(`\n${failed} auth redirect case(s) failed`);
  process.exit(1);
}

console.log(`\n${cases.length} auth redirect cases passed`);
