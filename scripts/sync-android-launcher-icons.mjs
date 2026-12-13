#!/usr/bin/env node
/**
 * Sync Android launcher mipmaps (`ic_launcher.webp`, `ic_launcher_round.webp`,
 * `ic_launcher_foreground.webp`, `ic_launcher_background.webp`,
 * `ic_launcher_monochrome.webp`, `mipmap-anydpi-v26` XMLs) and splash drawables
 * (`drawable-{mdpi..xxxhdpi}/splashscreen_logo.png`) in a local `mobile/android`
 * directory from `mobile/app.json` + `mobile/assets/`.
 *
 * Used by `scripts/mobile-android-release.sh` so existing prebuilt `mobile/android`
 * directories pick up updated icon artwork without wiping `debug.keystore` or
 * Gradle caches via `expo prebuild --clean`.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const defaultMobileRoot = path.join(root, 'mobile');

const SPLASH_DPI_MULTIPLIERS = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];

export async function syncAndroidLauncherIcons(mobileRoot = defaultMobileRoot) {
  const androidResDir = path.join(mobileRoot, 'android/app/src/main/res');
  if (!fs.existsSync(androidResDir)) {
    return { synced: false, reason: 'no-android-res' };
  }

  const requireFromMobile = createRequire(path.join(mobileRoot, 'package.json'));
  const { setIconAsync, getAdaptiveIcon, getIcon } = requireFromMobile(
    '@expo/prebuild-config/build/plugins/icons/withAndroidIcons.js'
  );
  const {
    generateImageAsync,
    generateImageBackgroundAsync,
    compositeImagesAsync,
  } = requireFromMobile('@expo/image-utils');

  // Clear Expo's local image cache so updated mobile/assets/*.png always regenerate fresh webps
  fs.rmSync(path.join(mobileRoot, '.expo/web/cache/production/images'), {
    recursive: true,
    force: true,
  });

  const appConfig = JSON.parse(
    fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8')
  ).expo;

  const resolveAsset = (rel) => (rel ? path.resolve(mobileRoot, rel) : null);

  const icon = resolveAsset(getIcon(appConfig));
  const rawAdaptive = getAdaptiveIcon(appConfig);
  const foregroundImage = resolveAsset(rawAdaptive.foregroundImage);
  const backgroundImage = resolveAsset(rawAdaptive.backgroundImage);
  const monochromeImage = resolveAsset(rawAdaptive.monochromeImage);
  const { backgroundColor } = rawAdaptive;

  await setIconAsync(mobileRoot, {
    icon,
    foregroundImage,
    backgroundColor,
    backgroundImage,
    monochromeImage,
    isAdaptive: Boolean(appConfig.android?.adaptiveIcon),
  });

  const splashPlugin = (appConfig.plugins || []).find(
    (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen'
  );
  const splashOpts = splashPlugin && splashPlugin[1] ? splashPlugin[1] : null;
  if (splashOpts?.image) {
    const splashImage = resolveAsset(splashOpts.image);
    const imageWidth = Number(splashOpts.imageWidth) || 200;
    await Promise.all(
      SPLASH_DPI_MULTIPLIERS.map(async ([dpi, multiplier]) => {
        const size = Math.round(imageWidth * multiplier);
        const canvasSize = Math.round(288 * multiplier);
        const background = await generateImageBackgroundAsync({
          width: canvasSize,
          height: canvasSize,
          backgroundColor: 'transparent',
          resizeMode: 'cover',
        });
        const { source: foreground } = await generateImageAsync(
          { projectRoot: mobileRoot, cacheType: 'splash-android' },
          {
            src: splashImage,
            resizeMode: 'contain',
            width: size,
            height: size,
          }
        );
        const composed = await compositeImagesAsync({
          background,
          foreground,
          x: Math.round((canvasSize - size) / 2),
          y: Math.round((canvasSize - size) / 2),
        });
        const outDir = path.join(androidResDir, `drawable-${dpi}`);
        await fs.promises.mkdir(outDir, { recursive: true });
        await fs.promises.writeFile(
          path.join(outDir, 'splashscreen_logo.png'),
          composed
        );
      })
    );
  }

  return { synced: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await syncAndroidLauncherIcons();
  if (!result.synced) {
    console.log(
      'sync-android-launcher-icons: no local android/ res folder (run expo prebuild first); skip'
    );
  } else {
    console.log('sync-android-launcher-icons: synced mipmap-* and drawable-* from mobile/assets');
  }
}
