import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInstagram, normalizeHttpsUrl } from './socials.ts';

test('instagram: strips @ and profile URLs down to the handle', () => {
  assert.equal(normalizeInstagram('@dmvthrowers'), 'dmvthrowers');
  assert.equal(normalizeInstagram(' dmv.throwers_ '), 'dmv.throwers_');
  assert.equal(normalizeInstagram('instagram.com/dmvthrowers'), 'dmvthrowers');
  assert.equal(normalizeInstagram('https://www.instagram.com/dmvthrowers/?hl=en'), 'dmvthrowers');
  assert.equal(normalizeInstagram('http://m.instagram.com/dmvthrowers#x'), 'dmvthrowers');
  assert.equal(normalizeInstagram(''), '');
  assert.equal(normalizeInstagram(undefined), undefined);
});

test('instagram: leaves other text for validation to reject', () => {
  assert.equal(normalizeInstagram('not a handle'), 'not a handle');
});

test('instagram: rejects post/reel/story links instead of treating the route as a handle', () => {
  // Left untouched so the handle regex in validation rejects them.
  assert.equal(normalizeInstagram('instagram.com/p/ABC123/'), 'instagram.com/p/ABC123/');
  assert.equal(normalizeInstagram('https://www.instagram.com/reels/ABC123/'), 'https://www.instagram.com/reels/ABC123/');
  assert.equal(normalizeInstagram('instagram.com/stories/someone/123'), 'instagram.com/stories/someone/123');
  assert.equal(normalizeInstagram('instagram.com/explore'), 'instagram.com/explore');
  assert.equal(normalizeInstagram('instagram.com/direct/inbox'), 'instagram.com/direct/inbox');
  // A normal profile URL still normalizes to the bare handle.
  assert.equal(normalizeInstagram('https://www.instagram.com/dmvthrowers/'), 'dmvthrowers');
});

test('urls: adds or upgrades to https', () => {
  assert.equal(normalizeHttpsUrl('youtube.com/@dmvthrowers'), 'https://youtube.com/@dmvthrowers');
  assert.equal(normalizeHttpsUrl('http://youtube.com/@x'), 'https://youtube.com/@x');
  assert.equal(normalizeHttpsUrl('https://youtube.com/@x'), 'https://youtube.com/@x');
  assert.equal(normalizeHttpsUrl('just words'), 'just words');
  assert.equal(normalizeHttpsUrl(''), '');
});
