import { Platform } from 'react-native';
import { useAuth } from '@/features/auth';
import { useTranslation } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { useNotificationToggle } from '@/features/notifications/useNotificationToggle';
import { getGoogleProfile } from './googleProfile';
import { useAccountActions } from './useAccountActions';

/**
 * Everything the Profile screen decides, kept out of its layout (#319).
 *
 * The screen opened with the session, the notification toggle, the Google profile and the
 * account actions before the first element, so a change to the layout meant reading all of
 * that to find out what it was rendering. Nothing here changed: the same hooks with the same
 * conditions. `useAuth` now runs after the screen's theme, strings and router rather
 * than ahead of them; nothing depends on that order, since all of these read context or
 * a store and the component mounts fresh with each build.
 */
export function useProfileScreen() {
  const { user, isLoading, isAnonymous } = useAuth();
  const { language, isRTL } = useTranslation();
  const notificationsEnabled = useUIStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useUIStore((s) => s.setNotificationsEnabled);
  const notificationsToggle = useNotificationToggle(notificationsEnabled, setNotificationsEnabled);

  const profile = getGoogleProfile(!isLoading && !isAnonymous ? user : null);
  // Web infers text direction from its content; native follows the root layout direction.
  const identityTextAlign =
    Platform.OS === 'web' ? (isRTL ? ('right' as const) : ('left' as const)) : undefined;

  const { isDeletingAccount, confirmDeleteAccount, confirmSignOut } = useAccountActions();

  return {
    user,
    isLoading,
    isAnonymous,
    language,
    isRTL,
    notificationsEnabled,
    notificationsToggle,
    profile,
    identityTextAlign,
    isDeletingAccount,
    confirmDeleteAccount,
    confirmSignOut,
  };
}
