// Smoke test for the email rendering chain:
// @react-email/render -> html-to-text -> htmlparser2 -> domutils.
// If a dependency update (for example domutils or htmlparser2) breaks this
// chain, these tests fail in CI before the change can ship.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createElement as e } from 'react';
import { render, toPlainText } from '@react-email/render';

// htmlparser2 is transitive, so resolve it the way html-to-text does.
const require = createRequire(import.meta.url);
const fromRender = createRequire(require.resolve('@react-email/render'));
const fromHtmlToText = createRequire(fromRender.resolve('html-to-text'));
const htmlparser2 = fromHtmlToText('htmlparser2');

const Email = ({ name }) =>
  e('html', null,
    e('body', null,
      e('h2', null, `Hi ${name},`),
      e('p', null, 'Click the button below to confirm your email and publish your entry on the YoYo Map.'),
      e('a', { href: 'https://map.dmvthrowers.club/api/verify-parent?type=entry&token=abc' }, 'Verify and publish'),
      e('ul', null, e('li', null, 'Their city and region'), e('li', null, 'An optional short bio'))));

test('email: renders HTML', async () => {
  const html = await render(e(Email, { name: 'Test Thrower' }));
  assert.match(html, /Hi Test Thrower,/);
  assert.match(html, /Verify and publish/);
  assert.match(html, /https:\/\/map\.dmvthrowers\.club\/api\/verify-parent/);
});

test('email: renders plain text through html-to-text', async () => {
  const text = await render(e(Email, { name: 'Test Thrower' }), { plainText: true });
  assert.match(text, /HI TEST THROWER,|Hi Test Thrower,/);
  assert.match(text, /confirm your email/);
  assert.match(text, /Their city and region/);
  assert.doesNotMatch(text, /<[a-z]/i);
});

test('email: toPlainText matches render plainText', async () => {
  const html = await render(e(Email, { name: 'Test Thrower' }));
  const text = await render(e(Email, { name: 'Test Thrower' }), { plainText: true });
  assert.equal(toPlainText(html).trim(), text.trim());
});

test('htmlparser2: parseFeed reads an RSS feed via domutils getFeed', () => {
  const rss =
    '<rss version="2.0"><channel><title>T</title><link>https://x.test</link>' +
    '<item><title>I1</title><link>https://x.test/1</link><description>d</description>' +
    '<pubDate>Sat, 26 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>';
  const feed = htmlparser2.parseFeed(rss, { xmlMode: true });
  assert.equal(feed?.type, 'rss');
  assert.equal(feed?.title, 'T');
  assert.equal(feed?.items?.length, 1);
  assert.equal(feed.items[0].title, 'I1');
});

test('htmlparser2: DomUtils helpers still work', () => {
  const doc = htmlparser2.parseDocument('<div><p class="a">x</p><p>y</p></div>');
  assert.equal(htmlparser2.DomUtils.getElementsByTagName('p', doc).length, 2);
  assert.equal(htmlparser2.DomUtils.textContent(doc), 'xy');
});
