import assert from 'node:assert/strict';
import test from 'node:test';
import { createPngPoseAssetLoader } from './emyPngPoseAssets.js';

function setupLoader() {
  const images = [];
  const revoked = [];
  let nextUrl = 0;
  const load = createPngPoseAssetLoader({
    createImage: () => {
      const image = { decode: async () => {} };
      images.push(image);
      return image;
    },
    fetchImage: async () => ({ ok: true, blob: async () => ({}) }),
    createUrl: () => `blob:pose-${++nextUrl}`,
    revokeUrl: (url) => revoked.push(url),
  });
  const prepare = () => new Promise((resolve) => setImmediate(resolve));
  return { images, load, prepare, revoked };
}

test('waits for both the body and arms before completing a pose', async () => {
  const { images, load, prepare } = setupLoader();
  let ready = false;
  const result = load('/emy', ['body.png', 'arm.png']).then(() => { ready = true; });
  await prepare();
  await images[0].onload();
  assert.equal(ready, false);
  await images[1].onload();
  await result;
  assert.equal(ready, true);
});

test('deduplicates loaded PNGs when switching back to the idle pose', async () => {
  const { images, load, prepare } = setupLoader();
  const first = load('/emy', ['body.png', 'body.png']);
  await prepare();
  await images[0].onload();
  await first;
  const sources = await load('/emy', ['body.png']);
  assert.equal(sources['body.png'], 'blob:pose-1');
  assert.equal(images.length, 1);
});

test('failed or undecodable assets reject the pose and allow a later retry', async () => {
  const { images, load, prepare, revoked } = setupLoader();
  const first = load('/emy', ['body.png']);
  await prepare();
  images[0].onerror();
  await assert.rejects(first, /Unable to load/);
  const second = load('/emy', ['body.png']);
  await prepare();
  images[1].decode = async () => { throw new Error('decode failed'); };
  await images[1].onload();
  await assert.rejects(second, /decode failed/);
  const third = load('/emy', ['body.png']);
  await prepare();
  await images[2].onload();
  await third;
  assert.equal(images.length, 3);
  load.dispose();
  assert.deepEqual(revoked, ['blob:pose-1', 'blob:pose-2', 'blob:pose-3']);
});
