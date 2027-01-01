import { useMutation } from '@tanstack/react-query';
import { useMutationError } from '@/lib/mutationError';
import { registerForPushNotifications, unregisterPushNotifications } from './notificationService';

/**
 * The notifications switch on Profile as a mutation (#101).
 *
 * The switch moves first, because that is what the user asked for, and the mutation
 * settles it: a granted permission leaves it on, a refused one puts it back off, and a
 * failed unregister restores the previous position and tells the user their draw
 * alerts may keep arriving. Turning it off is the case that can genuinely fail; the
 * service reports a delete that matched no row as a failure for that reason.
 */
export function useNotificationToggle(
  enabled: boolean,
  setEnabled: (value: boolean) => void,
) {
  const reportError = useMutationError();

  return useMutation({
    mutationFn: async (next: boolean) => {
      if (next) {
        const result = await registerForPushNotifications();
        return result.granted;
      }
      const removed = await unregisterPushNotifications();
      if (!removed) throw new Error('push token was not removed');
      return false;
    },
    onMutate: (next: boolean) => {
      // The value to restore travels in the mutation's context, not from this closure:
      // react-query replaces a pending mutation's options on every re-render, so by the
      // time onError runs `enabled` here is already the optimistic value and restoring
      // it would be a no-op (#101 review).
      setEnabled(next);
      return { previous: enabled };
    },
    onSuccess: (granted: boolean) => {
      // A refused permission is an answer, not an error: follow it.
      setEnabled(granted);
    },
    onError: (error: unknown, _next: boolean, context: { previous: boolean } | undefined) => {
      setEnabled(context?.previous ?? enabled);
      reportError('notifications', error);
    },
  });
}
