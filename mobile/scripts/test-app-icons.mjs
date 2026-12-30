import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  assert(buf.length > 32, `${filePath} is too small to be a valid PNG.`);
  assert(
    buf.subarray(0, 8).equals(PNG_SIGNATURE),
    `${filePath} does not start with a PNG signature.`
  );

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatParts = [];

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }

  assert.equal(bitDepth, 8, `${filePath} must use 8-bit channels.`);
  assert.equal(interlace, 0, `${filePath} must be non-interlaced.`);
  assert(
    colorType === 2 || colorType === 6,
    `${filePath} must be RGB (2) or RGBA (6), got ${colorType}.`
  );

  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const pixels = Buffer.alloc(width * height * channels);

  function paethPredictor(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filterType = raw[rowStart];
    const outRowStart = y * stride;
    const prevRowStart = (y - 1) * stride;

    for (let i = 0; i < stride; i++) {
      const xByte = raw[rowStart + 1 + i];
      const left = i >= channels ? pixels[outRowStart + i - channels] : 0;
      const up = y > 0 ? pixels[prevRowStart + i] : 0;
      const upLeft = y > 0 && i >= channels ? pixels[prevRowStart + i - channels] : 0;

      let recon = xByte;
      if (filterType === 1) recon = (xByte + left) & 0xff;
      else if (filterType === 2) recon = (xByte + up) & 0xff;
      else if (filterType === 3) recon = (xByte + ((left + up) >> 1)) & 0xff;
      else if (filterType === 4) recon = (xByte + paethPredictor(left, up, upLeft)) & 0xff;

      pixels[outRowStart + i] = recon;
    }
  }

  return { width, height, colorType, channels, pixels };
}

function getPixel(decoded, x, y) {
  const idx = (y * decoded.width + x) * decoded.channels;
  return {
    r: decoded.pixels[idx],
    g: decoded.pixels[idx + 1],
    b: decoded.pixels[idx + 2],
    a: decoded.channels === 4 ? decoded.pixels[idx + 3] : 255,
  };
}

function maxOpaqueRadiusFromCenter(decoded, alphaThreshold = 16) {
  const cx = decoded.width / 2;
  const cy = decoded.height / 2;
  let maxRadius = 0;
  let opaqueCount = 0;

  for (let y = 0; y < decoded.height; y++) {
    for (let x = 0; x < decoded.width; x++) {
      const { a } = getPixel(decoded, x, y);
      if (a > alphaThreshold) {
        opaqueCount++;
        const r = Math.hypot(x - cx, y - cy);
        if (r > maxRadius) maxRadius = r;
      }
    }
  }

  return { maxRadius, opaqueCount };
}

// 1. Full-bleed 1024x1024 opaque square icon (no alpha, no pre-baked white rounded corners)
const icon = decodePng(path.join(root, 'assets/icon.png'));
assert.equal(icon.width, 1024);
assert.equal(icon.height, 1024);
assert.equal(
  icon.colorType,
  2,
  'assets/icon.png must be opaque RGB (no alpha channel) for App Store Connect.'
);
for (const [cx, cy] of [
  [2, 2],
  [1021, 2],
  [2, 1021],
  [1021, 1021],
]) {
  const p = getPixel(icon, cx, cy);
  assert(
    !(p.r > 250 && p.g > 250 && p.b > 250),
    `assets/icon.png corner (${cx},${cy}) looks white (${p.r},${p.g},${p.b}) — must be full-bleed with no pre-baked rounded corners.`
  );
}

// 2. Android adaptive foreground: 1024x1024 RGBA transparent, key artwork inside 66% inner safe circle
const fg = decodePng(path.join(root, 'assets/android-icon-foreground.png'));
assert.equal(fg.width, 1024);
assert.equal(fg.height, 1024);
assert.equal(fg.colorType, 6, 'android-icon-foreground.png must be RGBA transparent.');
assert.equal(getPixel(fg, 0, 0).a, 0, 'android-icon-foreground.png corners must be transparent.');
const fgStats = maxOpaqueRadiusFromCenter(fg, 16);
const safeRadius66 = (1024 * 0.66) / 2; // 337.92px
assert(
  fgStats.opaqueCount > 50_000,
  `android-icon-foreground.png has too few visible pixels (${fgStats.opaqueCount}).`
);
assert(
  fgStats.maxRadius <= safeRadius66,
  `android-icon-foreground.png exceeds Android 66% safe circle: ${fgStats.maxRadius.toFixed(1)}px > ${safeRadius66.toFixed(1)}px.`
);

// 3. Android adaptive background: 1024x1024 opaque RGB
const bg = decodePng(path.join(root, 'assets/android-icon-background.png'));
assert.equal(bg.width, 1024);
assert.equal(bg.height, 1024);
assert.equal(bg.colorType, 2, 'android-icon-background.png must be opaque RGB.');
const { expo } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const splashOptions = expo.plugins.find(([name]) => name === 'expo-splash-screen')[1];
assert.equal(expo.android.adaptiveIcon.backgroundColor, splashOptions.backgroundColor);
const [r, g, b] = Buffer.from(splashOptions.backgroundColor.slice(1), 'hex');
for (const asset of [bg, icon]) {
  assert.deepEqual(getPixel(asset, 0, 0), { r, g, b, a: 255 }, 'Launcher and splash backgrounds must match.');
}

// 4. Android monochrome icon: 1024x1024 RGBA inside 66% safe circle (not a solid black square)
const mono = decodePng(path.join(root, 'assets/android-icon-monochrome.png'));
assert.equal(mono.width, 1024);
assert.equal(mono.height, 1024);
assert.equal(mono.colorType, 6, 'android-icon-monochrome.png must be RGBA transparent.');
assert.equal(getPixel(mono, 0, 0).a, 0, 'android-icon-monochrome.png corners must be transparent.');
const monoStats = maxOpaqueRadiusFromCenter(mono, 16);
assert(monoStats.opaqueCount > 30_000, 'android-icon-monochrome.png must contain a non-empty silhouette.');
assert(
  monoStats.maxRadius <= safeRadius66,
  `android-icon-monochrome.png exceeds Android 66% safe circle: ${monoStats.maxRadius.toFixed(1)}px.`
);

// 5. Splash icon (1024x1024 RGBA) and web favicon (48x48 RGB)
const splash = decodePng(path.join(root, 'assets/splash-icon.png'));
assert.equal(splash.width, 1024);
assert.equal(splash.height, 1024);
assert.equal(splash.colorType, 6);

const favicon = decodePng(path.join(root, 'assets/favicon.png'));
assert.equal(favicon.width, 48);
assert.equal(favicon.height, 48);
assert.equal(favicon.colorType, 2);

const mark = decodePng(path.join(root, 'assets/airplane.png'));
assert.equal(mark.width, mark.height);
assert(mark.width >= 40 * 3, 'Header mark must support the largest size at 3x density.');
assert.equal(getPixel(mark, 0, 0).a, 0, 'The header mark must blend into light and dark themes.');
assert(
  maxOpaqueRadiusFromCenter(mark).opaqueCount > mark.width * mark.height * 0.25,
  'Header artwork must occupy at least a quarter of its canvas.'
);

console.log(
  `Mobile icon assets verified (foreground max radius ${fgStats.maxRadius.toFixed(1)}px / ${((fgStats.maxRadius * 2) / 10.24).toFixed(1)}% <= 66% safe circle).`
);
