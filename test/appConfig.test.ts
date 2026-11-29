import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { APP_NAME } from '../src/flow/route.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const app = JSON.parse(read('app.json')).expo;
const pkg = JSON.parse(read('package.json'));

/** The size of a PNG, read from its header. */
function pngSize(path: string): { width: number; height: number; colourType: number } {
  const b = readFileSync(new URL(`../${path}`, import.meta.url));
  assert.equal(b.subarray(1, 4).toString('ascii'), 'PNG', `${path} is a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), colourType: b[25] };
}

describe('the settings the stores need', () => {
  it('names the app the same everywhere', () => {
    assert.equal(app.name, APP_NAME);
    assert.equal(app.slug, 'pregnancy-chances');
    assert.equal(pkg.name, app.slug);
    assert.equal(pkg.version, app.version);
  });

  it('has a version of three numbers and a first build number for each store', () => {
    assert.match(app.version, /^\d+\.\d+\.\d+$/);
    assert.match(app.ios.buildNumber, /^[1-9]\d*$/);
    assert.ok(Number.isInteger(app.android.versionCode) && app.android.versionCode >= 1);
  });

  it('has an app id that both stores accept, the same on both', () => {
    assert.equal(app.ios.bundleIdentifier, app.android.package);
    // Letters, digits and dots for Apple; each part starts with a letter and has no hyphen for Google.
    assert.match(app.android.package, /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/);
    assert.ok(!/\.dev$/.test(app.android.package), 'a .dev id is a development id');
  });

  it('says it uses no encryption of its own, which spares the export question at each upload', () => {
    assert.equal(app.ios.config.usesNonExemptEncryption, false);
  });
});

describe('the pictures', () => {
  const sizes: [string, number, number | undefined][] = [
    // The App Store icon has no transparency: colour type 2 is RGB with no alpha channel.
    [app.icon, 1024, 2],
    [app.android.adaptiveIcon.foregroundImage, 1024, 6],
    [app.android.adaptiveIcon.monochromeImage, 1024, 6],
    [app.web.favicon, 64, undefined],
  ];
  for (const [path, size, colour] of sizes) {
    it(`${path} exists and is ${size} pixels square`, () => {
      assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), `${path} exists`);
      const p = pngSize(path);
      assert.equal(p.width, size);
      assert.equal(p.height, size);
      if (colour !== undefined) assert.equal(p.colourType, colour);
    });
  }

  it('has a splash screen picture for light and dark', () => {
    const splash = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen')[1];
    for (const path of [splash.image, splash.dark.image]) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
    assert.match(splash.backgroundColor, /^#[0-9a-f]{6}$/);
    assert.match(splash.dark.backgroundColor, /^#[0-9a-f]{6}$/);
  });

  it('puts the adaptive icon on the same blue as the app', () => {
    assert.equal(app.android.adaptiveIcon.backgroundColor, '#34568b');
  });
});
