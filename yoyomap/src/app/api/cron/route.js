import { NextResponse } from 'next/server';
import { heartbeat } from '@/lib/heartbeat';
import { apiError, withErrorHandling } from '@/lib/api-error';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendBulkReminders, MIN_HOURS_BETWEEN_REMINDERS } from '@/lib/reminders';
import { logAudit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

// Daily cron (10:00 UTC) — sends verification reminders to unverified entries.
// Vercel injects Authorization: Bearer $CRON_SECRET automatically.
//
// Runs the reminder job in-process. It used to fetch the site's own public
// URL, which the Vercel security checkpoint challenges, so the job silently
// did nothing.
export const GET = withErrorHandling(async (requestId, req) => {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return apiError('unauthorized', 'Unauthorized', requestId);
  }

  let result;
  try {
    result = await sendBulkReminders(createAdminClient());
  } catch (e) {
    await heartbeat('map-reminders', 'fail');
    throw e;
  }

  if (!result.ok) {
    await heartbeat('map-reminders', 'fail');
    return apiError('upstream_error', 'Query failed.', requestId);
  }

  await logAudit('admin.send_reminders_bulk', {
    actor: 'system',
    meta: { ...result.summary, minHours: MIN_HOURS_BETWEEN_REMINDERS },
  });
  await heartbeat('map-reminders', 'ok');
  return NextResponse.json({ ok: true, ...result.summary });
});
