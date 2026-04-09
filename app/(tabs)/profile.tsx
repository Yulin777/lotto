import { ErrorBoundary } from '@/components/errorBoundary';
import { ProfileScreen } from '@/features/profile';

export default function ProfileTab() {
  return (
    <ErrorBoundary>
      <ProfileScreen />
    </ErrorBoundary>
  );
}
