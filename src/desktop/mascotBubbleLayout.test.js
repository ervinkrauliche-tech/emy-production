import test from 'node:test';
import assert from 'node:assert/strict';
import { getMascotInputLayout, getMascotBubbleWidth, getMascotWindowHeight } from './mascotBubbleLayout.js';
const measureText = (text) => Array.from(text).length * 10;
const width = (text, options = {}) => getMascotBubbleWidth(text, { measureText, ...options });

test('empty input is compact and grows horizontally before hitting the width limit', () => {
  assert.equal(width(''), 124);
  assert.equal(width('Oi'), 124);
  assert.equal(width('a'.repeat(12)), 154);
  assert.equal(width('a'.repeat(24)), 274);
  assert.equal(width('a'.repeat(40)), 360);
  assert.equal(width('a'.repeat(400)), 360);
});

test('new message and clearing input discard the previous message width', () => {
  assert.equal(width('a'.repeat(200)), 360);
  assert.equal(width(''), 124);
  assert.equal(width('Oi'), 124);
  assert.equal(width('b'.repeat(13)), 164);
});

test('processing stays compact regardless of the previous transcript', () => {
  assert.equal(width('a'.repeat(300), { mode: 'processing' }), 44);
});

test('answer width follows only the revealed words and resets for the next answer', () => {
  assert.equal(width('O', { mode: 'answer' }), 80);
  assert.equal(width('a'.repeat(40), { mode: 'answer' }), 360);
  assert.equal(width('Oi', { mode: 'answer' }), 80);
});

test('explicit line breaks use the longest line, not the sum of all lines', () => {
  assert.equal(width('a'.repeat(12) + '\n' + 'b'.repeat(10)), 154);
});

test('narrow viewports cap the width and leave room for external controls', () => {
  assert.equal(width('a'.repeat(80), { availableWidth: 320 }), 280);
});

test('native window height converts logical pixels and never exceeds the monitor', () => {
  assert.equal(getMascotWindowHeight(1080, 1, 40), 940);
  assert.equal(getMascotWindowHeight(1440, 1.25, 50), 1175);
  assert.equal(getMascotWindowHeight(1080, 1.5, 60), 1080);
  assert.equal(getMascotWindowHeight(768, 1, 40), 768);
});


test('send stays visible and moves outside when the input needs full width', () => {
  const input = text => getMascotInputLayout(text, { measureText });
  assert.deepEqual(input(''), { width: 124, showSend: true, sendExternal: false });
  assert.deepEqual(input('a'.repeat(20)), { width: 266, showSend: true, sendExternal: false });
  assert.deepEqual(input('a'.repeat(29)), { width: 356, showSend: true, sendExternal: false });
  assert.deepEqual(input('a'.repeat(30)), { width: 360, showSend: true, sendExternal: true });
  assert.deepEqual(input('a'.repeat(31)), { width: 360, showSend: true, sendExternal: true });
  assert.deepEqual(input('a'.repeat(29)), { width: 356, showSend: true, sendExternal: false });
  assert.deepEqual(input('Oi\nEmy'), { width: 124, showSend: true, sendExternal: true });
  assert.deepEqual(input(''), { width: 124, showSend: true, sendExternal: false });
});
