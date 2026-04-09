import { supabase } from './supabase';

export async function trackEvent(
  name: string,
  payload?: Record<string, unknown>
): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from('events').insert({
      user_id: user.id,
      event_name: name,
      payload: payload ?? {},
    });

    if (error) {
      console.warn('[trackEvent] insert failed:', error.message);
    }
  } catch (e) {
    // Analytics should never crash the app
    console.warn('[trackEvent] error:', e);
  }
}
