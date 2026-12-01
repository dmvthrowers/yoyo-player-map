import { createAdminClient } from './supabase/admin';
import { sendEntryReminderEmail } from './email';
import { generateToken } from './tokens';

type AdminClient = ReturnType<typeof createAdminClient>;

export const MAX_REMINDERS_PER_ENTRY = 3;
export const MIN_HOURS_BETWEEN_REMINDERS = 20;

export type ReminderResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Send a single verification reminder to an entry owner. Gated by:
 *   - entry must be unverified + not soft-deleted
 *   - at most MAX_REMINDERS_PER_ENTRY total
 *   - at least MIN_HOURS_BETWEEN_REMINDERS since the last one
 *
 * Mints a fresh 24-hour email_verify token; old ones stay valid until expiry
 * but most clients will click the most recent email.
 */
export async function sendReminderForEntry(
  supabase: AdminClient,
  entryId: string,
  opts: { force?: boolean } = {}
): Promise<ReminderResult> {
  const { data: entry } = await supabase
    .from('entries')
    .select('id, email, display_name, verified_at, deleted_at, reminder_count, last_reminder_at')
    .eq('id', entryId)
    .maybeSingle();

  if (!entry) return { ok: false, reason: 'not_found' };
  if (entry.deleted_at) return { ok: false, reason: 'deleted' };
  if (entry.verified_at) return { ok: false, reason: 'already_verified' };

  if (!opts.force) {
    if ((entry.reminder_count ?? 0) >= MAX_REMINDERS_PER_ENTRY) {
      return { ok: false, reason: 'max_reminders_reached' };
    }
    if (entry.last_reminder_at) {
      const hoursSince = (Date.now() - new Date(entry.last_reminder_at).getTime()) / 3_600_000;
      if (hoursSince < MIN_HOURS_BETWEEN_REMINDERS) {
        return { ok: false, reason: 'too_soon' };
      }
    }
  }

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { error: tokenErr } = await supabase.from('verification_tokens').insert({
    entry_id: entry.id,
    token,
    purpose: 'email_verify',
    expires_at: expiresAt,
  });
  if (tokenErr) return { ok: false, reason: 'token_insert_failed' };

  const outcome = await sendEntryReminderEmail(entry.email, entry.display_name, token);

  // Count the attempt regardless of outcome: 'queued' means the email WILL go
  // out after the quota resets, and we don't want the bulk job to re-enqueue
  // another reminder for the same entry tomorrow. 'failed' is rare and we'd
  // rather skip this entry than spam it once the issue is resolved.
  if (outcome.status === 'sent' || outcome.status === 'queued') {
    await supabase
      .from('entries')
      .update({
        last_reminder_at: new Date().toISOString(),
        reminder_count: (entry.reminder_count ?? 0) + 1,
      })
      .eq('id', entry.id);
    return { ok: true };
  }

  return { ok: false, reason: `email_${outcome.status}` };
}

export type BulkReminderSummary = {
  sent: number;
  skipped: Record<string, number>;
  total: number;
};

/**
 * Send reminders to every unverified entry that is due one. Used by both the
 * admin button and the daily cron. The cron used to reach this through an
 * HTTP call to the site's own public URL, which the Vercel security checkpoint
 * answers with a challenge page, so no reminder had gone out since May 2026.
 */
export async function sendBulkReminders(
  supabase: AdminClient
): Promise<{ ok: true; summary: BulkReminderSummary } | { ok: false }> {
  // Pull candidates: unverified + not deleted + under the cap.
  // Server-side filter on reminder_count keeps the payload small; the
  // per-entry guard re-checks everything (including the time gate).
  const { data: candidates, error } = await supabase
    .from('entries')
    .select('id')
    .is('verified_at', null)
    .is('deleted_at', null)
    .lt('reminder_count', MAX_REMINDERS_PER_ENTRY)
    .order('last_reminder_at', { ascending: true, nullsFirst: true })
    .limit(500);

  if (error) return { ok: false };

  const summary: BulkReminderSummary = { sent: 0, skipped: {}, total: candidates?.length ?? 0 };

  for (const c of candidates ?? []) {
    const result = await sendReminderForEntry(supabase, c.id);
    if (result.ok) {
      summary.sent += 1;
    } else {
      summary.skipped[result.reason] = (summary.skipped[result.reason] ?? 0) + 1;
      // Today's bulk email budget is spent; the rest wait for tomorrow's run.
      if (result.reason === 'email_deferred') break;
    }
  }

  return { ok: true, summary };
}
