import { createClient } from './client';
import { createAdminClient } from './admin';
import type { SupabaseClient } from '@supabase/supabase-js';

// How long a public read query may run before it fails fast into the
// existing graceful-degradation path (empty map + loadFailed alert,
// static-only sitemap). A hung DB used to stall the map page for minutes;
// the queries attach this via .abortSignal().
export const SUPABASE_QUERY_TIMEOUT_MS = 10_000;

let _supabase: SupabaseClient | null = null;

// Lazy-initialised browser/anon client. Avoids constructing at module-load
// time so build-time page-data collection doesn't fail when NEXT_PUBLIC_*
// env vars aren't present in the environment doing the build.
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    if (!_supabase) _supabase = createClient();
    return Reflect.get(_supabase as object, prop, receiver);
  },
});

export function getAdminClient() {
  return createAdminClient();
}
