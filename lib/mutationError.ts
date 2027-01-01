import { useCallback } from 'react';
import { showAlert } from './alert';
import { telemetry } from './telemetry';
import { useTranslation } from './i18n';

/**
 * The one place a failed write becomes something (#101).
 *
 * Before this, a failed pin or delete alerted the user and a failed usage record
 * only reached `console.warn`, so the failures nobody could see were the ones nobody
 * was told about either (#40). Every mutation reports here: the error goes to
 * telemetry, and only a failure the user can act on interrupts them with an alert.
 */
export type MutationFailure = 'pin' | 'delete' | 'recordSmartPick' | 'notifications';

export function useMutationError(): (failure: MutationFailure, error?: unknown) => void {
  const { t } = useTranslation();

  return useCallback(
    (failure: MutationFailure, error?: unknown) => {
      telemetry.captureError(error ?? new Error(`mutation failed: ${failure}`), {
        tags: { mutation: failure },
      });
      // Recording an Expert Pick is bookkeeping: the set was generated either way, and
      // an alert would tell the user something went wrong with what they asked for.
      if (failure === 'recordSmartPick') return;
      const message = failure === 'pin'
        ? t('sets.pinFailed')
        : failure === 'delete'
          ? t('sets.deleteFailed')
          : t('profile.notificationsError');
      showAlert(t('common.error'), message);
    },
    [t],
  );
}
