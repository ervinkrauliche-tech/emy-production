import test from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleEmyBounds, getSceneReplyPlacement } from './emyReplyAlignment.js';
const frame = { left: 0, right: 390, top: 32, bottom: 848 };
const hair = { left: -88, right: 328, top: 318, bottom: 862 };
const body = { left: -158, right: 411, top: 480, bottom: 1371 };
const base = { rects: [hair, body], frame, panelHeight: 228, minTop: 44, maxBottom: 752 };

test('centers the whole stack on the visible part, not the head or full canvas', () => {
  const p = getSceneReplyPlacement(base);
  assert.deepEqual(p.visible, { top: 318, bottom: 848 });
  assert.equal(p.visibleCenter, 583);
  assert.equal(p.top, 469);
  assert.equal(p.top + p.height / 2, p.visibleCenter);
});
test('selected/refine panels remain on the same center despite a new height', () => {
  for (const panelHeight of [40, 112, 168, 228, 300]) {
    const p = getSceneReplyPlacement({ ...base, panelHeight });
    assert.equal(p.top + p.height / 2, 583);
  }
});
test('a long stack stays centered and scrolls above the composer', () => {
  const p = getSceneReplyPlacement({ ...base, panelHeight: 900 });
  assert.equal(p.maxHeight, 338);
  assert.equal(p.height, 338);
  assert.equal(p.top + p.height, base.maxBottom);
});
test('ignores layers entirely outside the horizontal viewport', () => {
  assert.deepEqual(getVisibleEmyBounds([hair, body,
    { left: 500, right: 600, top: -2000, bottom: 2500 }], frame), { top: 318, bottom: 848 });
});
test('only the on-screen slice matters when the character is cropped at both ends', () => {
  assert.deepEqual(getVisibleEmyBounds([{ left: 10, right: 200, top: -500, bottom: 1200 }], frame),
    { top: 32, bottom: 848 });
});
test('keyboard viewport height is not an alignment input', () => {
  const normal = getSceneReplyPlacement(base);
  for (const keyboardViewportHeight of [848, 720, 541, 400]) {
    assert.deepEqual(getSceneReplyPlacement({ ...base, keyboardViewportHeight }), normal);
  }
});
test('invalid or absent painted layers do not invent a head/viewport anchor', () => {
  assert.equal(getSceneReplyPlacement({ ...base, rects: [] }), null);
  assert.equal(getSceneReplyPlacement({ ...base, panelHeight: 0 }), null);
  assert.equal(getSceneReplyPlacement({ ...base, maxBottom: 20 }), null);
  assert.equal(getVisibleEmyBounds([{ left: 0, right: 100, top: NaN, bottom: 40 }], frame), null);
});
test('the panel never overlaps the composer even for a low visible body slice', () => {
  const p = getSceneReplyPlacement({ ...base,
    rects: [{ left: 10, right: 200, top: 790, bottom: 1000 }], panelHeight: 400 });
  assert.ok(p.top >= base.minTop);
  assert.ok(p.top + p.height <= base.maxBottom);
});

import { getSceneReplyStackPlacement } from './emyReplyAlignment.js';
for (const count of [1, 2, 3, 4]) {
  test(`${count} answer cards are centered without counting the actions footer`, () => {
    const anchorHeight = count * 52 + (count - 1) * 8;
    const p = getSceneReplyStackPlacement({ ...base, anchorHeight, afterHeight: 56 });
    assert.equal(p.anchorMode, 'answers');
    assert.equal(p.top + p.anchorHeight / 2, 583);
    assert.ok(p.top + p.height <= base.maxBottom);
    assert.equal(p.height - p.anchorHeight, 56);
  });
}
test('unequal three/four-card stacks include all gaps but exclude the toolbar', () => {
  for (const heights of [[52, 85, 52], [52, 67, 90, 52]]) {
    const anchorHeight = heights.reduce((a, b) => a + b, 0) + (heights.length - 1) * 8;
    const p = getSceneReplyStackPlacement({ ...base, anchorHeight, afterHeight: 55.85 });
    assert.ok(Math.abs(p.top + p.anchorHeight / 2 - 583) < 1e-9);
    assert.ok(p.top + p.height <= base.maxBottom + 1e-9);
  }
});
test('changing the toolbar height never shifts the answer-list center', () => {
  for (const afterHeight of [0, 38, 56, 80, 112]) {
    const p = getSceneReplyStackPlacement({ ...base, anchorHeight: 232, afterHeight });
    assert.equal(p.top + p.anchorHeight / 2, 583);
  }
});
test('tall answer text scrolls inside the centered list and reserves the footer', () => {
  const p = getSceneReplyStackPlacement({ ...base, anchorHeight: 1400, afterHeight: 56 });
  assert.equal(p.anchorMaxHeight, 226);
  assert.equal(p.height, 282);
  assert.equal(p.top + p.height, 752);
});

