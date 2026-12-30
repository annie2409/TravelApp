import fs from 'node:fs';
import path from 'node:path';

const appDir = path.join(__dirname, '../app');
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readPngHeader(filePath: string) {
  const buf = fs.readFileSync(filePath);
  expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
  };
}

describe('Next.js App Router travel app icons', () => {
  it('ships static icon.png, apple-icon.png, and favicon.ico with no code-generated icon overrides', () => {
    for (const overrideFile of [
      'icon.tsx',
      'icon.ts',
      'icon.jsx',
      'icon.js',
      'apple-icon.tsx',
      'apple-icon.ts',
      'apple-icon.jsx',
      'apple-icon.js',
    ]) {
      expect(fs.existsSync(path.join(appDir, overrideFile))).toBe(false);
    }

    const iconPng = readPngHeader(path.join(appDir, 'icon.png'));
    expect(iconPng).toEqual({
      width: 512,
      height: 512,
      bitDepth: 8,
      colorType: 2,
    });

    const appleIconPng = readPngHeader(path.join(appDir, 'apple-icon.png'));
    expect(appleIconPng).toEqual({
      width: 180,
      height: 180,
      bitDepth: 8,
      colorType: 2,
    });

    const icoBuf = fs.readFileSync(path.join(appDir, 'favicon.ico'));
    expect(icoBuf.readUInt16LE(0)).toBe(0);
    expect(icoBuf.readUInt16LE(2)).toBe(1); // ICO type
    const imageCount = icoBuf.readUInt16LE(4);
    expect(imageCount).toBeGreaterThanOrEqual(3);
    const sizes = Array.from({ length: imageCount }, (_, index) => {
      const entry = 6 + 16 * index;
      const size = icoBuf[entry];
      expect(icoBuf[entry + 1]).toBe(size);
      const length = icoBuf.readUInt32LE(entry + 8);
      const offset = icoBuf.readUInt32LE(entry + 12);
      expect(offset + length).toBeLessThanOrEqual(icoBuf.length);
      expect(icoBuf.subarray(offset, offset + 8)).toEqual(PNG_SIGNATURE);
      expect(icoBuf.readUInt32BE(offset + 16)).toBe(size);
      expect(icoBuf.readUInt32BE(offset + 20)).toBe(size);
      return size;
    });
    expect(sizes).toEqual(expect.arrayContaining([16, 32, 48]));
  });
});
