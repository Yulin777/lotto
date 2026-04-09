import { ErrorBoundary } from '@/components/errorBoundary';
import { MySetsScreen } from '@/features/sets';

export default function MySetsTab() {
  return (
    <ErrorBoundary>
      <MySetsScreen />
    </ErrorBoundary>
  );
}