test('four normal answers stay fully visible without an internal scroll', () => {
  const p = getSceneReplyStackPlacement({
    ...base,
    anchorHeight: 285,
    afterHeight: 56,
    preferAllVisible: true,
  });
  assert.equal(p.anchorMode, 'answers-all-visible');
  assert.equal(p.anchorHeight, 285);
  assert.equal(p.anchorMaxHeight, 285);
  assert.equal(p.height, 341);
  assert.ok(p.top >= base.minTop);
  assert.ok(p.top + p.height <= base.maxBottom);
  assert.equal(p.top, 411);
  assert.equal(p.anchorCenter, 553.5);
});

test('three answers keep the exact visible-Emy center when they already fit', () => {
  const p = getSceneReplyStackPlacement({
    ...base,
    anchorHeight: 205,
    afterHeight: 56,
    preferAllVisible: true,
  });
  assert.equal(p.anchorMode, 'answers-all-visible');
  assert.equal(p.anchorCenter, 583);
  assert.equal(p.top + p.height, 741.5);
});

test('all-visible mode falls back to scrolling only when content cannot fit at all', () => {
  const p = getSceneReplyStackPlacement({
    ...base,
    anchorHeight: 900,
    afterHeight: 56,
    preferAllVisible: true,
  });
  assert.equal(p.anchorMode, 'answers');
  assert.ok(p.anchorMaxHeight < 900);
  assert.ok(p.top + p.height <= base.maxBottom);
});

test('whole response block centers on visible Emy when it fits', () => {
  const p = getSceneReplyPlacement({
    ...base,
    panelHeight: 285,
    preferAllVisible: true,
  });
  assert.equal(p.fitMode, 'all-visible');
  assert.equal(p.panelCenter, 583);
  assert.equal(p.height, 285);
  assert.equal(p.top, 440.5);
});

test('whole action/refine block shifts only enough to stay above the composer', () => {
  const p = getSceneReplyPlacement({
    ...base,
    panelHeight: 400,
    preferAllVisible: true,
  });
  assert.equal(p.fitMode, 'all-visible');
  assert.equal(p.height, 400);
  assert.equal(p.top, 352);
  assert.equal(p.top + p.height, base.maxBottom);
  assert.equal(p.panelCenter, 552);
});

test('only truly oversized right panels become scrollable', () => {
  const p = getSceneReplyPlacement({
    ...base,
    panelHeight: 900,
    preferAllVisible: true,
  });
  assert.equal(p.fitMode, 'scrollable');
  assert.equal(p.top, base.minTop);
  assert.equal(p.height, base.maxBottom - base.minTop);
  assert.equal(p.maxHeight, base.maxBottom - base.minTop);
});

test('four answers plus actions are centered as one visual block', () => {
  const answers = 4 * 52 + 3 * 8;
  const actions = 56;
  const p = getSceneReplyPlacement({
    ...base,
    panelHeight: answers + actions,
    preferAllVisible: true,
  });
  assert.equal(p.fitMode, 'all-visible');
  assert.equal(p.panelCenter, 583);
  assert.equal(p.height, answers + actions);
});
