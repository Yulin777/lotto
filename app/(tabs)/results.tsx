import { ErrorBoundary } from '@/components/errorBoundary';
import { ResultsScreen } from '@/features/results/resultsScreen';

export default function ResultsTab() {
  return (
    <ErrorBoundary>
      <ResultsScreen />
    </ErrorBoundary>
  );
}
