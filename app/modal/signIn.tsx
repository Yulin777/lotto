import { ErrorBoundary } from '@/components/errorBoundary';
import { SignInScreen } from '@/features/auth/signInScreen';

export default function SignInModal() {
  return (
    <ErrorBoundary>
      <SignInScreen />
    </ErrorBoundary>
  );
}
