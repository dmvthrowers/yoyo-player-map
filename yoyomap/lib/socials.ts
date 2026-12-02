// Normalizers for social fields people type into the submit and profile forms.
// People often paste a full profile URL or an @handle where we store a bare handle,
// which used to fail validation with no obvious fix. These turn the common shapes
// into what the schema expects, and leave anything else alone so validation still
// catches real junk.

/** First path segments that are Instagram app routes, not profile handles. */
const INSTAGRAM_NON_PROFILE_SEGMENTS = new Set(['p', 'reels', 'stories', 'explore', 'direct']);

/** "@name", "instagram.com/name", "https://www.instagram.com/name/?hl=en" -> "name". */
export function normalizeInstagram(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  let v = raw.trim();
  if (!v) return v;
  const url = v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/([^/?#\s]+)/i);
  if (url) {
    // A pasted post/reel/story link is not a profile — leave it untouched so
    // validation rejects it, instead of treating the route ("p", "reels", …)
    // as a handle.
    if (INSTAGRAM_NON_PROFILE_SEGMENTS.has(url[1].toLowerCase())) return v;
    v = url[1];
  }
  return v.replace(/^@+/, '');
}

/** "youtube.com/@name" or "http://youtube.com/@name" -> "https://youtube.com/@name". */
export function normalizeHttpsUrl(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const v = raw.trim();
  if (!v) return v;
  if (/^http:\/\//i.test(v)) return `https://${v.slice(7)}`;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v) && /^[^\s/]+\.[^\s/]+/.test(v)) return `https://${v}`;
  return v;
}
