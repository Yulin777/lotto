import { ErrorBoundary } from '@/components/errorBoundary';
import { ProfileScreen } from '@/features/profile/profileScreen';

export default function ProfileTab() {
  return (
    <ErrorBoundary>
      <ProfileScreen />
    </ErrorBoundary>
  );
}
