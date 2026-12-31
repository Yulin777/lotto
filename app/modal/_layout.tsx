import { Stack } from 'expo-router';
import { ErrorBoundary } from '@/components/errorBoundary';

// A crash inside a modal used to take the whole screen down with no way back;
// the tab screens already sit inside the same boundary (#67).
export default function ModalLayout() {
  return (
    <ErrorBoundary>
      <Stack screenOptions={{ headerShown: false }} />
    </ErrorBoundary>
  );
}
