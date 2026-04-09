import { useSetStore } from '@/features/sets/setStore';
import { useUIStore } from '@/features/ui/uiStore';
import { isDrawDay } from '@/lib/drawSchedule';

/** Returns true if the notification prompt should be shown */
export function useShowNotificationPrompt(): boolean {
  const setCount = useSetStore((s) => s.sets.length);
  const promptCount = useUIStore((s) => s.notificationPromptCount);
  const notificationsEnabled = useUIStore((s) => s.notificationsEnabled);

  // Don't show if already enabled or prompted enough times
  if (notificationsEnabled || promptCount >= 2) return false;

  // Show after first set save
  if (setCount >= 1 && promptCount === 0) return true;

  // Re-prompt once more, but only on draw day
  if (setCount >= 1 && promptCount === 1 && isDrawDay()) return true;

  return false;
}
