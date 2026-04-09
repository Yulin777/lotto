import { ErrorBoundary } from '@/components/errorBoundary';
import { ResultsScreen } from '@/features/results';

export default function ResultsTab() {
  return (
    <ErrorBoundary>
      <ResultsScreen />
    </ErrorBoundary>
  );
}
