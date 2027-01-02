import { ErrorBoundary } from '@/components/errorBoundary';
import { MySetsScreen } from '@/features/sets/mySetsScreen';

export default function MySetsTab() {
  return (
    <ErrorBoundary>
      <MySetsScreen />
    </ErrorBoundary>
  );
}
