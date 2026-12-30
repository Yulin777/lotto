import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { MAX_RECEIPT_CHARS, readJsonObject } from '../_shared/validateInput.ts';

Deno.serve(async (req) => {
  try {
    // Auth: extract user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return jsonResponse({ error: true, reason: 'Invalid token' }, 401);
    }

    const userId = user.id;
    const body = await readJsonObject(req);
    if (!body) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    const { receipt, platform } = body;

    if (
      typeof receipt !== 'string' ||
      receipt.trim() === '' ||
      receipt.length > MAX_RECEIPT_CHARS ||
      (platform !== 'ios' && platform !== 'android')
    ) {
      return jsonResponse({ error: true, reason: 'Missing or invalid receipt or platform' }, 400);
    }

    // Receipt validation is required before granting Pro.
    // Until Apple/Google server-side validation is implemented, reject all requests.
    // This prevents free Pro access via fake receipts.
    const IAP_VALIDATION_ENABLED = Deno.env.get('IAP_VALIDATION_ENABLED') === 'true';

    if (!IAP_VALIDATION_ENABLED) {
      console.warn(`[validateIap] IAP validation not enabled — rejecting ${platform} receipt for user ${userId}`);
      return jsonResponse({ error: true, reason: 'IAP validation is not yet available' }, 503);
    }

    // TODO: Validate receipt with Apple/Google APIs
    // When IAP_VALIDATION_ENABLED=true, implement:
    //   - iOS: POST to Apple's verifyReceipt endpoint
    //   - Android: use Google Play Developer API
    console.log(`[validateIap] Validating ${platform} receipt for user ${userId}`);

    // Upsert subscription
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    const { error } = await supabaseAdmin
      .from('subscriptions')
      .upsert(
        {
          user_id: userId,
          status: 'active',
          expires_at: expiresAt.toISOString(),
          platform,
          receipt_id: receipt,
        },
        { onConflict: 'user_id' },
      );

    if (error) {
      console.error('[validateIap] DB error:', error.message);
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }

    return jsonResponse({ validated: true, expiresAt: expiresAt.toISOString() });
  } catch (error) {
    console.error('[validateIap] Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
