import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendBulkReminders, MIN_HOURS_BETWEEN_REMINDERS } from '@/lib/reminders';
import { logAudit, getClientIp } from '@/lib/rate-limit';
import { requireAdminOrCron } from '@/lib/admin-auth';
import { apiError, withErrorHandling } from '@/lib/api-error';

export const runtime = 'nodejs';

/**
 * Bulk send reminders to unverified entries. Accepts:
 *   - Admin UI button: header `x-admin-token: $ADMIN_PASSWORD`
 *   - Vercel cron: header `Authorization: Bearer $CRON_SECRET`
 *
 * Gates (enforced inside sendReminderForEntry): reminder_count < MAX, and
 * at least MIN_HOURS_BETWEEN_REMINDERS since the last send.
 */

async function handle(requestId: string, req: NextRequest) {
  const authError = await requireAdminOrCron(req, requestId);
  if (authError) return authError;

  const supabase = createAdminClient();
  const ip = getClientIp(req.headers);

  const result = await sendBulkReminders(supabase);
  if (!result.ok) {
    return apiError('upstream_error', 'Query failed.', requestId);
  }
  const { summary } = result;

  await logAudit('admin.send_reminders_bulk', {
    actor: 'admin',
    meta: { ip, ...summary, minHours: MIN_HOURS_BETWEEN_REMINDERS },
  });

  return NextResponse.json({ ok: true, ...summary });
}

export const GET = withErrorHandling(handle);

export const POST = withErrorHandling(handle);
