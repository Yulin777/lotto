import { ErrorBoundary } from '@/components/errorBoundary';
import { WhatsNewScreen } from '@/features/whatsNew';

export default function WhatsNewModal() {
  return (
    <ErrorBoundary>
      <WhatsNewScreen />
    </ErrorBoundary>
  );
}
