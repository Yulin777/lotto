import { ErrorBoundary } from '@/components/errorBoundary';
import { WhatsNewScreen } from '@/features/whatsNew/whatsNewScreen';

export default function WhatsNewModal() {
  return (
    <ErrorBoundary>
      <WhatsNewScreen />
    </ErrorBoundary>
  );
}
